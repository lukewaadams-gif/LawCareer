// Career state graph for lifetime progression (semi-Markov: annual exit hazards that depend on tenure).
// All compensation in real 2026 dollars. Arrays are base salary by tenure year (index 0 = first year in role).

export type Person = 'luke' | 'evelyn';
export type PensionPlan = { factor: number; retireAge: number; system: string } | null;

export interface Transition {
  to: string;
  hazard: number; // annual hazard rate (probability ≈ 1 - exp(-h))
  minTenure?: number;
  maxTenure?: number;
  tenureCredit?: number; // tenure granted in destination (e.g. class-year credit)
}

export interface CareerNode {
  id: string;
  label: string;
  person: Person;
  family: 'firm' | 'inhouse' | 'gov' | 'pi' | 'policy' | 'transition' | 'nolaw' | 'evelyn' | 'school';
  comp: number[]; // base, thousands of 2026 $
  growthAfter: number; // real growth / yr beyond array
  bonus: number[] | number; // absolute (thousands) array by tenure, or share of base
  equity: number; // expected equity as share of base
  equitySd: number; // lognormal sigma on equity
  hours: number; // typical weekly hours
  billable?: number;
  pension: PensionPlan;
  match: number; // employer retirement contribution as share of base (non-pension)
  layoff: number; // annual involuntary separation hazard (normal economy)
  aiExposure: number; // -1 (benefits from AI) .. +1 (most exposed to junior-labor compression)
  pslf: boolean;
  transitions: Transition[];
  source: string;
  sourceNote?: string;
}

const PERS_2_62: PensionPlan = { factor: 0.02, retireAge: 62, system: 'CalPERS/county PEPRA miscellaneous 2% @ 62 (to 2.5% @ 67)' };
const STRS: PensionPlan = { factor: 0.02, retireAge: 62, system: 'CalSTRS 2% @ 62 (to 2.4% @ 65)' };
const FERS: PensionPlan = { factor: 0.011, retireAge: 62, system: 'FERS 1.1% @ 62 + TSP match' };

