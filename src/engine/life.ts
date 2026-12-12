// One coherent lifetime trajectory for the household: law school → recruiting → both careers →
// family → housing → taxes → loans → savings → retirement. Annual time steps, real 2026 dollars
// (nominal debts are tracked in nominal terms and deflated with the simulated price index).

import { NODE, baseAt, bonusAt, type CareerNode } from '../data/careers';
import { EMPLOYER_BY_ID } from '../data/employers';
import { LOC_BY_ID, locationPrice } from '../data/locations';
import { SCHOOL_BY_ID, type Cat } from '../data/schools';
import { FED, LOANS } from '../data/tax';
import { scholarshipFor } from './admissions';
import type { EconPath } from './economy';
import { amortPayment, computeTax, mortgagePayment, rapPayment, standardTermYears } from './finance';
import { chooseFirstJob, drawOffers, sampleRanks, type Ranks } from './recruiting';
import { Rng, clamp, logistic } from './rng';
import type { LifeResult, Scenario, YearRec } from './types';

export interface FirstJob { employer: string | null; node: string; start: number | null; cat: string }
export interface LifeOptions {
  firstJob?: FirstJob | 'nolaw'; // conditional simulation (selected offer) or counterfactual
  homeLoc?: string;
  keepYears?: boolean;
}

const PEPRA_CAP = 163000; // pensionable compensation limit (approx., real)
const START_YEAR = 2027;
const BAR_BASE: Record<string, number> = { scu: 0.68, 'scu-te': 0.68, uclsf: 0.75, ucd: 0.82, usd: 0.76 }; // first-time CA bar pass (assumed)

interface CareerState { node: CareerNode; tenure: number; startFactor: number; stintYears: number; perf: number; pensionYears: number; pensionSalary: number; pensionFactor: number; pslfYears: number }

function aiCompDrift(sc: Scenario, n: CareerNode, yearsSince2030: number): number {
  const t = Math.max(0, yearsSince2030);
  const e = n.aiExposure;
  let g = 0;
  switch (sc.economy.ai) {
    case 'boom': g = 0.006 - 0.002 * e; break;
    case 'compression': g = -0.008 * Math.max(0, e); break;
    case 'transform': g = -0.006 * e; break;
    default: g = 0;
  }
  return clamp(Math.pow(1 + g, t), 0.75, 1.3);
}

function transitionStep(sc: Scenario, st: CareerState, rng: Rng, kidsUnder18: boolean, person: 'luke' | 'evelyn', hoursCap: number): CareerState {
  const n = st.node;
  const trs = n.transitions.filter((t) => st.tenure >= (t.minTenure ?? 0) && (t.maxTenure == null || st.tenure <= t.maxTenure));
  if (!trs.length) return st;
  const hz = trs.map((t) => {
    let h = t.hazard;
    if (t.to === 'aipolicy' || t.to === 'nl_techpol') h *= sc.economy.ai === 'transform' ? 1.8 : sc.economy.ai === 'boom' ? 1.3 : sc.economy.ai === 'compression' ? 1.2 : 1;
    if (person === 'luke' && sc.luke.hoursCaps && kidsUnder18 && n.hours > hoursCap && NODE[t.to].hours < n.hours) h *= 2.0;
    return h;
  });
  const H = hz.reduce((a, b) => a + b, 0);
  if (rng.next() >= 1 - Math.exp(-H)) return st;
  const t = rng.pick(trs, hz);
  return { ...st, node: NODE[t.to], tenure: t.tenureCredit ?? 0, startFactor: 1, stintYears: 0 };
}

const LAYOFF_FALLBACK: Record<string, string> = { biglaw: 'mid', counsel: 'inhouse_sr', mid: 'small', midpartner: 'small', inhouse: 'inhouse', inhouse_sr: 'inhouse', deputygc: 'inhouse_sr', gc: 'deputygc', aipolicy: 'jdadv', jdadv: 'jdadv', small: 'search', e_corp: 'e_comp', e_corpdir: 'e_corp', e_renew: 'e_comp', e_comp: 'e_comp' };

