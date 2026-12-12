// Monte Carlo driver. Simulation i always uses the same random streams (economy, life) for a given seed,
// so different scenarios/offers/locations evaluated at the same seed are paired comparisons (common random numbers).

import { EMPLOYER_BY_ID } from '../data/employers';
import { LOCATIONS, LOC_BY_ID, locationPrice } from '../data/locations';
import { econPath } from './economy';
import { requiredIncome, mortgagePayment } from './finance';
import { simulateLife, type FirstJob } from './life';
import { quantile, streamRng } from './rng';
import type { Band, LifeResult, LocResult, MCSummary, OfferCompare, Scenario } from './types';

const SERIES = ['lukeComp', 'evComp', 'gross', 'afterTax', 'netWorth', 'cash', 'taxable', 'retirement', 'homeValue', 'mortgageBal', 'loanBal', 'lukeHours', 'evHours', 'housing', 'childcare', 'spend', 'tax', 'loanPay'] as const;
export type SeriesKey = (typeof SERIES)[number];

export interface RunOptions { firstJob?: FirstJob | 'nolaw'; n?: number; homeLoc?: string; samples?: number; onProgress?: (f: number) => void }

// A primary accepted offer (Workspace 03) conditions simulations on that first job, unless a manual path is active.
export function primaryFirstJob(sc: Scenario): FirstJob | undefined {
  const e = sc.offers.primary ? EMPLOYER_BY_ID[sc.offers.primary] : null;
  return e && sc.luke.attendLaw && sc.career.mode !== 'manual' ? { employer: e.id, node: e.node, start: e.start * 1000, cat: e.cat } : undefined;
}

export function runMC(sc: Scenario, o: RunOptions = {}): MCSummary {
  o = { ...o, firstJob: o.firstJob ?? primaryFirstJob(sc) };
  const t0 = performance.now();
  const n = o.n ?? sc.sim.n;
  const startYear = 2027;
  const nYears = sc.luke.birthYear + sc.luke.retireAge - startYear;
  const keepSamples = o.samples ?? 40;
  const data: Record<string, Float64Array> = {};
  for (const k of SERIES) data[k] = new Float64Array(n * nYears);
  const scal = { lifetimeLuke: [] as number[], lifetimeEv: [] as number[], nwRetire: [] as number[], nwTotal: [] as number[], buyAge: [] as number[], fiAge: [] as number[], pensionPV: [] as number[], borrowed: [] as number[], nw45: [] as number[] };
  const msCount: Record<string, number> = {};
  let joint = 0, shortfall = 0;
  const firstCat: Record<string, number> = {}, firstNode: Record<string, number> = {};
  const samples: LifeResult[] = [];
  const nodeAges = [30, 35, 40, 45, 50, 55, 60];
  const nodeCounts = nodeAges.map(() => ({} as Record<string, number>));
  const buyCounts = new Array(70).fill(0);

  for (let s = 0; s < n; s++) {
    const econ = econPath(sc, streamRng(sc.sim.seed, s, 1), startYear, nYears + 1);
    const r = simulateLife(sc, econ, streamRng(sc.sim.seed, s, 2), { firstJob: o.firstJob, homeLoc: o.homeLoc, keepYears: s < keepSamples });
    const real = (v: number, PI: number) => v; // values are already real; nominal handled in UI with priceIndex band
    r.years.forEach((yr, yi) => { for (const k of SERIES) data[k][yi * n + s] = real((yr as any)[k], yr.priceIndex); });
    scal.lifetimeLuke.push(r.lifetimeLuke); scal.lifetimeEv.push(r.lifetimeEv); scal.nwRetire.push(r.nwRetire); scal.nwTotal.push(r.nwRetire + r.pensionPV);
    scal.pensionPV.push(r.pensionPV); scal.borrowed.push(r.borrowed);
    const y45 = r.years.find((y) => y.age === 45); if (y45) scal.nw45.push(y45.netWorth);
    if (r.buyAge != null) { scal.buyAge.push(r.buyAge); buyCounts[r.buyAge]++; }
    if (r.fiAge != null) scal.fiAge.push(r.fiAge);
    for (const [k, v] of Object.entries(r.milestones)) if (v) msCount[k] = (msCount[k] ?? 0) + 1;
    if (r.joint) joint++;
    if (r.shortfallYears > 0) shortfall++;
    firstCat[r.firstCat] = (firstCat[r.firstCat] ?? 0) + 1;
    firstNode[r.firstNode] = (firstNode[r.firstNode] ?? 0) + 1;
    nodeAges.forEach((a, ai) => { const idx = a - (startYear - sc.luke.birthYear); const nd = r.lukeNodes[idx]; if (nd) nodeCounts[ai][nd] = (nodeCounts[ai][nd] ?? 0) + 1; });
    if (s < keepSamples) samples.push(r);
    if (o.onProgress && s % 250 === 0) o.onProgress(s / n);
  }

  const series: Record<string, Band> = {};
  const tmp = new Float64Array(n);
  for (const k of SERIES) {
    const b: Band = { p10: [], p25: [], p50: [], p75: [], p90: [], mean: [] };
    for (let yi = 0; yi < nYears; yi++) {
      let sum = 0;
      for (let s = 0; s < n; s++) { tmp[s] = data[k][yi * n + s]; sum += tmp[s]; }
      tmp.sort();
      b.p10.push(quantile(tmp, 0.1)); b.p25.push(quantile(tmp, 0.25)); b.p50.push(quantile(tmp, 0.5)); b.p75.push(quantile(tmp, 0.75)); b.p90.push(quantile(tmp, 0.9)); b.mean.push(sum / n);
    }
    series[k] = b;
  }
  const dist: Record<string, number[]> = {};
  for (const [k, v] of Object.entries(scal)) dist[k] = v.slice().sort((a, b) => a - b);
  const norm = (o2: Record<string, number>) => Object.fromEntries(Object.entries(o2).map(([k, v]) => [k, v / n]));
  let cum = 0;
  const buyByAge: { age: number; p: number }[] = [];
  for (let a = 30; a <= 60; a++) { cum += buyCounts[a] ?? 0; buyByAge.push({ age: a, p: cum / n }); }
  // buys before 30 (rare) folded in
  const early = buyCounts.slice(0, 30).reduce((a: number, b: number) => a + b, 0);
  buyByAge.forEach((b) => (b.p += early / n));

  return {
    n, seed: sc.sim.seed,
    years: Array.from({ length: nYears }, (_, i) => startYear + i),
    ages: Array.from({ length: nYears }, (_, i) => startYear + i - sc.luke.birthYear),
    series, dist, milestoneP: norm(msCount), jointP: joint / n, firstCat: norm(firstCat), firstNode: norm(firstNode),
    nodeShareByAge: nodeAges.map((a, ai) => ({ age: a, shares: norm(nodeCounts[ai]) })),
    samples, buyByAge, shortfallP: shortfall / n, elapsedMs: performance.now() - t0,
  };
}

