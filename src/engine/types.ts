import type { FirstCat } from '../data/schools';

export type RepayPlan = 'standard' | 'rap' | 'pslf' | 'refinance' | 'aggressive';
export type HousingMode = 'rent' | 'buyYear' | 'buyEarliest';

export interface LocationStep { year: number; loc: string }
export interface ManualStep { year: number; node: string }

export interface Assumptions {
  sim: { startYear: number; endAge: number; seed: number; nSims: number; real: boolean };
  luke: {
    birthYear: number;
    attendLaw: boolean;
    school: string;
    admission: 'assume' | 'model';
    fallback: string; // school id or 'none' if not admitted
    lsat: number;
    lsatRetake: number; // expected January retake score (used for admissions/scholarship if higher)
    gpa: number;
    residentCA: boolean;
    enrollYear: number;
    techEdge: 'model' | 'yes' | 'no';
    pTechEdge: number;
    scholarshipOverride: number | null; // annual $; null = modeled
    scholarshipUncertainty: number; // sd as share of expected
    scholarshipRetention: number; // share kept if condition missed
    rank1L: number; // expected 1L percentile (0-100, 100 = top)
    rankSpread: number; // uncertainty of 1L outcome (logit sd)
    rankDrift: number; // expected change 1L -> graduation, percentile points
    rankChangeSd: number; // logit sd of 1L->final change
    lawReview: boolean;
    mootCourt: boolean;
    barAdjust: number; // logit shift on bar passage
    barOverride: number | null;
    priorExperience: number; // 0-10
    networking: number;
    interview: number;
    geoTies: number;
    specialization: number;
    internships: number;
    relationships: number;
    effort: number;
    relocate: boolean;
    targets: { aiPrivacy: number; govAffairs: number; bigLaw: number; govRegulatory: number }; // 0-2 preference weights
    interimIncome: number; // pre-law-school 2027 earnings
    schoolYearIncome: number; // part-time earnings during 2L/3L
    strategy: 'probabilistic' | 'biglawExit' | 'stayBiglaw' | 'publicService' | 'inhouseDirect' | 'policy';
    biglawExitYear: number;
    exitTarget: string;
    manualPath: ManualStep[] | null;
    firstJobOverride: string | null; // force a starting node
    retireAge: number;
    k401Pct: number;
    noLawStartNode: string;
    noLawStartPay: number;
    leaveMonths: number;
  };
  evelyn: {
    birthYear: number;
    startNode: string;
    startPay: number;
    startTenure: number;
    path: string;
    phdStartYear: number;
    teachStartYear: number;
    ssCovered: boolean;
    k457Pct: number;
    retireAge: number;
    leaveMonths: number;
    leaveReplacement: number;
    partTimeAfterKids: boolean;
    partTimeYears: number;
    partTimeFraction: number;
    manualPath: ManualStep[] | null;
  };
  access: {
    w: { academic: number; reputation: number; experience: number; networking: number; interview: number; geography: number; specialization: number; internships: number; relationships: number; economy: number; hiringCycle: number; effort: number; relocation: number };
    override: Partial<Record<FirstCat, number>> | null; // direct override, % of grads
    techEdgeEffect: number; // utility boost scale
    hiringCycle: number; // -1 weak, 0 normal, +1 hot (legal market at graduation)
  };
  family: {
    parentTuitionLow: number;
    parentTuitionHigh: number;
    parentHomeGift: number;
    marriageYear: number;
    kids: number;
    kid1Year: number;
    kidSpacing: number;
    kidsUncertain: boolean;
    grandparentCare: number; // share of childcare covered
    childcareOverride: number | null;
    kidCost: number; // other annual cost per kid (2026$)
    privateSchool: boolean;
    privateTuition: number;
    college529: number; // annual per kid
  };
  household: {
    startCash: number;
    startRetirement: number;
    startTaxable: number;
    otherDebt: number;
    livingBase: number; // food, utilities, insurance, personal (2026$, couple)
    healthcare: number;
    vacation: number;
    discretionaryPct: number;
    lifestyleElasticity: number;
    emergencyMonths: number;
    carPrice: number;
    carEvery: number;
    cars: number;
    rentDuringSchool: number | null; // monthly
    rentShareEvelyn: number; // share of household costs Evelyn covers during law school (informational)
    retireSpendRatio: number;
    roth: boolean;
  };
  location: { timeline: LocationStep[] };
  housing: {
    mode: HousingMode;
    buyYear: number;
    target: 'house' | 'condo' | 'custom';
    customPrice: number; // 2026$
    downPct: number;
    rate: number;
    rateSd: number;
    term: number;
    closingPct: number;
    sellPct: number;
    maintPct: number;
    appreciation: number | null; // null = location default
    appreciationSd: number;
    frontRatio: number; // comfortable housing cost / gross
    backRatio: number;
    qualifyDTI: number;
    reserveMonths: number;
  };
  loans: { fedRate: number; futureRate: number; origFee: number; privateRate: number; plan: RepayPlan; refiRate: number; refiYear: number; extraPct: number; pslfRisk: number; fedAnnualCap: number; fedAggregateCap: number };
  invest: { eqReturn: number; eqVol: number; bondReturn: number; bondVol: number; eqShare: number; eqShareRetire: number; cashReturn: number; taxDrag: number; swr: number; inflation: number; inflationVol: number; realWageGrowth: number };
  macro: { pRecession: number; pStay: number; coupling: number; recessionEquity: number; recessionHome: number };
  career: { compSd: number; raiseSd: number; layoffMult: number; transitionMult: number; burnoutMult: number; equityMult: number; leaveLawHazard: number };
  tax: { indexing: number };
  objectives: { wealth: number; downside: number; hours: number; mission: number; security: number; flexibility: number; homeEarly: number };
}

