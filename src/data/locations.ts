import type { Evidence, Confidence } from './sources';

export type StateCode = 'CA' | 'PA' | 'NY' | 'DC' | 'NONE';

export interface Location {
  id: string;
  label: string;
  state: StateCode;
  localTax: 'none' | 'philly' | 'nyc';
  homePrice: number; // typical single-family price (2026)
  condoPrice: number;
  rent2br: number; // monthly
  rent1br: number;
  propTax: number; // effective rate on purchase price
  insurancePct: number;
  childcareInfant: number; // annual center-based, 0-4
  colIndex: number; // non-housing cost of living vs. Silicon Valley = 1.0 baseline scaling of spending
  wageMult: number; // local-market pay vs. Bay Area
  biglawMult: number; // BigLaw / national-scale pay multiplier in that market
  fedLocality: number; // federal GS locality pay
  stateGovMult: number; // CA state jobs: 1.0 in CA; elsewhere equivalent state-gov pay
  hpi: number; // expected nominal home appreciation
  commuteMin: number;
  transport: number; // annual transport cost per household (2026$, excl. vehicle purchase)
  // opportunity indexes (1 = Bay Area-typical density of roles) by career family
  opp: Partial<Record<string, number>>;
  evidence: Evidence;
  confidence: Confidence;
  sources: string[];
  notes?: string;
}

const BAY = { lawfirm: 1, inhouse: 1.2, compliance: 1, gov: 1, pi: 1, clerk: 1, policy: 1, jda: 1.1, nonlaw: 1.1, nojd: 1, founder: 1.3,
  'e-gov': 1, 'e-corp': 1.2, 'e-consult': 1, 'e-ehs': 1.1, 'e-state': 0.7, 'e-fed': 0.8, 'e-academic': 1.2, 'e-teach': 1, 'e-nonprofit': 1 };

