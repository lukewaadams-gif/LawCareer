import type { PensionType } from '../data/careers';
import { clamp } from './rng';

// ------------------------------- Student loans -------------------------------
export interface LoanState {
  fed: number; priv: number; fedRateW: number; privRate: number; // balances incl. capitalized interest; weighted fed rate
  fedAccrued: number; privAccrued: number;
  disbursedFed: number; disbursedPriv: number; // cumulative principal disbursed (for caps)
  inRepay: boolean; refinanced: boolean; pslfYears: number; repayYears: number; forgiven: number; forgivenTax: number;
  stdPayment: number; privPayment: number; paidOffYear: number | null;
}
export const newLoans = (privRate: number): LoanState => ({ fed: 0, priv: 0, fedRateW: 0, privRate, fedAccrued: 0, privAccrued: 0, disbursedFed: 0, disbursedPriv: 0, inRepay: false, refinanced: false, pslfYears: 0, repayYears: 0, forgiven: 0, forgivenTax: 0, stdPayment: 0, privPayment: 0, paidOffYear: null });
export const loanBalance = (l: LoanState) => l.fed + l.priv + l.fedAccrued + l.privAccrued;

// Borrow `need` dollars of net proceeds: federal first (annual and aggregate caps, origination fee), then private.
export function borrow(l: LoanState, need: number, fedRate: number, origFee: number, annualCapLeft: number, aggCap: number) {
  if (need <= 0) return { fed: 0, priv: 0 };
  const fedRoom = Math.max(0, Math.min(annualCapLeft, aggCap - l.disbursedFed));
  const fedGross = Math.min(fedRoom, need / (1 - origFee));
  const fedNet = fedGross * (1 - origFee);
  const privNet = Math.max(0, need - fedNet);
  if (fedGross > 0) { l.fedRateW = (l.fedRateW * l.fed + fedRate * fedGross) / (l.fed + fedGross || 1); l.fed += fedGross; l.disbursedFed += fedGross; }
  if (privNet > 0) { l.priv += privNet; l.disbursedPriv += privNet; }
  return { fed: fedGross, priv: privNet };
}
// In-school / grace accrual (simple interest, capitalized when repayment begins).
export function accrue(l: LoanState, frac = 1) { l.fedAccrued += l.fed * l.fedRateW * frac; l.privAccrued += l.priv * l.privRate * frac; }

const annuity = (P: number, r: number, n: number) => (P <= 0 ? 0 : r === 0 ? P / n : (P * r) / (1 - Math.pow(1 + r, -n)));
// OBBBA tiered standard plan term by balance at repayment entry.
export const stdTerm = (bal: number) => (bal < 25000 ? 10 : bal < 50000 ? 15 : bal < 100000 ? 20 : 25);

export function startRepay(l: LoanState) {
  l.fed += l.fedAccrued; l.fedAccrued = 0; l.priv += l.privAccrued; l.privAccrued = 0;
  l.inRepay = true;
  l.stdPayment = annuity(l.fed, l.fedRateW, stdTerm(l.fed));
  l.privPayment = annuity(l.priv, l.privRate, 10);
}
export function refinance(l: LoanState, rate: number) {
  const tot = l.fed + l.priv;
  l.fed = 0; l.priv = tot; l.privRate = rate; l.refinanced = true; l.privPayment = annuity(tot, rate, 10);
}

// Repayment Assistance Plan payment (annual), per OBBBA: 1%–10% of AGI in $10k bands, $50/month per dependent
// reduction, $10/month minimum. Unpaid interest waived; principal matched up to $50/month.
export function rapPayment(agi: number, dependents: number) {
  const rate = agi <= 10000 ? 0 : Math.min(0.1, Math.floor(agi / 10000) * 0.01);
  return Math.max(120, rate * agi - 600 * dependents);
}

