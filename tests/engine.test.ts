import { describe, it, expect } from 'vitest';
import { DEFAULT_DB, indexDB } from '../src/data/db';
import { DEFAULTS, setPath, mergeDefaults } from '../src/engine/defaults';
import { computeTax, bracketTax } from '../src/engine/tax';
import { calibrate, barPassProb, firstJobProbs, admitProb, funnel } from '../src/engine/access';
import { FIRST_CATS } from '../src/data/schools';
import { newLoans, borrow, startRepay, payYear, loanBalance, rapPayment, stdTerm, pensionBenefit, socialSecurityPIA, mortgagePayment } from '../src/engine/finance';
import { simulate } from '../src/engine/simulate';
import { runMC, bands } from '../src/engine/montecarlo';
import { milestoneProb, DEFAULT_MILESTONES } from '../src/engine/analysis';
import { gridP } from './grid';

const ix = indexDB(DEFAULT_DB);
const sv = ix.loc.get('siliconvalley')!;
const tx = (o: Partial<Parameters<typeof computeTax>[1]>) => computeTax(DEFAULT_DB.tax, { year: 2026, married: true, wages: [0, 0], pretax: [0, 0], ficaExempt: [false, false], otherOrdinary: 0, mortgageInterest: 0, mortgageBalance: 0, propertyTax: 0, kidsUnder17: 0, loc: sv, ...o }, 0);

describe('tax', () => {
  it('applies 2026 federal MFJ brackets', () => {
    // taxable 100,000: 24,800×10% + 75,200×12% = 11,504
    expect(bracketTax(100000, DEFAULT_DB.tax.fed.mfj).tax).toBeCloseTo(11504, 0);
    expect(bracketTax(100000, DEFAULT_DB.tax.fed.mfj).marginal).toBe(0.12);
  });
  it('computes FICA with the SS wage base and additional Medicare', () => {
    const r = tx({ wages: [300000, 0], loc: ix.loc.get('dc')! });
    const expected = 184500 * 0.062 + 300000 * 0.0145 + (300000 - 250000) * 0.009;
    expect(r.fica).toBeCloseTo(expected, 0);
  });
  it('charges California SDI and state tax', () => {
    const r = tx({ wages: [100000, 50000] });
    expect(r.state).toBeGreaterThan(3000);
    expect(r.fica).toBeGreaterThan(150000 * 0.0765);
  });
  it('is monotone in income and zero at zero', () => {
    expect(tx({}).total).toBe(0);
    let prev = -1;
    for (const w of [20000, 80000, 200000, 500000, 1500000]) { const t = tx({ wages: [w, 0] }).total; expect(t).toBeGreaterThan(prev); prev = t; }
  });
  it('gives a child tax credit', () => {
    expect(tx({ wages: [150000, 0], kidsUnder17: 2 }).fed).toBeCloseTo(tx({ wages: [150000, 0] }).fed - 4400, 0);
  });
});

