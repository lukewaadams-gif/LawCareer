import type { Assumptions, YearRow, TrajectoryEvent, TrajectoryResult, TrajectorySummary } from './types';
import type { DBIndex } from '../data/db';
import type { CareerNode } from '../data/careers';
import { TARGET_TAGS } from '../data/careers';
import { EVELYN_PATHS } from '../data/evelyn';
import type { Location } from '../data/locations';
import { FIRST_CATS, type FirstCat } from '../data/schools';
import { makeRng, clamp, logit, sigmoid, type RNG } from './rng';
import { admitProb, expectedGrant, firstJobProbs, barPassProb } from './access';
import { computeTax } from './tax';
import {
  newLoans, borrow, accrue, startRepay, refinance, payYear, prepay, loanBalance, type LoanState,
  PENSION_EE_RATE, PENSION_COLA, pensionBenefit, socialSecurityPIA, mortgagePayment, type PensionSeg,
} from './finance';

export interface SimOptions { deterministic?: boolean; noLaw?: boolean; keepRows?: boolean }

const LEGAL_FAMILIES = new Set(['lawfirm', 'inhouse', 'gov', 'pi', 'clerk']);
const MISSION_TAGS = new Set(['gov', 'policy', 'govaffairs', 'environment', 'privacy', 'ai', 'pi', 'sustainability', 'regulatory', 'science']);

interface Person {
  who: 'luke' | 'evelyn';
  node: CareerNode;
  tenure: number;
  factor: number; // persistent personal pay factor for current job (lognormal)
  drift: number; // random-walk raise component
  started: boolean;
  history: string[];
  pensions: PensionSeg[];
  ssEarningsReal: number[];
  retired: boolean;
  lastNode: CareerNode;
  layoffs: number;
}

export function locAt(a: Assumptions, year: number): string {
  let id = a.location.timeline[0]?.loc ?? 'siliconvalley';
  for (const s of [...a.location.timeline].sort((x, y) => x.year - y.year)) if (s.year <= year) id = s.loc;
  return id;
}

