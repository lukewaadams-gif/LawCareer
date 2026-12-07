// Tax-law parameters (2026 base year). Thresholds are indexed forward by the user-set indexing rate.
export type Brackets = [number, number][]; // [upper threshold, rate]; last threshold = Infinity

export interface TaxParams {
  year: number;
  fed: { mfj: Brackets; single: Brackets; stdMfj: number; stdSingle: number; ctc: number; ctcPhaseMfj: number; ctcPhaseSingle: number };
  saltCap: Record<number, number>; // by year; later years use last; 2030+ reverts to 10k
  saltPhaseStart: number; // MAGI (MFJ) where cap begins to phase down (2026)
  mortgageDebtCap: number;
  fica: { ssRate: number; ssWageBase: number; medRate: number; addlMedRate: number; addlMedMfj: number; addlMedSingle: number };
  ca: { mfj: Brackets; single: Brackets; stdMfj: number; stdSingle: number; exemptCredit: number; mhst: number; sdi: number };
  pa: { rate: number };
  philly: { residentWage: number };
  ny: { mfj: Brackets; single: Brackets; std: number };
  nyc: { mfj: Brackets; single: Brackets };
  dc: { brackets: Brackets; std: number };
  limits: { k401: number; ira: number; catch50: number; catch60: number; matchComp: number; calpersPepraCap: number; ssBend1: number; ssBend2: number };
  sources: string[];
}

const I = Infinity;
export const TAX_2026: TaxParams = {
  year: 2026,
  fed: {
    mfj: [[24800, 0.1], [100800, 0.12], [211400, 0.22], [403550, 0.24], [512450, 0.32], [768700, 0.35], [I, 0.37]],
    single: [[12400, 0.1], [50400, 0.12], [105700, 0.22], [201775, 0.24], [256225, 0.32], [640600, 0.35], [I, 0.37]],
    stdMfj: 32200, stdSingle: 16100, ctc: 2200, ctcPhaseMfj: 400000, ctcPhaseSingle: 200000,
  },
  saltCap: { 2026: 40400, 2027: 40804, 2028: 41212, 2029: 41624, 2030: 10000 },
  saltPhaseStart: 505000,
  mortgageDebtCap: 750000,
  fica: { ssRate: 0.062, ssWageBase: 184500, medRate: 0.0145, addlMedRate: 0.009, addlMedMfj: 250000, addlMedSingle: 200000 },
  // California: 2024 schedule indexed ~3%/yr to 2026 (inferred; verify vs. FTB 2026 Form 540 schedules)
  ca: {
    mfj: [[22830, 0.01], [54100, 0.02], [85400, 0.04], [118540, 0.06], [149800, 0.08], [765250, 0.093], [918300, 0.103], [1530500, 0.113], [I, 0.123]],
    single: [[11415, 0.01], [27050, 0.02], [42700, 0.04], [59270, 0.06], [74900, 0.08], [382625, 0.093], [459150, 0.103], [765250, 0.113], [I, 0.123]],
    stdMfj: 11420, stdSingle: 5710, exemptCredit: 153, mhst: 0.01, sdi: 0.013,
  },
  pa: { rate: 0.0307 },
  philly: { residentWage: 0.0374 },
  ny: {
    mfj: [[17150, 0.04], [23600, 0.045], [27900, 0.0525], [161550, 0.055], [323200, 0.06], [2155350, 0.0685], [5000000, 0.0965], [25000000, 0.103], [I, 0.109]],
    single: [[8500, 0.04], [11700, 0.045], [13900, 0.0525], [80650, 0.055], [215400, 0.06], [1077550, 0.0685], [5000000, 0.0965], [25000000, 0.103], [I, 0.109]],
    std: 16050,
  },
  nyc: { mfj: [[21600, 0.03078], [45000, 0.03762], [90000, 0.03819], [I, 0.03876]], single: [[12000, 0.03078], [25000, 0.03762], [50000, 0.03819], [I, 0.03876]] },
  dc: { brackets: [[10000, 0.04], [40000, 0.06], [60000, 0.065], [250000, 0.085], [500000, 0.0925], [1000000, 0.0975], [I, 0.1075]], std: 15000 },
  limits: { k401: 24500, ira: 7500, catch50: 8000, catch60: 11250, matchComp: 360000, calpersPepraCap: 159733, ssBend1: 1286, ssBend2: 7749 },
  sources: ['irs-2026', 'ftb-2026', 'ssa-2026', 'irs-401k-2026', 'calpers-limit', 'state-taxes'],
};
