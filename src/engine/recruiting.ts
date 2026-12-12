// School-specific recruiting model.
//
// 1. Category access: P(access c | s) = logistic(a_c + b_c · s_c), where s_c is the candidate's recruiting
//    strength for category c (class-rank z-score at the time that category recruits, plus category-relevant
//    modifiers). Access events across categories share a common "luck" factor (Gaussian copula, ρ = 0.35)
//    so outcomes are correlated rather than independent coin flips.
// 2. Calibration: a_c is solved per school so that a neutral graduating class (rank uniform, typical profile),
//    choosing among accessed categories in a typical preference order, reproduces the school's observed
//    10-month first-job category shares (NALP/ABA). Slopes b_c encode how grade-sensitive each category is.
// 3. Employers: within an accessed category, the number of offers K ~ 1 + Poisson(λ_c·g(s)), and employers are
//    drawn without replacement with weights vol_e · exp(1.4 · s_e), s_e = s_c + employer-fit − selectivity_e.
//    Employer-level probabilities are model-derived and never observed statistics.

import { EMPLOYERS, EMPLOYER_BY_ID, type Employer } from '../data/employers';
import { CATS, SCHOOL_BY_ID, type Cat, type School } from '../data/schools';
import { Rng, clamp, logistic, normCdf, normInv } from './rng';
import type { AIScenario, Scenario } from './types';

export const HIRE_CATS: Cat[] = ['biglaw', 'large', 'mid', 'small', 'business', 'government', 'pi', 'clerk', 'other'];
export const SLOPE: Record<Cat, number> = { biglaw: 1.7, large: 1.1, mid: 0.7, small: 0.35, business: 0.6, government: 0.6, pi: 0.35, clerk: 1.6, other: 0.1, unemployed: 0 };
export const LAMBDA: Record<Cat, number> = { biglaw: 1.3, large: 0.8, mid: 0.6, small: 0.9, business: 0.5, government: 0.6, pi: 0.5, clerk: 0.3, other: 0.3, unemployed: 0 };
export const RHO = 0.35;
export const CAL_ORDER: Cat[] = ['biglaw', 'clerk', 'large', 'business', 'government', 'mid', 'pi', 'small', 'other'];
export const RETURN_OFFER: Partial<Record<Cat, number>> = { biglaw: 0.9, large: 0.85, mid: 0.7, government: 0.45, business: 0.35, pi: 0.3, small: 0.5 };

export const AI_SHIFT: Record<AIScenario, Partial<Record<Cat, number>>> = {
  limited: {},
  boom: { biglaw: 0.1, large: 0.1, mid: 0.05, business: 0.2, government: 0.05 },
  compression: { biglaw: -0.45, large: -0.4, mid: -0.3, small: -0.25, business: -0.25, government: -0.1, clerk: -0.1 },
  transform: { biglaw: -0.3, large: -0.25, mid: -0.2, small: -0.2, business: 0.1, government: 0.15 },
};
export const AI_AREA_BOOST: Record<AIScenario, number> = { limited: 1, boom: 1.3, compression: 1.1, transform: 1.6 };

export const AI_LABEL: Record<AIScenario, { name: string; desc: string }> = {
  limited: { name: 'Limited disruption', desc: 'Gradual adoption, modest productivity gains, limited structural change.' },
  boom: { name: 'Productivity boom', desc: 'Rising productivity and economic activity; new legal work emerges.' },
  compression: { name: 'Hiring compression', desc: 'Less demand for junior professional labor; smaller associate classes; tougher recruiting.' },
  transform: { name: 'Structural transformation', desc: 'Firm models and compensation change; new regulatory and technology roles emerge.' },
};

const baseSchool = (id: string): School => { const s = SCHOOL_BY_ID[id]; return s.parent ? SCHOOL_BY_ID[s.parent] : s; };

// ───────── rank helpers ─────────
// Convention: "top X%" — X = 1 is the strongest performance, X = 100 the bottom.
export const rankToZ = (topPct: number) => normInv(1 - clamp(topPct, 0.5, 99.5) / 100);
export const zToRank = (z: number) => clamp(100 * (1 - normCdf(z)), 0.5, 100);