export function simulateLife(sc: Scenario, econ: EconPath, rng: Rng, opts: LifeOptions = {}): LifeResult {
  const L = sc.luke, H = sc.household, EV = sc.evelyn;
  const endYear = L.birthYear + L.retireAge; // exclusive
  const loc = LOC_BY_ID[opts.homeLoc ?? H.homeLoc] ?? LOC_BY_ID.pacifica;
  const basePrice = H.priceOverride ?? locationPrice(loc, H.muni);
  const attend = opts.firstJob === 'nolaw' ? false : L.attendLaw;
  const school = SCHOOL_BY_ID[L.school];
  const keep = opts.keepYears ?? false;
  const years: YearRec[] = [];

  // ── academics & first job ──
  let ranks: Ranks = { r1L: 50, r2L: 50, rFinal: 50, firstSem: null };
  let first: FirstJob = { employer: null, node: 'nl_pa', start: null, cat: 'nolaw' };
  const gradRecession = econ.recession[2029 - START_YEAR] || econ.recession[2030 - START_YEAR];
  if (attend) {
    ranks = sampleRanks(sc, rng);
    if (opts.firstJob && opts.firstJob !== 'nolaw') first = opts.firstJob;
    else if (sc.career.mode === 'manual' && sc.career.manual.length) first = { employer: null, node: sc.career.manual[0].node, start: sc.career.manual[0].comp ?? null, cat: 'manual' };
    else {
      const draw = drawOffers(sc, rng, ranks, gradRecession);
      const o = chooseFirstJob(sc, draw);
      first = o ? { employer: o.employer, node: o.node, start: o.start, cat: o.cat } : { employer: null, node: 'search', start: null, cat: 'unemployed' };
    }
  }
  const barP = attend ? clamp(BAR_BASE[L.school] ?? 0.72, 0.2, 0.97) : 1;
  const barAdj = attend ? logistic(Math.log(barP / (1 - barP)) + 1.1 * (0.5 - ranks.rFinal / 100) * 2) : 1;
  const barPassedFirst = rng.next() < barAdj;

  const firstNode = NODE[first.node] ?? NODE.search;
  let luke: CareerState = {
    node: attend ? firstNode : NODE.nl_pa, tenure: 0, startFactor: first.start ? first.start / (firstNode.comp[0] * 1000) : 1, stintYears: 0,
    perf: rng.lognormalMean1(0.08), pensionYears: 0, pensionSalary: 0, pensionFactor: 0, pslfYears: 0,
  };
  if (!attend) luke.startFactor = 1;
  const evStartNode = NODE[EV.path] ?? NODE.e_gov;
  let ev: CareerState = {
    node: evStartNode, tenure: evStartNode.family === 'evelyn' ? 1 : 0, startFactor: EV.startComp ? EV.startComp / baseAt(evStartNode, 1) : 1, stintYears: 0,
    perf: rng.lognormalMean1(0.06), pensionYears: 0, pensionSalary: 0, pensionFactor: 0, pslfYears: 0,
  };

  // ── balances ──
  let cash = H.cashLuke + H.cashEvelyn;
  let taxable = H.investLuke + H.investEvelyn;
  let retirement = 0;
  let fedLoanN = 0, privLoanN = 0, otherDebtN = 0; // nominal
  let fedPay = 0, privPay = 0, repayStarted = false, repayYears = 0;
  let downAssistLeft = H.downAssist;
  let owner = false, buyAge: number | null = null, homeValue = 0, mortgageN = 0, mortgagePayN = 0, mortgageRate = 0, homeBasis = 0, buyYearIdx = -1;
  let shortfallYears = 0, shortfallWithKids = 0, fiAge: number | null = null;
  let lifetimeLuke = 0, lifetimeEv = 0, borrowed = 0, inheritanceReceived = 0;
  let homePriceIdx = 1; // cumulative real appreciation of target market
  const kidsBirth: number[] = [];
  for (let k = 0; k < H.kids; k++) kidsBirth.push(L.birthYear + (k === 0 ? H.child1Age : k === 1 ? H.child2Age : H.child2Age + 2 * (k - 1)));
  const lukeNodes: string[] = [];
  const hoursKidsArr: number[] = [], hhHoursKidsArr: number[] = [], hoursLateArr: number[] = [];
  const compAtAge: Record<number, number> = {};
  const schol = attend ? scholarshipFor(sc, L.school).expected : 0;
  const lawStartYearIdx = 0;
  let workStarted = !attend;

  for (let y = START_YEAR; y < endYear; y++) {
    const i = y - START_YEAR;
    const age = y - L.birthYear;
    const evAge = y - EV.birthYear;
    const PI = econ.priceIndex[i] ?? econ.priceIndex[econ.priceIndex.length - 1];
    const rec = econ.recession[i] ?? false;
    const married = age >= H.marriageAge;
    const kidsAges = kidsBirth.filter((b) => y >= b).map((b) => y - b);
    const kidsUnder18 = kidsAges.filter((a) => a < 18).length;
    const youngest = kidsAges.length ? Math.min(...kidsAges) : 99;
    homePriceIdx *= 1 + (econ.home[i] ?? 0.01) + (loc.appreciation - 0.01);

    // ── Luke income ──
    let lukeComp = 0, lukeBase = 0, lukeHours = 0, lukeNode = luke.node.id, lukePretax = 0, lukeMatch = 0;
    let schoolCost = 0;
    const inSchool = attend && y <= 2030;
    if (inSchool) {
      if (y === 2027) { lukeComp = L.interimIncome; lukeHours = 40; schoolCost = (school.tuition - schol) / 2 + school.otherCosts / 2; }
      else if (y === 2028 || y === 2029) {
        lukeComp = summerPay(sc, y === 2028 ? 'l1' : 'l2') + L.schoolYearIncome * (y === 2029 ? 1 : 0);
        lukeHours = 55; schoolCost = school.tuition * Math.pow(1.015, i) - schol + school.otherCosts;
      } else { // 2030: spring semester, bar, start work in the fall
        schoolCost = (school.tuition * Math.pow(1.015, i) - schol) / 2 + school.otherCosts / 2 + 3000; // bar prep
        const frac = barPassedFirst ? 0.28 : 0.1;
        const b = baseAt(luke.node, 0) * luke.startFactor * luke.perf;
        lukeBase = b * frac; lukeComp = lukeBase + (luke.node.id === 'biglaw' ? 15000 : 0);
        lukeHours = 50; workStarted = true;
      }
      lukeNode = inSchool && y < 2030 ? 'school' : luke.node.id;
    } else {
      // Manual career construction overrides the node by age
      if (attend && sc.career.mode === 'manual' && sc.career.manual.length) {
        const step = [...sc.career.manual].reverse().find((m) => age >= m.fromAge);
        if (step && step.node !== luke.node.id) luke = { ...luke, node: NODE[step.node], tenure: 0, startFactor: 1, stintYears: 0 };
      }
      const n = luke.node;
      const drift = aiCompDrift(sc, n, y - 2030);
      let base = baseAt(n, luke.tenure) * luke.startFactor * luke.perf * drift;
      const manualStep = sc.career.mode === 'manual' ? [...sc.career.manual].reverse().find((m) => age >= m.fromAge) : undefined;
      if (manualStep?.comp) base = manualStep.comp;
      const bonusMult = rec ? 0.5 : 1;
      const bonus = bonusAt(n, luke.tenure, base) * bonusMult * rng.lognormalMean1(0.2);
      const equity = n.equity > 0 ? base * n.equity * rng.lognormalMean1(n.equitySd) * (1 + (econ.equity[i] ?? 0)) : 0;
      let frac = 1;
      if (y === 2031 && attend && !barPassedFirst) frac = 0.7; // delayed licensure
      lukeBase = base * frac;
      lukeComp = (base + bonus + equity) * frac;
      lukeHours = manualStep?.hours ?? n.hours + (sc.economy.ai === 'boom' ? 1 : 0);
      if (n.id === 'search') lukeHours = 30;
      lukeNode = n.id;
      // retirement contributions
      if (n.pension) {
        lukePretax += 0.08 * base;
        luke.pensionYears += frac; luke.pensionSalary = Math.min(PEPRA_CAP, base); luke.pensionFactor = n.pension.factor;
      }
      lukePretax += Math.min(FED.k401Limit, L.k401Pct * base);
      lukeMatch = n.match * base;
      if (n.pslf) luke.pslfYears += 1;
    }
    if (age >= 0) compAtAge[age] = lukeComp;
    lifetimeLuke += lukeComp;
    lukeNodes.push(lukeNode);

    // ── Evelyn income ──
    let evComp = 0, evHours = 0, evPretax = 0, evMatch = 0, evCost = 0;
    if (evAge < EV.retireAge) {
      const n = ev.node;
      const fte = youngest < 6 ? EV.ptAfterKids : 1;
      let base = baseAt(n, ev.tenure) * ev.startFactor * ev.perf * aiCompDrift(sc, n, y - 2030) * fte;
      if (kidsBirth.includes(y)) base *= 1 - (EV.leaveMonths / 12) * 0.35;
      const bonus = bonusAt(n, ev.tenure, base) * (rec ? 0.6 : 1);
      const equity = n.equity > 0 ? base * n.equity * rng.lognormalMean1(n.equitySd) : 0;
      evComp = base + bonus + equity;
      evHours = n.hours * fte;
      if (n.id === 'e_cred') evCost = EV.credentialCost;
      if (n.pension) { evPretax += 0.08 * base; ev.pensionYears += fte; ev.pensionSalary = Math.min(PEPRA_CAP, base / fte); ev.pensionFactor = n.pension.factor; }
      evPretax += Math.min(FED.k401Limit, Math.min(L.k401Pct, 0.08) * base);
      evMatch = n.match * base;
      if (n.pslf) ev.pslfYears += 1;
    }
    lifetimeEv += evComp;

    // ── expenses ──
    const ramp = clamp((age - 26) / Math.max(1, H.marriageAge - 26), 0, 1);
    const grossNow = lukeComp + evComp;
    let core = (H.spendNow + (H.lifestyle - H.spendNow) * ramp) * loc.colIndex;
    let housing = 0, childcare = 0;
    // housing
    if (owner) {
      const yearsOwned = i - buyYearIdx;
      housing = mortgagePayN / PI + homeBasis * loc.propTax * Math.pow(1.02, yearsOwned) / (PI / econ.priceIndex[buyYearIdx]) + homeValue * (loc.insurance + 0.01);
    } else if (inSchool) {
      const mode = L.living[L.school] ?? school.living.mode;
      housing = mode === 'family' ? school.living.familyCommute : school.living.rentNear;
    } else {
      const rent = (kidsAges.length ? loc.rentHouse : loc.rent2br) * 12 * Math.pow(1.005, i);
      housing = rent;
    }
    for (const a of kidsAges) {
      if (a < 5) childcare += H.childcareCost * (1 - H.childcareAssist) * (youngest < 6 && EV.ptAfterKids < 1 ? 0.6 : 1);
      else if (a < 13) childcare += 9000;
      else if (a < 18) childcare += 4000;
      if (a < 18) core += H.childCost;
    }
    const health = 6000 + 2500 * kidsUnder18;
    const transport = 9000;
    const insurance = kidsUnder18 ? 2500 : 800;
    let expenses = core + housing + childcare + health + transport + insurance + evCost;

    // ── law school financing (tuition net of scholarship) ──
    if (schoolCost > 0) {
      let need = schoolCost;
      const assist = Math.min(need, H.lsAssist * (y === 2027 || y === 2030 ? 0.5 : 1));
      need -= assist;
      const fedAmt = Math.min(need, LOANS.annualCap * (y === 2027 || y === 2030 ? 0.5 : 1), LOANS.aggregateCap - fedLoanN);
      fedLoanN += fedAmt * PI * (1 + LOANS.originationFee); need -= fedAmt;
      const priv = Math.max(0, need);
      privLoanN += priv * PI;
      borrowed += fedAmt + priv;
    }

    // ── loans ──
    let loanPayReal = 0;
    fedLoanN *= 1 + LOANS.fedRate;
    privLoanN *= 1 + LOANS.privateRate;
    otherDebtN *= 1.1;
    if (attend && y >= 2031 && (fedLoanN > 0 || privLoanN > 0)) {
      if (!repayStarted) {
        repayStarted = true;
        fedPay = amortPayment(fedLoanN, LOANS.fedRate, standardTermYears(fedLoanN / PI));
        privPay = amortPayment(privLoanN, LOANS.privateRate, 10);
      }
      repayYears++;
      const agi = grossNow - lukePretax - evPretax;
      let fp = fedPay;
      if (L.repay === 'rap' || L.repay === 'pslf') {
        fp = rapPayment((married ? agi : lukeComp - lukePretax) / 1, kidsUnder18) * PI;
        const interest = fedLoanN - fedLoanN / (1 + LOANS.fedRate);
        if (fp < interest) fedLoanN -= interest - fp; // RAP waives unpaid interest
      }
      fp = Math.min(fp, fedLoanN);
      const pp = Math.min(privPay, privLoanN);
      fedLoanN -= fp; privLoanN -= pp;
      loanPayReal = (fp + pp) / PI;
      if (L.repay === 'pslf' && luke.pslfYears >= LOANS.pslfYears && repayYears >= 10) fedLoanN = 0;
      if ((L.repay === 'rap') && repayYears >= LOANS.rap.forgiveYears) fedLoanN = 0;
    }
    if (otherDebtN > 0) { const pay = Math.min(otherDebtN, otherDebtN * 0.35); otherDebtN -= pay; loanPayReal += pay / PI; }

    // ── taxes ──
    let mortgageInterestReal = 0;
    if (owner) mortgageInterestReal = Math.min(mortgageN, FED.mortgageCap * PI) * mortgageRate / PI;
    const tax = computeTax({
      wages: [lukeComp, evComp], pretax: [lukePretax, evPretax], married, kids: kidsAges.filter((a) => a < 17).length,
      mortgageInterest: mortgageInterestReal, propertyTax: owner ? homeBasis * loc.propTax : 0, year: y,
    });
    const afterTax = grossNow - tax.total - lukePretax - evPretax;
    core += sc.household.lifestyleCreep * Math.max(0, afterTax - 250000);
    expenses = core + housing + childcare + health + transport + insurance + evCost;

    // ── savings & deficits ──
    retirement += lukePretax + evPretax + lukeMatch + evMatch;
    let surplus = afterTax - expenses - loanPayReal;
    let shortfall = 0;
    if (L.repay === 'aggressive' && surplus > 0 && (fedLoanN + privLoanN) > 0) {
      const extra = Math.min(surplus * 0.5, (fedLoanN + privLoanN) / PI);
      const toPriv = Math.min(extra, privLoanN / PI); privLoanN -= toPriv * PI; fedLoanN = Math.max(0, fedLoanN - (extra - toPriv) * PI);
      surplus -= extra; loanPayReal += extra;
    }
    const cashTarget = (H.reserveMonths / 12) * expenses;
    if (surplus >= 0) {
      const toCash = Math.min(surplus, Math.max(0, cashTarget - cash));
      cash += toCash; taxable += surplus - toCash;
    } else {
      let def = -surplus;
      const c = Math.min(cash, def); cash -= c; def -= c;
      const t = Math.min(taxable, def); taxable -= t; def -= t;
      if (def > 0 && inSchool) { privLoanN += def * PI; borrowed += def; def = 0; }
      if (def > 0 && retirement > 0) { const r = Math.min(retirement * 0.65, def); retirement -= r / 0.65; def -= r; }
      if (def > 0) { otherDebtN += def * PI; shortfall = def; }
    }
    if (shortfall > 1000) { shortfallYears++; if (kidsUnder18) shortfallWithKids++; }

    // ── returns ──
    const eq = econ.equity[i] ?? 0.05, bd = econ.bond[i] ?? 0.015;
    const glide = clamp((age - 45) / 25, 0, 0.5);
    taxable *= 1 + (0.7 * eq + 0.3 * bd - 0.004);
    retirement *= 1 + ((0.85 - glide) * eq + (0.15 + glide) * bd);
    cash *= 1.005;
    if (H.inheritOn && age === H.inheritAge) { taxable += H.inheritAmount; inheritanceReceived = H.inheritAmount; }

    // ── home purchase ──
    if (owner) {
      homeValue *= 1 + (econ.home[i] ?? 0.01) + (loc.appreciation - 0.01);
      const interest = mortgageN * mortgageRate;
      mortgageN = Math.max(0, mortgageN - (mortgagePayN - interest));
      if (mortgageN <= 0) mortgagePayN = 0;
    } else if (H.buy && age >= H.purchaseAgeMin && !inSchool && workStarted) {
      const price = basePrice * homePriceIdx;
      const rate = econ.mortgageRate[i] ?? H.mortgageRate;
      const down = H.downPct * price;
      const piti = mortgagePayment(price - down, rate) + price * (loc.propTax + loc.insurance);
      const need = down + 0.02 * price + cashTarget;
      const avail = cash + taxable + downAssistLeft;
      if (piti <= H.maxFront * grossNow && avail >= need) {
        let pay = down + 0.02 * price;
        const fa = Math.min(downAssistLeft, pay); downAssistLeft -= fa; pay -= fa;
        const ft = Math.min(taxable, pay); taxable -= ft; pay -= ft;
        cash -= pay;
        owner = true; buyAge = age; buyYearIdx = i; homeValue = price; homeBasis = price;
        mortgageRate = rate; mortgageN = (price - down) * PI; mortgagePayN = mortgagePayment(mortgageN, rate);
      }
    }

    // ── career transitions & layoffs (end of year) ──
    if (!inSchool || y === 2030) {
      const n = luke.node;
      const layoffH = n.layoff * (rec ? 2.5 : 1) * (sc.economy.ai === 'compression' && n.aiExposure > 0 ? 1 + n.aiExposure : 1);
      const locked = sc.career.stayYears > 0 && luke.stintYears < sc.career.stayYears && luke.node.id === first.node;
      if (!locked && rng.next() < layoffH && LAYOFF_FALLBACK[n.id]) {
        luke = { ...luke, node: NODE[LAYOFF_FALLBACK[n.id]], tenure: Math.max(0, luke.tenure - 2), startFactor: 1, stintYears: 0 };
      } else {
        luke = { ...luke, tenure: luke.tenure + 1, stintYears: luke.stintYears + 1 };
        if (attend && sc.career.exitTo && luke.stintYears === sc.career.exitAfter && luke.node.id === first.node) {
          luke = { ...luke, node: NODE[sc.career.exitTo], tenure: 0, startFactor: 1, stintYears: 0 };
        } else if (!locked && sc.career.mode !== 'manual') {
          luke = transitionStep(sc, luke, rng, kidsUnder18 > 0, 'luke', 50);
        }
      }
    }
    if (evAge < EV.retireAge) {
      const n = ev.node;
      if (rng.next() < n.layoff * (rec ? 2.5 : 1) && LAYOFF_FALLBACK[n.id]) ev = { ...ev, node: NODE[LAYOFF_FALLBACK[n.id]], tenure: Math.max(0, ev.tenure - 1), startFactor: 1 };
      else { ev = { ...ev, tenure: ev.tenure + 1, stintYears: ev.stintYears + 1 }; ev = transitionStep(sc, ev, rng, kidsUnder18 > 0, 'evelyn', 45); }
    }

    // ── metrics ──
    const loanReal = (fedLoanN + privLoanN) / PI;
    const mortReal = mortgageN / PI;
    const netWorth = cash + taxable + retirement + homeValue - mortReal - loanReal - otherDebtN / PI;
    if (kidsUnder18) { hoursKidsArr.push(lukeHours); hhHoursKidsArr.push(lukeHours + evHours); }
    if (age >= 55) hoursLateArr.push(lukeHours);
    if (fiAge == null && age >= 35) {
      const pension = (age >= 62 ? luke.pensionYears * luke.pensionFactor * luke.pensionSalary : 0);
      if ((cash + taxable + retirement) * 0.035 + pension >= expenses + loanPayReal) fiAge = age;
    }
    if (keep) {
      years.push({
        year: y, age, lukeNode, evNode: ev.node.id, lukeComp, evComp, gross: grossNow, tax: tax.total, afterTax, spend: core, housing, childcare,
        loanPay: loanPayReal, loanBal: loanReal, mortgageBal: mortReal, homeValue, cash, taxable, retirement, netWorth, lukeHours, evHours,
        kids: kidsUnder18, owner, shortfall, priceIndex: PI, recession: rec,
      });
    } else {
      years.push({ year: y, age, lukeNode, evNode: '', lukeComp, evComp, gross: grossNow, tax: tax.total, afterTax, spend: core, housing, childcare, loanPay: loanPayReal, loanBal: loanReal, mortgageBal: mortReal, homeValue, cash, taxable, retirement, netWorth, lukeHours, evHours, kids: kidsUnder18, owner, shortfall, priceIndex: PI, recession: rec });
    }
  }

  const last = years[years.length - 1];
  const nwRetire = last.netWorth;
  const lukePension = luke.pensionYears * luke.pensionFactor * luke.pensionSalary;
  const evPension = ev.pensionYears * ev.pensionFactor * ev.pensionSalary;
  const pensionPV = (lukePension + evPension) * 15;
  const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

  const ms: Record<string, boolean> = {};
  for (const m of sc.milestones) {
    if (!m.enabled) continue;
    let ok = false;
    switch (m.kind) {
      case 'gradYear': ok = attend && 2030 <= m.target; break;
      case 'marriage': ok = H.marriageAge <= m.target; break;
      case 'child1': ok = H.kids >= 1 && H.child1Age <= m.target; break;
      case 'kids': ok = H.kids >= m.target && shortfallWithKids === 0; break;
      case 'home': ok = buyAge != null && buyAge <= m.target; break;
      case 'comp': ok = (compAtAge[m.age ?? 35] ?? 0) >= m.target; break;
      case 'hoursKids': ok = mean(hoursKidsArr) <= m.target + 0.01; break;
      case 'hhHoursKids': ok = mean(hhHoursKidsArr) <= m.target + 0.01; break;
      case 'hoursLate': ok = mean(hoursLateArr) <= m.target + 0.01; break;
      case 'nw': ok = nwRetire + pensionPV >= m.target; break;
      case 'noInherit': ok = nwRetire + pensionPV - inheritanceReceived * Math.pow(1.04, Math.max(0, L.retireAge - H.inheritAge)) >= (sc.milestones.find((x) => x.kind === 'nw')?.target ?? 1e7); break;
    }
    ms[m.id] = ok;
  }
  const joint = sc.milestones.filter((m) => m.enabled && m.joint).every((m) => ms[m.id]);

  return {
    years, firstNode: attend ? first.node : 'nl_pa', firstEmployer: first.employer, firstCat: attend ? first.cat : 'nolaw', rankFinal: ranks.rFinal,
    buyAge, fiAge, lifetimeLuke, lifetimeEv, nwRetire, pensionPV, shortfallYears, milestones: ms, joint, lukeNodes, barPassedFirst, borrowed,
  };
}

function summerPay(sc: Scenario, which: 'l1' | 'l2'): number {
  const code = sc.internships[which];
  const map: Record<string, number> = { biglaw: 45000, large: 35000, mid: 22000, small: 12000, business: 18000, government: 6000, pi: 5000, clerk: 3000, other: 4000 };
  let cat: Cat | null = null;
  if (code.startsWith('emp:')) cat = EMPLOYER_BY_ID[code.slice(4)]?.cat ?? null;
  else if (code === 'cat:auto') return which === 'l1' ? 6000 : 20000;
  else cat = ({ 'cat:biglaw': 'biglaw', 'cat:large': 'large', 'cat:mid': 'mid', 'cat:small': 'small', 'cat:business': 'business', 'cat:tech': 'business', 'cat:gov': 'government', 'cat:da': 'government', 'cat:reg': 'government', 'cat:pi': 'pi', 'cat:pd': 'pi', 'cat:judicial': 'clerk', 'cat:research': 'other', 'cat:compliance': 'business' } as Record<string, Cat>)[code] ?? null;
  return cat ? map[cat] : 0;
}