describe('access model calibration', () => {
  for (const s of DEFAULT_DB.schools) {
    it(`${s.short}: uniform-rank class reproduces observed outcomes`, () => {
      const cal = calibrate(s);
      expect(cal.fitError).toBeLessThan(0.002);
      const avg = Object.fromEntries(FIRST_CATS.map((c) => [c, 0])) as Record<string, number>;
      for (const p of gridP) { const pr = firstJobProbs(ix, DEFAULTS, s.id, p, p, { techEdge: false, recession: false }, false); for (const c of FIRST_CATS) avg[c] += pr[c] / gridP.length; }
      for (const c of FIRST_CATS) expect(Math.abs(avg[c] - s.outcomes[c] / 100)).toBeLessThan(0.01);
    });
    it(`${s.short}: bar passage averages to the school rate and rises with rank`, () => {
      const avg = gridP.reduce((x, p) => x + barPassProb(s, p), 0) / gridP.length;
      expect(Math.abs(avg - s.barPass)).toBeLessThan(0.005);
      expect(barPassProb(s, 0.9)).toBeGreaterThan(barPassProb(s, 0.1));
    });
  }
  it('large-firm odds rise with rank; unemployment falls', () => {
    const lo = firstJobProbs(ix, DEFAULTS, 'scu', 0.1, 0.1, { techEdge: false, recession: false });
    const hi = firstJobProbs(ix, DEFAULTS, 'scu', 0.9, 0.9, { techEdge: false, recession: false });
    expect(hi.firm501).toBeGreaterThan(lo.firm501 * 3);
    expect(hi.unemployed).toBeLessThan(lo.unemployed);
    const sum = FIRST_CATS.reduce((x, c) => x + hi[c], 0);
    expect(sum).toBeCloseTo(1, 6);
  });
  it('overrides fix a category and rescale the rest', () => {
    const a = setPath(DEFAULTS, 'access.override', { firm501: 40 });
    const p = firstJobProbs(ix, a, 'scu', 0.5, 0.5, { techEdge: false, recession: false });
    expect(p.firm501).toBeCloseTo(0.4, 6);
    expect(FIRST_CATS.reduce((x, c) => x + p[c], 0)).toBeCloseTo(1, 6);
  });
  it('admission rises with LSAT; funnel is ordered', () => {
    const s = ix.school.get('ucsf')!;
    expect(admitProb(s, 168, 3.5)).toBeGreaterThan(admitProb(s, 158, 3.5));
    const f = funnel(0.1, 'firm501');
    expect(f.qualify).toBeGreaterThanOrEqual(f.competitive); expect(f.competitive).toBeGreaterThanOrEqual(f.interview); expect(f.interview).toBeGreaterThanOrEqual(f.offer); expect(f.offer).toBeGreaterThanOrEqual(f.enter);
  });
});

describe('loans, pensions, Social Security', () => {
  it('borrows federal up to the cap, then private, with the origination fee', () => {
    const l = newLoans(0.095);
    const b = borrow(l, 80000, 0.0807, 0.01057, 50000, 200000);
    expect(b.fed).toBe(50000);
    expect(b.priv).toBeCloseTo(80000 - 50000 * (1 - 0.01057), 2);
  });
  it('standard plan amortizes to zero over its term', () => {
    const l = newLoans(0.095);
    borrow(l, 60000, 0.08, 0, 100000, 200000);
    startRepay(l);
    expect(stdTerm(60000)).toBe(20);
    for (let y = 0; y < 20; y++) payYear(l, 'standard', 100000, 0, false, 0, true, 2031 + y);
    expect(loanBalance(l)).toBeLessThan(5);
  });
  it('RAP: 1–10% of AGI, dependent reduction, $10/month minimum', () => {
    expect(rapPayment(5000, 0)).toBe(120);
    expect(rapPayment(55000, 0)).toBeCloseTo(0.05 * 55000, 6);
    expect(rapPayment(250000, 2)).toBeCloseTo(0.1 * 250000 - 1200, 6);
  });
  it('PSLF forgives after 10 qualifying years when policy holds', () => {
    const l = newLoans(0.095);
    borrow(l, 150000, 0.08, 0, 200000, 200000);
    startRepay(l);
    let forgiven = 0;
    for (let y = 0; y < 10; y++) forgiven += payYear(l, 'pslf', 90000, 0, true, 0, true, 2031 + y).forgiven;
    expect(forgiven).toBeGreaterThan(50000);
    expect(l.fed).toBe(0);
  });
  it('mortgage payment matches the annuity formula', () => {
    expect(mortgagePayment(800000, 0.0625, 30)).toBeCloseTo(59700, -2);
  });
  it('CalPERS PEPRA 2% at 62', () => {
    const b = pensionBenefit({ type: 'calpers', years: 30, pays: [100000, 100000, 100000], endYear: 2060, startAge: 32 }, 62);
    expect(b).toBeCloseTo(60000, 0);
    expect(pensionBenefit({ type: 'calpers', years: 4, pays: [100000], endYear: 2030, startAge: 26 }, 62)).toBe(0); // not vested
  });
  it('Social Security PIA uses bend points', () => {
    const pia = socialSecurityPIA(new Array(35).fill(60000), 1286, 7749);
    const aime = 5000; const exp = (0.9 * 1286 + 0.32 * (aime - 1286)) * 12;
    expect(pia).toBeCloseTo(exp, 0);
  });
});