export function recruitZ(cat: Cat, r1L: number, r2L: number, rFinal: number, firstSem: number | null): number {
  const early = firstSem != null ? (rankToZ(firstSem) + rankToZ(r1L)) / 2 : rankToZ(r1L);
  if (cat === 'biglaw' || cat === 'large') return early; // OCI / early interview programs occur after 1L
  if (cat === 'clerk') return 0.5 * rankToZ(r1L) + 0.5 * rankToZ(r2L);
  return 0.4 * rankToZ(r2L) + 0.6 * rankToZ(rFinal);
}

// ───────── calibration ─────────
const calCache = new Map<string, Record<Cat, number>>();

export function calibrate(schoolId: string): Record<Cat, number> {
  const s = baseSchool(schoolId);
  const hit = calCache.get(s.id);
  if (hit) return hit;
  const M = 8000;
  const rng = new Rng(0xC0FFEE);
  const z = new Float64Array(M), F = new Float64Array(M);
  const e: Float64Array[] = HIRE_CATS.map(() => new Float64Array(M));
  for (let i = 0; i < M; i++) { z[i] = rng.normal(); F[i] = rng.normal(); for (const arr of e) arr[i] = rng.normal(); }
  const remaining = new Uint8Array(M).fill(1);
  const a = {} as Record<Cat, number>;
  for (const c of CATS) a[c] = -20;
  const sr = Math.sqrt(RHO), sq = Math.sqrt(1 - RHO);
  for (const c of CAL_ORDER) {
    const ci = HIRE_CATS.indexOf(c);
    const target = (s.outcomes.counts[c] / s.outcomes.n) * M;
    if (target < 0.5) continue;
    let lo = -15, hi = 15;
    const count = (ac: number) => {
      let k = 0;
      for (let i = 0; i < M; i++) if (remaining[i] && sr * F[i] + sq * e[ci][i] < normInv(logistic(ac + SLOPE[c] * z[i]))) k++;
      return k;
    };
    for (let it = 0; it < 40; it++) { const mid = (lo + hi) / 2; if (count(mid) < target) lo = mid; else hi = mid; }
    a[c] = (lo + hi) / 2;
    for (let i = 0; i < M; i++) if (remaining[i] && sr * F[i] + sq * e[ci][i] < normInv(logistic(a[c] + SLOPE[c] * z[i]))) remaining[i] = 0;
  }
  calCache.set(s.id, a);
  return a;
}

// Simulated chosen distribution for a neutral class (validation that calibration reproduces observed shares)
export function validateCalibration(schoolId: string, M = 20000): Record<Cat, number> {
  const a = calibrate(schoolId);
  const rng = new Rng(12345);
  const out = Object.fromEntries(CATS.map((c) => [c, 0])) as Record<Cat, number>;
  const sr = Math.sqrt(RHO), sq = Math.sqrt(1 - RHO);
  for (let i = 0; i < M; i++) {
    const z = rng.normal(), F = rng.normal();
    let chosen: Cat = 'unemployed';
    for (const c of CAL_ORDER) {
      if (sr * F + sq * rng.normal() < normInv(logistic(a[c] + SLOPE[c] * z))) { chosen = c; break; }
    }
    out[chosen] += 1 / M;
  }
  return out;
}

// ───────── modifiers ─────────
export interface Ranks { r1L: number; r2L: number; rFinal: number; firstSem: number | null }

export function scenarioRanks(sc: Scenario): Ranks {
  const a = sc.academics;
  if (a.mode === 'manual') return { r1L: a.rank1L, r2L: a.rank2L, rFinal: a.rankFinal, firstSem: a.firstSem };
  const med = a.mode === 'neutral' ? 50 : a.personal.exp;
  return { r1L: med, r2L: med, rFinal: med, firstSem: null };
}

const isTechEdge = (sc: Scenario) => sc.luke.school === 'scu-te';

