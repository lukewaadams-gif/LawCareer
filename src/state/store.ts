import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { EMPLOYER_BY_ID } from '../data/employers';
import { LOC_BY_ID } from '../data/locations';
import { SCHOOL_BY_ID } from '../data/schools';
import { admitFor } from '../engine/admissions';
import { defaultScenario } from '../engine/defaults';
import { presetScenario } from '../engine/presets';
import { Rng, hash } from '../engine/rng';
import { allEmployerProbs, drawOffers, internshipAccess, sampleRanks, scenarioRanks, type OfferDraw } from '../engine/recruiting';
import type { LocResult, MCSummary, OfferCompare, Scenario } from '../engine/types';
import { runJob } from './runner';

export type Level = 'explore' | 'analyze' | 'configure';
export type Drawer = null | 'scenarios' | 'evelyn' | 'household' | 'economy' | 'compare' | 'research' | 'advanced';

interface State {
  scenarios: Scenario[];
  activeId: string;
  workspace: 1 | 2 | 3 | 4;
  level: Level;
  drawer: Drawer;
  real: boolean;
  autoRun: boolean;
  main: MCSummary | null;
  mainFor: string;
  locs: LocResult[] | null;
  offerCmp: OfferCompare[] | null;
  scenarioCmp: { id: string; summary: MCSummary }[] | null;
  generated: OfferDraw | null;
  running: Record<string, boolean>;
  progress: number;
  error: string | null;
  compareIds: string[];
  sampleIdx: number;
}

interface Actions {
  sc: () => Scenario;
  update: (f: (s: Scenario) => void) => void;
  setWs: (w: State['workspace']) => void;
  set: (p: Partial<State>) => void;
  run: () => Promise<void>;
  runLocations: () => Promise<void>;
  runOffers: () => Promise<void>;
  runScenarioCompare: () => Promise<void>;
  generateOffers: (seed?: number) => void;
  newScenario: (preset?: string) => void;
  duplicate: (id?: string) => void;
  remove: (id: string) => void;
  rename: (id: string, name: string) => void;
  activate: (id: string) => void;
  importScenarios: (json: string) => string | null;
  resetActive: () => void;
}

let runTimer: ReturnType<typeof setTimeout> | null = null;
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