describe('simulation', () => {
  it('is deterministic for a given seed', () => {
    const r1 = simulate(ix, DEFAULTS, 12345), r2 = simulate(ix, DEFAULTS, 12345);
    expect(r1.summary).toEqual(r2.summary);
    expect(r1.rows.length).toBe(DEFAULTS.luke.birthYear + DEFAULTS.sim.endAge - DEFAULTS.sim.startYear + 1);
  });
  it('balance sheet identity holds every year', () => {
    const r = simulate(ix, DEFAULTS, 777);
    for (const x of r.rows) expect(x.nw).toBeCloseTo(x.cash + x.taxable + x.retirement + x.homeValue - x.mortgage - x.loans - x.shortfall, 0);
  });
  it('no-law counterfactual has no tuition or loans', () => {
    const r = simulate(ix, DEFAULTS, 9, { noLaw: true });
    expect(r.summary.attended).toBe(false);
    expect(r.rows.every((x) => x.tuition === 0 && x.loans === 0)).toBe(true);
  });
  it('handles boundary inputs without NaN', () => {
    const extremes = [
      setPath(setPath(DEFAULTS, 'luke.rank1L', 1), 'luke.lsat', 140), setPath(DEFAULTS, 'luke.rank1L', 99),
      setPath(setPath(DEFAULTS, 'family.kids', 4), 'household.livingBase', 90000), setPath(DEFAULTS, 'family.kids', 0),
      setPath(setPath(DEFAULTS, 'invest.eqReturn', 0.03), 'macro.pRecession', 0.35), setPath(DEFAULTS, 'location.timeline', [{ year: 2027, loc: 'siliconvalley' }, { year: 2032, loc: 'nyc' }, { year: 2036, loc: 'philly' }]),
      setPath(DEFAULTS, 'luke.manualPath', [{ year: 2031, node: 'govDA' }, { year: 2036, node: 'legislativeCounsel' }]), setPath(DEFAULTS, 'loans.plan', 'pslf'),
      setPath(DEFAULTS, 'housing.mode', 'buyYear'), setPath(DEFAULTS, 'evelyn.path', 'phd'), setPath(DEFAULTS, 'luke.school', 'berkeley'),
    ];
    for (const a of extremes) for (const seed of [1, 2, 3]) {
      const r = simulate(ix, a, seed);
      for (const x of r.rows) for (const v of Object.values(x)) if (typeof v === 'number') expect(Number.isFinite(v)).toBe(true);
    }
  });
  it('merges partial saved assumptions with defaults', () => {
    const m = mergeDefaults({ luke: { lsat: 170 } });
    expect(m.luke.lsat).toBe(170);
    expect(m.evelyn.startPay).toBe(DEFAULTS.evelyn.startPay);
  });
  it('Monte Carlo percentiles are ordered and milestones are probabilities', () => {
    const r = runMC(DEFAULT_DB, DEFAULTS, 200);
    for (const b of bands(r, 'nw', true)) { expect(b.p[5]).toBeLessThanOrEqual(b.p[50]); expect(b.p[50]).toBeLessThanOrEqual(b.p[95]); }
    for (const m of DEFAULT_MILESTONES) { const p = milestoneProb(r, m).p; expect(p).toBeGreaterThanOrEqual(0); expect(p).toBeLessThanOrEqual(1); }
    const r2 = runMC(DEFAULT_DB, DEFAULTS, 200);
    expect(r2.summaries.map((s) => s.nw45)).toEqual(r.summaries.map((s) => s.nw45));
  });
  it('higher expected rank raises BigLaw entry odds across simulations', () => {
    const lo = runMC(DEFAULT_DB, setPath(DEFAULTS, 'luke.rank1L', 20), 300), hi = runMC(DEFAULT_DB, setPath(DEFAULTS, 'luke.rank1L', 85), 300);
    const share = (r: typeof lo) => r.summaries.filter((s) => s.firstCat === 'firm501').length / r.n;
    expect(share(hi)).toBeGreaterThan(share(lo) * 2);
  });
});
