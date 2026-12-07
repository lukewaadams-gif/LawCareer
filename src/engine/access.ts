import { FIRST_CATS, type FirstCat, type School } from '../data/schools';
import type { Assumptions } from './types';
import type { DBIndex } from '../data/db';
import { clamp, logit, sigmoid } from './rng';

// ---------------------------------------------------------------------------------------------
// Admissions & scholarships
// ---------------------------------------------------------------------------------------------
// Admission index: z-scores against the school's 25/50/75 percentiles (IQR/1.349 ≈ σ). LSAT weighted ~2x GPA,
// consistent with how most schools' admissions indexes are built. Probability at the medians is anchored to a
// multiple of the published acceptance rate. Research-informed assumption — not a published school formula.
export function admissionIndex(s: School, lsat: number, gpa: number) {
  const sl = Math.max(1, (s.lsat[2] - s.lsat[0]) / 1.349), sg = Math.max(0.05, (s.gpa[2] - s.gpa[0]) / 1.349);
  return 0.67 * ((lsat - s.lsat[1]) / sl) + 0.33 * ((gpa - s.gpa[1]) / sg);
}
export function admitProb(s: School, lsat: number, gpa: number, softFactors = 0) {
  const atMedian = clamp(s.acceptRate * 1.6, 0.05, 0.92);
  return clamp(sigmoid(logit(atMedian) + 2.2 * admissionIndex(s, lsat, gpa) + softFactors), 0.002, 0.985);
}
// Expected annual merit grant (2026$). Scales from 0 up to ~full tuition as the index rises above the median.
export function expectedGrant(s: School, lsat: number, gpa: number, resident: boolean) {
  const tuition = resident ? s.tuitionResident : s.tuitionNonresident;
  const idx = admissionIndex(s, lsat, gpa);
  const shareAtMedian = s.grantMedian / tuition; // median recipient is roughly a median admit
  const share = clamp(sigmoid(logit(clamp(shareAtMedian, 0.05, 0.95)) + 1.3 * idx), 0, 1) * s.pctReceivingGrant / Math.max(0.5, s.pctReceivingGrant);
  return Math.round(clamp(share, 0, 1) * tuition / 500) * 500;
}

// ---------------------------------------------------------------------------------------------
// Grade-dependent first-job model (multinomial logit, calibrated to each school's observed outcomes)
// ---------------------------------------------------------------------------------------------
// Rank sensitivity of each outcome (utility per logit-unit of class-rank percentile). Research-informed:
// large-firm OCI and federal clerkships screen most heavily on grades; government and small firms much less;
// non-employment is strongly concentrated in the bottom of the class.
export const RANK_BETA: Record<FirstCat, number> = {
  firm501: 1.25, firm101: 0.8, firm26: 0.35, firm11: 0, firm1: -0.25, business: 0.15, government: 0.15, publicInterest: 0.2,
  fedClerk: 1.9, stateClerk: 0.6, education: 0.1, otherEmployed: -0.55, gradDegree: -0.3, unemployed: -0.95,
};
// Weight on 1L rank (vs. graduation rank) — OCI and firm hiring happen off 1L grades.
export const W1L: Record<FirstCat, number> = {
  firm501: 0.85, firm101: 0.8, firm26: 0.6, firm11: 0.4, firm1: 0.3, business: 0.5, government: 0.35, publicInterest: 0.4,
  fedClerk: 0.6, stateClerk: 0.4, education: 0.3, otherEmployed: 0.3, gradDegree: 0.3, unemployed: 0.35,
};

const GRID = 80; // integration grid over class rank
const gridP = Array.from({ length: GRID }, (_, i) => (i + 0.5) / GRID);

export interface Calibrated { alpha: Record<FirstCat, number>; target: Record<FirstCat, number>; fitError: number }
const calCache = new Map<string, Calibrated>();

function softmax(u: number[]) { const m = Math.max(...u); const e = u.map((x) => Math.exp(x - m)); const s = e.reduce((a, b) => a + b, 0); return e.map((x) => x / s); }

