import type { Evidence, Confidence } from '../data/sources';

// Metadata for every user-adjustable assumption: label, range, units, and where the default came from.
export type Fmt = '$' | '%' | 'n' | 'yr' | 'x' | 'pct' | '$m';
export interface Meta { path: string; label: string; min: number; max: number; step: number; fmt: Fmt; ev: Evidence; conf: Confidence; src?: string[]; help?: string }

const m = (path: string, label: string, min: number, max: number, step: number, fmt: Fmt, ev: Evidence, conf: Confidence, help?: string, src?: string[]): Meta => ({ path, label, min, max, step, fmt, ev, conf, help, src });

export const REGISTRY: Meta[] = [
  // Luke — admissions
  m('luke.lsat', 'LSAT (current)', 140, 180, 1, 'n', 'user', 'high', 'Your current score (162).'),
  m('luke.lsatRetake', 'Expected January retake', 140, 180, 1, 'n', 'user', 'medium', 'Schools use the highest score; the model uses max(current, retake).'),
  m('luke.gpa', 'Undergraduate GPA', 2.5, 4.0, 0.01, 'n', 'user', 'high'),
  m('luke.enrollYear', 'Enrollment year', 2027, 2030, 1, 'yr', 'user', 'high'),
  m('luke.pTechEdge', 'Chance of Tech Edge admission', 0, 1, 0.05, '%', 'illustrative', 'low', 'Used only when Tech Edge is set to "model".'),
  m('luke.scholarshipUncertainty', 'Scholarship uncertainty (sd)', 0, 0.8, 0.05, '%', 'illustrative', 'low'),
  m('luke.scholarshipRetention', 'Scholarship kept if condition missed', 0, 1, 0.05, '%', 'illustrative', 'low', 'Share of the award retained in 2L/3L when the GPA/rank condition is not met.'),
  // rank
  m('luke.rank1L', 'Expected 1L class rank (percentile, 100 = top)', 1, 99, 1, 'pct', 'user', 'low', 'Center of your 1L outcome distribution. 50 = median of the class.'),
  m('luke.rankSpread', '1L outcome uncertainty (logit sd)', 0, 2.5, 0.05, 'n', 'research', 'medium', 'Law school grades are hard to predict from LSAT/GPA (r≈0.3–0.4); 1.1 means a wide range.'),
  m('luke.rankDrift', 'Expected change 1L → graduation (pct pts)', -30, 30, 1, 'n', 'illustrative', 'low'),
  m('luke.rankChangeSd', 'Rank movement after 1L (logit sd)', 0, 1.5, 0.05, 'n', 'research', 'medium', 'Ranks are sticky: most movement happens in 1L.'),
  m('luke.barAdjust', 'Bar-passage adjustment (logit)', -2, 2, 0.05, 'n', 'illustrative', 'low', 'Positive = better prep than the average classmate at the same rank.'),
  // profile
  m('luke.priorExperience', 'Prior professional experience', 0, 10, 1, 'n', 'user', 'medium', 'Gov relations / public affairs background (5 = average 1L).'),
  m('luke.networking', 'Networking', 0, 10, 1, 'n', 'user', 'low'),
  m('luke.interview', 'Interview performance', 0, 10, 1, 'n', 'user', 'low'),
  m('luke.geoTies', 'Geographic ties (Bay Area)', 0, 10, 1, 'n', 'user', 'medium'),
  m('luke.specialization', 'Specialization (tech/privacy/AI)', 0, 10, 1, 'n', 'user', 'low'),
  m('luke.internships', 'Internships / externships', 0, 10, 1, 'n', 'user', 'low'),
  m('luke.relationships', 'Professional relationships', 0, 10, 1, 'n', 'user', 'low'),
  m('luke.effort', 'Job-search effort', 0, 10, 1, 'n', 'user', 'low'),
  m('luke.targets.aiPrivacy', 'Target: AI governance / privacy', 0, 2, 0.1, 'x', 'user', 'medium'),
  m('luke.targets.govAffairs', 'Target: in-house gov affairs', 0, 2, 0.1, 'x', 'user', 'medium'),
  m('luke.targets.bigLaw', 'Target: BigLaw / large firm', 0, 2, 0.1, 'x', 'user', 'medium'),
  m('luke.targets.govRegulatory', 'Target: government / regulatory', 0, 2, 0.1, 'x', 'user', 'medium'),
  m('luke.interimIncome', 'Earnings in 2027 before school', 0, 120000, 1000, '$', 'user', 'medium', 'You are between jobs now; default assumes ~7 months of work.'),
  m('luke.schoolYearIncome', 'Part-time earnings during 2L/3L', 0, 40000, 1000, '$', 'illustrative', 'low'),
  m('luke.biglawExitYear', 'BigLaw exit year (strategy)', 1, 10, 1, 'n', 'user', 'medium'),
  m('luke.retireAge', 'Luke retirement age', 50, 75, 1, 'n', 'user', 'medium'),
  m('luke.k401Pct', 'Luke 401(k) contribution', 0, 0.3, 0.01, '%', 'user', 'medium'),
  m('luke.noLawStartPay', 'No-law-school start pay (2027)', 40000, 140000, 1000, '$', 'user', 'medium', 'Your answer: $55K–$75K. Counterfactual only.'),
  m('luke.leaveMonths', 'Luke parental leave (months)', 0, 6, 0.5, 'n', 'illustrative', 'low'),
  // Evelyn
  m('evelyn.startPay', "Evelyn's current pay", 60000, 200000, 1000, '$', 'user', 'high', 'Your answer: over $90K. Sunnyvale Administrative Analyst range $95,310–$121,642 (2024).', ['sunnyvale-pay']),
  m('evelyn.startTenure', 'Years in current role', 0, 5, 1, 'n', 'user', 'medium'),
  m('evelyn.phdStartYear', 'PhD start year (PhD path)', 2027, 2040, 1, 'yr', 'user', 'low'),
  m('evelyn.teachStartYear', 'Teaching start year (teaching path)', 2027, 2045, 1, 'yr', 'user', 'low'),
  m('evelyn.k457Pct', 'Evelyn 457(b)/401(k) contribution', 0, 0.3, 0.01, '%', 'user', 'medium'),
  m('evelyn.retireAge', 'Evelyn retirement age', 50, 75, 1, 'n', 'user', 'medium'),
  m('evelyn.leaveMonths', 'Evelyn parental leave (months)', 0, 12, 0.5, 'n', 'illustrative', 'low'),
  m('evelyn.leaveReplacement', 'Pay replaced during leave', 0, 1, 0.05, '%', 'research', 'medium', 'California PFL/SDI replace ~60–70% up to a cap.'),
  m('evelyn.partTimeYears', 'Part-time years after first child', 0, 10, 1, 'n', 'illustrative', 'low'),
  m('evelyn.partTimeFraction', 'Part-time pay fraction', 0.3, 1, 0.05, '%', 'illustrative', 'low'),
  // access
  ...(['academic', 'reputation', 'experience', 'networking', 'interview', 'geography', 'specialization', 'internships', 'relationships', 'economy', 'hiringCycle', 'effort', 'relocation'] as const).map((k) =>
    m(`access.w.${k}`, `Weight: ${k === 'hiringCycle' ? 'legal hiring cycle' : k === 'academic' ? 'grades / class rank' : k === 'reputation' ? 'school reputation' : k}`, 0, 3, 0.05, 'x', 'research', 'low', 'Multiplies this factor’s effect in the access model. 1 = calibrated default; 0 removes it.')),
  m('access.techEdgeEffect', 'Tech Edge effect scale', 0, 3, 0.05, 'x', 'research', 'low', 'Tech Edge 2024 class: 100% employed vs 88% school-wide (32 grads; selection effects likely).', ['techedge-marquette']),
  m('access.hiringCycle', 'Legal hiring market at graduation', -1, 1, 0.1, 'n', 'illustrative', 'low', '−1 weak (2009), 0 normal, +1 hot (2021).'),
  // family
  m('family.parentTuitionLow', 'Parent tuition help — low (per year)', 0, 100000, 1000, '$', 'user', 'medium'),
  m('family.parentTuitionHigh', 'Parent tuition help — high (per year)', 0, 100000, 1000, '$', 'user', 'medium'),
  m('family.parentHomeGift', 'Parent help with down payment (2026$)', 0, 500000, 5000, '$', 'user', 'low', 'Default 0: not provided by you.'),
  m('family.marriageYear', 'Marriage year', 2027, 2040, 1, 'yr', 'user', 'medium', 'Your answer: after law school.'),
  m('family.kids', 'Children', 0, 4, 1, 'n', 'user', 'medium'),
  m('family.kid1Year', 'First child (year)', 2028, 2045, 1, 'yr', 'user', 'medium', 'Your answer: mid-2030s.'),
  m('family.kidSpacing', 'Spacing between children (years)', 1, 6, 1, 'n', 'illustrative', 'low'),
  m('family.grandparentCare', 'Share of childcare covered by family', 0, 1, 0.05, '%', 'illustrative', 'low'),
  m('family.kidCost', 'Other costs per child (2026$/yr)', 5000, 40000, 500, '$', 'research', 'medium'),
  m('family.college529', '529 saving per child (2026$/yr)', 0, 20000, 500, '$', 'illustrative', 'low'),
  m('family.privateTuition', 'Private K-12 tuition (2026$/yr)', 10000, 70000, 1000, '$', 'market', 'low'),
  // household
  m('household.startCash', 'Starting cash', 0, 200000, 1000, '$', 'illustrative', 'low', 'Not provided: editable placeholder.'),
  m('household.startRetirement', 'Starting retirement balances', 0, 300000, 1000, '$', 'illustrative', 'low', 'Not provided: editable placeholder.'),
  m('household.startTaxable', 'Starting taxable investments', 0, 300000, 1000, '$', 'illustrative', 'low'),
  m('household.otherDebt', 'Other debt today', 0, 100000, 500, '$', 'illustrative', 'low'),
  m('household.livingBase', 'Core living costs (couple, 2026$/yr)', 15000, 90000, 500, '$', 'research', 'medium', 'Food, utilities, insurance, personal; excludes housing, childcare, transport.'),
  m('household.healthcare', 'Healthcare out-of-pocket (2026$/yr)', 0, 25000, 500, '$', 'research', 'medium'),
  m('household.vacation', 'Travel (2026$/yr)', 0, 40000, 500, '$', 'illustrative', 'low'),
  m('household.discretionaryPct', 'Discretionary spending (% of take-home)', 0, 0.3, 0.01, '%', 'illustrative', 'low'),
  m('household.lifestyleElasticity', 'Lifestyle creep', 0, 1.5, 0.05, 'x', 'research', 'low', 'How much core spending rises with real income above $100k.'),
  m('household.emergencyMonths', 'Emergency fund (months)', 0, 12, 1, 'n', 'user', 'medium'),
  m('household.carPrice', 'Car price (2026$)', 10000, 90000, 1000, '$', 'market', 'medium'),
  m('household.carEvery', 'Replace car every (years)', 4, 20, 1, 'n', 'illustrative', 'low'),
  m('household.retireSpendRatio', 'Retirement spending vs. working years', 0.5, 1.2, 0.05, '%', 'research', 'medium'),
  // housing
  m('housing.buyYear', 'Target purchase year', 2028, 2060, 1, 'yr', 'user', 'low'),
  m('housing.customPrice', 'Custom home price (2026$)', 300000, 5000000, 10000, '$', 'user', 'low'),
  m('housing.downPct', 'Down payment', 0.035, 0.5, 0.005, '%', 'user', 'medium'),
  m('housing.rate', 'Mortgage rate', 0.03, 0.1, 0.00125, '%', 'market', 'medium', '30-year fixed, late 2026 ≈ 6.0–6.5%.'),
  m('housing.rateSd', 'Rate uncertainty at purchase', 0, 0.025, 0.001, '%', 'illustrative', 'low'),
  m('housing.closingPct', 'Closing costs', 0, 0.06, 0.0025, '%', 'market', 'medium'),
  m('housing.sellPct', 'Selling costs', 0, 0.1, 0.0025, '%', 'market', 'medium'),
  m('housing.maintPct', 'Maintenance (% of value)', 0, 0.03, 0.001, '%', 'research', 'medium'),
  m('housing.appreciationSd', 'Home-price volatility', 0, 0.2, 0.005, '%', 'research', 'medium'),
  m('housing.frontRatio', 'Comfortable housing cost / gross', 0.15, 0.5, 0.01, '%', 'research', 'medium'),
  m('housing.backRatio', 'Comfortable total debt / gross', 0.2, 0.55, 0.01, '%', 'research', 'medium'),
  m('housing.qualifyDTI', 'Lender max DTI', 0.3, 0.55, 0.01, '%', 'market', 'medium'),
  m('housing.reserveMonths', 'Reserves after closing (months)', 0, 24, 1, 'n', 'illustrative', 'low'),
  // loans
  m('loans.fedRate', 'Federal Direct Unsubsidized rate (2026-27)', 0.04, 0.12, 0.0005, '%', 'government', 'high', '8.07% fixed for grad/professional loans first disbursed 7/1/2026–6/30/2027.', ['fsa-rates-2627']),
  m('loans.futureRate', 'Federal rate in later years', 0.04, 0.12, 0.0005, '%', 'illustrative', 'low'),
  m('loans.origFee', 'Federal origination fee', 0, 0.05, 0.0001, '%', 'government', 'high', '', ['fsa-rates-2627']),
  m('loans.privateRate', 'Private loan rate', 0.04, 0.16, 0.0025, '%', 'market', 'low'),
  m('loans.fedAnnualCap', 'Federal annual limit (professional)', 0, 100000, 1000, '$', 'government', 'high', 'OBBBA: $50,000/yr for professional students from 7/1/2026; Grad PLUS ends.', ['obbba-loans']),
  m('loans.fedAggregateCap', 'Federal aggregate limit', 0, 300000, 5000, '$', 'government', 'high', '', ['obbba-loans']),
  m('loans.refiRate', 'Refinance rate', 0.03, 0.12, 0.0025, '%', 'market', 'low'),
  m('loans.refiYear', 'Refinance year', 2030, 2045, 1, 'yr', 'user', 'low'),
  m('loans.extraPct', 'Share of surplus to extra payments', 0, 1, 0.05, '%', 'user', 'low'),
  m('loans.pslfRisk', 'PSLF policy risk', 0, 1, 0.05, '%', 'illustrative', 'low', 'Probability that forgiveness is not granted after 10 years.'),
  // invest & macro
  m('invest.eqReturn', 'Equity return (nominal)', 0.03, 0.13, 0.0025, '%', 'research', 'medium'),
  m('invest.eqVol', 'Equity volatility', 0.05, 0.3, 0.005, '%', 'research', 'medium'),
  m('invest.bondReturn', 'Bond return (nominal)', 0.01, 0.08, 0.0025, '%', 'research', 'medium'),
  m('invest.eqShare', 'Equity share (working years)', 0, 1, 0.05, '%', 'user', 'medium'),
  m('invest.eqShareRetire', 'Equity share (retirement)', 0, 1, 0.05, '%', 'user', 'medium'),
  m('invest.cashReturn', 'Cash yield', 0, 0.06, 0.0025, '%', 'market', 'medium'),
  m('invest.taxDrag', 'Tax drag on taxable investments', 0, 0.02, 0.001, '%', 'research', 'low'),
  m('invest.swr', 'Safe withdrawal rate', 0.025, 0.06, 0.0025, '%', 'research', 'medium'),
  m('invest.inflation', 'Inflation', 0.01, 0.06, 0.001, '%', 'research', 'medium'),
  m('invest.inflationVol', 'Inflation volatility', 0, 0.03, 0.001, '%', 'research', 'medium'),
  m('invest.realWageGrowth', 'Economy-wide real wage growth', -0.01, 0.02, 0.001, '%', 'research', 'medium'),
  m('macro.pRecession', 'Share of years in recession', 0, 0.35, 0.01, '%', 'research', 'medium'),
  m('macro.pStay', 'Recession persistence', 0, 0.8, 0.05, '%', 'research', 'medium'),
  m('macro.coupling', 'Recession coupling (jobs, markets, homes)', 0, 2, 0.05, 'x', 'illustrative', 'low'),
  m('macro.recessionEquity', 'Equity shock in recession', -0.4, 0, 0.01, '%', 'research', 'medium'),
  m('macro.recessionHome', 'Home-price shock in recession', -0.3, 0.05, 0.01, '%', 'research', 'medium'),
  m('career.compSd', 'Pay dispersion within a role', 0, 0.4, 0.01, '%', 'research', 'medium'),
  m('career.raiseSd', 'Annual raise noise', 0, 0.1, 0.005, '%', 'illustrative', 'low'),
  m('career.layoffMult', 'Layoff risk ×', 0, 3, 0.05, 'x', 'illustrative', 'low'),
  m('career.transitionMult', 'Job-change frequency ×', 0, 3, 0.05, 'x', 'illustrative', 'low'),
  m('career.burnoutMult', 'Burnout risk ×', 0, 3, 0.05, 'x', 'illustrative', 'low'),
  m('career.equityMult', 'Equity / RSU realization ×', 0, 2, 0.05, 'x', 'illustrative', 'low', 'Not every employer pays tech-style equity; 0.6 tempers Levels.fyi-style totals.'),
  m('career.leaveLawHazard', 'Annual chance of leaving law', 0, 0.05, 0.001, '%', 'research', 'low'),
  m('tax.indexing', 'Tax bracket indexing', 0, 0.05, 0.001, '%', 'research', 'medium'),
  m('sim.nSims', 'Simulations', 100, 5000, 100, 'n', 'user', 'high'),
  m('sim.seed', 'Random seed', 1, 99999999, 1, 'n', 'user', 'high'),
  m('sim.endAge', 'Plan to age', 80, 105, 1, 'n', 'user', 'high'),
];
export const META = new Map(REGISTRY.map((x) => [x.path, x]));

export function fmtVal(v: number | null | undefined, f: Fmt): string {
  if (v == null || Number.isNaN(v)) return '—';
  switch (f) {
    case '$': return money(v);
    case '$m': return money(v);
    case '%': return `${(v * 100).toFixed(Math.abs(v) < 0.1 && v !== 0 ? 2 : 1).replace(/\.0+$/, '')}%`;
    case 'pct': return `${Math.round(v)}th`;
    case 'x': return `${v.toFixed(2)}×`;
    case 'yr': return String(v);
    default: return Number.isInteger(v) ? String(v) : v.toFixed(2);
  }
}
export function money(v: number, digits = 0): string {
  const a = Math.abs(v), s = v < 0 ? '−' : '';
  if (a >= 1e6) return `${s}$${(a / 1e6).toFixed(a >= 1e7 ? 1 : 2)}M`;
  if (a >= 1e4) return `${s}$${Math.round(a / 1000)}k`;
  if (a >= 1000) return `${s}$${(a / 1000).toFixed(1)}k`;
  return `${s}$${a.toFixed(digits)}`;
}
export const pct = (p: number, d = 0) => (Number.isFinite(p) ? `${(p * 100).toFixed(d)}%` : '—');