export function simulate(ix: DBIndex, a: Assumptions, seed: number, opt: SimOptions = {}): TrajectoryResult {
  const det = !!opt.deterministic;
  const root = makeRng(seed, det);
  const rMacro = root.fork(1), rSchool = root.fork(2), rLuke = root.fork(3), rEv = root.fork(4), rFam = root.fork(5), rHouse = root.fork(6);
  const L = a.luke, E = a.evelyn, F = a.family, H = a.household, HS = a.housing, LN = a.loans, I = a.invest, M = a.macro, C = a.career;
  const tax = ix.db.tax;
  const events: TrajectoryEvent[] = [];
  const ev = (year: number, who: TrajectoryEvent['who'], kind: string, text: string) => events.push({ year, who, kind, text });
  const node = (id: string) => ix.node.get(id) ?? ix.node.get('nonLegal')!;
  const startYear = a.sim.startYear;
  const endYear = L.birthYear + a.sim.endAge;

  // ------------------------------------------------ law school decisions ------------------------------------------------
  let attended = L.attendLaw && !opt.noLaw;
  let schoolId = L.school;
  const bestLsat = Math.max(L.lsat, L.lsatRetake || 0);
  if (attended && L.admission === 'model') {
    const s = ix.school.get(schoolId);
    const pa = s ? admitProb(s, bestLsat, L.gpa) : 0;
    if (!(det ? pa >= 0.5 : rSchool.u() < pa)) {
      const fb = L.fallback !== 'none' ? ix.school.get(L.fallback) : undefined;
      const pf = fb ? admitProb(fb, bestLsat, L.gpa) : 0;
      if (fb && (det ? pf >= 0.5 : rSchool.u() < pf)) { schoolId = fb.id; ev(startYear, 'luke', 'school', `Not admitted to first choice; attends ${fb.short}`); }
      else { attended = false; ev(startYear, 'luke', 'school', 'Not admitted: no law school this cycle (counterfactual career)'); }
    }
  } else rSchool.u();
  const school = ix.school.get(schoolId) ?? ix.db.schools[0];
  const resident = L.residentCA;
  const tuition0 = resident ? school.tuitionResident : school.tuitionNonresident;
  const enroll = L.enrollYear;
  const gradYear = enroll + 3;
  let techEdge = false;
  if (attended && school.techEdge) techEdge = L.techEdge === 'yes' || (L.techEdge === 'model' && (det ? L.pTechEdge >= 0.5 : rSchool.u() < L.pTechEdge));
  else rSchool.u();
  const grantBase = L.scholarshipOverride ?? expectedGrant(school, bestLsat, L.gpa, resident);
  const grant = clamp(grantBase * (1 + L.scholarshipUncertainty * rSchool.n()), 0, tuition0);
  const parentSupport = det ? (F.parentTuitionLow + F.parentTuitionHigh) / 2 : F.parentTuitionLow + rSchool.u() * (F.parentTuitionHigh - F.parentTuitionLow);
  const p1L = sigmoid(logit(clamp(L.rank1L / 100, 0.005, 0.995)) + L.rankSpread * rSchool.n());
  const pGrad = sigmoid(logit(clamp(p1L + L.rankDrift / 100, 0.005, 0.995)) + L.rankChangeSd * rSchool.n());
  const keepsGrant = !school.conditional || p1L * 100 >= school.conditionalRank;
  if (attended && school.conditional && !keepsGrant && grant > 0) ev(enroll + 1, 'luke', 'scholarship', `1L rank ${Math.round(p1L * 100)}th pct below the retention line: scholarship reduced`);

  // bar exam attempts
  let barFirst = false, barAttempts = 0, barPassed = false;
  if (attended) {
    const pb = L.barOverride ?? barPassProb(school, pGrad, L.barAdjust);
    for (let k = 0; k < 3 && !barPassed; k++) {
      barAttempts++;
      const p = k === 0 ? pb : clamp(pb * 0.55, 0.05, 0.7);
      if (det ? p >= 0.5 : rSchool.u() < p) barPassed = true;
    }
    barFirst = barPassed && barAttempts === 1;
  }

  // ------------------------------------------------ macro path ------------------------------------------------
  const nYears = endYear - startYear + 1;
  const rec: boolean[] = [], infl: number[] = [], eqR: number[] = [], bdR: number[] = [], homeShock: number[] = [];
  const enterP = clamp((M.pRecession * (1 - M.pStay)) / Math.max(0.01, 1 - M.pRecession), 0, 1);
  let inRec = false;
  for (let i = 0; i < nYears; i++) {
    inRec = det ? false : rMacro.u() < (inRec ? M.pStay : enterP);
    rec.push(inRec);
    const coup = M.coupling;
    infl.push(I.inflation + I.inflationVol * rMacro.n() - (inRec ? 0.008 * coup : 0));
    eqR.push(I.eqReturn - M.pRecession * M.recessionEquity * coup + I.eqVol * rMacro.n() + (inRec ? M.recessionEquity * coup : 0));
    bdR.push(I.bondReturn + I.bondVol * rMacro.n() + (inRec ? 0.01 : 0));
    homeShock.push(HS.appreciationSd * rMacro.n() * 0.8 + (inRec ? M.recessionHome * coup : 0) - M.pRecession * M.recessionHome * coup);
  }
  const recAt = (y: number) => rec[clamp(y - startYear, 0, nYears - 1)];

  // ------------------------------------------------ family path ------------------------------------------------
  const kidYears: number[] = [];
  for (let k = 0; k < F.kids; k++) {
    const planned = F.kid1Year + k * F.kidSpacing;
    if (F.kidsUncertain && !det) {
      if (rFam.u() > 0.85) continue;
      kidYears.push(planned + Math.round(rFam.n() * 1.1));
    } else { rFam.u(); kidYears.push(planned); }
  }
  kidYears.sort((x, y) => x - y);
  const married = (y: number) => y >= F.marriageYear;

  // ------------------------------------------------ career machinery ------------------------------------------------
  const persistentFactor = (r: RNG) => Math.exp(C.compSd * r.n() - (C.compSd * C.compSd) / 2);
  const targetFit = (n: CareerNode) => {
    let f = 2;
    for (const [k, tags] of Object.entries(TARGET_TAGS)) if (n.tags.some((t) => tags.includes(t))) f += 3 * (L.targets as any)[k];
    return clamp(f, 0, 10);
  };
  const targetWeight = (n: CareerNode) => {
    let w = 1;
    for (const [k, tags] of Object.entries(TARGET_TAGS)) if (n.tags.some((t) => tags.includes(t))) w *= 1 + 0.6 * ((L.targets as any)[k] - 1) + 0.15;
    return w;
  };
  const strategyMult = (from: CareerNode, to: CareerNode) => {
    switch (L.strategy) {
      case 'stayBiglaw': return from.family === 'lawfirm' ? (to.family === 'lawfirm' && to.comp[0] >= from.comp[0] ? 2 : 0.3) : 1;
      case 'publicService': return ['gov', 'pi', 'clerk'].includes(to.family) || to.pslf ? 3 : 0.6;
      case 'inhouseDirect': return to.family === 'inhouse' || to.family === 'compliance' ? 2.5 : 0.7;
      case 'policy': return to.family === 'policy' || to.tags.includes('govaffairs') ? 3.5 : 0.7;
      default: return 1;
    }
  };
  const oppAt = (loc: Location, n: CareerNode) => {
    let o = loc.opp[n.family] ?? 1;
    if (n.requiresJD && loc.state !== 'CA') o *= 0.6; // second bar admission needed
    return o;
  };
  const payFor = (p: Person, loc: Location, wageIdx: number) => {
    const n = p.node;
    if (!p.started) return 0;
    const t = p.tenure;
    const base = t < n.comp.length ? n.comp[t] : n.comp[n.comp.length - 1] * Math.pow(1 + n.realGrowthAfter, t - n.comp.length + 1);
    let geo = loc.wageMult;
    if (n.market === 'national') geo = loc.biglawMult;
    else if (n.market === 'federal') geo = (1 + loc.fedLocality) / 1.4634;
    else if (n.market === 'state') geo = loc.state === 'CA' ? 1 : loc.stateGovMult;
    return base * geo * p.factor * Math.exp(p.drift) * wageIdx;
  };
  const destWeights = (p: Person, loc: Location, ignoreMin: boolean, excludeHighHours = false) => {
    const out: { n: CareerNode; w: number; tr: CareerNode['transitions'][number] }[] = [];
    for (const tr of p.node.transitions) {
      if (!ignoreMin && tr.minTenure != null && p.tenure < tr.minTenure) continue;
      if (tr.maxTenure != null && p.tenure > tr.maxTenure) continue;
      const to = ix.node.get(tr.to);
      if (!to) continue;
      if (excludeHighHours && to.hours > 55) continue;
      if (p.who === 'luke' && to.requiresJD && !barPassed) continue;
      let w = tr.hazard * C.transitionMult * oppAt(loc, to);
      if (p.who === 'luke') w *= targetWeight(to) * strategyMult(p.node, to);
      else { const pm = EVELYN_PATHS[E.path]?.family[to.family]; if (pm != null) w *= pm; }
      out.push({ n: to, w, tr });
    }
    return out;
  };
  const enter = (p: Person, n: CareerNode, tenure: number, r: RNG, year: number, why: string, compMult = 1) => {
    if (p.node && p.node.id !== n.id) p.lastNode = p.node;
    // pension segment bookkeeping
    const cur = p.pensions[p.pensions.length - 1];
    if (n.pension !== 'none' && (!cur || cur.type !== n.pension || cur.endYear !== year - 1)) p.pensions.push({ type: n.pension, years: 0, pays: [], endYear: year - 1, startAge: 0 });
    p.node = n; p.tenure = Math.max(0, tenure); p.factor = persistentFactor(r) * compMult; p.drift = 0; p.started = true;
    p.history.push(n.id);
    if (why) ev(year, p.who, 'job', `${why}: ${n.label}`);
  };
  // Re-entry after an unemployment / short-term spell: a fresh draw from the first-outcome model with
  // the most selective routes removed (Luke), or Evelyn's prior family.
  const reentry = (p: Person, r: RNG, loc: Location): CareerNode => {
    if (p.who === 'luke') {
      if (!attended) return node(L.noLawStartNode);
      const pr = firstJobProbs(ix, a, school.id, p1L * 0.8, pGrad * 0.8, { techEdge, recession: false });
      const cats = FIRST_CATS.filter((c) => !['firm501', 'fedClerk', 'unemployed', 'gradDegree', 'stateClerk'].includes(c));
      const cat = r.pick(cats, cats.map((c) => pr[c]));
      return pickNodeInCat(cat, r, loc);
    }
    const prev = p.lastNode && p.lastNode.family !== 'e-out' ? p.lastNode : node('eCityAnalyst');
    const same = ix.db.evelynNodes.filter((n) => n.family === prev.family && n.comp[0] <= prev.comp[0] * 1.05 && n.maxTenure == null);
    return same.length ? r.pick(same, same.map((n) => oppAt(loc, n))) : prev;
  };
  const pickNodeInCat = (cat: FirstCat, r: RNG, loc: Location): CareerNode => {
    const split = ix.db.catSplits[cat] ?? { nonLegal: 1 };
    const ids = Object.keys(split).filter((id) => ix.node.has(id) && (barPassed || !node(id).requiresJD));
    if (!ids.length) return node(barPassed ? 'smallFirm' : 'nonLegal');
    const w = ids.map((id) => {
      const n = node(id);
      let x = split[id] * oppAt(loc, n) * targetWeight(n);
      if (techEdge && n.tags.some((t) => t === 'tech' || t === 'privacy' || t === 'ai')) x *= 1.5 * a.access.techEdgeEffect + (1 - a.access.techEdgeEffect);
      if (L.strategy === 'policy' && (n.family === 'policy' || n.tags.includes('govaffairs'))) x *= 3;
      if (L.strategy === 'publicService' && n.pslf) x *= 2;
      if (L.strategy === 'inhouseDirect' && (n.family === 'inhouse' || n.family === 'compliance')) x *= 2;
      return x;
    });
    return r.pick(ids.map(node), w);
  };

  const mkPerson = (who: 'luke' | 'evelyn', n: CareerNode, tenure: number, started: boolean): Person => ({
    who, node: n, tenure, factor: 1, drift: 0, started, history: [], pensions: [], ssEarningsReal: [], retired: false, lastNode: n, layoffs: 0,
  });

  // ---- Luke's starting point ----
  const luke = mkPerson('luke', node(attended ? 'unemployed' : L.noLawStartNode), 0, false);
  let firstCat: FirstCat | 'none' = 'none';
  let firstNode = '';
  let workStartYear = attended ? gradYear : startYear;
  let workStartFrac = attended ? 0.3 : 0.75; // fall start after the July bar / mid-2027 start of the no-JD job
  let summerCat: FirstCat | null = null;
  if (attended) {
    const pr = firstJobProbs(ix, a, school.id, p1L, pGrad, { techEdge, recession: recAt(enroll + 1) });
    let cats = [...FIRST_CATS];
    let w = cats.map((c) => pr[c]);
    firstCat = rLuke.pick(cats, w);
    summerCat = firstCat;
    let first: CareerNode = L.firstJobOverride ? node(L.firstJobOverride) : pickNodeInCat(firstCat as FirstCat, rLuke, ix.loc.get(locAt(a, gradYear))!);
    if (!barPassed) {
      if (first.requiresJD) { first = node(rLuke.u() < 0.5 ? 'compliance' : 'nonLegal'); ev(gradYear, 'luke', 'bar', 'Failed the bar three times: JD-advantage / non-legal work'); }
    } else if (barAttempts > 1) {
      ev(gradYear, 'luke', 'bar', `Passed the bar on attempt ${barAttempts}: legal start delayed`);
      if (first.requiresJD) { workStartYear = gradYear + 1; workStartFrac = barAttempts === 2 ? 0.6 : 0.1; if (barAttempts === 3) workStartYear = gradYear + 1; if (first.family === 'lawfirm' && first.market === 'national' && rLuke.u() < 0.35) first = pickNodeInCat('firm26', rLuke, ix.loc.get(locAt(a, gradYear))!); }
    } else ev(gradYear, 'luke', 'bar', 'Passed the July bar on the first attempt');
    luke.node = first; luke.lastNode = first;
    firstNode = first.id;
  } else firstNode = L.noLawStartNode;

  // ---- Evelyn ----
  const evelyn = mkPerson('evelyn', node(E.startNode), E.startTenure, true);
  evelyn.factor = E.startPay / (node(E.startNode).comp[Math.min(E.startTenure, node(E.startNode).comp.length - 1)] || E.startPay);
  evelyn.history.push(E.startNode);
  if (node(E.startNode).pension !== 'none') evelyn.pensions.push({ type: node(E.startNode).pension, years: 0, pays: [], endYear: startYear - 1, startAge: 0 });

  // ------------------------------------------------ household state ------------------------------------------------
  let cpi = Math.pow(1 + I.inflation, startYear - 2026);
  let wageIdx = Math.pow(1 + I.inflation + I.realWageGrowth, startYear - 2026);
  let cash = H.startCash, taxable = H.startTaxable, retirement = H.startRetirement, roth = 0, shortfall = H.otherDebt;
  const loans: LoanState = newLoans(LN.privateRate);
  let pslfWorks = det ? true : rHouse.u() > LN.pslfRisk;
  let ownLoc: string | null = null, homeValue = 0, mortgage = 0, mortRate = 0, mortPay = 0, propTaxBase = 0, purchaseYear = 0;
  let homeYear: number | null = null, homeLocS: string | null = null, homePriceReal = 0, qualifyYear: number | null = null, comfortableYear: number | null = null;
  const priceIdx: Record<string, number> = {};
  let prevLoc = locAt(a, startYear);
  let recentSpendReal: number[] = [];
  let fiAge: number | null = null;
  let minLiquidReal = Infinity;
  let maxLukePayReal = 0, lukeEarnReal = 0, evEarnReal = 0, peakHH = 0, hh40 = 0;
  let hoursAcc = 0, hoursN = 0, missionAcc = 0, missionN = 0, wlAcc = 0, wlN = 0;
  const snap: Record<number, string> = {};
  const nwAt: Record<number, number> = {};
  let liquid45 = 0;
  let pslfForgiven = 0, loanPaidReal = 0;
  const rows: YearRow[] = [];
  const ssLuke: number[] = [], ssEv: number[] = [];
  let lukeSSBenefit = 0, evSSBenefit = 0;
  const penNom = { luke: 0, evelyn: 0 }, penYear = { luke: 0, evelyn: 0 }, penCola = { luke: 0, evelyn: 0 };
  let borrowedTotal = 0, debtAtGrad = 0;
  let annualFedLeft = 0;

  for (let y = startYear; y <= endYear; y++) {
    const i = y - startYear;
    const rc = rec[i];
    if (i > 0) { cpi *= 1 + infl[i]; wageIdx *= 1 + infl[i] + I.realWageGrowth; }
    const scale = Math.pow(1 + a.tax.indexing, y - 2026);
    const locId = locAt(a, y);
    const loc = ix.loc.get(locId) ?? ix.db.locations[0];
    for (const l of ix.db.locations) priceIdx[l.id] = (priceIdx[l.id] ?? Math.pow(1 + l.hpi, startYear - 2026)) * (i > 0 ? 1 + (HS.appreciation ?? l.hpi) + homeShock[i] : 1);
    const lukeAge = y - L.birthYear, evAge = y - E.birthYear;
    const inSchool = attended && y >= enroll && y <= gradYear;
    const moved = locId !== prevLoc;

    // ---------- relocation ----------
    let moveLossL = 0, moveLossE = 0;
    if (moved) {
      ev(y, 'household', 'move', `Move to ${loc.label}`);
      for (const p of [luke, evelyn]) {
        if (!p.started || p.retired) continue;
        const r = p.who === 'luke' ? rLuke : rEv;
        const mustChange = p.node.market === 'local' || p.node.family === 'gov' || p.node.family === 'e-gov' || (p.node.market === 'state' && loc.state !== ix.loc.get(prevLoc)?.state) || r.u() < 0.5;
        if (mustChange) {
          const pool = (p.who === 'luke' ? ix.db.lukeNodes : ix.db.evelynNodes).filter((n) => n.family === p.node.family && n.maxTenure == null && (p.who === 'evelyn' || barPassed || !n.requiresJD || !attended));
          const cand = pool.length ? pool : [p.node];
          const next = r.pick(cand, cand.map((n) => oppAt(loc, n) * Math.exp(-Math.abs(n.comp[0] - p.node.comp[0]) / Math.max(1, p.node.comp[0]))));
          enter(p, next, Math.max(0, p.tenure - 2), r, y, 'Relocation job change');
          if (p.who === 'luke') moveLossL = 0.25 + (next.requiresJD && loc.state !== 'CA' ? 0.3 : 0); else moveLossE = 0.25;
        }
      }
      // sell the home if leaving its location
      if (ownLoc && ownLoc !== locId) {
        const proceeds = homeValue * (1 - HS.sellPct) - mortgage;
        cash += proceeds; ev(y, 'household', 'home', `Sold home (${Math.round(proceeds / 1000)}k net proceeds)`);
        ownLoc = null; homeValue = 0; mortgage = 0; mortPay = 0;
      }
    }
    prevLoc = locId;

    // ---------- careers ----------
    // Luke starts working
    if (!luke.started && y === workStartYear) {
      enter(luke, luke.node, 0, rLuke, y, attended ? 'First job' : 'Career (no law school)');
      if (!attended) luke.factor = L.noLawStartPay / (luke.node.comp[0] || L.noLawStartPay);
    }
    const manualL = L.manualPath?.find((s) => s.year === y);
    const manualE = E.manualPath?.find((s) => s.year === y);
    const kidsThisYear = kidYears.filter((k) => k === y).length;
    for (const p of [luke, evelyn]) {
      const r = p.who === 'luke' ? rLuke : rEv;
      const age = p.who === 'luke' ? lukeAge : evAge;
      const retAge = p.who === 'luke' ? L.retireAge : E.retireAge;
      if (p.retired || !p.started) continue;
      if (age >= retAge) { p.retired = true; ev(y, p.who, 'retire', `Retires at ${age}`); continue; }
      const manual = p.who === 'luke' ? manualL : manualE;
      const manualMode = p.who === 'luke' ? !!L.manualPath : !!E.manualPath;
      if (manual) { if (manual.node !== p.node.id) enter(p, node(manual.node), 0, r, y, 'Planned move'); continue; }
      if (y === workStartYear && p.who === 'luke') continue;
      // Evelyn's scheduled path switches
      if (p.who === 'evelyn' && !manualMode) {
        if (E.path === 'phd' && y === E.phdStartYear && p.node.family !== 'e-academic') { enter(p, node('ePhD'), 0, r, y, 'Starts PhD'); continue; }
        if (E.path === 'teaching' && y === E.teachStartYear && p.node.family !== 'e-teach') { enter(p, node('eTeacherCred'), 0, r, y, 'Teaching credential'); continue; }
      }
      p.tenure++;
      p.drift += C.raiseSd * r.n();
      if (manualMode) continue;
      // forced exit at max tenure
      if (p.node.maxTenure != null && p.tenure >= p.node.maxTenure) {
        const d = destWeights(p, loc, true);
        const next = d.length ? r.pick(d.map((x) => x.n), d.map((x) => x.w)) : reentry(p, r, loc);
        const tr = d.find((x) => x.n.id === next.id)?.tr;
        enter(p, next, tr?.startTenure ?? 0, r, y, p.node.family === 'transition' || p.node.family === 'e-out' ? 'Lands' : 'Next role', tr?.comp ?? 1);
        continue;
      }
      // layoff
      const lp = p.node.layoff * C.layoffMult * (rc ? p.node.recessionSens * M.coupling + (1 - M.coupling) : 1);
      if (r.u() < lp) {
        p.layoffs++;
        const months = det ? 5 : 2 + r.u() * 8;
        const d = destWeights(p, loc, true).filter((x) => x.n.comp[0] <= p.node.comp[Math.min(p.tenure, p.node.comp.length - 1)] * 1.15);
        const stay: { n: CareerNode; w: number; tr: CareerNode['transitions'][number] } = { n: p.node, w: 0.25, tr: { to: p.node.id, hazard: 0 } };
        const opts = [stay, ...d];
        const next = r.pick(opts.map((x) => x.n), opts.map((x) => x.w));
        const tenureKeep = next.id === p.node.id ? Math.max(0, p.tenure - 1) : (opts.find((x) => x.n.id === next.id)?.tr.startTenure ?? 0);
        enter(p, next, tenureKeep, r, y, `Laid off${rc ? ' (recession)' : ''}; after ~${Math.round(months)} months`, 0.95);
        if (p.who === 'luke') moveLossL = Math.max(moveLossL, months / 12); else moveLossE = Math.max(moveLossE, months / 12);
        continue;
      }
      // burnout
      if (p.node.hours > 55 && p.node.burnout > 0 && r.u() < p.node.burnout * C.burnoutMult) {
        const d = destWeights(p, loc, true, true);
        if (d.length) { const next = r.pick(d.map((x) => x.n), d.map((x) => x.w)); const tr = d.find((x) => x.n.id === next.id)!.tr; enter(p, next, tr.startTenure ?? 0, r, y, 'Burnout exit', tr.comp ?? 1); continue; }
      }
      // strategy-driven BigLaw exit
      if (p.who === 'luke' && L.strategy === 'biglawExit' && p.node.family === 'lawfirm' && p.node.market === 'national' && p.tenure >= L.biglawExitYear && r.u() < 0.7) {
        enter(p, node(L.exitTarget), 0, r, y, 'Planned BigLaw exit'); continue;
      }
      // leave law entirely
      if (p.who === 'luke' && LEGAL_FAMILIES.has(p.node.family) && r.u() < C.leaveLawHazard) { enter(p, node('nonLegal'), 2, r, y, 'Leaves law'); continue; }
      // voluntary transitions
      const d = destWeights(p, loc, false);
      const tot = d.reduce((s, x) => s + x.w, 0);
      if (tot > 0 && r.u() < 1 - Math.exp(-tot)) {
        const next = r.pick(d.map((x) => x.n), d.map((x) => x.w));
        const tr = d.find((x) => x.n.id === next.id)!.tr;
        enter(p, next, tr.startTenure ?? 0, r, y, 'Moves', tr.comp ?? 1);
      }
    }

    // ---------- earnings ----------
    let lukeBase = 0, lukeBonus = 0, lukeEq = 0;
    if (luke.started && !luke.retired) {
      lukeBase = payFor(luke, loc, wageIdx);
      const n = luke.node;
      lukeBonus = lukeBase * n.bonusPct * (rc ? 0.55 : 1) * Math.max(0, 1 + 0.3 * rLuke.n());
      lukeEq = n.equityPct > 0 ? lukeBase * n.equityPct * C.equityMult * Math.exp(n.equitySd * clamp(rLuke.n(), -3, 3) - (n.equitySd * n.equitySd) / 2) * (rc ? 0.6 : 1) : 0;
    }
    let lukeGross = lukeBase + lukeBonus + lukeEq;
    if (y === workStartYear) lukeGross *= workStartFrac;
    lukeGross *= 1 - clamp(moveLossL, 0, 0.9);
    // pre-graduation earnings
    if (attended && !luke.started) {
      if (y < enroll) lukeGross = 0;
      else if (y === enroll) lukeGross = L.interimIncome;
      else if (y === enroll + 1) lukeGross = (L.schoolYearIncome + 7000) * wageIdx; // 1L summer + part-time
      else if (y === enroll + 2) {
        const summer = summerCat === 'firm501' ? 46000 : summerCat === 'firm101' ? 40000 : summerCat === 'firm26' ? 24000 : summerCat === 'business' ? 22000 : 9000;
        lukeGross = (summer + L.schoolYearIncome) * wageIdx;
      } else if (y < workStartYear) lukeGross = L.schoolYearIncome * 0.5 * wageIdx;
    }
    if (attended && y === gradYear && luke.started && y === workStartYear) lukeGross += L.schoolYearIncome * 0.25 * wageIdx;
    if (!attended && !luke.started) lukeGross = 0;
    if (!attended && y === startYear && luke.started) lukeGross += L.interimIncome * 0.25;

    let evGross = 0;
    if (evelyn.started && !evelyn.retired) {
      const n = evelyn.node;
      const base = payFor(evelyn, loc, wageIdx);
      evGross = base * (1 + n.bonusPct * (rc ? 0.6 : 1)) + (n.equityPct > 0 ? base * n.equityPct * C.equityMult * Math.exp(n.equitySd * clamp(rEv.n(), -3, 3) - (n.equitySd * n.equitySd) / 2) : 0);
      evGross *= 1 - clamp(moveLossE, 0, 0.9);
      if (E.partTimeAfterKids && kidYears.length && y > kidYears[0] && y <= kidYears[0] + E.partTimeYears) evGross *= E.partTimeFraction;
    }
    // parental leave
    if (kidsThisYear > 0) {
      for (let k = 0; k < kidsThisYear; k++) {
        evGross *= 1 - (E.leaveMonths / 12) * (1 - E.leaveReplacement);
        const lr = ['lawfirm', 'inhouse'].includes(luke.node.family) ? 0.95 : 0.65;
        lukeGross *= 1 - (L.leaveMonths / 12) * (1 - lr);
      }
      ev(y, 'household', 'kid', 'Child born');
    }

    // ---------- retirement income ----------
    let pensionIncome = 0, ssIncome = 0;
    for (const p of [luke, evelyn]) {
      const age = p.who === 'luke' ? lukeAge : evAge;
      const cov = p.who === 'luke' ? luke.node.ssCovered : evelyn.node.ssCovered && (E.ssCovered || !['calpers', 'county'].includes(evelyn.node.pension));
      const g = p.who === 'luke' ? lukeGross : evGross;
      if (!p.retired && g > 0) (p.who === 'luke' ? ssLuke : ssEv).push(cov ? Math.min(g, tax.fica.ssWageBase * Math.pow(1.035, y - 2026)) / wageIdx : 0);
      if (p.retired && age === (p.who === 'luke' ? L.retireAge : E.retireAge)) {
        let pen = 0, cola = 0;
        for (const s of p.pensions) { const b = pensionBenefit(s, age); pen += b; cola += b * PENSION_COLA[s.type]; }
        penNom[p.who] = pen; penYear[p.who] = y; penCola[p.who] = pen > 0 ? cola / pen : 0;
        if (pen > 0) ev(y, p.who, 'pension', `Pension begins: $${Math.round(pen / 1000)}k/yr (nominal)`);
      }
      if (p.retired && penNom[p.who] > 0) pensionIncome += penNom[p.who] * Math.pow(1 + penCola[p.who], y - penYear[p.who]);
      if (age >= 67) {
        if (p.who === 'luke' && !lukeSSBenefit) lukeSSBenefit = socialSecurityPIA(ssLuke, tax.limits.ssBend1, tax.limits.ssBend2);
        if (p.who === 'evelyn' && !evSSBenefit) evSSBenefit = socialSecurityPIA(ssEv, tax.limits.ssBend1, tax.limits.ssBend2);
        ssIncome += (p.who === 'luke' ? lukeSSBenefit : evSSBenefit) * cpi;
      }
    }
    // spousal benefit floor (50% of the higher PIA)
    if (lukeAge >= 67 && evAge >= 67) { const hi = Math.max(lukeSSBenefit, evSSBenefit), lo = Math.min(lukeSSBenefit, evSSBenefit); if (lo < hi * 0.5) ssIncome += (hi * 0.5 - lo) * cpi; }

    // ---------- pre-tax contributions ----------
    const pre: [number, number] = [0, 0];
    const preDC: [number, number] = [0, 0];
    let employerDC = 0;
    for (const [k, p, g] of [[0, luke, lukeGross], [1, evelyn, evGross]] as [number, Person, number][]) {
      if (!p.started || p.retired || g <= 0 || (k === 0 && inSchool && !luke.started)) continue;
      const n = p.node;
      const ageP = k === 0 ? lukeAge : evAge;
      const lim = tax.limits.k401 * scale + (ageP >= 50 ? tax.limits.catch50 * scale : 0);
      const pct = k === 0 ? L.k401Pct : E.k457Pct;
      const dc = Math.min(g * pct, lim);
      const capPay = n.pension === 'calpers' || n.pension === 'county' ? Math.min(g, tax.limits.calpersPepraCap * scale) : g;
      const pen = capPay * PENSION_EE_RATE[n.pension];
      pre[k] = dc + pen; preDC[k] = dc;
      employerDC += Math.min(g, tax.limits.matchComp * scale) * n.match;
      // pension accrual
      if (n.pension !== 'none') {
        let seg = p.pensions[p.pensions.length - 1];
        if (!seg || seg.type !== n.pension) { seg = { type: n.pension, years: 0, pays: [], endYear: y, startAge: ageP }; p.pensions.push(seg); }
        seg.years += 1; seg.pays.push(capPay); seg.endYear = y;
      }
    }

    // ---------- kids / childcare ----------
    let childcare = 0, kidsCost = 0, kidsUnder17 = 0, kidsHome = 0;
    for (const ky of kidYears) {
      const age = y - ky;
      if (age < 0 || age > 21) continue;
      if (age <= 17) { kidsUnder17 += age < 17 ? 1 : 0; kidsHome++; kidsCost += (F.kidCost + F.college529) * cpi; }
      if (age <= 4) childcare += (F.childcareOverride ?? loc.childcareInfant * (age === 0 ? 0.6 : age === 4 ? 0.85 : 1)) * (1 - F.grandparentCare) * cpi;
      else if (age <= 12) childcare += 7000 * cpi * (1 - F.grandparentCare * 0.5);
      if (F.privateSchool && age >= 5 && age <= 17) kidsCost += F.privateTuition * cpi;
      if (age >= 18 && age <= 21) kidsCost += 12000 * cpi; // college costs beyond 529 savings (illustrative)
    }

    // ---------- housing ----------
    let housing = 0, mortInterest = 0, propTax = 0;
    const rentBase = kidsHome >= 2 ? loc.rent2br * 1.3 : kidsHome === 1 || married(y) ? loc.rent2br : loc.rent1br;
    const rentNominal = (attended && inSchool && H.rentDuringSchool != null ? H.rentDuringSchool : rentBase) * 12 * wageIdx;
    if (ownLoc) {
      homeValue *= 1 + (HS.appreciation ?? loc.hpi) + homeShock[i];
      mortInterest = mortgage * mortRate;
      const princ = Math.min(mortgage, Math.max(0, mortPay - mortInterest));
      mortgage -= princ;
      propTax = propTaxBase * Math.pow(1.02, y - purchaseYear);
      housing = (mortgage > 0 || princ > 0 ? mortPay : 0) + propTax + homeValue * (loc.insurancePct + HS.maintPct) + (HS.target === 'condo' ? 6000 * cpi : 0);
    } else {
      housing = rentNominal * (y === startYear ? 0.5 : 1) + 400 * cpi; // renters insurance + utilities premium
    }

    // ---------- tuition & loans ----------
    let tuitionPaid = 0, loanPay = 0;
    const ayIdx = y - enroll; // academic-year index whose fall falls in year y
    if (attended) {
      for (const ay of [ayIdx - 1, ayIdx]) {
        if (ay < 0 || ay > 2) continue;
        const half = 0.5;
        const t = tuition0 * Math.pow(1 + school.tuitionGrowth, enroll + ay - 2026) * half;
        const g = (ay === 0 || keepsGrant ? grant : grant * L.scholarshipRetention) * half;
        const par = parentSupport * half * cpi;
        tuitionPaid += Math.max(0, t - g - par) + 1200 * half * cpi; // fees, books
      }
      if (y === enroll) annualFedLeft = LN.fedAnnualCap;
      if (y === enroll + 1 || y === enroll + 2) annualFedLeft = LN.fedAnnualCap;
    }
    if (loans.inRepay || (attended && y > gradYear)) {
      if (!loans.inRepay && loanBalance(loans) > 0) { accrue(loans, 0.5); startRepay(loans); ev(y, 'luke', 'loan', `Loan repayment begins (${Math.round(loanBalance(loans) / 1000)}k)`); }
      if (LN.plan === 'refinance' && y === LN.refiYear && !loans.refinanced && loans.fed > 0) { refinance(loans, LN.refiRate); ev(y, 'luke', 'loan', 'Refinanced federal loans privately'); }
      const qual = luke.node.pslf && !luke.retired;
      const res = payYear(loans, LN.plan === 'refinance' || LN.plan === 'aggressive' ? 'standard' : LN.plan, Math.max(0, lukeGross + (married(y) ? evGross : 0) - pre[0] - (married(y) ? pre[1] : 0)), kidsHome + (married(y) ? 1 : 0), qual, 0, pslfWorks, y);
      loanPay = res.paid;
      if (res.forgiven > 0) { pslfForgiven += res.forgiven; ev(y, 'luke', 'loan', `${Math.round(res.forgiven / 1000)}k forgiven${LN.plan === 'pslf' ? ' (PSLF)' : ''}`); }
      if (LN.plan === 'pslf' && !pslfWorks && loans.pslfYears === 10 && res.forgiven === 0 && luke.node.pslf) ev(y, 'luke', 'loan', 'PSLF not granted (policy risk draw)');
    } else if (attended && y >= enroll) accrue(loans, y === enroll ? 0.4 : 1);

    // ---------- taxes ----------
    const loanTaxable = loans.forgivenTax > 0 ? (() => { const v = loans.forgivenTax; loans.forgivenTax = 0; return v; })() : 0;
    const retireIncome = pensionIncome + ssIncome * 0.85;
    let withdrawal = 0;
    const doTax = (extraOrdinary: number) => {
      const base = { year: y, ficaExempt: [!luke.node.ssCovered, !(evelyn.node.ssCovered && (E.ssCovered || !['calpers', 'county'].includes(evelyn.node.pension)))] as [boolean, boolean], mortgageInterest: mortInterest, mortgageBalance: mortgage, propertyTax: propTax, loc };
      if (married(y)) return computeTax(tax, { ...base, married: true, wages: [lukeGross, evGross], pretax: pre, otherOrdinary: retireIncome + extraOrdinary + loanTaxable, kidsUnder17 }, a.tax.indexing);
      const t1 = computeTax(tax, { ...base, married: false, wages: [lukeGross, 0], pretax: [pre[0], 0], otherOrdinary: loanTaxable, kidsUnder17, mortgageInterest: mortInterest / 2, propertyTax: propTax / 2 }, a.tax.indexing);
      const t2 = computeTax(tax, { ...base, married: false, wages: [0, evGross], pretax: [0, pre[1]], ficaExempt: [false, base.ficaExempt[1]], otherOrdinary: retireIncome + extraOrdinary, kidsUnder17: 0, mortgageInterest: mortInterest / 2, propertyTax: propTax / 2 }, a.tax.indexing);
      return { fed: t1.fed + t2.fed, state: t1.state + t2.state, local: t1.local + t2.local, fica: t1.fica + t2.fica, total: t1.total + t2.total, marginal: Math.max(t1.marginal, t2.marginal), agi: t1.agi + t2.agi, effective: 0 };
    };
    let tx = doTax(0);

    // ---------- spending ----------
    const gross = lukeGross + evGross + pensionIncome + ssIncome;
    const bothRetired = luke.retired && evelyn.retired;
    let net = gross - tx.total - pre[0] - pre[1];
    const realNet = net / cpi;
    const lifestyle = clamp(1 + H.lifestyleElasticity * (realNet / 100000 - 1), 0.8, 3.5);
    let core = (H.livingBase * loc.colIndex * lifestyle + H.healthcare * (lukeAge >= 65 ? 1.6 : 1) + H.vacation * Math.min(lifestyle, 2) + loc.transport) * cpi;
    let discretionary = Math.max(0, net) * H.discretionaryPct;
    if (bothRetired && recentSpendReal.length) { core = (recentSpendReal.reduce((s, v) => s + v, 0) / recentSpendReal.length) * H.retireSpendRatio * cpi; discretionary = 0; }
    const car = H.carEvery > 0 && (y - startYear) % H.carEvery === 3 ? H.carPrice * H.cars * cpi : 0;
    let spend = core + discretionary + car + housing + childcare + kidsCost + loanPay + tuitionPaid;
    if (!bothRetired && luke.started) { recentSpendReal.push((core + discretionary) / cpi); if (recentSpendReal.length > 3) recentSpendReal.shift(); }

    // ---------- cash flow ----------
    let flow = net - spend;
    // in law school: cover shortfalls with student loans (federal first, then private)
    if (attended && y >= enroll && y <= gradYear && !luke.started) {
      const floor = Math.max(8000 * cpi, (core / 12) * 3);
      const after = cash + flow;
      if (after < floor) {
        const need = floor - after;
        const b = borrow(loans, need, y === enroll ? LN.fedRate : LN.futureRate, LN.origFee, annualFedLeft, LN.fedAggregateCap);
        annualFedLeft -= b.fed;
        borrowedTotal += b.fed + b.priv;
        flow += need;
      }
    }
    if (attended && y === gradYear) debtAtGrad = loanBalance(loans);
    // retirement drawdown: withdraw from accounts to cover negative flow
    if (flow < 0 && (bothRetired || lukeAge >= 60)) {
      const needW = -flow;
      const fromTaxable = Math.min(taxable, needW); taxable -= fromTaxable;
      let rest = needW - fromTaxable;
      if (rest > 0) {
        const fromRoth = Math.min(roth, rest * 0.3); roth -= fromRoth; rest -= fromRoth;
        if (rest > 0 && retirement > 0) {
          const gross1 = Math.min(retirement, rest / Math.max(0.6, 1 - Math.max(0.12, tx.marginal)));
          retirement -= gross1; withdrawal = gross1;
          const t2 = doTax(withdrawal);
          const extraTax = t2.total - tx.total;
          tx = t2; rest = Math.max(0, rest - (gross1 - extraTax));
        }
      }
      flow = -rest;
    }
    const savings = flow;
    // allocate
    const emergency = ((core + housing + childcare + kidsCost) / 12) * H.emergencyMonths;
    if (flow >= 0) {
      let f = flow;
      const toCash = Math.min(f, Math.max(0, emergency - cash)); cash += toCash; f -= toCash;
      if (shortfall > 0) { const p = Math.min(f, shortfall); shortfall -= p; f -= p; }
      const wantHome = HS.mode !== 'rent' && !ownLoc && luke.started;
      if (f > 0 && loanBalance(loans) > 0 && loans.inRepay && LN.plan !== 'pslf') {
        const share = LN.plan === 'aggressive' ? 0.5 : LN.extraPct;
        const extra = Math.min(loanBalance(loans), f * share);
        if (extra > 0) { const paid = prepay(loans, extra, y); f -= paid; loanPay += paid; }
      }
      if (wantHome && f > 0) { const h = f * 0.75; cash += h; f -= h; }
      if (f > 0 && H.roth && !bothRetired) { const rr = Math.min(f, tax.limits.ira * scale * (married(y) ? 2 : 1)); roth += rr; f -= rr; }
      taxable += f;
    } else {
      let d = -flow;
      const c = Math.min(cash, d); cash -= c; d -= c;
      const t = Math.min(taxable, d); taxable -= t; d -= t;
      if (d > 0 && retirement > 0 && lukeAge < 60) { const g = Math.min(retirement, d / 0.6); retirement -= g; d -= g * 0.6; }
      shortfall += d;
    }
    retirement += preDC[0] + preDC[1] + employerDC;

    // ---------- investment returns ----------
    const yrsToRet = L.retireAge - lukeAge;
    const eqShare = yrsToRet <= 0 ? I.eqShareRetire : yrsToRet >= 15 ? I.eqShare : I.eqShareRetire + (I.eqShare - I.eqShareRetire) * (yrsToRet / 15);
    const pr = eqShare * eqR[i] + (1 - eqShare) * bdR[i];
    retirement *= 1 + pr; roth *= 1 + pr; taxable *= 1 + pr - I.taxDrag; cash *= 1 + I.cashReturn * 0.7;
    shortfall *= 1.1;

    // ---------- home purchase ----------
    if (!ownLoc && HS.mode !== 'rent' && luke.started && y > (attended ? gradYear : startYear) && !bothRetired) {
      const p0 = HS.target === 'house' ? loc.homePrice : HS.target === 'condo' ? loc.condoPrice : HS.customPrice;
      const price = p0 * priceIdx[locId];
      const rate = HS.rate + HS.rateSd * rHouse.n();
      const loanAmt = price * (1 - HS.downPct);
      const pmt = mortgagePayment(loanAmt, rate, HS.term);
      const carry = pmt + price * (loc.propTax + loc.insurancePct + HS.maintPct) + (HS.target === 'condo' ? 6000 * cpi : 0);
      const income = lukeGross + evGross;
      const otherDebt = (loanPay + shortfall * 0.03);
      const gift = F.parentHomeGift * cpi;
      const avail = cash + taxable + gift;
      const needCash = price * (HS.downPct + HS.closingPct);
      const qualifies = income > 0 && (carry + otherDebt) / income <= HS.qualifyDTI && avail >= price * (0.035 + HS.closingPct) + emergency * 0.25;
      const comfortable = income > 0 && carry / income <= HS.frontRatio && (carry + otherDebt) / income <= HS.backRatio && avail - needCash >= ((core + carry + childcare + kidsCost) / 12) * HS.reserveMonths;
      if (qualifies && qualifyYear === null) qualifyYear = y;
      if (comfortable && comfortableYear === null) comfortableYear = y;
      const go = HS.mode === 'buyEarliest' ? comfortable : y >= HS.buyYear && avail >= needCash + emergency * 0.5 && qualifies;
      if (go) {
        let pay = needCash - gift;
        const c = Math.min(cash, pay); cash -= c; pay -= c;
        const t = Math.min(taxable, pay); taxable -= t; pay -= t;
        shortfall += Math.max(0, pay);
        ownLoc = locId; homeValue = price; mortgage = loanAmt; mortRate = rate; mortPay = pmt; propTaxBase = price * loc.propTax; purchaseYear = y;
        if (homeYear === null) { homeYear = y; homeLocS = locId; homePriceReal = price / cpi; }
        ev(y, 'household', 'home', `Buys ${HS.target} in ${loc.label.split(' (')[0]} for $${Math.round(price / 1000)}k at ${(rate * 100).toFixed(2)}%`);
      }
    }

    // ---------- bookkeeping ----------
    const loanBal = loanBalance(loans);
    const liquid = cash + taxable;
    const nw = cash + taxable + retirement + roth + homeValue - mortgage - loanBal - shortfall;
    const realF = 1 / cpi;
    minLiquidReal = Math.min(minLiquidReal, (liquid - shortfall) * realF);
    if (luke.started && !luke.retired) { maxLukePayReal = Math.max(maxLukePayReal, lukeGross * realF); }
    lukeEarnReal += lukeGross * realF; loanPaidReal += loanPay * realF; evEarnReal += evGross * realF;
    peakHH = Math.max(peakHH, (lukeGross + evGross) * realF);
    if (lukeAge === 40) hh40 = (lukeGross + evGross) * realF;
    if (luke.started && y < workStartYear + 10 && !luke.retired) { hoursAcc += luke.node.hours; hoursN++; }
    if (luke.started && !luke.retired) { missionAcc += targetFit(luke.node); missionN++; }
    if (luke.started && !luke.retired && y < workStartYear + 15) { wlAcc += luke.node.workLife; wlN++; }
    if ([5, 10, 20].includes(y - workStartYear)) snap[y - workStartYear] = luke.node.id;
    if ([35, 45, 55, 65].includes(lukeAge)) nwAt[lukeAge] = nw * realF;
    if (lukeAge === 45) liquid45 = liquid * realF;
    const investable = cash + taxable + retirement + roth - emergency;
    if (fiAge === null && luke.started && lukeAge >= 25 && investable * I.swr + pensionIncome >= Math.max(1, core + discretionary + housing + childcare + kidsCost - mortInterest * 0)) fiAge = lukeAge;
    const pensionPV = [...luke.pensions, ...evelyn.pensions].reduce((s, seg) => s + pensionBenefit(seg, 62) * 13 / Math.pow(1.05, Math.max(0, 62 - lukeAge)), 0);
    if (opt.keepRows !== false) rows.push({
      year: y, lukeAge, loc: locId, lukeNode: luke.started ? (luke.retired ? 'retired' : luke.node.id) : inSchool ? 'lawSchool' : 'preLaw', evelynNode: evelyn.retired ? 'retired' : evelyn.node.id,
      lukeGross, evelynGross: evGross, gross, fedTax: tx.fed, stateTax: tx.state + tx.local, fica: tx.fica, taxes: tx.total, pretax: pre[0] + pre[1],
      net: gross - tx.total - pre[0] - pre[1] + withdrawal, housing, childcare, kids: kidsCost, living: core + discretionary + car, loanPay, tuition: tuitionPaid, spend, savings,
      cash, taxable, retirement: retirement + roth, homeValue, mortgage, loans: loanBal, shortfall, nw, liquid, cpi,
      lukeHours: luke.started && !luke.retired ? luke.node.hours : inSchool ? 50 : 0, evelynHours: evelyn.retired ? 0 : evelyn.node.hours,
      pensionPV, ss: ssIncome, pensionIncome, effRate: gross > 0 ? tx.total / gross : 0, margRate: tx.marginal,
    });
  }

  const lastRow = rows[rows.length - 1];
  const has = (pred: (n: CareerNode) => boolean) => luke.history.some((id) => { const n = ix.node.get(id); return !!n && pred(n); });
  const summary: TrajectorySummary = {
    school: attended ? school.id : 'none', attended, techEdge, scholarship: attended ? grant : 0, borrowed: borrowedTotal, debtAtGrad,
    rank1L: p1L * 100, rankGrad: pGrad * 100, barFirst, firstCat, firstNode,
    node5: snap[5] ?? luke.node.id, node10: snap[10] ?? luke.node.id, node20: snap[20] ?? luke.node.id,
    lukeStartPay: (() => { const r = rows.find((x) => x.year === workStartYear + 1); return r ? r.lukeGross / r.cpi : 0; })(),
    lukeEarningsReal: lukeEarnReal, evelynEarningsReal: evEarnReal, peakHHIncomeReal: peakHH, hhIncome40Real: hh40,
    nw35: nwAt[35] ?? 0, nw45: nwAt[45] ?? 0, nw55: nwAt[55] ?? 0, nw65: nwAt[65] ?? 0, liquid45,
    homeYear, homeAge: homeYear ? homeYear - L.birthYear : null, homeLoc: homeLocS, homePriceReal, qualifyYear, comfortableYear,
    debtFreeYear: loans.paidOffYear ?? (borrowedTotal > 0 ? null : (attended ? gradYear : startYear)), fiAge,
    moneyLasts: lastRow ? lastRow.shortfall < 1 && lastRow.nw > 0 : true,
    avgHours10: hoursN ? hoursAcc / hoursN : 0, layoffs: luke.layoffs, pslfForgiven, maxLukePayReal,
    everBiglaw: has((n) => n.tags.includes('biglaw')), everInhouse: has((n) => n.family === 'inhouse'), everGC: has((n) => n.id === 'generalCounsel'),
    everPartner: has((n) => /Partner/.test(n.id) || n.id === 'equityPartner'), everCompliance: has((n) => n.family === 'compliance'),
    everTech: has((n) => n.tags.includes('tech')), everGovt: has((n) => n.family === 'gov'),
    missionScore: missionN ? missionAcc / missionN : 0, wlScore: wlN ? wlAcc / wlN : 0, minLiquidReal: minLiquidReal === Infinity ? 0 : minLiquidReal, loanPaidReal, kidsBorn: kidYears.length,
  };
  return { rows, events, summary };
}

export const lukeNodeAt = (r: TrajectoryResult, year: number) => r.rows.find((x) => x.year === year)?.lukeNode;
