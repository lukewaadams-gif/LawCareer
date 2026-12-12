// Shared economic conditions per simulated world. One path is generated per simulation index and shared by
// both careers and the household so that a recession simultaneously reduces hiring, suppresses raises and
// bonuses, raises layoff risk and depresses asset returns.

import { Rng } from './rng';
import type { Scenario } from './types';

export interface EconPath {
  start: number;
  recession: boolean[];
  equity: number[]; // real return
  bond: number[]; // real return
  inflation: number[];
  home: number[]; // real home appreciation
  mortgageRate: number[];
  priceIndex: number[]; // cumulative price level (2026 = 1) at start of year
}

export function econPath(sc: Scenario, rng: Rng, start: number, years: number): EconPath {
  const E = sc.economy;
  const p: EconPath = { start, recession: [], equity: [], bond: [], inflation: [], home: [], mortgageRate: [], priceIndex: [] };
  let rec = false, infl = E.inflation, rate = sc.household.mortgageRate, pi = 1 + E.inflation; // 2026 → 2027
  for (let i = 0; i < years; i++) {
    const y = start + i;
    rec = rec ? rng.next() < 0.45 : rng.next() < E.recession;
    if (E.stress === 'recession2030' && (y === 2030 || y === 2031)) rec = true;
    infl = 0.6 * infl + 0.4 * E.inflation + E.inflationVol * rng.normal();
    if (E.stress === 'highInflation' && y <= 2032) infl += 0.03;
    infl = Math.max(-0.01, infl);
    let eq = E.equity + E.equityVol * rng.normal() + (rec ? -0.15 : 0.02);
    if (E.stress === 'lostDecade' && y <= 2037) eq -= 0.06;
    const bd = E.bond + 0.05 * rng.normal() + (rec ? 0.03 : 0);
    const hm = (sc.economy.homeVol > 0 ? 0 : 0) + 0.01 + E.homeVol * rng.normal() + (rec ? -0.08 : 0.005);
    rate = Math.min(0.12, Math.max(0.03, 0.75 * rate + 0.25 * (sc.household.mortgageRate + (infl - E.inflation)) + 0.005 * rng.normal() + (E.stress === 'highInflation' && y <= 2032 ? 0.005 : 0)));
    p.recession.push(rec); p.equity.push(eq); p.bond.push(bd); p.inflation.push(infl); p.home.push(hm); p.mortgageRate.push(rate); p.priceIndex.push(pi);
    pi *= 1 + infl;
  }
  return p;
}