export const useStore = create<State & Actions>()(
  persist(
    (set, get) => ({
      scenarios: [defaultScenario()],
      activeId: 'base',
      workspace: 1,
      level: 'explore',
      drawer: null,
      real: true,
      autoRun: true,
      main: null,
      mainFor: '',
      locs: null,
      offerCmp: null,
      scenarioCmp: null,
      generated: null,
      running: {},
      progress: 0,
      error: null,
      compareIds: [],
      sampleIdx: 0,

      sc: () => get().scenarios.find((s) => s.id === get().activeId) ?? get().scenarios[0],
      update: (f) => {
        const { scenarios, activeId } = get();
        const next = scenarios.map((s) => {
          if (s.id !== activeId) return s;
          const c = clone(s);
          f(c);
          return c;
        });
        // propagate locked shared assumptions to other scenarios
        const active = next.find((s) => s.id === activeId)!;
        const synced = next.map((s) => (s.id === activeId ? s : syncLocks(s, active)));
        set({ scenarios: synced });
        if (get().autoRun) {
          if (runTimer) clearTimeout(runTimer);
          runTimer = setTimeout(() => { get().run(); }, 450);
        }
      },
      setWs: (w) => set({ workspace: w }),
      set: (p) => set(p),
      run: async () => {
        const sc = get().sc();
        set({ running: { ...get().running, main: true }, progress: 0, error: null });
        try {
          const main = await runJob<MCSummary>({ kind: 'main', sc }, (f) => set({ progress: f }));
          set({ main, mainFor: sc.id, sampleIdx: 0 });
        } catch (e) { set({ error: String(e) }); }
        set({ running: { ...get().running, main: false }, progress: 1 });
        // stale secondary results
        set({ locs: null, offerCmp: null });
      },
      runLocations: async () => {
        set({ running: { ...get().running, locs: true } });
        try { set({ locs: await runJob<LocResult[]>({ kind: 'locations', sc: get().sc() }) }); } catch (e) { set({ error: String(e) }); }
        set({ running: { ...get().running, locs: false } });
      },
      runOffers: async () => {
        const sc = get().sc();
        set({ running: { ...get().running, offers: true } });
        try { set({ offerCmp: await runJob<OfferCompare[]>({ kind: 'offers', sc, offers: sc.offers.selected }) }); } catch (e) { set({ error: String(e) }); }
        set({ running: { ...get().running, offers: false } });
      },
      runScenarioCompare: async () => {
        const ids = get().compareIds.length ? get().compareIds : get().scenarios.map((s) => s.id);
        const scs = get().scenarios.filter((s) => ids.includes(s.id)).slice(0, 6);
        set({ running: { ...get().running, scen: true } });
        try { set({ scenarioCmp: await runJob<{ id: string; summary: MCSummary }[]>({ kind: 'scenarios', scs }) }); } catch (e) { set({ error: String(e) }); }
        set({ running: { ...get().running, scen: false } });
      },
      generateOffers: (seed) => {
        const sc = get().sc();
        const s = seed ?? sc.offers.seed;
        const rng = new Rng(hash(s, 7919, 17));
        const ranks = sc.academics.mode === 'manual' ? scenarioRanks(sc) : sampleRanks(sc, rng);
        const draw = drawOffers(sc, rng, ranks);
        set({ generated: draw });
        if (seed != null && seed !== sc.offers.seed) get().update((x) => { x.offers.seed = seed; });
      },
      newScenario: (preset) => {
        const s = preset ? presetScenario(preset) : { ...defaultScenario(), id: `s_${Date.now().toString(36)}`, name: `Scenario ${get().scenarios.length + 1}` };
        set({ scenarios: [...get().scenarios, s], activeId: s.id, main: null, generated: null });
        get().run();
      },
      duplicate: (id) => {
        const src = get().scenarios.find((s) => s.id === (id ?? get().activeId))!;
        const c = clone(src);
        c.id = `s_${Date.now().toString(36)}`; c.name = `${src.name} (copy)`;
        set({ scenarios: [...get().scenarios, c], activeId: c.id });
      },
      remove: (id) => {
        const rest = get().scenarios.filter((s) => s.id !== id);
        if (!rest.length) return;
        set({ scenarios: rest, activeId: get().activeId === id ? rest[0].id : get().activeId });
      },
      rename: (id, name) => set({ scenarios: get().scenarios.map((s) => (s.id === id ? { ...s, name } : s)) }),
      activate: (id) => { set({ activeId: id, main: null, generated: null, locs: null, offerCmp: null }); get().run(); },
      importScenarios: (json) => {
        try {
          const data = JSON.parse(json);
          const arr: Scenario[] = Array.isArray(data) ? data : data.scenarios ?? [data];
          const fixed = arr.map((s) => ({ ...defaultScenario(), ...s, id: `i_${Math.random().toString(36).slice(2, 8)}` }));
          set({ scenarios: [...get().scenarios, ...fixed] });
          return null;
        } catch (e) { return String(e); }
      },
      resetActive: () => {
        const id = get().activeId, name = get().sc().name;
        set({ scenarios: get().scenarios.map((s) => (s.id === id ? { ...defaultScenario(), id, name } : s)) });
        get().run();
      },
    }),
    {
      name: 'career-planner-law-v1',
      partialize: (s) => ({ scenarios: s.scenarios, activeId: s.activeId, workspace: s.workspace, level: s.level, real: s.real, autoRun: s.autoRun, compareIds: s.compareIds }),
      merge: (persisted: any, current) => {
        const p = persisted ?? {};
        const scenarios = (p.scenarios ?? current.scenarios).map((s: Scenario) => deepDefaults(s, defaultScenario()));
        return { ...current, ...p, scenarios };
      },
    },
  ),
);

// Fill any fields missing from older saved scenarios with defaults (forward compatibility).
function deepDefaults<T>(v: any, d: T): T {
  if (Array.isArray(d)) return (Array.isArray(v) ? v : d) as T;
  if (d && typeof d === 'object') {
    const out: any = { ...(v ?? {}) };
    for (const k of Object.keys(d as any)) out[k] = deepDefaults((v ?? {})[k], (d as any)[k]);
    return out;
  }
  return (v === undefined ? d : v) as T;
}

