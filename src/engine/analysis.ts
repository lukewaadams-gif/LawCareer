import type { Assumptions, TrajectorySummary } from './types';
import type { ResearchDB } from '../data/db';
import { indexDB } from '../data/db';
import { simulate } from './simulate';
import { type MCResult, type Metric, valueAt, seedFor, LUKE_LANES } from './montecarlo';
import { getPath, setPath } from './defaults';
import { quantile } from './rng';

// ------------------------------------------------ milestones ------------------------------------------------
export type MilestoneKind = 'metricByAge' | 'metricAtAge' | 'summaryFlag' | 'summaryLe' | 'summaryGe' | 'laneByAge';
export interface Milestone {
  id: string;
  label: string;
  kind: MilestoneKind;
  metric?: Metric; // for metric kinds
  field?: keyof TrajectorySummary; // for summary kinds
  lane?: number; // for laneByAge
  cmp?: '>=' | '<=';
  value?: number; // real 2026 dollars for money metrics
  age?: number;
  enabled: boolean;
}

export const DEFAULT_MILESTONES: Milestone[] = [
  { id: 'm1', label: 'Bar passed on first attempt', kind: 'summaryFlag', field: 'barFirst', enabled: true },
  { id: 'm2', label: 'Student debt fully repaid by 40', kind: 'summaryLe', field: 'debtFreeYear', value: 2041, enabled: true },
  { id: 'm3', label: 'Luke earns $200k+ (today’s $) by 32', kind: 'metricByAge', metric: 'lukeGross', cmp: '>=', value: 200000, age: 32, enabled: true },
  { id: 'm4', label: 'Household income $300k+ by 35', kind: 'metricByAge', metric: 'gross', cmp: '>=', value: 300000, age: 35, enabled: true },
  { id: 'm5', label: 'Own a home by 35', kind: 'summaryLe', field: 'homeAge', value: 35, enabled: true },
  { id: 'm6', label: 'Own a home by 40', kind: 'summaryLe', field: 'homeAge', value: 40, enabled: true },
  { id: 'm7', label: 'Net worth $1M+ (today’s $) by 40', kind: 'metricByAge', metric: 'nw', cmp: '>=', value: 1000000, age: 40, enabled: true },
  { id: 'm8', label: 'Net worth $3M+ by 55', kind: 'metricByAge', metric: 'nw', cmp: '>=', value: 3000000, age: 55, enabled: true },
  { id: 'm9', label: 'Ever works in BigLaw / large firm', kind: 'summaryFlag', field: 'everBiglaw', enabled: true },
  { id: 'm10', label: 'In-house or compliance/privacy role by 35', kind: 'laneByAge', lane: 3, age: 35, enabled: true },
  { id: 'm11', label: 'Policy / government affairs role by 40', kind: 'laneByAge', lane: 8, age: 40, enabled: true },
  { id: 'm12', label: 'Becomes a General Counsel', kind: 'summaryFlag', field: 'everGC', enabled: true },
  { id: 'm13', label: 'Financial independence by 55', kind: 'summaryLe', field: 'fiAge', value: 55, enabled: true },
  { id: 'm14', label: 'Money lasts to 95', kind: 'summaryFlag', field: 'moneyLasts', enabled: true },
  { id: 'm15', label: 'Never needs shortfall borrowing', kind: 'metricByAge', metric: 'shortfall', cmp: '<=', value: 1, age: 95, enabled: false },
];

export function evalMilestone(r: MCResult, ms: Milestone, k: number): boolean {
  const s = r.summaries[k];
  const ny = r.years.length;
  switch (ms.kind) {
    case 'summaryFlag': return !!s[ms.field!];
    case 'summaryLe': { const v = s[ms.field!] as number | null; return v != null && v <= (ms.value ?? 0); }
    case 'summaryGe': { const v = s[ms.field!] as number | null; return v != null && v >= (ms.value ?? 0); }
    case 'metricAtAge': {
      const i = r.ages.indexOf(ms.age ?? 0); if (i < 0) return false;
      const v = valueAt(r, ms.metric!, k, i, true);
      return ms.cmp === '<=' ? v <= ms.value! : v >= ms.value!;
    }
    case 'metricByAge': {
      if (ms.metric === 'shortfall') { for (let i = 0; i < ny && r.ages[i] <= ms.age!; i++) if (valueAt(r, 'shortfall', k, i, true) > (ms.value ?? 1)) return false; return true; }
      for (let i = 0; i < ny && r.ages[i] <= (ms.age ?? 200); i++) { const v = valueAt(r, ms.metric!, k, i, true); if (ms.cmp === '<=' ? v <= ms.value! : v >= ms.value!) return true; }
      return false;
    }
    case 'laneByAge': {
      const lanes = ms.lane === 3 ? [3, 4] : [ms.lane!];
      for (let i = 0; i < ny && r.ages[i] <= (ms.age ?? 200); i++) if (lanes.includes(r.lukeLane[k * ny + i])) return true;
      return false;
    }
  }
}
export function milestoneProb(r: MCResult, ms: Milestone) {
  let c = 0;
  for (let k = 0; k < r.n; k++) if (evalMilestone(r, ms, k)) c++;
  const p = c / r.n;
  return { p, se: Math.sqrt((p * (1 - p)) / r.n) };
}
export const laneName = (i: number) => LUKE_LANES[i];

