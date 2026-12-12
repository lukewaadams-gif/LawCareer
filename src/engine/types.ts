// Unified scenario state. Everything the simulation depends on lives here (serializable to JSON).

export type AppStatus = 'considering' | 'preparing' | 'submitted' | 'complete' | 'review' | 'interview' | 'accepted' | 'waitlisted' | 'rejected' | 'withdrawn' | 'enrolled';
export type AcademicMode = 'manual' | 'neutral' | 'personalized';
export type AIScenario = 'limited' | 'boom' | 'compression' | 'transform';
export type LocStrategy = 'bay' | 'follow' | 'luke' | 'balanced';
export type RepayPlan = 'standard' | 'rap' | 'pslf' | 'aggressive';

export interface Tracker {
  status: AppStatus;
  submitted?: string;
  decision?: string; // date
  scholarship?: number | null; // actual annual award entered by the user
  negotiation?: string;
  reconsideration?: string;
  deposit?: number | null;
  depositDeadline?: string;
  enrollDeadline?: string;
  notes?: string;
}

export interface ManualStep { fromAge: number; node: string; comp?: number | null; hours?: number | null; loc?: string }

export interface Milestone {
  id: string;
  label: string;
  kind: 'gradYear' | 'marriage' | 'child1' | 'kids' | 'home' | 'comp' | 'hoursKids' | 'hhHoursKids' | 'hoursLate' | 'nw' | 'noInherit';
  target: number; // meaning depends on kind
  age?: number;
  enabled: boolean;
  joint: boolean; // included in the joint-probability set
}

export interface Scenario {
  id: string;
  name: string;
  notes?: string;
  luke: {
    birthYear: number;
    gpa: number; // locked LSAC GPA
    lsatAug: number; // existing score
    lsatJan: number; // adjustable January retake
    attendLaw: boolean;
    school: string;
    softAdj: number; // index units, user-defined soft-factor adjustment (default 0)
    living: Record<string, 'family' | 'rent'>;
    interimIncome: number;
    schoolYearIncome: number;
    retireAge: number;
    k401Pct: number;
    repay: RepayPlan;
    prefOrder: string[]; // category preference order for first-job choice
    hoursCaps: boolean;
  };
  tracker: Record<string, Tracker>;
  academics: {
    mode: AcademicMode;
    rank1L: number; // top X% (1 = best)
    rank2L: number;
    rankFinal: number;
    firstSem: number | null;
    personal: { pess: number; exp: number; opt: number };
  };
  activities: {
    lawReview: boolean; lrEditor: boolean; secondaryJournal: boolean; journalLead: boolean; moot: boolean; mockTrial: boolean;
    clinic: boolean; judicialExtern: boolean; ra: boolean; orgMember: boolean; orgLeader: boolean; techCourses: number; cipp: boolean;
    networking: number; alumni: number; interview: number; effort: number; priorReg: boolean; priorPol: boolean; geoTies: boolean;
  };
  internships: { l1: string; l2: string };
  stem: boolean; // hypothetical STEM undergraduate background (comparison)
  offers: { seed: number; selected: string[]; primary: string | null; manual: string[] };
  career: { mode: 'probabilistic' | 'manual'; manual: ManualStep[]; stayYears: number; exitTo: string | null; exitAfter: number };
  evelyn: { birthYear: number; path: string; startComp: number | null; ptAfterKids: number; leaveMonths: number; retireAge: number; credentialCost: number };
  household: {
    cashLuke: number; investLuke: number; cashEvelyn: number; investEvelyn: number;
    spendNow: number; lifestyle: number; lifestyleCreep: number;
    lsAssist: number; downAssist: number; childcareAssist: number;
    inheritOn: boolean; inheritAmount: number; inheritAge: number;
    marriageAge: number; child1Age: number; child2Age: number; kids: number;
    homeLoc: string; muni: string; purchaseAgeMin: number; downPct: number; maxFront: number; reserveMonths: number;
    mortgageRate: number; strategy: LocStrategy; commuteMax: number; buy: boolean; priceOverride: number | null;
    childcareCost: number; childCost: number;
  };
  economy: {
    ai: AIScenario; equity: number; equityVol: number; bond: number; inflation: number; inflationVol: number; recession: number;
    homeVol: number; stress: 'none' | 'recession2030' | 'lostDecade' | 'highInflation';
  };
  sim: { n: number; seed: number; locN: number };
  milestones: Milestone[];
  locks: string[]; // keys of locked assumptions (shared across scenarios when comparing)
}

// ───────── simulation outputs ─────────

export interface YearRec {
  year: number; age: number;
  lukeNode: string; evNode: string;
  lukeComp: number; evComp: number; gross: number; tax: number; afterTax: number; spend: number; housing: number; childcare: number;
  loanPay: number; loanBal: number; mortgageBal: number; homeValue: number; cash: number; taxable: number; retirement: number; netWorth: number;
  lukeHours: number; evHours: number; kids: number; owner: boolean; shortfall: number; priceIndex: number; recession: boolean;
}

export interface LifeResult {
  years: YearRec[];
  firstNode: string;
  firstEmployer: string | null;
  firstCat: string;
  rankFinal: number;
  buyAge: number | null;
  fiAge: number | null;
  lifetimeLuke: number; lifetimeEv: number;
  nwRetire: number; pensionPV: number;
  shortfallYears: number;
  milestones: Record<string, boolean>;
  joint: boolean;
  lukeNodes: string[];
  barPassedFirst: boolean;
  borrowed: number;
}

export interface Band { p10: number[]; p25: number[]; p50: number[]; p75: number[]; p90: number[]; mean: number[] }

export interface MCSummary {
  n: number;
  seed: number;
  years: number[];
  ages: number[];
  series: Record<string, Band>;
  dist: Record<string, number[]>; // sorted per-sim scalars
  milestoneP: Record<string, number>;
  jointP: number;
  firstCat: Record<string, number>;
  firstNode: Record<string, number>;
  nodeShareByAge: { age: number; shares: Record<string, number> }[];
  samples: LifeResult[]; // a few full trajectories for inspection
  buyByAge: { age: number; p: number }[];
  shortfallP: number;
  elapsedMs: number;
}

export interface LocResult {
  loc: string; price: number; n: number;
  pBy: Record<number, number>; medianAge: number | null; reqIncome: number; down: number; monthly: number;
  pLifestyle: number; pSecure: number; pRetire: number; pJoint: number; commute: number; flagged: boolean;
}

export interface OfferCompare { id: string; label: string; summary: MCSummary }