// Per-year record of one simulated trajectory (nominal dollars).
export interface YearRow {
  year: number;
  lukeAge: number;
  loc: string;
  lukeNode: string;
  evelynNode: string;
  lukeGross: number;
  evelynGross: number;
  gross: number;
  fedTax: number;
  stateTax: number;
  fica: number;
  taxes: number;
  pretax: number; // employee retirement + pension contributions
  net: number; // take-home after taxes and pretax deductions
  housing: number;
  childcare: number;
  kids: number;
  living: number;
  loanPay: number;
  tuition: number;
  spend: number;
  savings: number;
  cash: number;
  taxable: number;
  retirement: number;
  homeValue: number;
  mortgage: number;
  loans: number;
  shortfall: number;
  nw: number;
  liquid: number;
  cpi: number;
  lukeHours: number;
  evelynHours: number;
  pensionPV: number;
  ss: number;
  pensionIncome: number;
  effRate: number;
  margRate: number;
}

export interface TrajectoryEvent { year: number; who: 'luke' | 'evelyn' | 'household'; kind: string; text: string }

export interface TrajectoryResult {
  rows: YearRow[];
  events: TrajectoryEvent[];
  summary: TrajectorySummary;
}

export interface TrajectorySummary {
  school: string;
  attended: boolean;
  techEdge: boolean;
  scholarship: number;
  borrowed: number;
  debtAtGrad: number;
  rank1L: number;
  rankGrad: number;
  barFirst: boolean;
  firstCat: string;
  firstNode: string;
  node5: string;
  node10: string;
  node20: string;
  lukeStartPay: number;
  lukeEarningsReal: number; // lifetime earnings, today's dollars
  evelynEarningsReal: number;
  peakHHIncomeReal: number;
  hhIncome40Real: number;
  nw35: number; nw45: number; nw55: number; nw65: number; // real
  liquid45: number;
  homeYear: number | null;
  homeAge: number | null;
  homeLoc: string | null;
  homePriceReal: number;
  qualifyYear: number | null;
  comfortableYear: number | null;
  debtFreeYear: number | null;
  fiAge: number | null;
  moneyLasts: boolean;
  avgHours10: number;
  layoffs: number;
  pslfForgiven: number;
  maxLukePayReal: number;
  everBiglaw: boolean;
  everInhouse: boolean;
  everGC: boolean;
  everPartner: boolean;
  everCompliance: boolean;
  everTech: boolean;
  everGovt: boolean;
  missionScore: number;
  wlScore: number;
  minLiquidReal: number;
  loanPaidReal: number;
  kidsBorn: number;
}