export function categoryModifier(sc: Scenario, c: Cat): number {
  const A = sc.activities;
  const n = A.networking, al = A.alumni, iv = A.interview, ef = A.effort;
  const lr = A.lawReview ? 1 : 0;
  let m = 0;
  switch (c) {
    case 'biglaw': m = 0.35 * lr + 0.15 * +A.lrEditor + 0.1 * +A.secondaryJournal + 0.05 * +A.journalLead + 0.08 * n + 0.05 * al + 0.3 * iv + 0.06 * ef + 0.03 * +A.orgLeader; break;
    case 'large': m = 0.25 * lr + 0.1 * +A.lrEditor + 0.08 * +A.secondaryJournal + 0.1 * n + 0.06 * al + 0.3 * iv + 0.08 * ef; break;
    case 'mid': m = 0.15 * lr + 0.05 * +A.secondaryJournal + 0.12 * n + 0.07 * al + 0.3 * iv + 0.1 * ef + 0.05 * +A.clinic; break;
    case 'small': m = 0.15 * n + 0.3 * iv + 0.12 * ef + 0.1 * +A.clinic; break;
    case 'business': m = 0.1 * lr + 0.18 * n + 0.08 * al + 0.3 * iv + 0.08 * ef + (isTechEdge(sc) ? 0.2 : 0) + 0.1 * +A.priorPol + 0.1 * +A.priorReg + 0.1 * +A.cipp; break;
    case 'government': m = 0.15 * lr + 0.25 * +A.clinic + 0.1 * +A.judicialExtern + 0.15 * +A.priorReg + 0.15 * +A.priorPol + 0.3 * iv + 0.08 * ef + 0.1 * +A.mockTrial; break;
    case 'pi': m = 0.3 * +A.clinic + 0.25 * iv + 0.05 * ef + 0.05 * +A.orgLeader; break;
    case 'clerk': m = 0.6 * lr + 0.25 * +A.lrEditor + 0.35 * +A.judicialExtern + 0.15 * +A.ra + 0.15 * iv; break;
    default: m = 0;
  }
  // 1L summer effects (small, category-relevant)
  const l1 = sc.internships.l1;
  const l1cat = internshipCat(l1);
  if (l1cat === c) m += 0.15;
  if (l1 === 'cat:judicial' && c === 'clerk') m += 0.15;
  return m;
}

export function employerFit(sc: Scenario, e: Employer, school: School): number {
  const A = sc.activities;
  let m = 0;
  if (isTechEdge(sc)) m += 0.35 * e.tech;
  m += 0.08 * A.techCourses * e.tech;
  if (A.cipp && e.areas.includes('privacy')) m += 0.12;
  m += e.litW * (0.15 * +A.moot + 0.25 * +A.mockTrial + 0.1 * +A.clinic);
  m += e.regW * (0.25 * +A.priorReg + 0.2 * +A.priorPol);
  if (sc.stem && e.tech >= 0.6) m += 0.35 * e.tech;
  if (A.geoTies && e.region === 'bay') m += 0.1;
  if (e.region === 'bay') m += 1.2 * (school.bayReach - 1);
  if (e.region === 'sd') m += school.region === 'sd' ? 0.4 : -0.4;
  if (e.region === 'sac') m += school.region === 'sac' ? 0.4 : -0.1;
  if (sc.internships.l1 === `emp:${e.id}`) m += 0.3;
  return m;
}

export function eligibility(sc: Scenario, e: Employer): { ok: boolean; factor: number; note?: string } {
  if (e.stem === 'required' && !sc.stem) return { ok: false, factor: 0, note: 'Requires a technical degree (USPTO patent bar eligibility)' };
  let f = 1;
  let note: string | undefined;
  if (e.stem === 'preferred' && !sc.stem) { f *= 0.6; note = 'Technical background preferred for much of this practice'; }
  if (e.entry === 'lateral') { f *= 0.04; note = 'Typically requires prior legal experience — entry-level hiring rare'; }
  if (e.entry === 'honors') f *= 0.5;
  return { ok: true, factor: f, note };
}

export function internshipCat(code: string): Cat | null {
  if (!code || code === 'cat:none' || code === 'cat:auto') return null;
  if (code.startsWith('emp:')) return EMPLOYER_BY_ID[code.slice(4)]?.cat ?? null;
  const m: Record<string, Cat> = { 'cat:biglaw': 'biglaw', 'cat:large': 'large', 'cat:mid': 'mid', 'cat:small': 'small', 'cat:business': 'business', 'cat:tech': 'business', 'cat:gov': 'government', 'cat:da': 'government', 'cat:reg': 'government', 'cat:pi': 'pi', 'cat:pd': 'pi', 'cat:judicial': 'clerk', 'cat:research': 'other', 'cat:compliance': 'business' };
  return m[code] ?? null;
}

