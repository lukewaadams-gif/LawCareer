import type { Evidence, Confidence } from './sources';

// Mutually exclusive first-outcome categories, aligned with ABA Employment Summary buckets
// (measured ~10 months after graduation). Shares are % of all graduates.
export const FIRST_CATS = [
  'firm501', 'firm101', 'firm26', 'firm11', 'firm1', 'business', 'government', 'publicInterest',
  'fedClerk', 'stateClerk', 'education', 'otherEmployed', 'gradDegree', 'unemployed',
] as const;
export type FirstCat = (typeof FIRST_CATS)[number];

export const FIRST_CAT_LABEL: Record<FirstCat, string> = {
  firm501: 'Law firm 501+ (BigLaw / Am Law 100)',
  firm101: 'Law firm 101–500 (Am Law 200, large regional, SV firms)',
  firm26: 'Law firm 26–100 (midsize)',
  firm11: 'Law firm 11–25 (small)',
  firm1: 'Law firm 1–10 & solo',
  business: 'Business & industry (in-house, compliance, JD-advantage)',
  government: 'Government (DA/PD, city, state, federal, legislature)',
  publicInterest: 'Public interest',
  fedClerk: 'Federal clerkship',
  stateClerk: 'State / local clerkship',
  education: 'Education / academic',
  otherEmployed: 'Part-time, short-term, or non-professional',
  gradDegree: 'Pursuing another degree',
  unemployed: 'Unemployed / seeking',
};

export const FIRST_CAT_SHORT: Record<FirstCat, string> = {
  firm501: 'BigLaw 501+', firm101: 'Firm 101–500', firm26: 'Midsize 26–100', firm11: 'Small 11–25', firm1: 'Firm 1–10/solo',
  business: 'Business/in-house', government: 'Government', publicInterest: 'Public interest', fedClerk: 'Fed clerk',
  stateClerk: 'State clerk', education: 'Education', otherEmployed: 'PT/ST/non-prof', gradDegree: 'Grad degree', unemployed: 'Unemployed',
};

export interface OutcomeYear {
  classYear: number;
  grads: number;
  ftltBarRequiredPct?: number;
  firm501Pct?: number;
  firm101PlusPct?: number;
  publicServicePct?: number;
  fedClerkPct?: number;
  unemployedPct?: number;
  barPassFirstTime?: number;
  note?: string;
  evidence: Evidence;
  sources: string[];
}

export interface School {
  id: string;
  name: string;
  short: string;
  location: string;
  // admissions (Fall 2025 entering class, ABA 509)
  lsat: [number, number, number];
  gpa: [number, number, number];
  acceptRate: number;
  // cost (2026-27)
  tuitionResident: number;
  tuitionNonresident: number;
  tuitionGrowth: number;
  livingCost: number; // school-published 9-month budget approximation (2026$)
  // scholarships
  grantMedian: number; // median grant among recipients
  pctReceivingGrant: number;
  conditional: boolean; // whether model treats scholarships as GPA/rank-conditional by default
  conditionalRank: number; // percentile needed to keep it (from bottom)
  // grading curve
  curveMean: number;
  curveSd: number;
  rankPublished: boolean;
  // outcomes: calibrated target distribution (share of grads)
  outcomes: Record<FirstCat, number>;
  barPass: number; // first-time CA bar pass, recent average
  history: OutcomeYear[];
  techEdge?: boolean;
  evidence: Evidence;
  confidence: Confidence;
  sources: string[];
  notes: string;
}

