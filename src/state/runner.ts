import MCWorker from '../engine/worker?worker&inline';
import { runMC } from '../engine/montecarlo';
import { sensitivity, optimize, compareScenarios } from '../engine/analysis';

// Runs heavy jobs in a Web Worker; falls back to the main thread if workers are unavailable
// (for example when a sandbox's content-security policy blocks blob: workers).
let worker: Worker | null = null;
let broken = false;
let seq = 0;
const pending = new Map<number, { resolve: (v: any) => void; reject: (e: any) => void; progress?: (f: number) => void; kind: string }>();

const serializeDB = (db: any) => JSON.parse(JSON.stringify(db, (_k, v) => (v === Infinity ? 'Infinity' : v)));

function getWorker(): Worker | null {
  if (broken) return null;
  if (worker) return worker;
  try {
    worker = new MCWorker();
    worker.onmessage = (e) => {
      const m = e.data;
      const p = pending.get(m.id);
      if (!p) return;
      if (m.type === 'progress') p.progress?.(m.f);
      else if (m.type === 'done') { pending.delete(m.id); p.resolve(m.result); }
      else if (m.type === 'error') { pending.delete(m.id); p.reject(new Error(m.error)); }
    };
    worker.onerror = () => { broken = true; worker = null; for (const [id, p] of pending) { pending.delete(id); runLocal(p.kind, (p as any).msg).then(p.resolve, p.reject); } };
    return worker;
  } catch { broken = true; return null; }
}

async function runLocal(kind: string, msg: any): Promise<any> {
  await new Promise((r) => setTimeout(r, 10));
  if (kind === 'mc') return runMC(msg.db, msg.a, msg.n, { noLaw: msg.noLaw });
  if (kind === 'sens') return sensitivity(msg.db, msg.a, msg.n, msg.params);
  if (kind === 'multi') return compareScenarios(msg.db, msg.list, msg.n);
  return optimize(msg.db, msg.a, msg.dims, msg.n);
}

export function runJob<T = any>(msg: any, progress?: (f: number) => void): Promise<T> {
  const w = getWorker();
  if (!w) return runLocal(msg.type, msg);
  const id = ++seq;
  const out = { ...msg, id, db: serializeDB(msg.db) };
  return new Promise<T>((resolve, reject) => {
    pending.set(id, { resolve, reject, progress, kind: msg.type, msg } as any);
    try { w.postMessage(out); } catch (e) { pending.delete(id); broken = true; runLocal(msg.type, msg).then(resolve, reject); }
  });
}
export const workerMode = () => (broken ? 'main thread' : 'web worker');