export const INTERNSHIP_OPTIONS: { code: string; label: string }[] = [
  { code: 'cat:auto', label: 'Model decides (unconditional)' },
  { code: 'cat:none', label: 'No legal summer job' },
  { code: 'cat:biglaw', label: 'Large firm summer associate program' },
  { code: 'cat:large', label: 'Regional / 101–500 firm' },
  { code: 'cat:mid', label: 'Midsize firm internship' },
  { code: 'cat:small', label: 'Boutique / small firm' },
  { code: 'cat:business', label: 'Corporate legal department' },
  { code: 'cat:tech', label: 'Technology company internship' },
  { code: 'cat:judicial', label: 'Judicial externship' },
  { code: 'cat:da', label: 'District attorney internship' },
  { code: 'cat:pd', label: 'Public defender internship' },
  { code: 'cat:gov', label: 'State / federal government internship' },
  { code: 'cat:reg', label: 'Regulatory agency (CPPA, FTC, CA DOJ)' },
  { code: 'cat:compliance', label: 'Compliance internship' },
  { code: 'cat:research', label: 'Research position' },
  { code: 'cat:pi', label: 'Public interest organization' },
];

// ───────── core probabilities ─────────
export interface CatAccess { cat: Cat; s: number; p: number; lo: number; hi: number }

export function categoryAccess(sc: Scenario, ranks = scenarioRanks(sc), opts: { recession?: boolean; schoolId?: string } = {}): CatAccess[] {
  const schoolId = opts.schoolId ?? sc.luke.school;
  const a = calibrate(schoolId);
  const ai = AI_SHIFT[sc.economy.ai];
  return HIRE_CATS.map((c) => {
    const s = recruitZ(c, ranks.r1L, ranks.r2L, ranks.rFinal, ranks.firstSem) + categoryModifier(sc, c) + sc.luke.softAdj * 0;
    let alpha = a[c] + (ai[c] ?? 0) + (opts.recession && ['biglaw', 'large', 'mid', 'business'].includes(c) ? -0.3 : 0);
    let p = logistic(alpha + SLOPE[c] * s);
    let lo = logistic(alpha - 0.4 + SLOPE[c] * (s - 0.15));
    let hi = logistic(alpha + 0.4 + SLOPE[c] * (s + 0.15));
    // 2L summer conditioning: a selected 2L summer job in this category converts to a return offer at the research rate.
    const l2 = sc.internships.l2;
    if (internshipCat(l2) === c && RETURN_OFFER[c]) {
      const r = RETURN_OFFER[c]! * (c === 'biglaw' || c === 'large' ? (sc.economy.ai === 'compression' ? 0.85 : 1) : 1);
      p = Math.max(p, r); lo = Math.max(lo, r - 0.1); hi = Math.max(hi, Math.min(0.98, r + 0.05));
    }
    return { cat: c, s, p, lo, hi };
  });
}

export function internshipAccess(sc: Scenario, which: 'l1' | 'l2', code: string): { p: number; label: string; flag: boolean } {
  const cat = internshipCat(code);
  if (!cat || code === 'cat:none') return { p: 1, label: '—', flag: false };
  const r = scenarioRanks(sc);
  const firstSemRank = r.firstSem ?? r.r1L;
  const ranksForWhich: Ranks = which === 'l1' ? { r1L: firstSemRank, r2L: firstSemRank, rFinal: firstSemRank, firstSem: null } : r;
  const scNo = { ...sc, internships: { l1: which === 'l2' ? sc.internships.l1 : 'cat:none', l2: 'cat:none' } };
  const acc = categoryAccess(scNo, ranksForWhich).find((x) => x.cat === cat)!;
  let p = acc.p;
  if (which === 'l1') {
    const scale: Partial<Record<Cat, number>> = { biglaw: 0.12, large: 0.25, mid: 0.6, small: 1.4, business: 0.5, government: 2.2, pi: 2.4, clerk: 3, other: 2 };
    p = clamp(p * (scale[cat] ?? 1), 0.01, 0.95);
  } else {
    // 2L summer offers run somewhat above graduate category shares (summer programs over-hire relative to final classes)
    p = clamp(p * 1.1, 0.01, 0.97);
  }
  if (code.startsWith('emp:')) {
    const e = EMPLOYER_BY_ID[code.slice(4)];
    const pe = employerOfferProb(sc, e, ranksForWhich);
    p = clamp(pe.p * (which === 'l1' ? 0.4 : 1.3), 0.002, 0.9);
  }
  return { p, label: p >= 0.6 ? 'Realistic' : p >= 0.3 ? 'Competitive' : p >= 0.1 ? 'Stretch' : 'Unlikely', flag: p < 0.1 };
}

export interface EmployerProb { id: string; p: number; lo: number; hi: number; catP: number; sE: number; competitiveness: string; eligible: boolean; note?: string; interview: number }

