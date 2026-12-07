import type { Assumptions, TrajectorySummary, YearRow } from './types';
import type { DBIndex, ResearchDB } from '../data/db';
import { indexDB } from '../data/db';
import { simulate } from './simulate';
import { quantile } from './rng';

export const METRICS = ['nw', 'liquid', 'gross', 'lukeGross', 'evelynGross', 'net', 'taxes', 'spend', 'savings', 'loans', 'homeValue', 'mortgage', 'retirement', 'housing', 'childcare', 'lukeHours', 'shortfall', 'living', 'kids', 'loanPay', 'tuition', 'pretax', 'pensionIncome', 'ss', 'cpi'] as const;
export type Metric = (typeof METRICS)[number];
export const METRIC_LABEL: Record<Metric, string> = {
  nw: 'Net worth', liquid: 'Liquid savings (cash + taxable)', gross: 'Household gross income', lukeGross: "Luke's earnings", evelynGross: "Evelyn's earnings",
  net: 'Take-home pay', taxes: 'Taxes', spend: 'Total spending', savings: 'Annual savings', loans: 'Student-loan balance', homeValue: 'Home value',
  mortgage: 'Mortgage balance', retirement: 'Retirement accounts', housing: 'Housing cost', childcare: 'Childcare', lukeHours: "Luke's weekly hours", shortfall: 'Shortfall debt', living: 'Living costs', kids: 'Child costs (non-care)', loanPay: 'Loan payments', tuition: 'Tuition paid', pretax: 'Pre-tax retirement contributions', pensionIncome: 'Pension income', ss: 'Social Security', cpi: 'Price level',
};

// Career "lanes" used for occupancy charts, Sankey flows and milestones.
export const LUKE_LANES = ['School', 'BigLaw / large firm', 'Mid / small firm', 'In-house', 'Compliance / privacy', 'Government', 'Public interest', 'Clerkship', 'Policy / gov affairs', 'JD-advantage / other', 'Founder', 'Between jobs', 'No-JD career', 'Retired'] as const;
export const EVELYN_LANES = ['Local government', 'Corporate sustainability', 'Consulting', 'EHS', 'State / federal agency', 'Academic / PhD', 'Teaching', 'Nonprofit', 'Between jobs', 'Retired'] as const;

export function lukeLane(ix: DBIndex, id: string): number {
  if (id === 'lawSchool' || id === 'preLaw') return 0;
  if (id === 'retired') return 13;
  const n = ix.node.get(id);
  if (!n) return 9;
  switch (n.family) {
    case 'lawfirm': return ['biglaw', 'largeFirm', 'biglawCounsel', 'equityPartner', 'largeFirmPartner'].includes(n.id) ? 1 : 2;
    case 'inhouse': return n.tags.includes('privacy') || n.tags.includes('ai') ? 4 : 3;
    case 'compliance': return 4;
    case 'gov': return 5;
    case 'pi': return 6;
    case 'clerk': return 7;
    case 'policy': return 8;
    case 'jda': case 'nonlaw': return 9;
    case 'founder': return 10;
    case 'transition': return 11;
    case 'nojd': return 12;
    default: return 9;
  }
}
export function evelynLane(ix: DBIndex, id: string): number {
  if (id === 'retired') return 9;
  const f = ix.node.get(id)?.family;
  return ({ 'e-gov': 0, 'e-corp': 1, 'e-consult': 2, 'e-ehs': 3, 'e-state': 4, 'e-fed': 4, 'e-academic': 5, 'e-teach': 6, 'e-nonprofit': 7, 'e-out': 8 } as Record<string, number>)[f ?? ''] ?? 8;
}

export interface MCResult {
  n: number;
  years: number[];
  ages: number[];
  seeds: number[];
  metrics: Record<Metric, Float32Array>; // [sim * nYears + yearIndex], nominal
  lukeLane: Uint8Array;
  evLane: Uint8Array;
  summaries: TrajectorySummary[];
  eventKinds: Record<string, number>;
  ms: number;
}

export function seedFor(base: number, k: number) { return (Math.imul(base ^ 0x5bd1e995, 1) + k * 2654435761) >>> 0; }