export interface PayResult { paid: number; interest: number; forgiven: number }
// One year of repayment. plan: standard | rap | pslf | refinance | aggressive. extra = optional prepayment budget.
export function payYear(l: LoanState, plan: string, agi: number, deps: number, qualifyingPSLF: boolean, extra: number, pslfWorks: boolean, year: number): PayResult {
  let paid = 0, interest = 0, forgiven = 0;
  // private (or refinanced) loans: fixed amortization
  if (l.priv > 0.5) {
    const int = l.priv * l.privRate; interest += int;
    const pay = Math.min(l.priv + int, Math.max(l.privPayment, 0));
    l.priv = l.priv + int - pay; paid += pay;
  }
  if (l.fed > 0.5) {
    const int = l.fed * l.fedRateW; interest += int;
    if (plan === 'rap' || plan === 'pslf') {
      const pay = Math.min(rapPayment(agi, deps), l.fed + int);
      let principal = pay - int;
      if (principal < 0) principal = 0; // unpaid interest waived
      if (principal < 600) principal = Math.min(l.fed, principal + Math.min(600 - principal, pay)); // government match
      l.fed = Math.max(0, l.fed - principal); paid += pay;
      l.repayYears++;
      if (plan === 'pslf' && qualifyingPSLF) l.pslfYears++;
      if (plan === 'pslf' && l.pslfYears >= 10 && pslfWorks) { forgiven += l.fed; l.forgiven += l.fed; l.fed = 0; }
      else if (l.repayYears >= 30) { forgiven += l.fed; l.forgiven += l.fed; l.forgivenTax += l.fed; l.fed = 0; }
    } else {
      const pay = Math.min(l.fed + int, l.stdPayment);
      l.fed = l.fed + int - pay; paid += pay; l.repayYears++;
    }
  }
  if (extra > 0 && plan !== 'pslf') {
    // avalanche: highest rate first
    const order = l.privRate >= l.fedRateW ? ['priv', 'fed'] : ['fed', 'priv'];
    let e = extra;
    for (const k of order) { const b = (l as any)[k] as number; const p = Math.min(b, e); (l as any)[k] = b - p; e -= p; paid += p; }
  }
  if (loanBalance(l) < 1 && l.paidOffYear === null && (l.disbursedFed + l.disbursedPriv) > 0) l.paidOffYear = year;
  return { paid, interest, forgiven };
}

// ------------------------------- Pensions -------------------------------
export interface PensionSeg { type: PensionType; years: number; pays: number[]; endYear: number; startAge: number }

export const PENSION_EE_RATE: Record<PensionType, number> = { none: 0, calpers: 0.08, county: 0.08, sfers: 0.085, fers: 0.044, calstrs: 0.10205, judges: 0.08 };
export const PENSION_COLA: Record<PensionType, number> = { none: 0, calpers: 0.02, county: 0.02, sfers: 0.02, fers: 0.015, calstrs: 0.02, judges: 0.025 };

export function pensionFactor(type: PensionType, age: number, years: number): number {
  const lin = (a0: number, f0: number, a1: number, f1: number) => (age <= a0 ? (age < a0 ? 0 : f0) : age >= a1 ? f1 : f0 + ((f1 - f0) * (age - a0)) / (a1 - a0));
  switch (type) {
    case 'calpers': case 'county': return age < 52 ? 0 : age <= 62 ? lin(52, 0.01, 62, 0.02) : lin(62, 0.02, 67, 0.025);
    case 'sfers': return age < 53 ? 0 : lin(53, 0.01, 65, 0.023);
    case 'calstrs': return age < 55 ? 0 : age <= 62 ? lin(55, 0.0116, 62, 0.02) : lin(62, 0.02, 65, 0.024);
    case 'fers': return age < 57 ? 0 : age >= 62 && years >= 20 ? 0.011 : 0.01;
    case 'judges': return age < 65 ? (age >= 60 ? 0.03 : 0) : 0.0375;
    default: return 0;
  }
}
export function pensionBenefit(seg: PensionSeg, startAge: number): number {
  if (seg.years < 5 || seg.type === 'none') return 0; // vesting
  const last = seg.pays.slice(-3);
  const fas = last.reduce((a, b) => a + b, 0) / Math.max(1, last.length);
  const cap = seg.type === 'judges' ? 0.75 : seg.type === 'sfers' ? 0.75 : 1;
  return fas * Math.min(cap, pensionFactor(seg.type, startAge, seg.years) * seg.years);
}

// ------------------------------- Social Security (approximate PIA) -------------------------------
export function socialSecurityPIA(coveredReal: number[], bend1: number, bend2: number): number {
  // coveredReal: annual covered earnings in 2026 dollars (wage-indexing approximated by real dollars)
  const top = [...coveredReal].sort((a, b) => b - a).slice(0, 35);
  const aime = top.reduce((a, b) => a + b, 0) / 420;
  const pia = 0.9 * Math.min(aime, bend1) + 0.32 * clamp(aime - bend1, 0, bend2 - bend1) + 0.15 * Math.max(0, aime - bend2);
  return pia * 12; // annual, 2026 dollars
}

export const mortgagePayment = (P: number, r: number, years: number) => annuity(P, r, years);

// Voluntary prepayment, highest rate first.
export function prepay(l: LoanState, amount: number, year: number) {
  let e = amount;
  const order: ('priv' | 'fed')[] = l.privRate >= l.fedRateW ? ['priv', 'fed'] : ['fed', 'priv'];
  for (const k of order) { const p = Math.min(l[k], e); l[k] -= p; e -= p; }
  if (loanBalance(l) < 1 && l.paidOffYear === null) l.paidOffYear = year;
  return amount - e;
}