// Solve intercepts so that the model, integrated over a uniform class-rank distribution with average
// individual characteristics, reproduces the school's observed outcome shares exactly.
export function calibrate(s: School, beta = RANK_BETA): Calibrated {
  const key = s.id + JSON.stringify(s.outcomes) + JSON.stringify(beta);
  const hit = calCache.get(key);
  if (hit) return hit;
  const tot = FIRST_CATS.reduce((a, c) => a + Math.max(0.01, s.outcomes[c] ?? 0), 0);
  const target = Object.fromEntries(FIRST_CATS.map((c) => [c, Math.max(0.01, s.outcomes[c] ?? 0) / tot])) as Record<FirstCat, number>;
  const alpha = Object.fromEntries(FIRST_CATS.map((c) => [c, Math.log(target[c])])) as Record<FirstCat, number>;
  let err = 1;
  for (let it = 0; it < 400 && err > 1e-7; it++) {
    const avg = FIRST_CATS.map(() => 0);
    for (const p of gridP) {
      const x = logit(p);
      const pr = softmax(FIRST_CATS.map((c) => alpha[c] + beta[c] * x));
      pr.forEach((v, i) => (avg[i] += v / GRID));
    }
    err = 0;
    FIRST_CATS.forEach((c, i) => { err += Math.abs(avg[i] - target[c]); alpha[c] += Math.log(target[c] / avg[i]); });
  }
  const out = { alpha, target, fitError: err };
  calCache.set(key, out);
  return out;
}

export interface PersonMods { techEdge: boolean; recession: boolean }

// Individual utility shifts (relative to the school's average graduate), each scaled by the user's
// importance weights. Factor scores are 0–10 with 5 = average graduate. Loadings are illustrative assumptions.
export function utilityShifts(a: Assumptions, m: PersonMods): Record<FirstCat, number> {
  const L = a.luke, w = a.access.w;
  const z = (v: number) => (v - 5) / 5; // -1..+1
  const sh = Object.fromEntries(FIRST_CATS.map((c) => [c, 0])) as Record<FirstCat, number>;
  const add = (c: FirstCat, v: number) => (sh[c] += v);
  const employed: FirstCat[] = ['firm501', 'firm101', 'firm26', 'firm11', 'firm1', 'business', 'government', 'publicInterest', 'fedClerk', 'stateClerk'];
  // prior professional experience (advocacy, legislative, campaigns): strongest for government / policy / PI
  const ex = z(L.priorExperience) * w.experience;
  add('government', 0.45 * ex); add('publicInterest', 0.35 * ex); add('business', 0.25 * ex); add('firm26', 0.1 * ex); add('firm501', 0.05 * ex); add('unemployed', -0.25 * ex);
  // networking & relationships lift every employed outcome, more for business and small/mid firms
  const nw = z(L.networking) * w.networking + z(L.relationships) * w.relationships * 0.6;
  for (const c of employed) add(c, 0.15 * nw);
  add('business', 0.2 * nw); add('firm26', 0.15 * nw); add('unemployed', -0.35 * nw); add('otherEmployed', -0.15 * nw);
  // interview performance
  const iv = z(L.interview) * w.interview;
  add('firm501', 0.4 * iv); add('firm101', 0.3 * iv); add('fedClerk', 0.25 * iv); add('business', 0.15 * iv); add('unemployed', -0.25 * iv);
  // geographic ties to the Bay Area / California
  const geo = z(L.geoTies) * w.geography;
  add('firm101', 0.15 * geo); add('firm26', 0.15 * geo); add('government', 0.15 * geo); add('unemployed', -0.15 * geo);
  // specialization (tech/privacy coursework, CIPP/AIGP)
  const sp = z(L.specialization) * w.specialization;
  add('business', 0.35 * sp); add('firm101', 0.15 * sp); add('firm501', 0.1 * sp);
  // internships / externships
  const it = z(L.internships) * w.internships;
  add('government', 0.2 * it); add('business', 0.2 * it); add('publicInterest', 0.15 * it); add('unemployed', -0.3 * it); add('otherEmployed', -0.15 * it);
  // individual effort (search intensity, applications sent)
  const ef = z(L.effort) * w.effort;
  for (const c of employed) add(c, 0.1 * ef);
  add('unemployed', -0.3 * ef);
  // willingness to relocate expands the national market (BigLaw, clerkships)
  if (L.relocate) { add('firm501', 0.15 * w.relocation); add('fedClerk', 0.3 * w.relocation); add('unemployed', -0.1 * w.relocation); }
  // journals / moot court
  if (L.lawReview) { add('firm501', 0.35); add('firm101', 0.2); add('fedClerk', 0.6); add('stateClerk', 0.3); }
  if (L.mootCourt) { add('firm101', 0.1); add('government', 0.15); add('stateClerk', 0.15); }
  // Tech Edge (selection effects acknowledged: default effect is modest relative to the program's raw stats)
  if (m.techEdge) { const te = a.access.techEdgeEffect; add('business', 0.35 * te); add('firm101', 0.25 * te); add('firm501', 0.15 * te); add('unemployed', -0.45 * te); add('otherEmployed', -0.2 * te); }
  // stated targets (application behavior concentrates where you aim)
  const t = L.targets;
  add('firm501', 0.25 * (t.bigLaw - 1)); add('firm101', 0.2 * (t.bigLaw - 1));
  add('government', 0.25 * (t.govRegulatory - 1)); add('publicInterest', 0.1 * (t.govRegulatory - 1));
  add('business', 0.2 * (t.aiPrivacy - 1) + 0.15 * (t.govAffairs - 1));
  // legal hiring cycle and economy at the 2L-summer recruiting season
  const cyc = a.access.hiringCycle * w.hiringCycle - (m.recession ? 1 : 0) * w.economy * a.macro.coupling;
  add('firm501', 0.45 * cyc); add('firm101', 0.4 * cyc); add('firm26', 0.25 * cyc); add('business', 0.2 * cyc); add('unemployed', -0.45 * cyc); add('otherEmployed', -0.2 * cyc);
  return sh;
}

