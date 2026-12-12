// Law school programs. Admissions, cost, scholarship and first-job outcome data.
// Outcome categories are mutually exclusive and mirror ABA / NALP employer-type buckets.

export const CATS = ['biglaw', 'large', 'mid', 'small', 'business', 'government', 'pi', 'clerk', 'other', 'unemployed'] as const;
export type Cat = (typeof CATS)[number];

export const CAT_LABEL: Record<Cat, string> = {
  biglaw: 'Law firm 501+ (BigLaw)',
  large: 'Law firm 101–500',
  mid: 'Law firm 26–100',
  small: 'Law firm 1–25',
  business: 'Business / in-house / JD-advantage',
  government: 'Government (DA, regulators, agencies)',
  pi: 'Public interest',
  clerk: 'Judicial clerkship',
  other: 'Education / grad school / short-term / deferred',
  unemployed: 'Not employed — seeking',
};

export const CAT_SHORT: Record<Cat, string> = {
  biglaw: 'BigLaw 501+', large: 'Firm 101–500', mid: 'Firm 26–100', small: 'Firm 1–25', business: 'Business',
  government: 'Government', pi: 'Public int.', clerk: 'Clerkship', other: 'Other', unemployed: 'Unemployed',
};

export interface Quartiles { p25: number; p50: number; p75: number }

export interface School {
  id: string;
  name: string;
  short: string;
  parent?: string; // Tech Edge is a program within SCU
  city: string;
  region: 'bay' | 'sac' | 'sd';
  lsat: Quartiles;
  gpa: Quartiles;
  acceptRate: number;
  admitAtMedian: number; // P(admit) for an applicant exactly at both enrolled medians (model anchor)
  admissionsSource: string;
  tuition: number; // annual tuition + mandatory fees, 2026-27, CA resident
  tuitionGrowth: number; // nominal annual increase
  tuitionSource: string;
  otherCosts: number; // books, health insurance, misc per year
  schol: { maxFrac: number; z0: number; slope: number; conditional: string; source: string };
  // Default living arrangement during school (household housing cost / yr in 2026 $)
  living: { mode: 'family' | 'rent'; rentNear: number; familyCommute: number };
  outcomes: { cls: string; n: number; counts: Record<Cat, number>; source: string };
  salaries: Partial<Record<Cat | 'all', { p25?: number; p50: number; p75?: number; n: number }>>;
  bayReach: number; // relative strength recruiting into Bay Area employers (1 = strong)
  techReach: number; // relative tech/IP pipeline strength
  deadline: string;
  janScoreConsidered: 'yes' | 'likely' | 'unknown';
  janScoreNote: string;
  scoreRelease: string;
  notes: string[];
}

