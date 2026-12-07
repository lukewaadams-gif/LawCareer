import type { Brackets, TaxParams } from '../data/tax';
import type { Location } from '../data/locations';

export function bracketTax(income: number, br: Brackets, scale = 1): { tax: number; marginal: number } {
  let tax = 0, prev = 0, marginal = br[0][1];
  if (income <= 0) return { tax: 0, marginal };
  for (const [cap0, rate] of br) {
    const cap = cap0 === Infinity ? Infinity : cap0 * scale;
    if (income > prev) { tax += (Math.min(income, cap) - prev) * rate; marginal = rate; }
    if (income <= cap) break;
    prev = cap;
  }
  return { tax, marginal };
}

export interface TaxInput {
  year: number;
  married: boolean;
  wages: [number, number]; // W-2 gross per person (Luke, Evelyn)
  pretax: [number, number]; // 401k/403b/457 + pension pick-ups (reduce income tax, not FICA)
  ficaExempt: [boolean, boolean]; // not covered by Social Security (e.g., CalSTRS teachers)
  otherOrdinary: number; // pensions, pre-tax withdrawals, taxable SS portion
  mortgageInterest: number;
  mortgageBalance: number;
  propertyTax: number;
  kidsUnder17: number;
  loc: Location;
}
export interface TaxOut { fed: number; state: number; local: number; fica: number; total: number; marginal: number; agi: number; effective: number }

export function computeTax(t: TaxParams, x: TaxInput, indexing: number): TaxOut {
  const scale = Math.pow(1 + indexing, x.year - t.year);
  const agi = Math.max(0, x.wages[0] + x.wages[1] - x.pretax[0] - x.pretax[1] + x.otherOrdinary);
  const mfj = x.married;
  // ---- state ----
  let state = 0, stateMarg = 0, local = 0;
  const st = x.loc.state;
  if (st === 'CA') {
    const ded = (mfj ? t.ca.stdMfj : t.ca.stdSingle) * scale;
    const r = bracketTax(Math.max(0, agi - ded), mfj ? t.ca.mfj : t.ca.single, scale);
    state = Math.max(0, r.tax - t.ca.exemptCredit * (mfj ? 2 : 1) * scale) + Math.max(0, agi - 1e6) * t.ca.mhst;
    stateMarg = r.marginal + (agi > 1e6 ? t.ca.mhst : 0);
  } else if (st === 'PA') {
    state = (x.wages[0] + x.wages[1] + x.otherOrdinary * 0) * t.pa.rate; // PA taxes wages before 401k deferrals; retirement income exempt
    stateMarg = t.pa.rate;
  } else if (st === 'NY') {
    const r = bracketTax(Math.max(0, agi - t.ny.std * (mfj ? 1 : 0.5) * scale), mfj ? t.ny.mfj : t.ny.single, scale);
    state = r.tax; stateMarg = r.marginal;
  } else if (st === 'DC') {
    const r = bracketTax(Math.max(0, agi - t.dc.std * (mfj ? 1 : 0.5) * scale), t.dc.brackets, scale);
    state = r.tax; stateMarg = r.marginal;
  }
  if (x.loc.localTax === 'philly') { local = (x.wages[0] + x.wages[1]) * t.philly.residentWage; stateMarg += t.philly.residentWage; }
  if (x.loc.localTax === 'nyc') { const r = bracketTax(agi, mfj ? t.nyc.mfj : t.nyc.single, scale); local = r.tax; stateMarg += r.marginal; }
  // SDI (California, employee-paid, uncapped)
  const sdi = st === 'CA' ? (x.wages[0] + x.wages[1]) * t.ca.sdi : 0;

  // ---- federal ----
  const std = (mfj ? t.fed.stdMfj : t.fed.stdSingle) * scale;
  const capYear = Math.min(Math.max(x.year, 2026), 2030);
  let saltCap = (t.saltCap[capYear] ?? 10000) * (mfj ? 1 : 1);
  if (x.year < 2030) saltCap = Math.max(10000, saltCap - 0.3 * Math.max(0, agi - t.saltPhaseStart * Math.pow(1.01, capYear - 2026)));
  const salt = Math.min(saltCap, state + local + sdi + x.propertyTax);
  const mortInt = x.mortgageBalance > 0 ? x.mortgageInterest * Math.min(1, t.mortgageDebtCap / x.mortgageBalance) : 0;
  const itemized = salt + mortInt;
  const taxable = Math.max(0, agi - Math.max(std, itemized));
  const fedR = bracketTax(taxable, mfj ? t.fed.mfj : t.fed.single, scale);
  const phase = (mfj ? t.fed.ctcPhaseMfj : t.fed.ctcPhaseSingle);
  const ctc = Math.max(0, x.kidsUnder17 * t.fed.ctc * scale - Math.max(0, Math.ceil((agi - phase) / 1000)) * 50);
  const fed = Math.max(0, fedR.tax - ctc);

  // ---- FICA (per person) ----
  let fica = 0;
  for (let i = 0; i < 2; i++) {
    const w = x.wages[i];
    if (w <= 0) continue;
    if (!x.ficaExempt[i]) fica += Math.min(w, t.fica.ssWageBase * Math.pow(1.035, x.year - 2026)) * t.fica.ssRate;
    fica += w * t.fica.medRate;
  }
  const wagesTot = x.wages[0] + x.wages[1];
  const addlThresh = mfj ? t.fica.addlMedMfj : t.fica.addlMedSingle; // not indexed by statute
  if (mfj) fica += Math.max(0, wagesTot - addlThresh) * t.fica.addlMedRate;
  else for (const w of x.wages) fica += Math.max(0, w - addlThresh) * t.fica.addlMedRate;
  fica += sdi;

  const total = fed + state + local + fica;
  const gross = wagesTot + x.otherOrdinary;
  return { fed, state, local, fica, total, marginal: fedR.marginal + stateMarg, agi, effective: gross > 0 ? total / gross : 0 };
}