export const LOCATIONS: Location[] = [
  { id: 'peninsula', label: 'Peninsula (San Carlos / Redwood City / San Mateo)', state: 'CA', localTax: 'none', homePrice: 2150000, condoPrice: 1050000, rent2br: 3900, rent1br: 3100, propTax: 0.0112, insurancePct: 0.0035, childcareInfant: 30000, colIndex: 1.02, wageMult: 1.0, biglawMult: 1.0, fedLocality: 0.4634, stateGovMult: 1, hpi: 0.035, commuteMin: 30, transport: 9000, opp: { ...BAY }, evidence: 'inferred', confidence: 'medium', sources: ['car-oct-2026'], notes: 'San Mateo County SFH medians were above $2M in May 2026 (C.A.R.).' },
  { id: 'paloalto', label: 'Palo Alto / Menlo Park', state: 'CA', localTax: 'none', homePrice: 3600000, condoPrice: 1400000, rent2br: 4500, rent1br: 3500, propTax: 0.011, insurancePct: 0.0033, childcareInfant: 33000, colIndex: 1.05, wageMult: 1.0, biglawMult: 1.0, fedLocality: 0.4634, stateGovMult: 1, hpi: 0.035, commuteMin: 25, transport: 8500, opp: { ...BAY }, evidence: 'research', confidence: 'low', sources: ['car-oct-2026'] },
  { id: 'siliconvalley', label: 'Silicon Valley (Sunnyvale / Santa Clara / Mountain View)', state: 'CA', localTax: 'none', homePrice: 2000000, condoPrice: 1000000, rent2br: 3500, rent1br: 2900, propTax: 0.0115, insurancePct: 0.0035, childcareInfant: 28000, colIndex: 1.0, wageMult: 1.0, biglawMult: 1.0, fedLocality: 0.4634, stateGovMult: 1, hpi: 0.035, commuteMin: 25, transport: 9000, opp: { ...BAY }, evidence: 'inferred', confidence: 'medium', sources: ['car-oct-2026', 'childcare-ndcp'] },
  { id: 'sanjose', label: 'San Jose', state: 'CA', localTax: 'none', homePrice: 1575000, condoPrice: 780000, rent2br: 3100, rent1br: 2600, propTax: 0.012, insurancePct: 0.0035, childcareInfant: 27000, colIndex: 0.98, wageMult: 0.98, biglawMult: 1.0, fedLocality: 0.4634, stateGovMult: 1, hpi: 0.033, commuteMin: 30, transport: 9500, opp: { ...BAY, inhouse: 1.1 }, evidence: 'market', confidence: 'high', sources: ['sccaor-oct-2026'] },
  { id: 'sf', label: 'San Francisco', state: 'CA', localTax: 'none', homePrice: 1750000, condoPrice: 1150000, rent2br: 4000, rent1br: 3200, propTax: 0.0118, insurancePct: 0.0035, childcareInfant: 31000, colIndex: 1.05, wageMult: 1.02, biglawMult: 1.0, fedLocality: 0.4634, stateGovMult: 1, hpi: 0.03, commuteMin: 25, transport: 6500, opp: { ...BAY, lawfirm: 1.3, gov: 1.2, policy: 1.1, pi: 1.2 }, evidence: 'research', confidence: 'medium', sources: ['car-oct-2026'] },
  { id: 'eastbay', label: 'Oakland / East Bay', state: 'CA', localTax: 'none', homePrice: 1250000, condoPrice: 700000, rent2br: 3000, rent1br: 2400, propTax: 0.013, insurancePct: 0.004, childcareInfant: 26000, colIndex: 0.98, wageMult: 0.98, biglawMult: 1.0, fedLocality: 0.4634, stateGovMult: 1, hpi: 0.03, commuteMin: 35, transport: 8500, opp: { ...BAY, 'e-state': 1.2, 'e-fed': 1.0, 'e-academic': 1.3 }, evidence: 'research', confidence: 'low', sources: ['car-oct-2026'] },
  { id: 'sacramento', label: 'Sacramento', state: 'CA', localTax: 'none', homePrice: 580000, condoPrice: 380000, rent2br: 2100, rent1br: 1700, propTax: 0.011, insurancePct: 0.004, childcareInfant: 17000, colIndex: 0.88, wageMult: 0.82, biglawMult: 0.85, fedLocality: 0.3112, stateGovMult: 1, hpi: 0.032, commuteMin: 25, transport: 8500,
    opp: { lawfirm: 0.5, inhouse: 0.3, compliance: 0.6, gov: 1.8, pi: 0.9, clerk: 1, policy: 2.2, jda: 0.5, nonlaw: 0.5, nojd: 2.0, founder: 0.4, 'e-gov': 1, 'e-corp': 0.3, 'e-consult': 1, 'e-ehs': 0.6, 'e-state': 3, 'e-fed': 0.6, 'e-academic': 0.8, 'e-teach': 1, 'e-nonprofit': 1 },
    evidence: 'research', confidence: 'low', sources: ['model-assumption'], notes: 'State capital: legislature, agencies (CARB, CalEPA, CPPA), lobbying. State pay is set statewide.' },
  { id: 'la', label: 'Los Angeles', state: 'CA', localTax: 'none', homePrice: 1050000, condoPrice: 750000, rent2br: 3100, rent1br: 2400, propTax: 0.012, insurancePct: 0.0045, childcareInfant: 22000, colIndex: 0.96, wageMult: 0.92, biglawMult: 1.0, fedLocality: 0.3742, stateGovMult: 1, hpi: 0.03, commuteMin: 40, transport: 10000,
    opp: { ...BAY, inhouse: 0.8, founder: 0.8, 'e-corp': 0.8 }, evidence: 'research', confidence: 'low', sources: ['model-assumption'] },
  { id: 'sd', label: 'San Diego', state: 'CA', localTax: 'none', homePrice: 1000000, condoPrice: 700000, rent2br: 3200, rent1br: 2500, propTax: 0.0115, insurancePct: 0.004, childcareInfant: 21000, colIndex: 0.95, wageMult: 0.88, biglawMult: 0.95, fedLocality: 0.3359, stateGovMult: 1, hpi: 0.03, commuteMin: 30, transport: 9500,
    opp: { ...BAY, lawfirm: 0.6, inhouse: 0.6, policy: 0.5, founder: 0.6, 'e-corp': 0.6, 'e-academic': 1.0 }, evidence: 'research', confidence: 'low', sources: ['model-assumption'] },
  { id: 'philly', label: 'Philadelphia', state: 'PA', localTax: 'philly', homePrice: 330000, condoPrice: 380000, rent2br: 2000, rent1br: 1650, propTax: 0.014, insurancePct: 0.004, childcareInfant: 17000, colIndex: 0.9, wageMult: 0.8, biglawMult: 0.92, fedLocality: 0.2995, stateGovMult: 0.75, hpi: 0.03, commuteMin: 25, transport: 5500,
    opp: { lawfirm: 0.8, inhouse: 0.5, compliance: 0.9, gov: 0.8, pi: 0.9, clerk: 1, policy: 0.7, jda: 0.6, nonlaw: 0.7, nojd: 0.9, founder: 0.5, 'e-gov': 0.8, 'e-corp': 0.6, 'e-consult': 1, 'e-ehs': 0.8, 'e-state': 0.6, 'e-fed': 0.8, 'e-academic': 1.0, 'e-teach': 0.9, 'e-nonprofit': 1 },
    evidence: 'research', confidence: 'low', sources: ['state-taxes'], notes: 'Requires a Pennsylvania bar admission (Luke plans CA only): legal jobs here are penalized unless a second bar is added.' },
  { id: 'nyc', label: 'New York City', state: 'NY', localTax: 'nyc', homePrice: 1300000, condoPrice: 1200000, rent2br: 4800, rent1br: 3900, propTax: 0.009, insurancePct: 0.003, childcareInfant: 26000, colIndex: 1.08, wageMult: 1.02, biglawMult: 1.0, fedLocality: 0.3916, stateGovMult: 0.85, hpi: 0.03, commuteMin: 35, transport: 3500,
    opp: { lawfirm: 1.8, inhouse: 1.1, compliance: 1.5, gov: 1, pi: 1.1, clerk: 1, policy: 0.8, jda: 1.2, nonlaw: 1.3, nojd: 0.8, founder: 1, 'e-gov': 0.8, 'e-corp': 1.2, 'e-consult': 1.1, 'e-ehs': 0.8, 'e-state': 0.6, 'e-fed': 0.8, 'e-academic': 1.1, 'e-teach': 0.9, 'e-nonprofit': 1.2 },
    evidence: 'research', confidence: 'low', sources: ['state-taxes'], notes: 'Requires New York bar admission for legal practice.' },
  { id: 'dc', label: 'Washington, D.C.', state: 'DC', localTax: 'none', homePrice: 780000, condoPrice: 520000, rent2br: 2900, rent1br: 2300, propTax: 0.0085, insurancePct: 0.003, childcareInfant: 26000, colIndex: 1.0, wageMult: 0.95, biglawMult: 1.0, fedLocality: 0.3391, stateGovMult: 0.85, hpi: 0.028, commuteMin: 35, transport: 5000,
    opp: { lawfirm: 1.3, inhouse: 0.6, compliance: 1.2, gov: 2.2, pi: 1.3, clerk: 1, policy: 2.5, jda: 0.9, nonlaw: 0.9, nojd: 1.8, founder: 0.5, 'e-gov': 0.7, 'e-corp': 0.6, 'e-consult': 1.4, 'e-ehs': 0.6, 'e-state': 0.4, 'e-fed': 3, 'e-academic': 1, 'e-teach': 0.9, 'e-nonprofit': 1.5 },
    evidence: 'research', confidence: 'low', sources: ['state-taxes'], notes: 'DC permits admission on motion/UBE score; federal policy hub.' },
];

export const locById = (id: string) => LOCATIONS.find((l) => l.id === id) ?? LOCATIONS[2];
