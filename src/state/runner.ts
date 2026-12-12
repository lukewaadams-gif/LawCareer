// Runs simulation jobs in a background Web Worker (falls back to the main thread if workers are unavailable).
import SimWorker from '../engine/worker?worker&inline';
import { execute, type Job } from '../engine/worker';

type Pending = { resolve: (v: any) => void; reject: (e: any) => void; progress?: (f: number) => void; job: Job; timer?: ReturnType<typeof setTimeout> };
let worker: Worker | null = null;
let failed = false;
const pending = new Map<number, Pending>();
let nextId = 1;

function getWorker(): Worker | null {
  if (failed) return null;
  if (worker) return worker;
  try {
    worker = new SimWorker();
    worker.onmessage = (e: MessageEvent) => {
      const { id, type } = e.data;
      const p = pending.get(id);
      if (!p) return;
      if (type === 'progress') p.progress?.(e.data.f);
      else if (type === 'done') { if (p.timer) clearTimeout(p.timer); pending.delete(id); p.resolve(e.data.result); }
      else if (type === 'error') { if (p.timer) clearTimeout(p.timer); pending.delete(id); p.reject(new Error(e.data.error)); }
    };
    worker.onerror = (e) => { console.warn('Simulation worker failed; using main thread.', e.message ?? e); fallbackAll(); };
    return worker;
  } catch {
    failed = true;
    return null;
  }
}

// If the worker cannot start (some file:// or sandboxed contexts), re-run every pending job on the main thread.
function fallbackAll() {
  failed = true;
  try { worker?.terminate(); } catch { /* ignore */ }
  worker = null;
  const jobs = [...pending.values()];
  pending.clear();
  for (const p of jobs) { if (p.timer) clearTimeout(p.timer); runMain(p.job, p.progress).then(p.resolve, p.reject); }
}

function runMain<T>(full: Job, progress?: (f: number) => void): Promise<T> {
  return new Promise((resolve, reject) => setTimeout(() => { try { resolve(execute(full, progress ?? (() => {})) as T); } catch (e) { reject(e); } }, 10));
}

export function workerMode(): string { return failed ? 'main thread' : 'background worker'; }

type JobBody = Job extends infer J ? (J extends { id: number } ? Omit<J, 'id'> : never) : never;

export function runJob<T>(job: JobBody, progress?: (f: number) => void): Promise<T> {
  const id = nextId++;
  const full = { ...job, id } as Job;
  const w = getWorker();
  if (!w) return runMain<T>(full, progress);
  return new Promise((resolve, reject) => {
    // Watchdog: a worker that never answers (no progress within 5 s) triggers the main-thread fallback.
    const entry: Pending = { resolve, reject, job: full, progress: (f) => { if (entry.timer) { clearTimeout(entry.timer); entry.timer = undefined; } progress?.(f); } };
    entry.timer = setTimeout(() => { if (pending.has(id)) fallbackAll(); }, 5000);
    pending.set(id, entry);
    w.postMessage(JSON.parse(JSON.stringify(full)));
  });
}
