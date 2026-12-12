/// <reference lib="webworker" />
import { compareOffers, locationSweep, runMC } from './montecarlo';
import type { Scenario } from './types';

export type Job =
  | { id: number; kind: 'main'; sc: Scenario }
  | { id: number; kind: 'locations'; sc: Scenario }
  | { id: number; kind: 'offers'; sc: Scenario; offers: string[] }
  | { id: number; kind: 'scenarios'; scs: Scenario[] };

export function execute(job: Job, progress: (f: number) => void): unknown {
  switch (job.kind) {
    case 'main': return runMC(job.sc, { onProgress: progress });
    case 'locations': return locationSweep(job.sc, progress);
    case 'offers': return compareOffers(job.sc, job.offers);
    case 'scenarios': return job.scs.map((sc, i) => { progress(i / job.scs.length); return { id: sc.id, summary: runMC(sc, { n: Math.min(sc.sim.n, 1000), samples: 2 }) }; });
  }
}

const ctx = self as unknown as DedicatedWorkerGlobalScope;
if (typeof ctx.postMessage === 'function' && typeof (ctx as any).document === 'undefined') {
  ctx.onmessage = (e: MessageEvent<Job>) => {
    const job = e.data;
    ctx.postMessage({ id: job.id, type: 'progress', f: 0 }); // heartbeat for the main-thread watchdog
    try {
      const result = execute(job, (f) => ctx.postMessage({ id: job.id, type: 'progress', f }));
      ctx.postMessage({ id: job.id, type: 'done', result });
    } catch (err) {
      ctx.postMessage({ id: job.id, type: 'error', error: String((err as Error)?.stack ?? err) });
    }
  };
}
