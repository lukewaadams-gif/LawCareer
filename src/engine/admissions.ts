// Admissions & cost model.
// Index: z = 0.6·zLSAT + 0.4·zGPA, where z-scores use each school's enrolled quartiles (IQR/1.349 ≈ σ).
// P(admit) = logistic(α + β·z), α anchored to a judged P(admit) for an applicant at both medians.
// Parameter uncertainty (α ± 0.6, β ∈ [1.3, 2.1]) produces the displayed range. Quartiles of *enrolled*
// students are not sufficient to identify individual probabilities — hence wide ranges and low confidence labels.

import { SCHOOL_BY_ID, type School } from '../data/schools';
import { clamp, logistic, logit } from './rng';
import type { Scenario } from './types';

export const ADM_BETA = 1.7;
const ALPHA_UNC = 0.6;

export function effectiveLsat(sc: Scenario): number {
  return Math.max(sc.luke.lsatAug, sc.luke.lsatJan);
}

export function admitIndex(s: School, lsat: number, gpa: number, softAdj = 0): number {
  const sdL = Math.max(1.5, (s.lsat.p75 - s.lsat.p25) / 1.349);
  const sdG = Math.max(0.1, (s.gpa.p75 - s.gpa.p25) / 1.349);
  return 0.6 * ((lsat - s.lsat.p50) / sdL) + 0.4 * ((gpa - s.gpa.p50) / sdG) + softAdj;
}

export interface AdmitEstimate {
  z: number; p: number; lo: number; hi: number; waitlist: number; reject: number;
  band: 'Likely' | 'Target' | 'Reach' | 'Unlikely';
  lsatPos: 'above 75th' | 'median–75th' | '25th–median' | 'below 25th';
  gpaPos: 'above 75th' | 'median–75th' | '25th–median' | 'below 25th';
  confidence: 'low' | 'medium';
}

function pos(v: number, q: { p25: number; p50: number; p75: number }) {
  return v >= q.p75 ? 'above 75th' : v >= q.p50 ? 'median–75th' : v >= q.p25 ? '25th–median' : 'below 25th';
}

export function admitEstimate(s: School, lsat: number, gpa: number, softAdj = 0): AdmitEstimate {
  const z = admitIndex(s, lsat, gpa, softAdj);
  const a = logit(s.admitAtMedian);
  const p = logistic(a + ADM_BETA * z);
  const corners = [
    logistic(a - ALPHA_UNC + 1.3 * z), logistic(a - ALPHA_UNC + 2.1 * z), logistic(a + ALPHA_UNC + 1.3 * z), logistic(a + ALPHA_UNC + 2.1 * z),
  ];
  const lo = Math.min(...corners), hi = Math.max(...corners);
  // Waitlist mass concentrated near the decision boundary (illustrative shape).
  const waitlist = (1 - p) * 0.45 * Math.exp(-((a + ADM_BETA * z) ** 2) / 3);
  const band = p >= 0.7 ? 'Likely' : p >= 0.4 ? 'Target' : p >= 0.15 ? 'Reach' : 'Unlikely';
  return {
    z, p, lo, hi, waitlist, reject: 1 - p - waitlist, band,
    lsatPos: pos(lsat, s.lsat) as AdmitEstimate['lsatPos'], gpaPos: pos(gpa, s.gpa) as AdmitEstimate['gpaPos'],
    confidence: s.admissionsSource === 'illus' || s.admissionsSource === 'usd-profile-est' ? 'low' : 'medium',
  };
}

// Tech Edge: conditional on Santa Clara JD admission. P(TE) = P(SCU) × P(TE | SCU).
export function admitFor(sc: Scenario, id: string): AdmitEstimate {
  const s = SCHOOL_BY_ID[id];
  const lsat = effectiveLsat(sc);
  const actual = sc.tracker[id]?.status;
  const est = admitEstimate(s, lsat, sc.luke.gpa, sc.luke.softAdj);
  if (s.parent) {
    const parent = admitEstimate(SCHOOL_BY_ID[s.parent], lsat, sc.luke.gpa, sc.luke.softAdj);
    const pc = est.p, loC = est.lo, hiC = est.hi;
    est.p = parent.p * pc; est.lo = parent.lo * loC; est.hi = parent.hi * hiC;
    est.waitlist = parent.p * est.waitlist; est.reject = 1 - est.p - est.waitlist;
    est.band = est.p >= 0.7 ? 'Likely' : est.p >= 0.4 ? 'Target' : est.p >= 0.15 ? 'Reach' : 'Unlikely';
    est.confidence = 'low';
  }
  if (actual === 'accepted' || actual === 'enrolled') return { ...est, p: 1, lo: 1, hi: 1, waitlist: 0, reject: 0, band: 'Likely' };
  if (actual === 'rejected' || actual === 'withdrawn') return { ...est, p: 0, lo: 0, hi: 0, waitlist: 0, reject: 1, band: 'Unlikely' };
  if (actual === 'waitlisted') return { ...est, p: est.p * 0.25, lo: est.lo * 0.1, hi: Math.min(1, est.hi * 0.4), waitlist: 1, band: 'Reach' };
  return est;
}

