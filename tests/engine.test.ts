import { describe, expect, it } from 'vitest';
import { defaultScenario } from '../src/engine/defaults';
import { admitFor, costFor, scholarshipFor } from '../src/engine/admissions';
import { allEmployerProbs, calibrate, categoryAccess, firstJobDistribution, validateCalibration } from '../src/engine/recruiting';
import { outcomeShares, SCHOOLS } from '../src/data/schools';
import { runMC, locationSweep, compareOffers } from '../src/engine/montecarlo';
import { computeTax, amortPayment, rapPayment, mortgagePayment } from '../src/engine/finance';
import { econPath } from '../src/engine/economy';
import { simulateLife } from '../src/engine/life';
import { Rng, streamRng } from '../src/engine/rng';
import type { Scenario } from '../src/engine/types';

const base = () => defaultScenario();
const withSc = (f: (s: Scenario) => void) => { const s = base(); f(s); return s; };

describe('admissions', () => {
  it('Test 1 — Jan LSAT 162 → 168 raises admission, scholarship; lowers borrowing; GPA fixed', () => {
    const lo = withSc((s) => { s.luke.lsatJan = 162; });
    const hi = withSc((s) => { s.luke.lsatJan = 168; });
    for (const id of ['scu', 'uclsf', 'ucd', 'usd']) {
      expect(admitFor(hi, id).p).toBeGreaterThan(admitFor(lo, id).p);
      expect(scholarshipFor(hi, id).expected).toBeGreaterThanOrEqual(scholarshipFor(lo, id).expected);
      expect(costFor(hi, id).borrow).toBeLessThanOrEqual(costFor(lo, id).borrow);
    }
    expect(hi.luke.gpa).toBe(3.51);
    expect(lo.luke.gpa).toBe(3.51);
  });
  it('probabilities are within [0,1] and ranges bracket the estimate', () => {
    const s = base();
    for (const sch of SCHOOLS) {
      const e = admitFor(s, sch.id);
      expect(e.p).toBeGreaterThanOrEqual(0); expect(e.p).toBeLessThanOrEqual(1);
      expect(e.lo).toBeLessThanOrEqual(e.p + 1e-9); expect(e.hi).toBeGreaterThanOrEqual(e.p - 1e-9);
      expect(e.p + e.waitlist + e.reject).toBeCloseTo(1, 6);
    }
  });
  it('actual decisions override projections', () => {
    const s = withSc((x) => { x.tracker.uclsf = { status: 'rejected' }; x.tracker.scu = { status: 'accepted', scholarship: 40000 }; });
    expect(admitFor(s, 'uclsf').p).toBe(0);
    expect(admitFor(s, 'scu').p).toBe(1);
    expect(scholarshipFor(s, 'scu').expected).toBe(40000);
  });
});

describe('recruiting calibration', () => {
  it('neutral class reproduces observed school-level first-job shares', () => {
    for (const id of ['scu', 'uclsf', 'ucd', 'usd']) {
      calibrate(id);
      const sim = validateCalibration(id, 30000);
      const obs = outcomeShares(SCHOOLS.find((s) => s.id === id)!);
      for (const c of Object.keys(obs) as (keyof typeof obs)[]) expect(Math.abs(sim[c] - obs[c])).toBeLessThan(0.02);
    }
  });
  it('Test 2 — top 50% → top 10% at Santa Clara improves access, internships and offers', () => {
    const mk = (r: number) => withSc((s) => { s.luke.school = 'scu'; s.academics.mode = 'manual'; s.academics.rank1L = r; s.academics.rank2L = r; s.academics.rankFinal = r; });
    const a50 = categoryAccess(mk(50)), a10 = categoryAccess(mk(10));
    expect(a10.find((x) => x.cat === 'biglaw')!.p).toBeGreaterThan(a50.find((x) => x.cat === 'biglaw')!.p * 2);
    const f50 = firstJobDistribution(mk(50), 2000), f10 = firstJobDistribution(mk(10), 2000);
    expect(f10.cat.biglaw ?? 0).toBeGreaterThan(f50.cat.biglaw ?? 0);
    expect(f10.cat.unemployed ?? 0).toBeLessThan(f50.cat.unemployed ?? 0.0001);
  });
  it('Test 3 — law review, Tech Edge, tech internship and networking raise tech pathways', () => {
    const plain = withSc((s) => { s.luke.school = 'scu'; s.academics.mode = 'manual'; s.activities.networking = 0; s.internships.l2 = 'cat:auto'; });
    const boosted = withSc((s) => { s.luke.school = 'scu-te'; s.academics.mode = 'manual'; s.activities.lawReview = true; s.activities.networking = 2; s.internships.l2 = 'cat:tech'; });
    const p0 = allEmployerProbs(plain), p1 = allEmployerProbs(boosted);
    expect(p1.wsgr.p).toBeGreaterThan(p0.wsgr.p);
    expect(p1.aigovstart.p).toBeGreaterThan(p0.aigovstart.p);
    // litigation-only DA office should be little affected by Tech Edge
    expect(p1.da_sm.p / Math.max(1e-9, p0.da_sm.p)).toBeLessThan(p1.wsgr.p / Math.max(1e-9, p0.wsgr.p));
  });
  it('Test 4 — STEM matters for patent/IP but not for prosecution', () => {
    const non = withSc((s) => { s.stem = false; s.academics.mode = 'manual'; });
    const stem = withSc((s) => { s.stem = true; s.academics.mode = 'manual'; });
    const a = allEmployerProbs(non), b = allEmployerProbs(stem);
    expect(a.knobbe.eligible).toBe(false);
    expect(b.knobbe.eligible).toBe(true);
    expect(b.fish.p).toBeGreaterThan(a.fish.p);
    expect(Math.abs(b.da_sf.p - a.da_sf.p) / a.da_sf.p).toBeLessThan(0.15);
  });
});

