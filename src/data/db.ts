import { SCHOOLS, type School } from './schools';
import { LUKE_NODES, CAT_SPLITS, type CareerNode } from './careers';
import { EVELYN_NODES } from './evelyn';
import { LOCATIONS, type Location } from './locations';
import { TAX_2026, type TaxParams } from './tax';
import { SOURCES, type Source } from './sources';
import type { FirstCat } from './schools';

// The research database is plain JSON-serialisable data: it can be exported, edited and re-imported in the
// Data & Methodology module without rebuilding the application.
export interface ResearchDB {
  version: string;
  schools: School[];
  lukeNodes: CareerNode[];
  evelynNodes: CareerNode[];
  catSplits: Record<FirstCat, Record<string, number>>;
  locations: Location[];
  tax: TaxParams;
  sources: Source[];
}

export const DEFAULT_DB: ResearchDB = {
  version: '2026-12-07',
  schools: SCHOOLS,
  lukeNodes: LUKE_NODES,
  evelynNodes: EVELYN_NODES,
  catSplits: CAT_SPLITS,
  locations: LOCATIONS,
  tax: TAX_2026,
  sources: SOURCES,
};

export const cloneDB = (db: ResearchDB): ResearchDB => JSON.parse(JSON.stringify(db, (_k, v) => (v === Infinity ? 'Infinity' : v)), (_k, v) => (v === 'Infinity' ? Infinity : v));

export interface DBIndex {
  db: ResearchDB;
  school: Map<string, School>;
  node: Map<string, CareerNode>;
  loc: Map<string, Location>;
}
export function indexDB(db: ResearchDB): DBIndex {
  const node = new Map<string, CareerNode>();
  for (const n of db.lukeNodes) node.set(n.id, n);
  for (const n of db.evelynNodes) node.set(n.id, n);
  return { db, school: new Map(db.schools.map((s) => [s.id, s])), node, loc: new Map(db.locations.map((l) => [l.id, l])) };
}
