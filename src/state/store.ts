import { create } from 'zustand';
import type { Assumptions } from '../engine/types';
import { DEFAULTS, clone, getPath, setPath, mergeDefaults } from '../engine/defaults';
import { DEFAULT_DB, cloneDB, type ResearchDB } from '../data/db';
import type { MCResult } from '../engine/montecarlo';
import { DEFAULT_MILESTONES, type Milestone, type SensParam, type Dimension } from '../engine/analysis';
import { runJob } from './runner';

export interface Scenario { id: string; name: string; a: Assumptions; created: string; stats?: any }

interface State {
  a: Assumptions;
  db: ResearchDB;
  dbEdited: boolean;
  locks: string[];
  milestones: Milestone[];
  scenarios: Scenario[];
  real: boolean;
  auto: boolean;
  mc: MCResult | null;
  mcNoLaw: MCResult | null;
  mcKey: string;
  running: boolean;
  progress: number;
  error: string | null;
  sens: any | null; sensRunning: boolean; sensProgress: number;
  opt: any | null; optRunning: boolean; optProgress: number;
  set: (path: string, v: any) => void;
  setA: (a: Assumptions) => void;
  reset: (path: string) => void;
  resetPrefix: (prefix: string) => void;
  toggleLock: (path: string) => void;
  setDB: (db: ResearchDB) => void;
  resetDB: () => void;
  setMilestones: (m: Milestone[]) => void;
  saveScenario: (name: string) => void;
  deleteScenario: (id: string) => void;
  renameScenario: (id: string, name: string) => void;
  setReal: (r: boolean) => void;
  setAuto: (r: boolean) => void;
  run: () => Promise<void>;
  runSens: (params: SensParam[], n: number) => Promise<void>;
  runOpt: (dims: Dimension[], n: number) => Promise<void>;
}

const KEY = 'lawcareer-sim-v1';
function load(): Partial<State> {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    const s = JSON.parse(raw);
    return {
      a: mergeDefaults(s.a), locks: s.locks ?? [], milestones: s.milestones ?? DEFAULT_MILESTONES,
      scenarios: (s.scenarios ?? []).map((x: Scenario) => ({ ...x, a: mergeDefaults(x.a) })), real: s.real ?? true, auto: s.auto ?? true,
      db: s.db ? cloneDB(s.db) : DEFAULT_DB, dbEdited: !!s.db,
    };
  } catch { return {}; }
}
function save(s: State) {
  try { localStorage.setItem(KEY, JSON.stringify({ a: s.a, locks: s.locks, milestones: s.milestones, scenarios: s.scenarios.map(({ stats, ...x }) => x), real: s.real, auto: s.auto, db: s.dbEdited ? JSON.parse(JSON.stringify(s.db, (_k, v) => (v === Infinity ? 'Infinity' : v))) : null })); } catch { /* storage unavailable */ }
}

let timer: any = null;
let reqSeq = 0;
const schedule = () => { clearTimeout(timer); timer = setTimeout(() => { if (useStore.getState().auto) useStore.getState().run(); }, 450); };

export const useStore = create<State>((set, get) => ({
  a: clone(DEFAULTS), db: DEFAULT_DB, dbEdited: false, locks: [], milestones: DEFAULT_MILESTONES, scenarios: [], real: true, auto: true,
  mc: null, mcNoLaw: null, mcKey: '', running: false, progress: 0, error: null,
  sens: null, sensRunning: false, sensProgress: 0, opt: null, optRunning: false, optProgress: 0,
  ...load(),
  set: (path, v) => { if (get().locks.includes(path)) return; set({ a: setPath(get().a, path, v) }); schedule(); },
  setA: (a) => { set({ a: mergeDefaults(a) }); schedule(); },
  reset: (path) => { set({ a: setPath(get().a, path, clone(getPath(DEFAULTS, path))) }); schedule(); },
  resetPrefix: (prefix) => {
    let a = get().a;
    const locks = get().locks;
    const walk = (obj: any, base: string) => {
      for (const k of Object.keys(obj)) {
        const p = base ? `${base}.${k}` : k;
        if (locks.includes(p)) continue;
        if (obj[k] && typeof obj[k] === 'object' && !Array.isArray(obj[k])) walk(obj[k], p);
        else a = setPath(a, p, clone(getPath(DEFAULTS, p)));
      }
    };
    const sub = prefix ? getPath(DEFAULTS, prefix) : DEFAULTS;
    if (sub && typeof sub === 'object' && !Array.isArray(sub)) walk(sub, prefix); else a = setPath(a, prefix, clone(sub));
    set({ a }); schedule();
  },
  toggleLock: (path) => { const l = get().locks; set({ locks: l.includes(path) ? l.filter((x) => x !== path) : [...l, path] }); },
  setDB: (db) => { set({ db, dbEdited: true }); schedule(); },
  resetDB: () => { set({ db: DEFAULT_DB, dbEdited: false }); schedule(); },
  setMilestones: (m) => set({ milestones: m }),
  saveScenario: (name) => set({ scenarios: [...get().scenarios, { id: `s${Date.now()}`, name, a: clone(get().a), created: new Date().toISOString().slice(0, 16).replace('T', ' ') }] }),
  deleteScenario: (id) => set({ scenarios: get().scenarios.filter((s) => s.id !== id) }),
  renameScenario: (id, name) => set({ scenarios: get().scenarios.map((s) => (s.id === id ? { ...s, name } : s)) }),
  setReal: (r) => set({ real: r }),
  setAuto: (r) => { set({ auto: r }); if (r) schedule(); },
  run: async () => {
    const { a, db } = get();
    const key = JSON.stringify(a) + (get().dbEdited ? JSON.stringify(db).length : '');
    const my = ++reqSeq;
    set({ running: true, progress: 0, error: null });
    try {
      const n = Math.max(50, Math.min(5000, Math.round(a.sim.nSims)));
      const main = await runJob<MCResult>({ type: 'mc', db, a, n, noLaw: false }, (f) => my === reqSeq && set({ progress: f * (a.luke.attendLaw ? 0.75 : 1) }));
      if (my !== reqSeq) return;
      let noLaw: MCResult | null = null;
      if (a.luke.attendLaw) noLaw = await runJob<MCResult>({ type: 'mc', db, a, n: Math.min(n, 1000), noLaw: true }, (f) => my === reqSeq && set({ progress: 0.75 + f * 0.25 }));
      if (my !== reqSeq) return;
      set({ mc: main, mcNoLaw: noLaw, mcKey: key, running: false, progress: 1 });
    } catch (e: any) {
      if (my === reqSeq) set({ running: false, error: String(e?.message ?? e) });
    }
  },
  runSens: async (params, n) => {
    set({ sensRunning: true, sensProgress: 0 });
    try { const r = await runJob({ type: 'sens', db: get().db, a: get().a, n, params }, (f) => set({ sensProgress: f })); set({ sens: r, sensRunning: false }); }
    catch (e: any) { set({ sensRunning: false, error: String(e?.message ?? e) }); }
  },
  runOpt: async (dims, n) => {
    set({ optRunning: true, optProgress: 0 });
    try { const r = await runJob({ type: 'opt', db: get().db, a: get().a, n, dims }, (f) => set({ optProgress: f })); set({ opt: { rows: r, dims }, optRunning: false }); }
    catch (e: any) { set({ optRunning: false, error: String(e?.message ?? e) }); }
  },
}));

useStore.subscribe((s) => save(s));