export function locationSweep(sc: Scenario, onProgress?: (f: number) => void): LocResult[] {
  const n = Math.min(sc.sim.locN, sc.sim.n);
  const startYear = 2027;
  const nYears = sc.luke.birthYear + sc.luke.retireAge - startYear;
  const H = sc.household;
  return LOCATIONS.map((loc, li) => {
    const pBy: Record<number, number> = { 35: 0, 38: 0, 40: 0, 45: 0 };
    const ages: number[] = [];
    let life = 0, secure = 0, retire = 0, jointC = 0;
    const scLoc: Scenario = { ...sc, household: { ...sc.household, homeLoc: loc.id, muni: loc.id === sc.household.homeLoc ? H.muni : '', priceOverride: loc.id === sc.household.homeLoc ? H.priceOverride : null } };
    for (let s = 0; s < n; s++) {
      const econ = econPath(scLoc, streamRng(sc.sim.seed, s, 1), startYear, nYears + 1);
      const r = simulateLife(scLoc, econ, streamRng(sc.sim.seed, s, 2), { firstJob: primaryFirstJob(sc) });
      if (r.buyAge != null) { ages.push(r.buyAge); for (const a of [35, 38, 40, 45]) if (r.buyAge <= a) pBy[a]++; }
      if (r.shortfallYears === 0) life++;
      if (r.buyAge != null) {
        const after = r.years.filter((y) => y.age >= r.buyAge!);
        if (after.every((y) => y.shortfall < 1000 && y.cash > 0.25 * (y.spend + y.housing) / 2)) secure++;
      }
      if (r.milestones.nw) retire++;
      if (r.joint) jointC++;
    }
    if (onProgress) onProgress((li + 1) / LOCATIONS.length);
    ages.sort((a, b) => a - b);
    const price = scLoc.household.priceOverride ?? locationPrice(loc, scLoc.household.muni);
    const down = price * H.downPct;
    const monthly = (mortgagePayment(price - down, H.mortgageRate) + price * (loc.propTax + loc.insurance + 0.01)) / 12;
    const flagged = H.strategy === 'bay' && !loc.bay;
    const commute = Math.min(loc.commute.sf, loc.commute.peninsula, loc.commute.sv);
    return {
      loc: loc.id, price, n, pBy: Object.fromEntries(Object.entries(pBy).map(([k, v]) => [k, v / n])) as Record<number, number>,
      medianAge: ages.length >= n / 2 ? ages[Math.floor(n / 2)] : null, reqIncome: requiredIncome(price, H.downPct, H.mortgageRate, loc.propTax, loc.insurance, H.maxFront),
      down, monthly, pLifestyle: life / n, pSecure: secure / n, pRetire: retire / n, pJoint: jointC / n, commute, flagged,
    };
  });
}

export function compareOffers(sc: Scenario, offerIds: string[], includeNoLaw = true): OfferCompare[] {
  const n = Math.min(1000, sc.sim.n);
  const out: OfferCompare[] = [];
  for (const id of offerIds) {
    const e = EMPLOYER_BY_ID[id];
    if (!e) continue;
    out.push({ id, label: e.name, summary: runMC(sc, { n, samples: 3, firstJob: { employer: e.id, node: e.node, start: e.start * 1000, cat: e.cat } }) });
  }
  if (includeNoLaw) out.push({ id: 'nolaw', label: 'No law school (counterfactual)', summary: runMC(sc, { n, samples: 3, firstJob: 'nolaw' }) });
  return out;
}

export { LOC_BY_ID };
