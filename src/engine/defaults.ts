import type { Milestone, Scenario } from './types';

export const DEFAULT_MILESTONES: Milestone[] = [
  { id: 'grad', label: 'Law school graduation', kind: 'gradYear', target: 2030, enabled: true, joint: false },
  { id: 'marriage', label: 'Marriage', kind: 'marriage', target: 32, enabled: true, joint: false },
  { id: 'child1', label: 'First child', kind: 'child1', target: 34, enabled: true, joint: false },
  { id: 'kids', label: 'Two children, financially supported', kind: 'kids', target: 2, enabled: true, joint: true },
  { id: 'home', label: 'Homeownership', kind: 'home', target: 38, enabled: true, joint: true },
  { id: 'comp35', label: 'Individual compensation', kind: 'comp', target: 250000, age: 35, enabled: true, joint: false },
  { id: 'comp40', label: 'Individual compensation', kind: 'comp', target: 350000, age: 40, enabled: true, joint: false },
  { id: 'comp50', label: 'Individual compensation', kind: 'comp', target: 450000, age: 50, enabled: true, joint: false },
  { id: 'hoursKids', label: 'Working hours while raising children', kind: 'hoursKids', target: 50, enabled: true, joint: true },
  { id: 'hhHours', label: 'Combined household hours while raising children', kind: 'hhHoursKids', target: 95, enabled: true, joint: false },
  { id: 'hoursLate', label: 'Late-career working hours (age 55+)', kind: 'hoursLate', target: 40, enabled: true, joint: false },
  { id: 'nw', label: 'Retirement net worth (real)', kind: 'nw', target: 10_000_000, enabled: true, joint: true },
  { id: 'noInherit', label: 'Inheritance dependence', kind: 'noInherit', target: 0, enabled: true, joint: false },
];

export const CATEGORY_PREF = ['biglaw', 'large', 'business', 'clerk', 'government', 'mid', 'pi', 'small', 'other'];

export function defaultScenario(): Scenario {
  return {
    id: 'base',
    name: 'Baseline — Santa Clara Tech Edge',
    luke: {
      birthYear: 2001, gpa: 3.51, lsatAug: 162, lsatJan: 166, attendLaw: true, school: 'scu-te', softAdj: 0,
      living: { scu: 'rent', 'scu-te': 'rent', uclsf: 'rent', ucd: 'rent', usd: 'rent' },
      interimIncome: 40000, schoolYearIncome: 0, retireAge: 65, k401Pct: 0.1, repay: 'standard', prefOrder: [...CATEGORY_PREF], hoursCaps: true,
    },
    tracker: {
      scu: { status: 'submitted', submitted: '2026-11', scholarship: null, notes: '' },
      'scu-te': { status: 'submitted', submitted: '2026-11', scholarship: null, notes: 'Tech Edge application submitted with JD application.' },
      uclsf: { status: 'considering', scholarship: null },
      ucd: { status: 'considering', scholarship: null },
      usd: { status: 'considering', scholarship: null },
    },
    academics: { mode: 'personalized', rank1L: 25, rank2L: 25, rankFinal: 25, firstSem: null, personal: { pess: 50, exp: 25, opt: 10 } },
    activities: {
      lawReview: false, lrEditor: false, secondaryJournal: false, journalLead: false, moot: false, mockTrial: false, clinic: false, judicialExtern: false,
      ra: false, orgMember: true, orgLeader: false, techCourses: 1, cipp: false, networking: 1, alumni: 0, interview: 0, effort: 1,
      priorReg: true, priorPol: true, geoTies: true,
    },
    internships: { l1: 'cat:gov', l2: 'cat:auto' },
    stem: false,
    offers: { seed: 1, selected: [], primary: null, manual: [] },
    career: { mode: 'probabilistic', manual: [], stayYears: 0, exitTo: null, exitAfter: 0 },
    evelyn: { birthYear: 2001, path: 'e_gov', startComp: null, ptAfterKids: 1, leaveMonths: 4, retireAge: 62, credentialCost: 15000 },
    household: {
      cashLuke: 2500, investLuke: 37500, cashEvelyn: 2500, investEvelyn: 2500,
      spendNow: 30000, lifestyle: 70000, lifestyleCreep: 0.04,
      lsAssist: 37500, downAssist: 375000, childcareAssist: 0.4,
      inheritOn: false, inheritAmount: 2_000_000, inheritAge: 60,
      marriageAge: 32, child1Age: 34, child2Age: 36, kids: 2,
      homeLoc: 'pacifica', muni: '', purchaseAgeMin: 36, downPct: 0.2, maxFront: 0.35, reserveMonths: 6,
      mortgageRate: 0.0625, strategy: 'bay', commuteMax: 30, buy: true, priceOverride: null,
      childcareCost: 32000, childCost: 13000,
    },
    economy: { ai: 'limited', equity: 0.05, equityVol: 0.16, bond: 0.015, inflation: 0.025, inflationVol: 0.01, recession: 0.12, homeVol: 0.07, stress: 'none' },
    sim: { n: 2000, seed: 20270101, locN: 500 },
    milestones: DEFAULT_MILESTONES.map((m) => ({ ...m })),
    locks: [],
  };
}

// Interim income: Jan–Aug 2027 before 1L. Default $40k is an assumption (campaign/advocacy work).
