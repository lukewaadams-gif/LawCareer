// Tax parameters, tax year 2026 (real 2026 dollars; the engine holds them fixed in real terms, i.e. indexed).
// Federal: OBBBA made TCJA rates permanent. California: 2025 thresholds (2026 indexation pending).

export type Bracket = [number, number]; // [upper bound of bracket, rate]

export const FED = {
  single: { std: 16100, brackets: [[12400, 0.1], [50400, 0.12], [105700, 0.22], [201775, 0.24], [256225, 0.32], [640600, 0.35], [Infinity, 0.37]] as Bracket[] },
  mfj: { std: 32200, brackets: [[24800, 0.1], [100800, 0.12], [211400, 0.22], [403550, 0.24], [512450, 0.32], [768700, 0.35], [Infinity, 0.37]] as Bracket[] },
  ctc: 2200,
  ctcPhaseout: { single: 200000, mfj: 400000 },
  saltCap: 40400,
  saltPhaseStart: 505000,
  saltFloor: 10000,
  saltRevertYear: 2030,
  mortgageCap: 750000,
  ssRate: 0.062,
  ssWageBase: 184500,
  medicare: 0.0145,
  addlMedicare: 0.009,
  addlMedicareThreshold: { single: 200000, mfj: 250000 },
  k401Limit: 24500,
  source: 'irs-2026',
};

export const CA = {
  single: { std: 5706, brackets: [[11079, 0.01], [26264, 0.02], [41452, 0.04], [57542, 0.06], [72724, 0.08], [371479, 0.093], [445771, 0.103], [742953, 0.113], [Infinity, 0.123]] as Bracket[] },
  mfj: { std: 11412, brackets: [[22158, 0.01], [52528, 0.02], [82904, 0.04], [115084, 0.06], [145448, 0.08], [742958, 0.093], [891542, 0.103], [1485906, 0.113], [Infinity, 0.123]] as Bracket[] },
  mhst: 0.01, // Mental Health Services Tax over $1M
  mhstThreshold: 1000000,
  sdi: 0.013,
  dependentCredit: 475,
  source: 'ftb-2025',
};

// Student loans (new borrowers on/after 2026-07-01)
export const LOANS = {
  annualCap: 50000,
  aggregateCap: 200000,
  fedRate: 0.079, // 2026-27 graduate Direct Unsubsidized rate (assumption; set annually from 10-yr Treasury + 3.6%)
  originationFee: 0.01057,
  privateRate: 0.085,
  standardTerms: [ // tiered Standard plan by principal at repayment entry
    { upTo: 25000, years: 10 }, { upTo: 50000, years: 15 }, { upTo: 100000, years: 20 }, { upTo: Infinity, years: 25 },
  ],
  rap: { // Repayment Assistance Plan: % of AGI by AGI band, $50/mo reduction per dependent, $10/mo minimum, forgiveness after 30 yrs
    bands: [[10000, 0], [20000, 0.01], [30000, 0.02], [40000, 0.03], [50000, 0.04], [60000, 0.05], [70000, 0.06], [80000, 0.07], [90000, 0.08], [100000, 0.09], [Infinity, 0.1]] as Bracket[],
    perDependent: 600,
    minAnnual: 120,
    forgiveYears: 30,
  },
  pslfYears: 10,
  source: 'obbba-loans',
};
