/// <reference lib="webworker" />
import { runMC, type MCResult } from './montecarlo';
import { sensitivity, optimize, compareScenarios } from './analysis';

export type WorkerReq =
  | { id: number; type: 'mc'; db: any; a: any; n: number; noLaw: boolean }
  | { id: number; type: 'sens'; db: any; a: any; n: number; params: any[] }
  | { id: number; type: 'opt'; db: any; a: any; n: number; dims: any[] }
  | { id: number; type: 'multi'; db: any; list: any[]; n: number };

const post = (msg: any, transfer: Transferable[] = []) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(msg, transfer);
const fixInf = (db: any) => JSON.parse(JSON.stringify(db), (_k, v) => (v === 'Infinity' ? Infinity : v));

self.onmessage = (e: MessageEvent<WorkerReq>) => {
  const m = e.data;
  try {
    const db = fixInf(m.db);
    if (m.type === 'mc') {
      const r: MCResult = runMC(db, m.a, m.n, { noLaw: m.noLaw, onProgress: (f) => post({ id: m.id, type: 'progress', f }) });
      const transfer = [...Object.values(r.metrics).map((x) => x.buffer), r.lukeLane.buffer, r.evLane.buffer];
      post({ id: m.id, type: 'done', result: r }, transfer);
    } else if (m.type === 'sens') {
      const r = sensitivity(db, m.a, m.n, m.params, (f) => post({ id: m.id, type: 'progress', f }));
      post({ id: m.id, type: 'done', result: r });
    } else if (m.type === 'multi') {
      post({ id: m.id, type: 'done', result: compareScenarios(db, m.list, m.n, (f) => post({ id: m.id, type: 'progress', f })) });
    } else if (m.type === 'opt') {
      const r = optimize(db, m.a, m.dims, m.n, (f) => post({ id: m.id, type: 'progress', f }));
      post({ id: m.id, type: 'done', result: r });
    }
  } catch (err: any) {
    post({ id: m.id, type: 'error', error: String(err?.stack ?? err) });
  }
};