// ───────── scholarships ─────────
export interface ScholarshipEstimate { expected: number; p25: number; p75: number; frac: number; actual: boolean }

export function scholarshipFor(sc: Scenario, id: string): ScholarshipEstimate {
  const s = SCHOOL_BY_ID[id];
  const t = sc.tracker[id];
  if (t?.scholarship != null && t.scholarship >= 0) {
    return { expected: t.scholarship, p25: t.scholarship, p75: t.scholarship, frac: t.scholarship / s.tuition, actual: true };
  }
  const base = s.parent ? SCHOOL_BY_ID[s.parent] : s;
  const z = admitIndex(base, effectiveLsat(sc), sc.luke.gpa, sc.luke.softAdj);
  const fr = (zz: number) => s.schol.maxFrac * logistic(s.schol.slope * (zz - s.schol.z0));
  const frac = fr(z);
  return { expected: frac * s.tuition, p25: fr(z - 0.45) * s.tuition, p75: fr(z + 0.45) * s.tuition, frac, actual: false };
}

// ───────── cost of attendance & borrowing ─────────
export interface CostEstimate {
  tuition3: number; schol3: number; living3: number; other3: number; assist3: number; gross3: number; net3: number;
  borrow: number; borrowFed: number; borrowPrivate: number; byYear: { year: number; tuition: number; schol: number; living: number; other: number }[];
}

export function costFor(sc: Scenario, id: string, schol = scholarshipFor(sc, id)): CostEstimate {
  const s = SCHOOL_BY_ID[id];
  const mode = sc.luke.living[id] ?? s.living.mode;
  // Housing here is Luke's share of household housing during school (half of rent if renting with Evelyn).
  const living = mode === 'family' ? s.living.familyCommute : s.living.rentNear / 2;
  const byYear = [0, 1, 2].map((i) => {
    const g = Math.pow(1 + s.tuitionGrowth - 0.025, i); // real growth
    return { year: 2027 + i, tuition: s.tuition * g, schol: Math.min(schol.expected, s.tuition) * g, living, other: s.otherCosts };
  });
  const tuition3 = byYear.reduce((a, y) => a + y.tuition, 0);
  const schol3 = byYear.reduce((a, y) => a + y.schol, 0);
  const living3 = byYear.reduce((a, y) => a + y.living, 0);
  const other3 = byYear.reduce((a, y) => a + y.other, 0);
  const assist3 = sc.household.lsAssist * 3;
  const gross3 = tuition3 + living3 + other3;
  const savings = Math.max(0, sc.household.investLuke - 10000);
  const net3 = gross3 - schol3;
  const need = Math.max(0, net3 - assist3 - savings - sc.luke.schoolYearIncome * 2);
  // Federal Direct Unsubsidized capped at $50k/yr and $200k aggregate for new borrowers (OBBBA); remainder private.
  const fed = Math.min(need, 3 * 50000, 200000);
  return { tuition3, schol3, living3, other3, assist3, gross3, net3, borrow: need, borrowFed: fed, borrowPrivate: Math.max(0, need - fed), byYear };
}

export function lsatSweep(sc: Scenario, id: string, from = 150, to = 180) {
  const s = SCHOOL_BY_ID[id];
  const out: { lsat: number; p: number; lo: number; hi: number; schol: number; net: number; borrow: number }[] = [];
  for (let l = from; l <= to; l++) {
    const tmp: Scenario = { ...sc, luke: { ...sc.luke, lsatJan: l, lsatAug: Math.min(sc.luke.lsatAug, l) }, tracker: { ...sc.tracker, [id]: { ...sc.tracker[id], status: 'considering', scholarship: null } } };
    const e = admitFor(tmp, id);
    const sch = scholarshipFor(tmp, id);
    const c = costFor(tmp, id, sch);
    out.push({ lsat: l, p: e.p, lo: e.lo, hi: e.hi, schol: sch.expected, net: c.net3, borrow: c.borrow });
  }
  return out;
}

export const clampLsat = (v: number) => clamp(Math.round(v), 120, 180);