export function runMC(db: ResearchDB, a: Assumptions, n: number, opts: { noLaw?: boolean; onProgress?: (f: number) => void } = {}): MCResult {
  const t0 = Date.now();
  const ix = indexDB(db);
  const years: number[] = [];
  for (let y = a.sim.startYear; y <= a.luke.birthYear + a.sim.endAge; y++) years.push(y);
  const ny = years.length;
  const metrics = Object.fromEntries(METRICS.map((m) => [m, new Float32Array(n * ny)])) as Record<Metric, Float32Array>;
  const ll = new Uint8Array(n * ny), el = new Uint8Array(n * ny);
  const summaries: TrajectorySummary[] = [];
  const seeds: number[] = [];
  const eventKinds: Record<string, number> = {};
  for (let k = 0; k < n; k++) {
    const seed = seedFor(a.sim.seed, k);
    seeds.push(seed);
    const r = simulate(ix, a, seed, { noLaw: opts.noLaw });
    summaries.push(r.summary);
    for (const e of r.events) eventKinds[e.kind] = (eventKinds[e.kind] ?? 0) + 1;
    for (let i = 0; i < ny; i++) {
      const row = r.rows[i] as YearRow | undefined;
      if (!row) continue;
      const o = k * ny + i;
      for (const m of METRICS) metrics[m][o] = (row as any)[m];
      ll[o] = lukeLane(ix, row.lukeNode);
      el[o] = evelynLane(ix, row.evelynNode);
    }
    if (opts.onProgress && k % 100 === 99) opts.onProgress((k + 1) / n);
  }
  return { n, years, ages: years.map((y) => y - a.luke.birthYear), seeds, metrics, lukeLane: ll, evLane: el, summaries, eventKinds, ms: Date.now() - t0 };
}

export const PCTS = [5, 10, 25, 50, 75, 90, 95, 99] as const;
export interface Band { year: number; age: number; mean: number; p: Record<number, number> }

export function bands(r: MCResult, m: Metric, real: boolean): Band[] {
  const ny = r.years.length;
  const out: Band[] = [];
  const buf = new Float64Array(r.n);
  for (let i = 0; i < ny; i++) {
    let s = 0;
    for (let k = 0; k < r.n; k++) {
      const o = k * ny + i;
      const v = real ? r.metrics[m][o] / (r.metrics.cpi[o] || 1) : r.metrics[m][o];
      buf[k] = v; s += v;
    }
    buf.sort();
    const p: Record<number, number> = {};
    for (const q of PCTS) p[q] = quantile(buf, q / 100);
    out.push({ year: r.years[i], age: r.ages[i], mean: s / r.n, p });
  }
  return out;
}

export function valueAt(r: MCResult, m: Metric, k: number, i: number, real: boolean) {
  const o = k * r.years.length + i;
  return real ? r.metrics[m][o] / (r.metrics.cpi[o] || 1) : r.metrics[m][o];
}

export function dist(values: number[]) {
  const v = values.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  const p: Record<number, number> = {};
  for (const q of PCTS) p[q] = v.length ? quantile(v, q / 100) : NaN;
  const mean = v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN;
  return { p, mean, n: v.length, sorted: v };
}

export function laneShares(r: MCResult, who: 'luke' | 'evelyn') {
  const lanes = who === 'luke' ? LUKE_LANES : EVELYN_LANES;
  const arr = who === 'luke' ? r.lukeLane : r.evLane;
  const ny = r.years.length;
  return r.years.map((year, i) => {
    const c = new Array(lanes.length).fill(0);
    for (let k = 0; k < r.n; k++) c[arr[k * ny + i]]++;
    const row: Record<string, number> = { year, age: r.ages[i] };
    lanes.forEach((l, j) => (row[l] = c[j] / r.n));
    return row;
  });
}

// Index of the simulation closest to the median on a metric at an age (representative trajectory).
export function representative(r: MCResult, m: Metric, ageIdx: number, q = 0.5, real = true) {
  const vals = r.seeds.map((_, k) => valueAt(r, m, k, ageIdx, real));
  const sorted = [...vals].sort((a, b) => a - b);
  const target = quantile(sorted, q);
  let best = 0, bd = Infinity;
  vals.forEach((v, k) => { const d = Math.abs(v - target); if (d < bd) { bd = d; best = k; } });
  return best;
}
