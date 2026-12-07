import type { Assumptions } from './types';

// Default scenario built from the 24 discovery answers (December 2026).
export const DEFAULTS: Assumptions = {
  sim: { startYear: 2027, endAge: 95, seed: 20261207, nSims: 1500, real: true },
  luke: {
    birthYear: 2001, attendLaw: true, school: 'scu', admission: 'model', fallback: 'none',
    lsat: 162, lsatRetake: 164, gpa: 3.51, residentCA: true, enrollYear: 2027,
    techEdge: 'model', pTechEdge: 0.45, scholarshipOverride: null, scholarshipUncertainty: 0.3, scholarshipRetention: 0.5,
    rank1L: 50, rankSpread: 1.1, rankDrift: 0, rankChangeSd: 0.45, lawReview: false, mootCourt: false,
    barAdjust: 0, barOverride: null,
    priorExperience: 7, networking: 6, interview: 6, geoTies: 8, specialization: 5, internships: 6, relationships: 6, effort: 6, relocate: true,
    targets: { aiPrivacy: 1.2, govAffairs: 1.2, bigLaw: 1.0, govRegulatory: 1.0 },
    interimIncome: 30000, schoolYearIncome: 8000,
    strategy: 'probabilistic', biglawExitYear: 4, exitTarget: 'inhouseTech', manualPath: null, firstJobOverride: null,
    retireAge: 63, k401Pct: 0.1, noLawStartNode: 'nojdGovAffairsAssoc', noLawStartPay: 68000, leaveMonths: 3,
  },
  evelyn: {
    birthYear: 2001, startNode: 'eCityAnalyst', startPay: 98000, startTenure: 1, path: 'mixed', phdStartYear: 2030, teachStartYear: 2030,
    ssCovered: true, k457Pct: 0.06, retireAge: 62, leaveMonths: 5, leaveReplacement: 0.6, partTimeAfterKids: false, partTimeYears: 3, partTimeFraction: 0.75, manualPath: null,
  },
  access: {
    w: { academic: 1, reputation: 1, experience: 1, networking: 1, interview: 1, geography: 1, specialization: 1, internships: 1, relationships: 1, economy: 1, hiringCycle: 1, effort: 1, relocation: 1 },
    override: null, techEdgeEffect: 1, hiringCycle: 0,
  },
  family: {
    parentTuitionLow: 10000, parentTuitionHigh: 40000, parentHomeGift: 0, marriageYear: 2031, kids: 2, kid1Year: 2035, kidSpacing: 2, kidsUncertain: true,
    grandparentCare: 0.25, childcareOverride: null, kidCost: 14000, privateSchool: false, privateTuition: 35000, college529: 6000,
  },
  household: {
    startCash: 30000, startRetirement: 20000, startTaxable: 0, otherDebt: 0,
    livingBase: 34000, healthcare: 6000, vacation: 6000, discretionaryPct: 0.1, lifestyleElasticity: 0.55, emergencyMonths: 6,
    carPrice: 38000, carEvery: 10, cars: 1, rentDuringSchool: null, rentShareEvelyn: 0.6, retireSpendRatio: 0.85, roth: true,
  },
  location: { timeline: [{ year: 2027, loc: 'siliconvalley' }] },
  housing: {
    mode: 'buyEarliest', buyYear: 2036, target: 'condo', customPrice: 1400000, downPct: 0.2, rate: 0.0625, rateSd: 0.008, term: 30, closingPct: 0.025, sellPct: 0.06,
    maintPct: 0.01, appreciation: null, appreciationSd: 0.07, frontRatio: 0.3, backRatio: 0.38, qualifyDTI: 0.45, reserveMonths: 6,
  },
  loans: { fedRate: 0.0807, futureRate: 0.08, origFee: 0.01057, privateRate: 0.095, plan: 'standard', refiRate: 0.065, refiYear: 2031, extraPct: 0.1, pslfRisk: 0.15, fedAnnualCap: 50000, fedAggregateCap: 200000 },
  invest: { eqReturn: 0.08, eqVol: 0.165, bondReturn: 0.045, bondVol: 0.06, eqShare: 0.85, eqShareRetire: 0.55, cashReturn: 0.035, taxDrag: 0.006, swr: 0.04, inflation: 0.027, inflationVol: 0.01, realWageGrowth: 0.005 },
  macro: { pRecession: 0.13, pStay: 0.35, coupling: 1, recessionEquity: -0.14, recessionHome: -0.06 },
  career: { compSd: 0.1, raiseSd: 0.03, layoffMult: 1, transitionMult: 1, burnoutMult: 1, equityMult: 0.6, leaveLawHazard: 0.006 },
  tax: { indexing: 0.025 },
  objectives: { wealth: 1, downside: 1, hours: 1, mission: 1, security: 0.7, flexibility: 0.5, homeEarly: 0.5 },
};

export const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

export function getPath(obj: any, path: string): any {
  return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}
export function setPath<T>(obj: T, path: string, value: any): T {
  const out: any = clone(obj);
  const keys = path.split('.');
  let o = out;
  for (let i = 0; i < keys.length - 1; i++) { if (o[keys[i]] == null) o[keys[i]] = {}; o = o[keys[i]]; }
  o[keys[keys.length - 1]] = value;
  return out;
}

// Deep-merge saved or imported assumptions over defaults so older files keep working.
export function mergeDefaults(a: any, d: any = DEFAULTS): any {
  if (Array.isArray(d) || d === null || typeof d !== 'object') return a === undefined ? d : a;
  const out: any = {};
  for (const k of Object.keys(d)) out[k] = a && k in a ? mergeDefaults(a[k], d[k]) : clone(d[k]);
  if (a) for (const k of Object.keys(a)) if (!(k in out)) out[k] = a[k];
  return out;
}