// ------------------------------------------------ scoring ------------------------------------------------
export interface Score { wealth: number; downside: number; hours: number; mission: number; security: number; flexibility: number; homeEarly: number; total: number }
export interface Stats { nw45: number; nw65: number; p10nw45: number; lifetime: number; hours: number; mission: number; wl: number; pLast: number; pHome40: number; homeAge: number; debtFree: number; pShort: number; loanPaid: number; n: number }

export function statsOf(s: TrajectorySummary[]): Stats {
  const med = (f: (x: TrajectorySummary) => number) => quantile(s.map(f).sort((a, b) => a - b), 0.5);
  const p10 = (f: (x: TrajectorySummary) => number) => quantile(s.map(f).sort((a, b) => a - b), 0.1);
  const frac = (f: (x: TrajectorySummary) => boolean) => s.filter(f).length / Math.max(1, s.length);
  return {
    nw45: med((x) => x.nw45), nw65: med((x) => x.nw65), p10nw45: p10((x) => x.nw45), lifetime: med((x) => x.lukeEarningsReal + x.evelynEarningsReal),
    hours: med((x) => x.avgHours10), mission: med((x) => x.missionScore), wl: med((x) => x.wlScore), pLast: frac((x) => x.moneyLasts),
    pHome40: frac((x) => x.homeAge != null && x.homeAge <= 40), homeAge: med((x) => x.homeAge ?? 99), debtFree: med((x) => x.debtFreeYear ?? 2100),
    pShort: frac((x) => x.minLiquidReal < -1000), loanPaid: med((x) => x.loanPaidReal), n: s.length,
  };
}
// Objective score: each component scaled to roughly 0–10, weighted by user priorities.
export function scoreOf(st: Stats, w: Assumptions['objectives']): Score {
  const wealth = Math.min(10, Math.max(0, (st.nw65 / 1e6) * 1.2));
  const downside = Math.min(10, Math.max(0, (st.p10nw45 / 1e6) * 6 + 4));
  const hours = Math.min(10, Math.max(0, (65 - st.hours) / 2.5));
  const mission = st.mission;
  const security = Math.min(10, st.pLast * 6 + (1 - st.pShort) * 4);
  const flexibility = st.wl;
  const homeEarly = Math.min(10, Math.max(0, (60 - st.homeAge) / 3));
  const ws = w.wealth + w.downside + w.hours + w.mission + w.security + w.flexibility + w.homeEarly || 1;
  const total = (wealth * w.wealth + downside * w.downside + hours * w.hours + mission * w.mission + security * w.security + flexibility * w.flexibility + homeEarly * w.homeEarly) / ws;
  return { wealth, downside, hours, mission, security, flexibility, homeEarly, total };
}

export function runSummaries(db: ResearchDB, a: Assumptions, n: number, noLaw = false) {
  const ix = indexDB(db);
  const out: TrajectorySummary[] = [];
  for (let k = 0; k < n; k++) out.push(simulate(ix, a, seedFor(a.sim.seed, k), { noLaw, keepRows: true }).summary);
  return out;
}