export function effectiveX(c: FirstCat, p1L: number, pGrad: number, academicW: number) {
  return (W1L[c] * logit(p1L) + (1 - W1L[c]) * logit(pGrad)) * academicW;
}

// Probability distribution over first outcomes for given ranks (percentiles from the bottom, 0–1).
export function firstJobProbs(ix: DBIndex, a: Assumptions, schoolId: string, p1L: number, pGrad: number, m: PersonMods, withShifts = true): Record<FirstCat, number> {
  const s = ix.school.get(schoolId)!;
  const cal = calibrate(s);
  const shifts = withShifts ? utilityShifts(a, m) : null;
  // School reputation weight scales each school's deviation from the pooled average intercepts.
  const repW = a.access.w.reputation;
  let pooled: Record<FirstCat, number> | null = null;
  if (repW !== 1) {
    const all = ix.db.schools.map((x) => calibrate(x).alpha);
    pooled = Object.fromEntries(FIRST_CATS.map((c) => [c, all.reduce((acc, al) => acc + al[c], 0) / all.length])) as Record<FirstCat, number>;
  }
  const u = FIRST_CATS.map((c) => {
    const al = pooled ? pooled[c] + repW * (cal.alpha[c] - pooled[c]) : cal.alpha[c];
    return al + RANK_BETA[c] * effectiveX(c, p1L, pGrad, a.access.w.academic) + (shifts ? shifts[c] : 0);
  });
  const pr = softmax(u);
  let out = Object.fromEntries(FIRST_CATS.map((c, i) => [c, pr[i]])) as Record<FirstCat, number>;
  const ov = a.access.override;
  if (ov && Object.keys(ov).length) {
    // user overrides fix specific categories (as % of outcomes); the rest rescale proportionally
    const fixed = Object.entries(ov).filter(([, v]) => v != null) as [FirstCat, number][];
    const fixedSum = Math.min(1, fixed.reduce((x, [, v]) => x + v / 100, 0));
    const rest = FIRST_CATS.filter((c) => !(c in ov));
    const restSum = rest.reduce((x, c) => x + out[c], 0) || 1;
    const next: any = {};
    for (const c of FIRST_CATS) next[c] = c in ov ? (ov[c]! / 100) : (out[c] / restSum) * (1 - fixedSum);
    out = next;
  }
  return out;
}