export const SCHOOLS: School[] = [
  {
    id: 'scu', name: 'Santa Clara University School of Law', short: 'Santa Clara', city: 'Santa Clara', region: 'bay',
    lsat: { p25: 157, p50: 161, p75: 163 }, gpa: { p25: 3.3, p50: 3.52, p75: 3.7 }, acceptRate: 0.5, admitAtMedian: 0.78,
    admissionsSource: 'scu-profile-2026',
    tuition: 2350 * 28.7 + 600, tuitionGrowth: 0.04, tuitionSource: 'scu-tuition-2627', otherCosts: 4500,
    schol: { maxFrac: 0.95, z0: -0.25, slope: 1.6, conditional: 'Merit awards historically renewable subject to good academic standing; confirm stipulations in the award letter.', source: 'assume' },
    living: { mode: 'rent', rentNear: 39600, familyCommute: 4800 },
    outcomes: {
      cls: 'Class of 2025', n: 198, source: 'nalp-scu-2025',
      counts: { biglaw: 33, large: 13, mid: 17, small: 51, business: 16, government: 13, pi: 17, clerk: 2, other: 14, unemployed: 22 },
    },
    salaries: {
      all: { p25: 105000, p50: 127500, p75: 225000, n: 78 }, biglaw: { p25: 225000, p50: 225000, p75: 225000, n: 26 },
      small: { p25: 100000, p50: 110000, p75: 125000, n: 9 }, mid: { p25: 105000, p50: 120000, p75: 130000, n: 12 },
      government: { p25: 80000, p50: 119500, p75: 134600, n: 6 }, pi: { p25: 79000, p50: 98000, p75: 105500, n: 8 },
    },
    bayReach: 1.0, techReach: 1.0, deadline: '2027-02-01 (submitted)', janScoreConsidered: 'likely',
    janScoreNote: 'Application submitted; most schools review a January score if you notify them before a decision. Confirm with Santa Clara admissions.',
    scoreRelease: '≈ 3 weeks after the January 2027 administration',
    notes: ['11.1% of the Class of 2025 were unemployed-seeking at 10 months — the highest of the modeled schools.', '501+ firm placement 16.7% of graduates (33 of 198).'],
  },
  {
    id: 'scu-te', name: 'Santa Clara Law — Tech Edge JD', short: 'SCU Tech Edge', parent: 'scu', city: 'Santa Clara', region: 'bay',
    lsat: { p25: 158, p50: 162, p75: 164 }, gpa: { p25: 3.35, p50: 3.55, p75: 3.72 }, acceptRate: 0.3, admitAtMedian: 0.55,
    admissionsSource: 'illus',
    tuition: 2350 * 28.7 + 600, tuitionGrowth: 0.04, tuitionSource: 'scu-tuition-2627', otherCosts: 4500,
    schol: { maxFrac: 0.95, z0: -0.35, slope: 1.6, conditional: 'Same award framework as Santa Clara JD (assumed).', source: 'assume' },
    living: { mode: 'rent', rentNear: 39600, familyCommute: 4800 },
    outcomes: {
      cls: 'Class of 2025 (SCU-wide)', n: 198, source: 'nalp-scu-2025',
      counts: { biglaw: 33, large: 13, mid: 17, small: 51, business: 16, government: 13, pi: 17, clerk: 2, other: 14, unemployed: 22 },
    },
    salaries: { all: { p25: 105000, p50: 127500, p75: 225000, n: 78 } },
    bayReach: 1.0, techReach: 1.25, deadline: 'Separate Tech Edge application (applied)', janScoreConsidered: 'likely',
    janScoreNote: 'Tech Edge selection occurs after JD admission; a stronger January score may help both decisions.',
    scoreRelease: '≈ 3 weeks after the January 2027 administration',
    notes: [
      'Treated as a distinct program within Santa Clara. No program-specific outcomes are published; recruiting uplift applies only to technology-relevant employers and is an adjustable assumption.',
      'Admission to Tech Edge is modeled as conditional on Santa Clara JD admission.',
    ],
  },
  {
    id: 'uclsf', name: 'UC College of the Law, San Francisco', short: 'UC Law SF', city: 'San Francisco', region: 'bay',
    lsat: { p25: 158, p50: 162, p75: 165 }, gpa: { p25: 3.5, p50: 3.73, p75: 3.86 }, acceptRate: 0.27, admitAtMedian: 0.55,
    admissionsSource: '7sage-uclsf',
    tuition: 54680 + 1520, tuitionGrowth: 0.04, tuitionSource: 'uclsf-tuition-2627', otherCosts: 5000,
    schol: { maxFrac: 0.75, z0: 0.35, slope: 1.4, conditional: 'Awards generally not GPA-conditioned at UC schools (assumed; verify).', source: 'assume' },
    living: { mode: 'rent', rentNear: 42000, familyCommute: 6000 },
    outcomes: {
      cls: 'Class of 2025', n: 353, source: 'nalp-uclsf-2025',
      counts: { biglaw: 81, large: 42, mid: 38, small: 66, business: 29, government: 31, pi: 40, clerk: 8, other: 8, unemployed: 10 },
    },
    salaries: {
      all: { p25: 90000, p50: 120000, p75: 180000, n: 230 }, biglaw: { p25: 221700, p50: 225000, p75: 225000, n: 52 },
      large: { p25: 110000, p50: 127500, p75: 180000, n: 31 }, mid: { p25: 100000, p50: 125000, p75: 150000, n: 29 },
      small: { p25: 95000, p50: 112500, p75: 130000, n: 45 }, business: { p25: 98000, p50: 100000, p75: 120000, n: 20 },
      government: { p25: 68411, p50: 79107, p75: 92000, n: 17 }, pi: { p25: 42500, p50: 72800, p75: 78130, n: 31 },
      clerk: { p25: 42500, p50: 42500, p75: 88000, n: 5 },
    },
    bayReach: 1.0, techReach: 0.9, deadline: '≈ 2027-02-15 (verify)', janScoreConsidered: 'likely',
    janScoreNote: 'January scores are generally accepted for fall entry; confirm the cutoff.',
    scoreRelease: '≈ 3 weeks after the January 2027 administration',
    notes: ['501+ firm placement 22.9% of graduates (81 of 353).', 'Unemployed-seeking 1.4%.'],
  },
  {
    id: 'ucd', name: 'UC Davis School of Law', short: 'UC Davis', city: 'Davis', region: 'sac',
    lsat: { p25: 161, p50: 165, p75: 166 }, gpa: { p25: 3.45, p50: 3.7, p75: 3.86 }, acceptRate: 0.211, admitAtMedian: 0.45,
    admissionsSource: 'ucd-profile-2025',
    tuition: 62636, tuitionGrowth: 0.04, tuitionSource: 'ucd-coa-2627', otherCosts: 4500,
    schol: { maxFrac: 0.7, z0: 0.6, slope: 1.4, conditional: 'Assumed not GPA-conditioned; verify.', source: 'assume' },
    living: { mode: 'rent', rentNear: 27600, familyCommute: 0 },
    outcomes: {
      cls: 'Class of 2025 (estimated split)', n: 204, source: 'ucd-2025-web',
      counts: { biglaw: 40, large: 14, mid: 16, small: 30, business: 14, government: 38, pi: 20, clerk: 10, other: 12, unemployed: 10 },
    },
    salaries: { biglaw: { p50: 225000, n: 0 } },
    bayReach: 0.8, techReach: 0.75, deadline: '≈ 2027-03-01 (verify)', janScoreConsidered: 'likely',
    janScoreNote: 'January scores generally considered; confirm.',
    scoreRelease: '≈ 3 weeks after the January 2027 administration',
    notes: ['Strong Sacramento government pipeline. Category split is an ESTIMATE until the user supplies the NALP/ABA table.'],
  },
  {
    id: 'usd', name: 'University of San Diego School of Law', short: 'USD', city: 'San Diego', region: 'sd',
    lsat: { p25: 158, p50: 162, p75: 164 }, gpa: { p25: 3.45, p50: 3.72, p75: 3.85 }, acceptRate: 0.3, admitAtMedian: 0.58,
    admissionsSource: 'usd-profile-est',
    tuition: 67000, tuitionGrowth: 0.04, tuitionSource: 'usd-tuition-est', otherCosts: 4500,
    schol: { maxFrac: 0.95, z0: 0.0, slope: 1.5, conditional: 'Stipulations unknown — verify whether awards require a minimum GPA.', source: 'assume' },
    living: { mode: 'rent', rentNear: 36000, familyCommute: 0 },
    outcomes: {
      cls: 'Class of 2025 (estimated split)', n: 236, source: 'usd-2025-web',
      counts: { biglaw: 22, large: 14, mid: 22, small: 62, business: 28, government: 40, pi: 16, clerk: 8, other: 22, unemployed: 2 },
    },
    salaries: {},
    bayReach: 0.55, techReach: 0.7, deadline: '≈ 2027-02-01 (verify)', janScoreConsidered: 'likely',
    janScoreNote: 'January scores generally considered; confirm.',
    scoreRelease: '≈ 3 weeks after the January 2027 administration',
    notes: ['San Diego market focus; recruiting reach into Bay Area employers is discounted (adjustable).', 'Category split is an ESTIMATE pending the NALP table.'],
  },
];

export const SCHOOL_BY_ID: Record<string, School> = Object.fromEntries(SCHOOLS.map((s) => [s.id, s]));

export function outcomeShares(s: School): Record<Cat, number> {
  const out = {} as Record<Cat, number>;
  for (const c of CATS) out[c] = s.outcomes.counts[c] / s.outcomes.n;
  return out;
}