// Locked assumptions are shared across scenarios (e.g. lock household assumptions while varying the school).
export const LOCKABLE: { key: string; label: string; path: (keyof Scenario)[] }[] = [
  { key: 'household', label: 'Household assumptions', path: ['household'] },
  { key: 'economy', label: 'Economic & AI assumptions', path: ['economy'] },
  { key: 'evelyn', label: "Evelyn's career", path: ['evelyn'] },
  { key: 'milestones', label: 'Milestones', path: ['milestones'] },
  { key: 'sim', label: 'Simulation settings', path: ['sim'] },
];

function syncLocks(s: Scenario, active: Scenario): Scenario {
  const locks = active.locks ?? [];
  if (!locks.length) return s;
  const c = { ...s } as any;
  for (const l of LOCKABLE) if (locks.includes(l.key)) for (const p of l.path) c[p] = clone((active as any)[p]);
  return c;
}

// ───────── upstream consistency flags ─────────
export interface Flag { level: 'warn' | 'info'; text: string; ws?: 1 | 2 | 3 | 4 }

export function consistencyFlags(sc: Scenario): Flag[] {
  const f: Flag[] = [];
  if (!sc.luke.attendLaw) { f.push({ level: 'info', text: 'No-law-school counterfactual active — workspaces 1–3 are informational.' }); return f; }
  const adm = admitFor(sc, sc.luke.school);
  if (adm.p < 0.15) f.push({ level: 'warn', text: `Selected program ${SCHOOL_BY_ID[sc.luke.school].short} has a low estimated admission probability (${Math.round(adm.p * 100)}%).`, ws: 1 });
  if (sc.tracker[sc.luke.school]?.status === 'rejected') f.push({ level: 'warn', text: `You recorded a rejection from ${SCHOOL_BY_ID[sc.luke.school].short}, but it is still the selected school.`, ws: 1 });
  for (const which of ['l1', 'l2'] as const) {
    const code = sc.internships[which];
    const a = internshipAccess(sc, which, code);
    if (a.flag) f.push({ level: 'warn', text: `${which.toUpperCase()} summer selection is unlikely (${Math.round(a.p * 100)}%) given current grades — treated as an assumed outcome.`, ws: 2 });
  }
  if (sc.offers.selected.length) {
    const probs = allEmployerProbs(sc);
    for (const id of sc.offers.selected) {
      const p = probs[id];
      if (!p) continue;
      if (!p.eligible) f.push({ level: 'warn', text: `${EMPLOYER_BY_ID[id].name}: no longer eligible under the current profile (${p.note}).`, ws: 3 });
      else if (p.p < 0.01) f.push({ level: 'warn', text: `${EMPLOYER_BY_ID[id].name}: selected offer is now highly unlikely (${(p.p * 100).toFixed(1)}%).`, ws: 3 });
      const e = EMPLOYER_BY_ID[id];
      if (sc.household.strategy === 'bay' && e.region !== 'bay') f.push({ level: 'info', text: `${e.name} is outside the Bay Area; the Bay-Area-anchored strategy requires a relocation decision.`, ws: 3 });
    }
  }
  const loc = LOC_BY_ID[sc.household.homeLoc];
  if (loc && sc.household.strategy === 'bay' && !loc.bay) f.push({ level: 'warn', text: `Home market ${loc.name} conflicts with the Bay-Area-anchored household strategy.`, ws: 4 });
  if (loc && loc.bay && Math.min(loc.commute.sf, loc.commute.peninsula, loc.commute.sv) > sc.household.commuteMax) f.push({ level: 'info', text: `${loc.name} typical commute exceeds your ${sc.household.commuteMax}-minute preference (hybrid work may mitigate).`, ws: 4 });
  if (sc.career.mode === 'manual') f.push({ level: 'info', text: 'Manual career path active — first job and transitions are fixed by your table, not the recruiting model.', ws: 4 });
  if (SCHOOL_BY_ID[sc.luke.school].region === 'sd' && sc.household.strategy === 'bay') f.push({ level: 'info', text: 'USD implies three years in San Diego; Evelyn’s Bay Area employment is assumed to continue remotely or pause.', ws: 1 });
  return f;
}