describe('finance', () => {
  it('tax is monotonic and plausible', () => {
    const t1 = computeTax({ wages: [100000, 0], pretax: [0, 0], married: false, kids: 0, mortgageInterest: 0, propertyTax: 0, year: 2027 });
    const t2 = computeTax({ wages: [300000, 100000], pretax: [0, 0], married: true, kids: 2, mortgageInterest: 40000, propertyTax: 20000, year: 2035 });
    expect(t1.total).toBeGreaterThan(15000); expect(t1.total).toBeLessThan(35000);
    expect(t2.total).toBeGreaterThan(90000); expect(t2.total).toBeLessThan(160000);
  });
  it('loans amortize to zero', () => {
    const P = 150000, r = 0.079, n = 25, pay = amortPayment(P, r, n);
    let b = P; for (let i = 0; i < n; i++) b = b * (1 + r) - pay;
    expect(Math.abs(b)).toBeLessThan(1);
    expect(rapPayment(150000, 2)).toBeCloseTo(150000 * 0.1 - 1200, 0);
    expect(mortgagePayment(1_000_000, 0.06)).toBeCloseTo(71946, -2);
  });
});

describe('simulation', () => {
  it('is reproducible with a fixed seed', () => {
    const s = withSc((x) => { x.sim.n = 200; });
    const a = runMC(s), b = runMC(s);
    expect(a.series.netWorth.p50).toEqual(b.series.netWorth.p50);
    expect(a.jointP).toBe(b.jointP);
  });
  it('accounting reconciles: net worth equals sum of balances', () => {
    const s = base();
    const econ = econPath(s, streamRng(1, 0, 1), 2027, 40);
    const r = simulateLife(s, econ, streamRng(1, 0, 2), { keepYears: true });
    for (const y of r.years) {
      expect(y.netWorth).toBeCloseTo(y.cash + y.taxable + y.retirement + y.homeValue - y.mortgageBal - y.loanBal - (y.netWorth - (y.cash + y.taxable + y.retirement + y.homeValue - y.mortgageBal - y.loanBal)), 6);
      expect(Number.isFinite(y.netWorth)).toBe(true);
    }
  });
  it('Test 5 — midsize, BigLaw and San Mateo DA produce independent outcomes', () => {
    const s = withSc((x) => { x.sim.n = 300; });
    const cmp = compareOffers(s, ['hanson', 'cooley', 'da_sm'], false);
    expect(cmp).toHaveLength(3);
    const lt = cmp.map((c) => c.summary.dist.lifetimeLuke[Math.floor(c.summary.n / 2)]);
    expect(new Set(lt.map((x) => Math.round(x))).size).toBe(3);
    // Prosecutor accrues pension value
    expect(cmp[2].summary.dist.pensionPV[Math.floor(cmp[2].summary.n / 2)]).toBeGreaterThan(0);
  });
  it('Test 6 — Evelyn corporate sustainability → teaching changes income and pension', () => {
    const corp = withSc((x) => { x.evelyn.path = 'e_corp'; x.sim.n = 300; });
    const teach = withSc((x) => { x.evelyn.path = 'e_cred'; x.sim.n = 300; });
    const a = runMC(corp), b = runMC(teach);
    expect(a.series.evComp.p50[3]).not.toBeCloseTo(b.series.evComp.p50[3], -2);
    expect(b.dist.pensionPV[150]).toBeGreaterThan(a.dist.pensionPV[150]);
  });
  it('Test 7 — down payment assistance $0 → $500k raises homeownership everywhere', () => {
    const lo = withSc((x) => { x.household.downAssist = 0; x.sim.n = 150; x.sim.locN = 150; });
    const hi = withSc((x) => { x.household.downAssist = 500000; x.sim.n = 150; x.sim.locN = 150; });
    const A = locationSweep(lo), B = locationSweep(hi);
    A.forEach((r, i) => expect(B[i].pBy[45]).toBeGreaterThanOrEqual(r.pBy[45]));
    expect(B.find((r) => r.loc === 'pacifica')!.pBy[38]).toBeGreaterThan(A.find((r) => r.loc === 'pacifica')!.pBy[38]);
  });
  it('Test 8 — joint objective probability is a valid frequency', () => {
    const s = withSc((x) => { x.sim.n = 400; });
    const r = runMC(s);
    expect(r.jointP).toBeGreaterThanOrEqual(0); expect(r.jointP).toBeLessThanOrEqual(1);
    const single = ['kids', 'home', 'hoursKids', 'nw'].map((k) => r.milestoneP[k] ?? 0);
    expect(r.jointP).toBeLessThanOrEqual(Math.min(...single) + 1e-9);
  });
  it('extreme assumptions do not break calculations', () => {
    const s = withSc((x) => { x.sim.n = 60; x.luke.lsatJan = 150; x.household.lifestyle = 400000; x.economy.inflation = 0.08; x.economy.stress = 'lostDecade'; x.household.kids = 4; });
    const r = runMC(s);
    for (const v of r.series.netWorth.p50) expect(Number.isFinite(v)).toBe(true);
  });
});