// Average of the calibrated model over a rank band (used for heatmaps and band tables).
export function bandProbs(ix: DBIndex, a: Assumptions, schoolId: string, lo: number, hi: number, m: PersonMods, withShifts = true) {
  const acc = Object.fromEntries(FIRST_CATS.map((c) => [c, 0])) as Record<FirstCat, number>;
  const K = 12;
  for (let i = 0; i < K; i++) {
    const p = lo + ((i + 0.5) / K) * (hi - lo);
    const pr = firstJobProbs(ix, a, schoolId, p, p, m, withShifts);
    for (const c of FIRST_CATS) acc[c] += pr[c] / K;
  }
  return acc;
}

// Funnel for a pathway: qualification → competitive → interview → offer → enter. Offer and interview
// conversion ratios are illustrative assumptions; "enter" is the calibrated model output.
export const FUNNEL: Partial<Record<FirstCat, { accept: number; conv: number; compet: number }>> = {
  firm501: { accept: 0.85, conv: 0.3, compet: 0.55 }, firm101: { accept: 0.75, conv: 0.33, compet: 0.6 }, firm26: { accept: 0.7, conv: 0.35, compet: 0.65 },
  business: { accept: 0.7, conv: 0.25, compet: 0.6 }, government: { accept: 0.75, conv: 0.3, compet: 0.65 }, publicInterest: { accept: 0.8, conv: 0.3, compet: 0.6 },
  fedClerk: { accept: 0.95, conv: 0.2, compet: 0.4 }, stateClerk: { accept: 0.85, conv: 0.3, compet: 0.6 }, firm11: { accept: 0.6, conv: 0.4, compet: 0.75 }, firm1: { accept: 0.5, conv: 0.45, compet: 0.8 },
};
export function funnel(enter: number, c: FirstCat) {
  const f = FUNNEL[c] ?? { accept: 0.7, conv: 0.35, compet: 0.65 };
  const offer = clamp(enter / f.accept, enter, 0.99);
  const interview = clamp(offer / f.conv, offer, 0.995);
  const competitive = clamp(interview / f.compet, interview, 0.998);
  const qualify = clamp(competitive * 1.3, competitive, 0.999);
  return { qualify, competitive, interview, offer, enter };
}

// Bar passage: logit model in graduation rank, calibrated so the class average equals the school's first-time rate.
const barCache = new Map<string, number>();
export const BAR_SLOPE = 1.05;
export function barPassProb(s: School, pGrad: number, adjust = 0) {
  const k = s.id + s.barPass;
  let a0 = barCache.get(k);
  if (a0 === undefined) {
    let lo = -6, hi = 8;
    for (let it = 0; it < 60; it++) {
      const mid = (lo + hi) / 2;
      const avg = gridP.reduce((acc, p) => acc + sigmoid(mid + BAR_SLOPE * logit(p)), 0) / GRID;
      if (avg < s.barPass) lo = mid; else hi = mid;
    }
    a0 = (lo + hi) / 2;
    barCache.set(k, a0);
  }
  return sigmoid(a0 + BAR_SLOPE * logit(pGrad) + adjust);
}

// Grade point average implied by a class-rank percentile under a normal curve.
export function gpaAt(s: School, p: number, inv: (p: number) => number) {
  if (!s.curveMean) return NaN;
  return clamp(s.curveMean + s.curveSd * inv(p), 1.5, 4.33);
}
