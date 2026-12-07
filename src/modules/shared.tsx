import { useMemo } from 'react';
import { useStore } from '../state/store';
import { bands, dist, type Metric, type MCResult } from '../engine/montecarlo';
import { indexDB } from '../data/db';
import type { Theme } from '../ui/charts';

export function useIx() { const db = useStore((s) => s.db); return useMemo(() => indexDB(db), [db]); }
export function useBands(m: Metric, which: 'main' | 'noLaw' = 'main') {
  const mc = useStore((s) => (which === 'main' ? s.mc : s.mcNoLaw));
  const real = useStore((s) => s.real);
  return useMemo(() => (mc ? bands(mc, m, real) : []), [mc, m, real]);
}
export const useDist = (f: (r: MCResult) => number[], deps: any[] = []) => {
  const mc = useStore((s) => s.mc);
  return useMemo(() => (mc ? dist(f(mc)) : null), [mc, ...deps]);
};

// Chart groups for Luke's 14 lanes (folded to seven categorical hues plus neutral).
export const LUKE_GROUPS = ['BigLaw / large firm', 'Mid / small firm', 'In-house / compliance / privacy', 'Government / clerkship', 'Policy / public interest', 'Business / other / no-JD', 'Between jobs', 'Law school / pre-law', 'Retired'];
export const laneToGroup = [7, 0, 1, 2, 2, 3, 4, 3, 4, 5, 5, 6, 5, 8];
export const lukeGroupColors = (t: Theme) => [t.c1, t.c2, t.c3, t.c4, t.c5, t.c6, t.c7, t.rule, t.ink3];
export const evelynColors = (t: Theme) => [t.c1, t.c2, t.c3, t.c4, t.c5, t.c6, t.c7, t.c8, t.rule, t.ink3];

export function groupShares(mc: MCResult) {
  const ny = mc.years.length;
  return mc.years.map((year, i) => {
    const c = new Array(LUKE_GROUPS.length).fill(0);
    for (let k = 0; k < mc.n; k++) c[laneToGroup[mc.lukeLane[k * ny + i]]]++;
    const row: any = { year, age: mc.ages[i] };
    LUKE_GROUPS.forEach((g, j) => (row[g] = c[j] / mc.n));
    return row;
  });
}

export const p50 = (d: { p: Record<number, number> } | null) => (d ? d.p[50] : NaN);
export const range = (d: { p: Record<number, number> } | null, f: (v: number) => string, lo = 10, hi = 90) => (d ? `${f(d.p[lo])} – ${f(d.p[hi])} (${lo}th–${hi}th)` : '');
export const share = (xs: boolean[]) => xs.filter(Boolean).length / Math.max(1, xs.length);