export const NODES: CareerNode[] = [
  // ───────── Luke: law firms ─────────
  {
    id: 'biglaw', label: 'BigLaw associate', person: 'luke', family: 'firm',
    comp: [235, 245, 275, 325, 380, 405, 440, 455], growthAfter: 0, bonus: [21, 26, 40, 58, 82, 110, 125, 140], equity: 0, equitySd: 0,
    hours: 60, billable: 2000, pension: null, match: 0.0, layoff: 0.03, aiExposure: 0.6, pslf: false,
    transitions: [
      { to: 'inhouse', hazard: 0.13, minTenure: 2 }, { to: 'mid', hazard: 0.05, minTenure: 1, tenureCredit: 2 },
      { to: 'govreg', hazard: 0.025, minTenure: 2 }, { to: 'aipolicy', hazard: 0.03, minTenure: 2 }, { to: 'prosecutor', hazard: 0.008, minTenure: 2 },
      { to: 'counsel', hazard: 0.2, minTenure: 8 }, { to: 'partner', hazard: 0.1, minTenure: 8 },
    ],
    source: 'milbank-2026', sourceNote: 'Lockstep scale (Milbank July 2026) + Cravath-style bonuses.',
  },
  {
    id: 'counsel', label: 'BigLaw counsel / non-equity partner', person: 'luke', family: 'firm',
    comp: [480, 495, 510, 525], growthAfter: 0.01, bonus: 0.12, equity: 0, equitySd: 0, hours: 55, pension: null, match: 0, layoff: 0.03, aiExposure: 0.2, pslf: false,
    transitions: [{ to: 'partner', hazard: 0.08 }, { to: 'inhouse_sr', hazard: 0.1 }, { to: 'deputygc', hazard: 0.03 }], source: 'assume',
  },
  {
    id: 'partner', label: 'BigLaw equity partner', person: 'luke', family: 'firm',
    comp: [900, 1000, 1150, 1300, 1450, 1600], growthAfter: 0.01, bonus: 0, equity: 0.15, equitySd: 0.5, hours: 58, pension: null, match: 0, layoff: 0.02, aiExposure: -0.2, pslf: false,
    transitions: [{ to: 'gc', hazard: 0.02 }], source: 'illus', sourceNote: 'Profits per partner vary enormously by firm; lognormal spread applied.',
  },
  {
    id: 'mid', label: 'Midsize / regional firm associate', person: 'luke', family: 'firm',
    comp: [175, 185, 198, 212, 228, 245, 262, 280], growthAfter: 0.01, bonus: 0.08, equity: 0, equitySd: 0, hours: 52, billable: 1850, pension: null, match: 0.03, layoff: 0.03, aiExposure: 0.5, pslf: false,
    transitions: [
      { to: 'midpartner', hazard: 0.18, minTenure: 7 }, { to: 'inhouse', hazard: 0.08, minTenure: 3 }, { to: 'biglaw', hazard: 0.03, minTenure: 1, maxTenure: 4, tenureCredit: 1 },
      { to: 'govreg', hazard: 0.02, minTenure: 2 }, { to: 'aipolicy', hazard: 0.02, minTenure: 2 },
    ],
    source: 'assume', sourceNote: 'Bay Area midsize/regional ranges; NALP 101–500 medians $125–130k are nationwide and include lower-paying firms.',
  },
  {
    id: 'midpartner', label: 'Midsize firm partner', person: 'luke', family: 'firm',
    comp: [380, 420, 460, 500, 540], growthAfter: 0.01, bonus: 0.1, equity: 0, equitySd: 0, hours: 52, pension: null, match: 0.03, layoff: 0.015, aiExposure: 0, pslf: false,
    transitions: [{ to: 'gc', hazard: 0.01 }], source: 'illus',
  },
  {
    id: 'small', label: 'Small firm associate (1–25)', person: 'luke', family: 'firm',
    comp: [110, 118, 126, 135, 145, 156, 168, 180], growthAfter: 0.015, bonus: 0.05, equity: 0, equitySd: 0, hours: 50, pension: null, match: 0.02, layoff: 0.05, aiExposure: 0.5, pslf: false,
    transitions: [{ to: 'mid', hazard: 0.1, minTenure: 2, tenureCredit: 1 }, { to: 'govreg', hazard: 0.03, minTenure: 2 }, { to: 'prosecutor', hazard: 0.03 }, { to: 'midpartner', hazard: 0.06, minTenure: 8 }],
    source: 'nalp-scu-2025', sourceNote: 'Starting point anchored to NALP 1–10 / 11–25 medians ($105–120k).',
  },
  // ───────── Luke: in-house & policy ─────────
  {
    id: 'inhouse', label: 'In-house technology counsel', person: 'luke', family: 'inhouse',
    comp: [235, 250, 265, 285, 305], growthAfter: 0.02, bonus: 0.15, equity: 0.4, equitySd: 0.6, hours: 47, pension: null, match: 0.04, layoff: 0.05, aiExposure: 0.2, pslf: false,
    transitions: [{ to: 'inhouse_sr', hazard: 0.22, minTenure: 2 }, { to: 'aipolicy', hazard: 0.03 }], source: 'assume',
    sourceNote: 'Typical Bay Area tech counsel (3–5 yrs post-JD lateral) — RSUs highly variable.',
  },
  {
    id: 'inhouse_sr', label: 'Senior / product counsel', person: 'luke', family: 'inhouse',
    comp: [320, 340, 360, 380, 400], growthAfter: 0.015, bonus: 0.15, equity: 0.6, equitySd: 0.6, hours: 47, pension: null, match: 0.04, layoff: 0.05, aiExposure: 0.1, pslf: false,
    transitions: [{ to: 'deputygc', hazard: 0.08, minTenure: 3 }], source: 'assume',
  },
  {
    id: 'deputygc', label: 'Deputy / associate general counsel', person: 'luke', family: 'inhouse',
    comp: [420, 450, 480, 510], growthAfter: 0.01, bonus: 0.2, equity: 0.9, equitySd: 0.7, hours: 50, pension: null, match: 0.04, layoff: 0.05, aiExposure: 0, pslf: false,
    transitions: [{ to: 'gc', hazard: 0.07, minTenure: 3 }], source: 'illus',
  },
  {
    id: 'gc', label: 'General counsel', person: 'luke', family: 'inhouse',
    comp: [520, 560, 600, 640], growthAfter: 0.01, bonus: 0.3, equity: 1.4, equitySd: 0.9, hours: 52, pension: null, match: 0.04, layoff: 0.06, aiExposure: -0.1, pslf: false,
    transitions: [], source: 'illus',
  },
  {
    id: 'aipolicy', label: 'AI governance / tech policy counsel', person: 'luke', family: 'policy',
    comp: [195, 210, 228, 248, 268, 290], growthAfter: 0.02, bonus: 0.1, equity: 0.3, equitySd: 0.7, hours: 47, pension: null, match: 0.04, layoff: 0.05, aiExposure: -0.6, pslf: false,
    transitions: [{ to: 'inhouse_sr', hazard: 0.1, minTenure: 3 }, { to: 'deputygc', hazard: 0.02, minTenure: 6 }, { to: 'govreg', hazard: 0.02 }], source: 'assume',
  },
  {
    id: 'jdadv', label: 'JD-advantage (compliance, privacy, consulting)', person: 'luke', family: 'policy',
    comp: [105, 115, 126, 138, 150, 164], growthAfter: 0.02, bonus: 0.08, equity: 0.05, equitySd: 0.5, hours: 46, pension: null, match: 0.04, layoff: 0.05, aiExposure: 0.4, pslf: false,
    transitions: [{ to: 'aipolicy', hazard: 0.08, minTenure: 2 }, { to: 'inhouse', hazard: 0.03, minTenure: 3 }], source: 'nalp-uclsf-2025',
    sourceNote: 'NALP UC Law SF JD-advantage median $98k; business median $100k.',
  },
  // ───────── Luke: government & public interest ─────────
  {
    id: 'govreg', label: 'Government regulatory attorney (CA DOJ, CPPA, FTC, SEC)', person: 'luke', family: 'gov',
    comp: [112, 124, 136, 148, 160, 170, 180, 188, 194, 200], growthAfter: 0.008, bonus: 0, equity: 0, equitySd: 0, hours: 45, pension: PERS_2_62, match: 0, layoff: 0.008, aiExposure: -0.2, pslf: true,
    transitions: [{ to: 'aipolicy', hazard: 0.05, minTenure: 3 }, { to: 'inhouse', hazard: 0.03, minTenure: 3 }, { to: 'mid', hazard: 0.02, minTenure: 3, tenureCredit: 3 }],
    source: 'calhr-dag-2026', sourceNote: 'DAG range A/B start $106k/$119k; DAG V tops at ~$203k.',
  },
  {
    id: 'prosecutor', label: 'Deputy district attorney', person: 'luke', family: 'gov',
    comp: [128, 140, 172, 182, 192, 205, 218, 230, 240, 250], growthAfter: 0.008, bonus: 0, equity: 0, equitySd: 0, hours: 50, pension: PERS_2_62, match: 0, layoff: 0.005, aiExposure: -0.1, pslf: true,
    transitions: [
      { to: 'prosecutor_sup', hazard: 0.07, minTenure: 9 }, { to: 'mid', hazard: 0.035, minTenure: 3, tenureCredit: 3 }, { to: 'biglaw', hazard: 0.006, minTenure: 3, maxTenure: 6, tenureCredit: 3 },
      { to: 'govreg', hazard: 0.01, minTenure: 3 },
    ],
    source: 'smc-dda-2026', sourceNote: 'San Mateo DDA I $123.9–131.0k; DDA II $170.7–190.9k; senior levels estimated.',
  },
  {
    id: 'prosecutor_sup', label: 'Supervising / chief deputy DA', person: 'luke', family: 'gov',
    comp: [270, 285, 300], growthAfter: 0.005, bonus: 0, equity: 0, equitySd: 0, hours: 50, pension: PERS_2_62, match: 0, layoff: 0.003, aiExposure: -0.1, pslf: true,
    transitions: [], source: 'sf-8177-2026', sourceNote: 'SF 8177 top step $272k; supervising classes higher.',
  },
  {
    id: 'pi', label: 'Public interest attorney', person: 'luke', family: 'pi',
    comp: [80, 85, 90, 96, 102, 108, 114, 120], growthAfter: 0.015, bonus: 0, equity: 0, equitySd: 0, hours: 45, pension: null, match: 0.03, layoff: 0.03, aiExposure: 0, pslf: true,
    transitions: [{ to: 'govreg', hazard: 0.05, minTenure: 2 }, { to: 'prosecutor', hazard: 0.02 }, { to: 'aipolicy', hazard: 0.02, minTenure: 3 }],
    source: 'nalp-scu-2025', sourceNote: 'NALP PI medians $73–98k.',
  },
  {
    id: 'clerk', label: 'Judicial clerkship', person: 'luke', family: 'transition',
    comp: [85], growthAfter: 0, bonus: 0, equity: 0, equitySd: 0, hours: 50, pension: null, match: 0, layoff: 0, aiExposure: 0, pslf: true,
    transitions: [
      { to: 'biglaw', hazard: 1.2, minTenure: 1, tenureCredit: 1 }, { to: 'govreg', hazard: 0.5, minTenure: 1 }, { to: 'mid', hazard: 0.5, minTenure: 1, tenureCredit: 1 }, { to: 'prosecutor', hazard: 0.2, minTenure: 1 },
    ],
    source: 'nalp-uclsf-2025', sourceNote: 'Local clerkship median $42.5k; federal ~ $85k (JSP-11/12).',
  },
  {
    id: 'search', label: 'Job search / short-term work', person: 'luke', family: 'transition',
    comp: [30], growthAfter: 0, bonus: 0, equity: 0, equitySd: 0, hours: 30, pension: null, match: 0, layoff: 0, aiExposure: 0.3, pslf: false,
    transitions: [{ to: 'small', hazard: 0.6 }, { to: 'jdadv', hazard: 0.35 }, { to: 'prosecutor', hazard: 0.15 }, { to: 'govreg', hazard: 0.15 }, { to: 'pi', hazard: 0.15 }],
    source: 'assume',
  },
  // ───────── Luke: no-law-school counterfactual ─────────
  {
    id: 'nl_pa', label: 'Public affairs / government affairs', person: 'luke', family: 'nolaw',
    comp: [72, 79, 86, 94, 102, 110, 118, 126, 133, 140], growthAfter: 0.012, bonus: 0.08, equity: 0, equitySd: 0, hours: 47, pension: null, match: 0.04, layoff: 0.06, aiExposure: 0.3, pslf: false,
    transitions: [{ to: 'nl_dir', hazard: 0.05, minTenure: 6 }, { to: 'nl_lobby', hazard: 0.03, minTenure: 3 }, { to: 'nl_techpol', hazard: 0.03, minTenure: 3 }, { to: 'nl_gov', hazard: 0.03 }],
    source: 'user-spec', sourceNote: 'Spec: 2027 start $65–80k.',
  },
  {
    id: 'nl_dir', label: 'Director / VP of public or government affairs', person: 'luke', family: 'nolaw',
    comp: [165, 180, 195, 210, 225, 240], growthAfter: 0.01, bonus: 0.15, equity: 0.05, equitySd: 0.6, hours: 50, pension: null, match: 0.04, layoff: 0.06, aiExposure: 0.1, pslf: false,
    transitions: [], source: 'illus',
  },
  {
    id: 'nl_lobby', label: 'Contract lobbyist (Sacramento)', person: 'luke', family: 'nolaw',
    comp: [140, 160, 185, 210, 235, 260, 280], growthAfter: 0.015, bonus: 0.12, equity: 0, equitySd: 0, hours: 50, pension: null, match: 0.03, layoff: 0.05, aiExposure: 0, pslf: false,
    transitions: [{ to: 'nl_dir', hazard: 0.04 }], source: 'illus',
  },
  {
    id: 'nl_techpol', label: 'Public policy manager (technology company)', person: 'luke', family: 'nolaw',
    comp: [150, 165, 182, 200, 220, 242], growthAfter: 0.02, bonus: 0.12, equity: 0.3, equitySd: 0.7, hours: 47, pension: null, match: 0.04, layoff: 0.07, aiExposure: -0.2, pslf: false,
    transitions: [{ to: 'nl_dir', hazard: 0.06, minTenure: 4 }], source: 'illus',
  },
  {
    id: 'nl_gov', label: 'Legislative / executive government staff', person: 'luke', family: 'nolaw',
    comp: [80, 88, 95, 104, 113, 122, 130, 138, 145], growthAfter: 0.01, bonus: 0, equity: 0, equitySd: 0, hours: 48, pension: PERS_2_62, match: 0, layoff: 0.04, aiExposure: 0, pslf: true,
    transitions: [{ to: 'nl_lobby', hazard: 0.05, minTenure: 3 }, { to: 'nl_dir', hazard: 0.03, minTenure: 5 }], source: 'illus',
  },
  // ───────── Evelyn ─────────
  {
    id: 'e_gov', label: 'Government environmental scientist / specialist', person: 'evelyn', family: 'evelyn',
    comp: [98, 103, 108, 114, 120, 127, 134, 141, 147, 152, 156], growthAfter: 0.008, bonus: 0, equity: 0, equitySd: 0, hours: 41, pension: PERS_2_62, match: 0, layoff: 0.008, aiExposure: 0, pslf: true,
    transitions: [{ to: 'e_govmgr', hazard: 0.07, minTenure: 5 }, { to: 'e_corp', hazard: 0.015, minTenure: 3 }, { to: 'e_comp', hazard: 0.015, minTenure: 3 }],
    source: 'calhr-es-2026', sourceNote: 'State ES range C to $117k, Senior ES to $135k; Bay Area local/regional agencies assumed ~10–15% higher.',
  },
  {
    id: 'e_govmgr', label: 'Environmental program manager (government)', person: 'evelyn', family: 'evelyn',
    comp: [165, 175, 185, 195, 205], growthAfter: 0.008, bonus: 0, equity: 0, equitySd: 0, hours: 44, pension: PERS_2_62, match: 0, layoff: 0.006, aiExposure: 0, pslf: true,
    transitions: [], source: 'assume',
  },
  {
    id: 'e_corp', label: 'Corporate sustainability', person: 'evelyn', family: 'evelyn',
    comp: [110, 118, 128, 140, 152, 165, 178, 190], growthAfter: 0.015, bonus: 0.1, equity: 0.05, equitySd: 0.6, hours: 45, pension: null, match: 0.04, layoff: 0.06, aiExposure: 0.2, pslf: false,
    transitions: [{ to: 'e_corpdir', hazard: 0.08, minTenure: 6 }], source: 'assume',
  },
  {
    id: 'e_corpdir', label: 'Director of sustainability', person: 'evelyn', family: 'evelyn',
    comp: [215, 235, 255, 275], growthAfter: 0.01, bonus: 0.2, equity: 0.2, equitySd: 0.7, hours: 48, pension: null, match: 0.04, layoff: 0.06, aiExposure: 0, pslf: false,
    transitions: [], source: 'illus',
  },
  {
    id: 'e_comp', label: 'Environmental compliance / EHS', person: 'evelyn', family: 'evelyn',
    comp: [95, 102, 110, 118, 127, 136, 145, 154], growthAfter: 0.012, bonus: 0.06, equity: 0, equitySd: 0, hours: 44, pension: null, match: 0.04, layoff: 0.04, aiExposure: 0.2, pslf: false,
    transitions: [{ to: 'e_compmgr', hazard: 0.08, minTenure: 5 }], source: 'assume',
  },
  {
    id: 'e_compmgr', label: 'EHS / compliance manager', person: 'evelyn', family: 'evelyn',
    comp: [165, 175, 185, 195], growthAfter: 0.01, bonus: 0.1, equity: 0, equitySd: 0, hours: 46, pension: null, match: 0.04, layoff: 0.04, aiExposure: 0, pslf: false,
    transitions: [], source: 'illus',
  },
  {
    id: 'e_renew', label: 'Renewable energy', person: 'evelyn', family: 'evelyn',
    comp: [105, 113, 122, 132, 143, 155, 167, 180], growthAfter: 0.015, bonus: 0.1, equity: 0.08, equitySd: 0.8, hours: 45, pension: null, match: 0.04, layoff: 0.08, aiExposure: -0.1, pslf: false,
    transitions: [{ to: 'e_corpdir', hazard: 0.05, minTenure: 6 }], source: 'illus',
  },
  {
    id: 'e_cred', label: 'Teaching credential program', person: 'evelyn', family: 'school',
    comp: [20], growthAfter: 0, bonus: 0, equity: 0, equitySd: 0, hours: 50, pension: null, match: 0, layoff: 0, aiExposure: 0, pslf: false,
    transitions: [{ to: 'e_teach', hazard: 5, minTenure: 1 }], source: 'assume', sourceNote: 'One-year credential with paid residency/intern stipend; tuition ~$15k (assumed).',
  },
  {
    id: 'e_teach', label: 'High school science teacher (SMUHSD schedule)', person: 'evelyn', family: 'evelyn',
    comp: [87.8, 92, 96.5, 101, 106, 111, 116, 121.5, 127, 132.5, 138, 144, 150, 156, 164.2], growthAfter: 0.005, bonus: 0, equity: 0, equitySd: 0, hours: 44, pension: STRS, match: 0, layoff: 0.01, aiExposure: 0, pslf: true,
    transitions: [], source: 'smuhsd-2026', sourceNote: 'Range $84,825–$161,165 + $2,986 MA stipend; intermediate steps interpolated. ~10-month work year.',
  },
  {
    id: 'e_phd', label: 'PhD program (environmental science)', person: 'evelyn', family: 'school',
    comp: [48], growthAfter: 0, bonus: 0, equity: 0, equitySd: 0, hours: 50, pension: null, match: 0, layoff: 0, aiExposure: 0, pslf: false,
    transitions: [{ to: 'e_research', hazard: 3, minTenure: 5 }], source: 'illus', sourceNote: 'Bay Area doctoral stipends ~$45–55k; 5-year duration assumed.',
  },
  {
    id: 'e_research', label: 'Research scientist (post-PhD)', person: 'evelyn', family: 'evelyn',
    comp: [120, 128, 136, 145, 155, 165, 175], growthAfter: 0.01, bonus: 0.05, equity: 0, equitySd: 0, hours: 45, pension: null, match: 0.05, layoff: 0.04, aiExposure: 0, pslf: false,
    transitions: [{ to: 'e_govmgr', hazard: 0.03, minTenure: 3 }], source: 'illus',
  },
];

export const NODE: Record<string, CareerNode> = Object.fromEntries(NODES.map((n) => [n.id, n]));

export const EVELYN_PATHS = [
  { id: 'e_gov', label: 'Government environmental' },
  { id: 'e_corp', label: 'Corporate sustainability' },
  { id: 'e_comp', label: 'Environmental compliance' },
  { id: 'e_renew', label: 'Renewable energy' },
  { id: 'e_cred', label: 'CA high school science teaching' },
  { id: 'e_phd', label: 'PhD → research' },
];

export const NOLAW_START = 'nl_pa';

export function baseAt(n: CareerNode, tenure: number): number {
  const a = n.comp;
  if (tenure < a.length) return a[tenure] * 1000;
  return a[a.length - 1] * 1000 * Math.pow(1 + n.growthAfter, tenure - a.length + 1);
}

export function bonusAt(n: CareerNode, tenure: number, base: number): number {
  if (Array.isArray(n.bonus)) return n.bonus[Math.min(tenure, n.bonus.length - 1)] * 1000;
  return n.bonus * base;
}