// ------------------------------------------------ sensitivity (tornado) ------------------------------------------------
export interface SensParam { path: string; label: string; lo: any; hi: any; fmt?: string }
export const SENS_PARAMS: SensParam[] = [
  { path: 'luke.rank1L', label: '1L class rank (pct)', lo: 25, hi: 75 },
  { path: 'luke.lsatRetake', label: 'January LSAT retake', lo: 160, hi: 168 },
  { path: 'luke.scholarshipOverride', label: 'Scholarship ($/yr)', lo: 15000, hi: 60000 },
  { path: 'family.parentTuitionHigh', label: 'Parent support ceiling', lo: 15000, hi: 75000 },
  { path: 'luke.interview', label: 'Interview skill (0–10)', lo: 3, hi: 9 },
  { path: 'luke.networking', label: 'Networking (0–10)', lo: 3, hi: 9 },
  { path: 'access.hiringCycle', label: 'Legal hiring market', lo: -1, hi: 1 },
  { path: 'evelyn.startPay', label: "Evelyn's current pay", lo: 92000, hi: 110000 },
  { path: 'household.livingBase', label: 'Core living costs', lo: 28000, hi: 45000 },
  { path: 'household.lifestyleElasticity', label: 'Lifestyle creep', lo: 0.15, hi: 0.6 },
  { path: 'family.kids', label: 'Number of kids', lo: 1, hi: 3 },
  { path: 'housing.rate', label: 'Mortgage rate', lo: 0.05, hi: 0.075 },
  { path: 'invest.eqReturn', label: 'Equity return (nominal)', lo: 0.07, hi: 0.105 },
  { path: 'invest.inflation', label: 'Inflation', lo: 0.02, hi: 0.035 },
  { path: 'career.layoffMult', label: 'Layoff risk ×', lo: 0.5, hi: 2 },
  { path: 'macro.pRecession', label: 'Recession frequency', lo: 0.07, hi: 0.2 },
  { path: 'luke.retireAge', label: "Luke's retirement age", lo: 60, hi: 67 },
  { path: 'luke.k401Pct', label: '401(k) contribution', lo: 0.05, hi: 0.15 },
  { path: 'family.grandparentCare', label: 'Grandparent childcare share', lo: 0, hi: 0.6 },
];
export type SensOutcome = 'nw45' | 'nw65' | 'lifetime' | 'pHome40' | 'p10nw45' | 'homeAge';
export function sensitivity(db: ResearchDB, a: Assumptions, n: number, params: SensParam[], onProgress?: (f: number) => void) {
  const base = statsOf(runSummaries(db, a, n));
  const rows = params.map((p, i) => {
    const lo = statsOf(runSummaries(db, setPath(a, p.path, p.lo), n));
    const hi = statsOf(runSummaries(db, setPath(a, p.path, p.hi), n));
    onProgress?.((i + 1) / params.length);
    return { ...p, current: getPath(a, p.path), lo: lo, hi: hi, loV: p.lo, hiV: p.hi };
  });
  return { base, rows };
}

// ------------------------------------------------ decision lab (grid + Pareto) ------------------------------------------------
export interface Dimension { path: string; label: string; options: { value: any; label: string }[] }
export function optimize(db: ResearchDB, a: Assumptions, dims: Dimension[], n: number, onProgress?: (f: number) => void) {
  const combos: { a: Assumptions; labels: string[]; values: any[] }[] = [{ a, labels: [], values: [] }];
  for (const d of dims) {
    const next: typeof combos = [];
    for (const c of combos) for (const o of d.options) next.push({ a: setPath(c.a, d.path, o.value), labels: [...c.labels, o.label], values: [...c.values, o.value] });
    combos.splice(0, combos.length, ...next);
  }
  const out = combos.slice(0, 96).map((c, i) => {
    const st = statsOf(runSummaries(db, c.a, n));
    onProgress?.((i + 1) / Math.min(96, combos.length));
    return { labels: c.labels, values: c.values, stats: st, score: scoreOf(st, a.objectives) };
  });
  // Pareto frontier on (wealth, work-life) — higher is better on both
  for (const o of out) (o as any).pareto = !out.some((p) => p !== o && p.stats.nw65 >= o.stats.nw65 && (65 - p.stats.hours) >= (65 - o.stats.hours) && p.score.mission >= o.score.mission && (p.stats.nw65 > o.stats.nw65 || p.stats.hours < o.stats.hours || p.score.mission > o.score.mission));
  return out as (typeof out[number] & { pareto: boolean })[];
}

// ------------------------------------------------ scenario comparison ------------------------------------------------
import { runMC, bands as mcBands } from './montecarlo';
export function compareScenarios(db: ResearchDB, list: { name: string; a: Assumptions }[], n: number, onProgress?: (f: number) => void) {
  return list.map((sc, i) => {
    const r = runMC(db, sc.a, n);
    const b = mcBands(r, 'nw', true);
    const g = mcBands(r, 'gross', true);
    onProgress?.((i + 1) / list.length);
    return { name: sc.name, stats: statsOf(r.summaries), score: scoreOf(statsOf(r.summaries), sc.a.objectives), ages: b.map((x) => x.age), nw: b.map((x) => x.p[50]), nw10: b.map((x) => x.p[10]), gross: g.map((x) => x.p[50]) };
  });
}
