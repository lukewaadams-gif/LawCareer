// Taxes, payroll, student loans and mortgages. Pure functions, real 2026 dollars unless stated.

import { CA, FED, LOANS, type Bracket } from '../data/tax';

export function bracketTax(income: number, brackets: Bracket[]): number {
  let tax = 0, prev = 0;
  for (const [top, rate] of brackets) {
    if (income <= prev) break;
    tax += (Math.min(income, top) - prev) * rate;
    prev = top;
  }
  return Math.max(0, tax);
}

export interface TaxInput {
  wages: number[]; // per earner (W-2 incl. bonus/RSU)
  pretax: number[]; // per earner pre-tax retirement deferrals (401k/457/pension)
  married: boolean;
  kids: number; // under 17
  mortgageInterest: number;
  propertyTax: number;
  year: number;
  investIncome?: number;
}

export interface TaxResult { federal: number; state: number; payroll: number; total: number; agi: number; marginal: number }

export function computeTax(t: TaxInput): TaxResult {
  const fedP = t.married ? FED.mfj : FED.single;
  const caP = t.married ? CA.mfj : CA.single;
  const filers = t.married ? [t.wages.reduce((a, b) => a + b, 0)] : t.wages;
  const pretaxFilers = t.married ? [t.pretax.reduce((a, b) => a + b, 0)] : t.pretax;
  let federal = 0, state = 0, marginal = 0, agiTot = 0;
  filers.forEach((w, i) => {
    const agi = Math.max(0, w - pretaxFilers[i] + (i === 0 ? t.investIncome ?? 0 : 0));
    agiTot += agi;
    const kids = i === 0 ? t.kids : 0;
    // State income tax (needed for SALT)
    const caTaxable = Math.max(0, agi - caP.std);
    let ca = bracketTax(caTaxable, caP.brackets) - kids * CA.dependentCredit;
    if (agi > CA.mhstThreshold) ca += (agi - CA.mhstThreshold) * CA.mhst;
    ca = Math.max(0, ca);
    // SALT cap with high-income phase-down; reverts to $10k from 2030 under current law
    let cap = t.year >= FED.saltRevertYear ? FED.saltFloor : FED.saltCap;
    if (t.year < FED.saltRevertYear && agi > FED.saltPhaseStart) cap = Math.max(FED.saltFloor, cap - 0.3 * (agi - FED.saltPhaseStart));
    const share = t.married ? 1 : i === 0 ? 1 : 0;
    const itemized = Math.min(ca + t.propertyTax * share, cap) + t.mortgageInterest * share;
    const ded = Math.max(fedP.std, itemized);
    const taxable = Math.max(0, agi - ded);
    let fed = bracketTax(taxable, fedP.brackets);
    const phaseStart = t.married ? FED.ctcPhaseout.mfj : FED.ctcPhaseout.single;
    const ctc = Math.max(0, kids * FED.ctc - Math.max(0, Math.ceil((agi - phaseStart) / 1000)) * 50);
    fed = Math.max(0, fed - ctc);
    federal += fed; state += ca;
    const top = fedP.brackets.find(([b]) => taxable <= b)?.[1] ?? 0.37;
    const caTop = caP.brackets.find(([b]) => caTaxable <= b)?.[1] ?? 0.123;
    marginal = Math.max(marginal, top + caTop);
  });
  // Payroll per earner
  let payroll = 0;
  const totalWages = t.wages.reduce((a, b) => a + b, 0);
  for (const w of t.wages) {
    payroll += Math.min(w, FED.ssWageBase) * FED.ssRate + w * FED.medicare + w * CA.sdi;
  }
  const amt = t.married ? FED.addlMedicareThreshold.mfj : FED.addlMedicareThreshold.single;
  payroll += Math.max(0, totalWages - amt) * FED.addlMedicare;
  return { federal, state, payroll, total: federal + state + payroll, agi: agiTot, marginal };
}

// ───────── student loans ─────────
export function standardTermYears(principal: number): number {
  return LOANS.standardTerms.find((t) => principal <= t.upTo)!.years;
}

export function amortPayment(principal: number, rate: number, years: number): number {
  if (principal <= 0) return 0;
  if (rate === 0) return principal / years;
  return (principal * rate) / (1 - Math.pow(1 + rate, -years));
}

export function rapPayment(agi: number, dependents: number): number {
  const band = LOANS.rap.bands.find(([top]) => agi <= top)!;
  const raw = agi * band[1] - dependents * LOANS.rap.perDependent;
  return Math.max(LOANS.rap.minAnnual, raw);
}

// ───────── mortgage ─────────
export function mortgagePayment(principal: number, rate: number, years = 30): number {
  const r = rate / 12, n = years * 12;
  if (principal <= 0) return 0;
  return ((principal * r) / (1 - Math.pow(1 + r, -n))) * 12;
}

export function requiredIncome(price: number, downPct: number, rate: number, propTax: number, insurance: number, maxFront: number): number {
  const piti = mortgagePayment(price * (1 - downPct), rate) + price * (propTax + insurance);
  return piti / maxFront;
}