export function employerOfferProb(sc: Scenario, e: Employer, ranks = scenarioRanks(sc), cache?: { acc: CatAccess[]; sums: Map<string, number> }): EmployerProb {
  const school = baseSchool(sc.luke.school);
  const acc = cache?.acc ?? categoryAccess(sc, ranks);
  const ca = acc.find((x) => x.cat === e.cat)!;
  const el = eligibility(sc, e);
  const boost = e.areas.includes('ai') || e.areas.includes('privacy') ? AI_AREA_BOOST[sc.economy.ai] : 1;
  const w = (emp: Employer, el2: { factor: number }) => emp.vol * Math.exp(1.4 * (ca.s + employerFit(sc, emp, school) - emp.sel)) * el2.factor * (emp.areas.includes('ai') || emp.areas.includes('privacy') ? AI_AREA_BOOST[sc.economy.ai] : 1);
  let sum = cache?.sums.get(e.cat);
  if (sum == null) {
    sum = 0;
    for (const o of EMPLOYERS) if (o.cat === e.cat) sum += w(o, eligibility(sc, o));
    cache?.sums.set(e.cat, sum);
  }
  const we = el.ok ? e.vol * Math.exp(1.4 * (ca.s + employerFit(sc, e, school) - e.sel)) * el.factor * boost : 0;
  const pi = sum > 0 ? we / sum : 0;
  const ek = 1 + LAMBDA[e.cat] * Math.exp(0.4 * ca.s);
  const within = 1 - Math.pow(1 - Math.min(pi, 0.999), ek);
  let p = ca.p * within, lo = ca.lo * within * 0.6, hi = Math.min(0.95, ca.hi * Math.min(1, within * 1.6));
  if (sc.internships.l2 === `emp:${e.id}` && RETURN_OFFER[e.cat]) {
    const r = RETURN_OFFER[e.cat]!;
    p = Math.max(p, r); lo = Math.max(lo, r - 0.15); hi = Math.max(hi, r + 0.05);
  }
  const sE = ca.s + employerFit(sc, e, school) - e.sel;
  const competitiveness = sE >= 1 ? 'Strong' : sE >= 0.3 ? 'Competitive' : sE >= -0.4 ? 'Borderline' : 'Below typical';
  return { id: e.id, p, lo, hi, catP: ca.p, sE, competitiveness, eligible: el.ok, note: el.note, interview: Math.min(0.95, p * 2.2 + 0.02) };
}

export function allEmployerProbs(sc: Scenario, ranks = scenarioRanks(sc)): Record<string, EmployerProb> {
  const cache = { acc: categoryAccess(sc, ranks), sums: new Map<string, number>() };
  const out: Record<string, EmployerProb> = {};
  for (const e of EMPLOYERS) out[e.id] = employerOfferProb(sc, e, ranks, cache);
  return out;
}

// ───────── sampling ─────────
export interface Offer { employer: string; cat: Cat; node: string; start: number; returnOffer: boolean }
export interface OfferDraw { ranks: Ranks; accessed: Cat[]; offers: Offer[] }

export function sampleRanks(sc: Scenario, rng: Rng): Ranks {
  const a = sc.academics;
  if (a.mode === 'manual') return scenarioRanks(sc);
  let z1: number;
  if (a.mode === 'neutral') z1 = rng.normal();
  else {
    // Personalized: triangular on "top X%" with mode = expected, bounds stretched beyond pessimistic/optimistic.
    const { pess, exp, opt } = a.personal;
    const lo = Math.max(0.5, opt - (exp - opt) * 0.8), hi = Math.min(99.5, pess + (pess - exp) * 0.8);
    const u = rng.next(), c = (exp - lo) / (hi - lo);
    const x = u < c ? lo + Math.sqrt(u * (hi - lo) * (exp - lo)) : hi - Math.sqrt((1 - u) * (hi - lo) * (hi - exp));
    z1 = rankToZ(x);
  }
  // 1L → 2L → final drift: rank changes are partially persistent (corr ≈ 0.85 / 0.9)
  const z2 = 0.85 * z1 + Math.sqrt(1 - 0.85 ** 2) * rng.normal();
  const zf = 0.9 * z2 + Math.sqrt(1 - 0.9 ** 2) * rng.normal();
  return { r1L: zToRank(z1), r2L: zToRank(z2), rFinal: zToRank(zf), firstSem: null };
}