// Outcome distributions below reconcile the published headline numbers (FTLT bar-passage-required, 101+/501+
// firm share, public-service share, federal clerkships, unemployed) and allocate the remainder using typical
// ABA bucket patterns for each school tier. They are statistically inferred estimates: editable in-app.
export const SCHOOLS: School[] = [
  {
    id: 'scu', name: 'Santa Clara University School of Law', short: 'Santa Clara', location: 'siliconvalley',
    lsat: [157, 159, 162], gpa: [3.21, 3.5, 3.74], acceptRate: 0.526,
    tuitionResident: 70500, tuitionNonresident: 70500, tuitionGrowth: 0.04, livingCost: 32000,
    grantMedian: 40000, pctReceivingGrant: 0.85, conditional: true, conditionalRank: 35,
    curveMean: 3.1, curveSd: 0.38, rankPublished: true,
    outcomes: { firm501: 16.7, firm101: 6.5, firm26: 6.0, firm11: 6.5, firm1: 18.2, business: 10.0, government: 11.0, publicInterest: 4.2, fedClerk: 0.5, stateClerk: 1.0, education: 0.5, otherEmployed: 5.4, gradDegree: 1.0, unemployed: 12.5 },
    barPass: 0.78,
    history: [
      { classYear: 2025, grads: 198, ftltBarRequiredPct: 75.3, firm501Pct: 16.7, firm101PlusPct: 23.2, publicServicePct: 15.2, fedClerkPct: 0.5, unemployedPct: 11.1, barPassFirstTime: 0.82, evidence: 'institutional', sources: ['scu-nalp-2025', 'scu-secondary'], note: '149/198 FTLT bar-required; 22 seeking; 34 in 501+ or federal clerkships (17.2%)' },
      { classYear: 2024, grads: 222, ftltBarRequiredPct: 79.2, firm501Pct: 19.8, firm101PlusPct: 29.7, barPassFirstTime: 0.748, evidence: 'inferred', sources: ['scu-aba-2024', 'scu-secondary'], note: 'Secondary sources disagree (FTLT 79–81%; bar 61.8% vs 74.8%); grads count approximate' },
      { classYear: 2021, grads: 0, barPassFirstTime: 0.675, evidence: 'inferred', sources: ['scu-secondary'], note: 'July 2021 first-time bar 67.5%; employment detail for 2021–2023 not retrieved' },
    ],
    techEdge: true,
    evidence: 'inferred', confidence: 'medium', sources: ['scu-nalp-2025', 'scu-aba-2024', 'scu-secondary', 'scu-509', 'scu-tuition'],
    notes: 'Tuition = $2,350/unit × ~30 units. Grant median $40k is the 509 50th-percentile figure (column pairing unverified). Curve parameters are illustrative (bulletin section not retrieved). Conditional-scholarship status should be confirmed against your offer letter.',
  },
  {
    id: 'ucsf', name: 'University of California College of the Law, San Francisco', short: 'UC Law SF', location: 'sf',
    lsat: [158, 162, 165], gpa: [3.44, 3.66, 3.83], acceptRate: 0.275,
    tuitionResident: 55922, tuitionNonresident: 65477, tuitionGrowth: 0.04, livingCost: 36000,
    grantMedian: 20000, pctReceivingGrant: 0.7, conditional: false, conditionalRank: 0,
    curveMean: 3.1, curveSd: 0.38, rankPublished: true,
    outcomes: { firm501: 23.0, firm101: 11.7, firm26: 7.0, firm11: 5.0, firm1: 10.0, business: 8.0, government: 14.0, publicInterest: 6.1, fedClerk: 0.5, stateClerk: 1.5, education: 0.5, otherEmployed: 4.2, gradDegree: 1.0, unemployed: 7.5 },
    barPass: 0.85,
    history: [
      { classYear: 2025, grads: 354, ftltBarRequiredPct: 87.0, firm101PlusPct: 34.7, firm501Pct: 22.9, publicServicePct: 20.1, fedClerkPct: 0.0, barPassFirstTime: 0.86, evidence: 'inferred', sources: ['ucsf-secondary', 'ucsf-numbers'], note: 'School reports 96% total employment; third-party FTLT BPR 87%; 501+ estimates 22.9–24.6%' },
      { classYear: 2024, grads: 366, firm501Pct: 33.1, evidence: 'institutional', sources: ['ucsf-biglaw-2025'], note: '121 of 366 at NLJ 500 firms (a broader definition than ABA 501+); 92% legal employment' },
    ],
    evidence: 'inferred', confidence: 'medium', sources: ['ucsf-numbers', 'ucsf-biglaw-2025', 'ucsf-secondary', 'ucsf-coa', 'ucsf-509'],
    notes: 'Resident fees $55,922; non-resident $65,477. California residency for tuition requires >1 year of CA presence with intent before the residence determination date. Your 2024–26 Philadelphia period could matter: verify. Grant figures and curve are illustrative.',
  },
  {
    id: 'berkeley', name: 'UC Berkeley School of Law', short: 'Berkeley', location: 'eastbay',
    lsat: [167, 170, 172], gpa: [3.84, 3.92, 3.99], acceptRate: 0.12,
    tuitionResident: 62532, tuitionNonresident: 75000, tuitionGrowth: 0.04, livingCost: 38000,
    grantMedian: 20000, pctReceivingGrant: 0.6, conditional: false, conditionalRank: 0,
    curveMean: 0, curveSd: 0, rankPublished: false,
    outcomes: { firm501: 55.0, firm101: 4.0, firm26: 1.5, firm11: 1.0, firm1: 1.0, business: 3.5, government: 6.0, publicInterest: 9.0, fedClerk: 8.0, stateClerk: 2.0, education: 1.0, otherEmployed: 3.0, gradDegree: 1.0, unemployed: 4.0 },
    barPass: 0.93,
    history: [{ classYear: 2024, grads: 330, firm501Pct: 58, evidence: 'institutional', sources: ['uc-employment'], note: '≈58% associates at NLJ 500 firms' }],
    evidence: 'inferred', confidence: 'low', sources: ['uc-509s', 'uc-employment'],
    notes: 'Honors/pass grading; no published class rank. With LSAT 162 / GPA 3.51 admission probability is very low (below both 25th percentiles).',
  },
  {
    id: 'ucla', name: 'UCLA School of Law', short: 'UCLA', location: 'la',
    lsat: [166, 171, 172], gpa: [3.73, 3.95, 4.0], acceptRate: 0.14,
    tuitionResident: 60500, tuitionNonresident: 72000, tuitionGrowth: 0.04, livingCost: 36000,
    grantMedian: 22000, pctReceivingGrant: 0.65, conditional: false, conditionalRank: 0,
    curveMean: 3.3, curveSd: 0.33, rankPublished: false,
    outcomes: { firm501: 45.0, firm101: 5.0, firm26: 3.0, firm11: 2.5, firm1: 2.5, business: 5.0, government: 8.0, publicInterest: 10.0, fedClerk: 6.0, stateClerk: 1.5, education: 1.0, otherEmployed: 3.5, gradDegree: 1.0, unemployed: 6.0 },
    barPass: 0.9,
    history: [],
    evidence: 'inferred', confidence: 'low', sources: ['uc-509s', 'uc-employment'],
    notes: 'Outcome split is a tier-typical estimate; Class of 2025 ABA summary exists but its figures were not retrieved.',
  },
  {
    id: 'uci', name: 'UC Irvine School of Law', short: 'UC Irvine', location: 'la',
    lsat: [166, 169, 170], gpa: [3.59, 3.8, 3.9], acceptRate: 0.2,
    tuitionResident: 59080, tuitionNonresident: 70000, tuitionGrowth: 0.04, livingCost: 34000,
    grantMedian: 30000, pctReceivingGrant: 0.85, conditional: false, conditionalRank: 0,
    curveMean: 3.3, curveSd: 0.33, rankPublished: false,
    outcomes: { firm501: 28.0, firm101: 6.0, firm26: 6.0, firm11: 4.5, firm1: 4.5, business: 6.0, government: 12.0, publicInterest: 10.0, fedClerk: 5.0, stateClerk: 2.0, education: 1.0, otherEmployed: 5.0, gradDegree: 1.0, unemployed: 9.0 },
    barPass: 0.88,
    history: [],
    evidence: 'inferred', confidence: 'low', sources: ['uc-509s', 'uc-employment'],
    notes: 'Tier-typical estimate. Strong public-interest culture and generous scholarships.',
  },
  {
    id: 'davis', name: 'UC Davis School of Law', short: 'UC Davis', location: 'sacramento',
    lsat: [160, 165, 167], gpa: [3.5, 3.7, 3.87], acceptRate: 0.3,
    tuitionResident: 58000, tuitionNonresident: 70000, tuitionGrowth: 0.04, livingCost: 28000,
    grantMedian: 25000, pctReceivingGrant: 0.8, conditional: false, conditionalRank: 0,
    curveMean: 3.3, curveSd: 0.33, rankPublished: true,
    outcomes: { firm501: 22.0, firm101: 8.0, firm26: 7.0, firm11: 5.0, firm1: 6.0, business: 6.0, government: 19.0, publicInterest: 9.0, fedClerk: 1.5, stateClerk: 5.5, education: 1.0, otherEmployed: 3.0, gradDegree: 1.0, unemployed: 6.0 },
    barPass: 0.93,
    history: [{ classYear: 2025, grads: 190, ftltBarRequiredPct: 92, fedClerkPct: 1.6, barPassFirstTime: 0.93, evidence: 'institutional', sources: ['uc-employment', 'calbar-2025'], note: '96.6% FTLT BPR+JDA; 3 federal and 11 state clerkships; July 2025 bar 93%' }],
    evidence: 'inferred', confidence: 'medium', sources: ['uc-509s', 'uc-employment', 'davis-grading'],
    notes: 'First-year grades average 3.3 ± 0.05 (school regulation). Sacramento location favors state government, legislative and regulatory careers.',
  },
];

export const schoolById = (id: string) => SCHOOLS.find((s) => s.id === id);