export function drawOffers(sc: Scenario, rng: Rng, ranks: Ranks, recession = false): OfferDraw {
  const school = baseSchool(sc.luke.school);
  const acc = categoryAccess(sc, ranks, { recession });
  const F = rng.normal();
  const sr = Math.sqrt(RHO), sq = Math.sqrt(1 - RHO);
  const accessed: Cat[] = [];
  const offers: Offer[] = [];
  const l2 = sc.internships.l2;
  for (const ca of acc) {
    if (sr * F + sq * rng.normal() >= normInv(ca.p)) continue;
    accessed.push(ca.cat);
    const pool = EMPLOYERS.filter((e) => e.cat === ca.cat);
    const weights = pool.map((e) => {
      const el = eligibility(sc, e);
      const b = e.areas.includes('ai') || e.areas.includes('privacy') ? AI_AREA_BOOST[sc.economy.ai] : 1;
      return el.ok ? e.vol * Math.exp(1.4 * (ca.s + employerFit(sc, e, school) - e.sel)) * el.factor * b : 0;
    });
    const k = Math.min(pool.length, 1 + rng.poisson(LAMBDA[ca.cat] * Math.exp(0.4 * ca.s)));
    const w = weights.slice();
    // Return offer from a specific 2L employer
    if (l2.startsWith('emp:')) {
      const idx = pool.findIndex((e) => `emp:${e.id}` === l2);
      if (idx >= 0) { offers.push(mkOffer(pool[idx], true)); w[idx] = 0; }
    }
    for (let j = offers.filter((o) => o.cat === ca.cat).length; j < k; j++) {
      const tot = w.reduce((x, y) => x + y, 0);
      if (tot <= 0) break;
      const idx = rng.pick(pool.map((_, i) => i), w);
      offers.push(mkOffer(pool[idx], internshipCat(l2) === ca.cat && j === 0));
      w[idx] = 0;
    }
  }
  return { ranks, accessed, offers };
}

function mkOffer(e: Employer, ret: boolean): Offer {
  return { employer: e.id, cat: e.cat, node: e.node, start: e.start * 1000, returnOffer: ret };
}

export function chooseFirstJob(sc: Scenario, draw: OfferDraw): Offer | null {
  for (const c of sc.luke.prefOrder as Cat[]) {
    const os = draw.offers.filter((o) => o.cat === c);
    if (os.length) return os.reduce((best, o) => (fitScore(o) > fitScore(best) ? o : best));
  }
  return null;
}

function fitScore(o: Offer): number {
  const e = EMPLOYER_BY_ID[o.employer];
  const interest = (e.areas.includes('ai') ? 0.25 : 0) + (e.areas.includes('techtx') ? 0.2 : 0) + (e.areas.includes('privacy') ? 0.1 : 0) + (e.region === 'bay' ? 0.2 : 0);
  return o.start / 235000 + interest;
}

export function firstJobDistribution(sc: Scenario, M = 3000, seed = 7): { cat: Record<string, number>; employer: Record<string, number> } {
  const rng = new Rng(seed);
  const cat: Record<string, number> = {}, employer: Record<string, number> = {};
  for (let i = 0; i < M; i++) {
    const r = sampleRanks(sc, rng);
    const d = drawOffers(sc, rng, r);
    const o = chooseFirstJob(sc, d);
    const k = o ? o.cat : 'unemployed';
    cat[k] = (cat[k] ?? 0) + 1 / M;
    if (o) employer[o.employer] = (employer[o.employer] ?? 0) + 1 / M;
  }
  return { cat, employer };
}

export function accessCurve(sc: Scenario, cats: Cat[] = ['biglaw', 'large', 'mid', 'business', 'government', 'clerk']) {
  const out: Record<string, number>[] = [];
  for (let r = 1; r <= 100; r += 3) {
    const acc = categoryAccess(sc, { r1L: r, r2L: r, rFinal: r, firstSem: null });
    const row: Record<string, number> = { rank: r };
    for (const c of cats) row[c] = acc.find((x) => x.cat === c)!.p;
    out.push(row);
  }
  return out;
}

export function employerCurve(sc: Scenario, ids: string[]) {
  const out: Record<string, number>[] = [];
  for (let r = 1; r <= 100; r += 3) {
    const probs = allEmployerProbs(sc, { r1L: r, r2L: r, rFinal: r, firstSem: null });
    const row: Record<string, number> = { rank: r };
    for (const id of ids) row[id] = probs[id]?.p ?? 0;
    out.push(row);
  }
  return out;
}
