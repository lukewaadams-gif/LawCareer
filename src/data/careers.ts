import type { Evidence, Confidence } from './sources';
import type { FirstCat } from './schools';

export type PensionType = 'none' | 'calpers' | 'county' | 'sfers' | 'fers' | 'calstrs' | 'judges';
export type Market = 'national' | 'local' | 'state' | 'federal';
export type Family =
  | 'lawfirm' | 'inhouse' | 'compliance' | 'gov' | 'pi' | 'clerk' | 'policy' | 'jda' | 'nonlaw' | 'nojd' | 'transition' | 'founder'
  | 'e-gov' | 'e-corp' | 'e-consult' | 'e-ehs' | 'e-state' | 'e-fed' | 'e-academic' | 'e-teach' | 'e-nonprofit' | 'e-out';

export interface Transition {
  to: string;
  hazard: number; // annual probability scale (combined as 1 - exp(-sum))
  minTenure?: number;
  maxTenure?: number;
  comp?: number; // multiplier applied to destination's tenure-0 pay (e.g. lateral premium)
  startTenure?: number; // tenure credited in destination (e.g. class-year credit)
}

export interface CareerNode {
  id: string;
  label: string;
  family: Family;
  market: Market;
  comp: number[]; // base salary by tenure year (2026 dollars)
  realGrowthAfter: number; // real growth per year past the end of the comp array
  bonusPct: number; // bonus as share of base (expected, normal economy)
  equityPct: number; // equity/RSU/carry as share of base (expected; lognormal)
  equitySd: number; // lognormal sigma for equity draws (fat tails)
  hours: number; // weekly hours (typical)
  billable?: number; // annual billable hours expectation
  layoff: number; // annual involuntary-exit probability, normal economy
  recessionSens: number; // multiplier on layoff in recession
  pslf: boolean;
  pension: PensionType;
  match: number; // employer DC match as share of pay
  ssCovered: boolean;
  prestige: number; // 0-10
  workLife: number; // 0-10
  flexibility: number; // 0-10 (geographic & exit flexibility)
  stability: number; // 0-10
  burnout: number; // annual hazard of burnout-driven exit when hours > 55
  maxTenure?: number; // forced transition after this many years (clerkships, PhD)
  tags: string[];
  transitions: Transition[];
  geo?: Partial<Record<string, number>>; // availability by location (0-1); default from location index
  requiresJD?: boolean;
  evidence: Evidence;
  confidence: Confidence;
  sources: string[];
  notes?: string;
}

const N = (n: Partial<CareerNode> & Pick<CareerNode, 'id' | 'label' | 'family' | 'comp'>): CareerNode => ({
  market: 'local', realGrowthAfter: 0.005, bonusPct: 0, equityPct: 0, equitySd: 0.5, hours: 45, layoff: 0.03,
  recessionSens: 2, pslf: false, pension: 'none', match: 0.04, ssCovered: true, prestige: 5, workLife: 5, flexibility: 5,
  stability: 5, burnout: 0, tags: [], transitions: [], requiresJD: true, evidence: 'research', confidence: 'medium', sources: ['model-assumption'], ...n,
});

// ---- Luke: legal and law-adjacent career graph (base pay in 2026 dollars, by years in role) ----
export const LUKE_NODES: CareerNode[] = [
  N({ id: 'biglaw', label: 'BigLaw associate (Am Law 100, market scale)', family: 'lawfirm', market: 'national',
    comp: [235000, 245000, 270000, 320000, 375000, 410000, 435000, 455000], realGrowthAfter: 0, bonusPct: 0.12, hours: 62, billable: 2000,
    layoff: 0.05, recessionSens: 2.5, prestige: 9, workLife: 2, flexibility: 7, stability: 4, burnout: 0.06, maxTenure: 11,
    tags: ['biglaw', 'tech', 'privacy', 'regulatory', 'corporate'], evidence: 'market', confidence: 'high', sources: ['milbank-2026', 'cravath-bonus', 'nalp-attrition'],
    notes: 'Milbank scale effective 7/1/2026 (class years 1–8). Bonus ≈ $20k–$115k by class year. NALP: ~19% annual attrition; most departures within 5 years.',
    transitions: [
      { to: 'inhouseTech', hazard: 0.05, minTenure: 2 }, { to: 'inhouseCounsel', hazard: 0.045, minTenure: 2 },
      { to: 'privacyCounsel', hazard: 0.025, minTenure: 2 }, { to: 'startupCounsel', hazard: 0.012, minTenure: 3 },
      { to: 'midsizeAssoc', hazard: 0.03, minTenure: 1, startTenure: 3 }, { to: 'boutique', hazard: 0.02, minTenure: 2, startTenure: 3 },
      { to: 'govFederal', hazard: 0.015, minTenure: 2, startTenure: 3 }, { to: 'govStateAG', hazard: 0.012, minTenure: 2, startTenure: 3 },
      { to: 'agencyRegulatory', hazard: 0.012, minTenure: 2, startTenure: 3 }, { to: 'govAffairsMgr', hazard: 0.008, minTenure: 3 },
      { to: 'biglawCounsel', hazard: 0.12, minTenure: 7 }, { to: 'equityPartner', hazard: 0.04, minTenure: 8 },
      { to: 'mgmtConsulting', hazard: 0.004, minTenure: 2 }, { to: 'nonLegal', hazard: 0.01, minTenure: 2 }, { to: 'entrepreneur', hazard: 0.004, minTenure: 3 },
    ] }),
  N({ id: 'largeFirm', label: 'Large/regional firm associate (101–500; SV tech firms)', family: 'lawfirm', market: 'national',
    comp: [215000, 225000, 245000, 280000, 320000, 345000, 365000, 385000], realGrowthAfter: 0, bonusPct: 0.09, hours: 58, billable: 1950,
    layoff: 0.05, recessionSens: 2.5, prestige: 8, workLife: 3, flexibility: 6, stability: 5, burnout: 0.045, maxTenure: 11,
    tags: ['biglaw', 'tech', 'corporate', 'regulatory'], evidence: 'inferred', confidence: 'medium', sources: ['milbank-2026'],
    notes: 'Many Silicon Valley-headquartered and Am Law 200 firms match or trail the market scale; modeled at ~92%.',
    transitions: [
      { to: 'biglaw', hazard: 0.04, minTenure: 1, maxTenure: 4, startTenure: 1 }, { to: 'inhouseTech', hazard: 0.07, minTenure: 2 },
      { to: 'inhouseCounsel', hazard: 0.06, minTenure: 2 }, { to: 'privacyCounsel', hazard: 0.025, minTenure: 2 },
      { to: 'midsizeAssoc', hazard: 0.03, minTenure: 1, startTenure: 3 }, { to: 'govStateAG', hazard: 0.012, minTenure: 2, startTenure: 3 },
      { to: 'agencyRegulatory', hazard: 0.012, minTenure: 2, startTenure: 3 }, { to: 'largeFirmPartner', hazard: 0.1, minTenure: 7 },
      { to: 'startupCounsel', hazard: 0.01, minTenure: 3 }, { to: 'nonLegal', hazard: 0.01, minTenure: 2 },
    ] }),
  N({ id: 'biglawCounsel', label: 'BigLaw counsel / non-equity partner', family: 'lawfirm', market: 'national',
    comp: [480000, 500000, 520000, 550000, 580000], bonusPct: 0.1, hours: 57, layoff: 0.05, recessionSens: 2, prestige: 9, workLife: 3, stability: 5, burnout: 0.04,
    tags: ['biglaw'], evidence: 'research', confidence: 'low', sources: ['model-assumption'],
    transitions: [{ to: 'equityPartner', hazard: 0.08, minTenure: 1, maxTenure: 6 }, { to: 'inhouseSenior', hazard: 0.08 }, { to: 'agcDgc', hazard: 0.03 }, { to: 'govFederal', hazard: 0.01, startTenure: 6 }] }),
  N({ id: 'equityPartner', label: 'Equity partner (Am Law 100)', family: 'lawfirm', market: 'national',
    comp: [1100000, 1300000, 1500000, 1700000, 1850000, 2000000], realGrowthAfter: 0.01, equityPct: 0.1, equitySd: 0.6, hours: 58, layoff: 0.03, recessionSens: 2,
    prestige: 10, workLife: 3, stability: 6, burnout: 0.025, tags: ['biglaw'], evidence: 'research', confidence: 'low', sources: ['model-assumption'],
    notes: 'Profits per equity partner vary from <$1M to >$5M across the Am Law 100; draw modeled as base + volatile profit share.',
    transitions: [{ to: 'generalCounsel', hazard: 0.015 }, { to: 'govFederal', hazard: 0.004, startTenure: 8 }] }),
  N({ id: 'largeFirmPartner', label: 'Partner, large/regional firm', family: 'lawfirm', market: 'national',
    comp: [550000, 650000, 750000, 850000, 950000], equityPct: 0.1, hours: 55, layoff: 0.03, prestige: 8, workLife: 4, stability: 6, burnout: 0.02,
    tags: ['biglaw'], evidence: 'research', confidence: 'low', transitions: [{ to: 'generalCounsel', hazard: 0.015 }, { to: 'agcDgc', hazard: 0.02 }] }),
  N({ id: 'midsizeAssoc', label: 'Midsize firm associate (26–100)', family: 'lawfirm',
    comp: [150000, 160000, 172000, 185000, 200000, 215000, 230000, 245000], bonusPct: 0.05, hours: 52, billable: 1850, layoff: 0.04, prestige: 6, workLife: 5, stability: 5, burnout: 0.02, maxTenure: 11,
    tags: ['corporate', 'lit', 'regulatory', 'environment'], evidence: 'research', confidence: 'medium', sources: ['model-assumption'],
    transitions: [
      { to: 'midsizePartner', hazard: 0.12, minTenure: 6 }, { to: 'biglaw', hazard: 0.025, minTenure: 1, maxTenure: 3, startTenure: 1 },
      { to: 'inhouseCounsel', hazard: 0.06, minTenure: 3 }, { to: 'inhouseTech', hazard: 0.025, minTenure: 3 }, { to: 'compliance', hazard: 0.02, minTenure: 2 },
      { to: 'govLocal', hazard: 0.02, minTenure: 2, startTenure: 2 }, { to: 'agencyRegulatory', hazard: 0.015, minTenure: 2, startTenure: 2 },
      { to: 'smallFirm', hazard: 0.02, minTenure: 2, startTenure: 3 }, { to: 'privacyCounsel', hazard: 0.015, minTenure: 3 },
    ] }),
  N({ id: 'midsizePartner', label: 'Partner, midsize firm', family: 'lawfirm', comp: [280000, 320000, 360000, 400000, 450000], equityPct: 0.08, hours: 52, layoff: 0.02,
    prestige: 7, workLife: 5, stability: 7, tags: ['corporate', 'lit'], transitions: [{ to: 'inhouseSenior', hazard: 0.02 }, { to: 'generalCounsel', hazard: 0.01 }] }),
  N({ id: 'boutique', label: 'Tech / privacy / IP boutique associate', family: 'lawfirm',
    comp: [180000, 190000, 205000, 225000, 250000, 270000, 290000, 310000], bonusPct: 0.06, hours: 54, billable: 1900, layoff: 0.05, prestige: 7, workLife: 4, stability: 5, burnout: 0.03, maxTenure: 11,
    tags: ['tech', 'privacy', 'ai'], evidence: 'research', confidence: 'low',
    transitions: [{ to: 'inhouseTech', hazard: 0.08, minTenure: 2 }, { to: 'privacyCounsel', hazard: 0.06, minTenure: 2 }, { to: 'biglaw', hazard: 0.02, minTenure: 2, maxTenure: 4, startTenure: 2 }, { to: 'boutiquePartner', hazard: 0.1, minTenure: 6 }, { to: 'startupCounsel', hazard: 0.02, minTenure: 2 }] }),
  N({ id: 'boutiquePartner', label: 'Partner, boutique', family: 'lawfirm', comp: [350000, 400000, 450000, 500000], equityPct: 0.1, hours: 52, prestige: 7, workLife: 5, tags: ['tech', 'privacy'], transitions: [{ to: 'generalCounsel', hazard: 0.015 }] }),
  N({ id: 'smallFirm', label: 'Small firm associate (2–25)', family: 'lawfirm',
    comp: [95000, 102000, 110000, 120000, 130000, 140000, 150000, 160000], bonusPct: 0.03, hours: 48, layoff: 0.05, recessionSens: 1.8, prestige: 4, workLife: 6, stability: 4, maxTenure: 12,
    tags: ['lit', 'environment'], evidence: 'research', confidence: 'medium',
    transitions: [{ to: 'midsizeAssoc', hazard: 0.05, minTenure: 2, startTenure: 1 }, { to: 'smallFirmPartner', hazard: 0.06, minTenure: 6 }, { to: 'govLocal', hazard: 0.03, minTenure: 1, startTenure: 1 }, { to: 'solo', hazard: 0.03, minTenure: 3 }, { to: 'inhouseCounsel', hazard: 0.025, minTenure: 3 }, { to: 'compliance', hazard: 0.03, minTenure: 1 }, { to: 'govDA', hazard: 0.02, minTenure: 1 }] }),
  N({ id: 'smallFirmPartner', label: 'Partner, small firm', family: 'lawfirm', comp: [170000, 190000, 210000, 230000, 250000], equityPct: 0.1, equitySd: 0.6, hours: 50, prestige: 5, workLife: 6, transitions: [{ to: 'govLocal', hazard: 0.01, startTenure: 6 }] }),
  N({ id: 'solo', label: 'Solo practice', family: 'lawfirm', comp: [70000, 85000, 100000, 115000, 130000, 145000, 160000], equityPct: 0.15, equitySd: 0.8, hours: 50, layoff: 0.08, recessionSens: 1.5,
    prestige: 4, workLife: 5, flexibility: 7, stability: 3, tags: ['lit'], transitions: [{ to: 'smallFirm', hazard: 0.06, startTenure: 2 }, { to: 'govLocal', hazard: 0.03, startTenure: 2 }, { to: 'compliance', hazard: 0.03 }] }),
  N({ id: 'inhouseCounsel', label: 'In-house corporate counsel', family: 'inhouse',
    comp: [215000, 230000, 245000, 260000], bonusPct: 0.15, equityPct: 0.12, hours: 47, layoff: 0.05, recessionSens: 2, prestige: 7, workLife: 6, stability: 6,
    tags: ['corporate', 'regulatory', 'tech'], evidence: 'market', confidence: 'medium', sources: ['levels-legal', 'barkergilmore-sf'],
    transitions: [{ to: 'inhouseSenior', hazard: 0.16, minTenure: 3 }, { to: 'inhouseTech', hazard: 0.05 }, { to: 'complianceMgr', hazard: 0.03 }, { to: 'govAffairsMgr', hazard: 0.015 }, { to: 'nonLegal', hazard: 0.015 }] }),
  N({ id: 'inhouseTech', label: 'Product / commercial counsel, large tech company', family: 'inhouse',
    comp: [230000, 245000, 260000, 280000], bonusPct: 0.15, equityPct: 0.35, equitySd: 0.45, hours: 48, layoff: 0.07, recessionSens: 2.2, prestige: 8, workLife: 6, stability: 5,
    tags: ['tech', 'privacy', 'ai', 'corporate'], evidence: 'market', confidence: 'medium', sources: ['levels-legal', 'barkergilmore-sf'],
    transitions: [{ to: 'inhouseSenior', hazard: 0.18, minTenure: 2 }, { to: 'privacyCounsel', hazard: 0.05 }, { to: 'startupCounsel', hazard: 0.03 }, { to: 'govAffairsMgr', hazard: 0.02 }, { to: 'legalOps', hazard: 0.01 }] }),
  N({ id: 'inhouseSenior', label: 'Senior / managing counsel', family: 'inhouse',
    comp: [300000, 320000, 340000, 360000], bonusPct: 0.2, equityPct: 0.4, equitySd: 0.5, hours: 50, layoff: 0.05, prestige: 8, workLife: 5, stability: 6,
    tags: ['tech', 'corporate', 'privacy', 'ai'], evidence: 'market', confidence: 'medium', sources: ['barkergilmore-sf', 'levels-legal'],
    transitions: [{ to: 'agcDgc', hazard: 0.1, minTenure: 3 }, { to: 'generalCounsel', hazard: 0.02, minTenure: 3 }, { to: 'aiGovLead', hazard: 0.02 }] }),
  N({ id: 'agcDgc', label: 'Associate / deputy general counsel', family: 'inhouse',
    comp: [380000, 410000, 440000, 470000], bonusPct: 0.25, equityPct: 0.6, equitySd: 0.55, hours: 52, layoff: 0.05, prestige: 9, workLife: 4, stability: 6,
    tags: ['tech', 'corporate'], evidence: 'market', confidence: 'low', sources: ['barkergilmore-sf'],
    transitions: [{ to: 'generalCounsel', hazard: 0.045, minTenure: 3 }] }),
  N({ id: 'generalCounsel', label: 'General counsel', family: 'inhouse',
    comp: [450000, 500000, 550000, 600000], bonusPct: 0.35, equityPct: 0.9, equitySd: 0.9, hours: 55, layoff: 0.07, prestige: 10, workLife: 4, stability: 5,
    tags: ['corporate', 'tech'], evidence: 'market', confidence: 'low', sources: ['barkergilmore-sf'],
    notes: 'BarkerGilmore SF median GC total compensation ≈$1.57M (larger companies). Startup GCs earn far less cash with lottery-like equity.' }),
  N({ id: 'startupCounsel', label: 'Startup counsel / first legal hire', family: 'inhouse',
    comp: [210000, 225000, 240000, 260000], bonusPct: 0.05, equityPct: 0.45, equitySd: 1.3, hours: 52, layoff: 0.12, recessionSens: 2, prestige: 6, workLife: 4, flexibility: 6, stability: 3,
    tags: ['tech', 'ai', 'privacy'], evidence: 'research', confidence: 'low',
    transitions: [{ to: 'generalCounsel', hazard: 0.035, minTenure: 3 }, { to: 'inhouseTech', hazard: 0.08 }, { to: 'inhouseSenior', hazard: 0.05 }] }),
  N({ id: 'compliance', label: 'Compliance (corporate, financial, healthcare)', family: 'compliance', requiresJD: false,
    comp: [115000, 125000, 138000, 150000, 162000, 175000], bonusPct: 0.1, hours: 45, layoff: 0.04, prestige: 5, workLife: 7, stability: 7,
    tags: ['regulatory', 'compliance', 'privacy'], evidence: 'research', confidence: 'medium',
    transitions: [{ to: 'complianceMgr', hazard: 0.15, minTenure: 3 }, { to: 'privacyCounsel', hazard: 0.04, minTenure: 2 }, { to: 'inhouseCounsel', hazard: 0.03, minTenure: 2 }] }),
  N({ id: 'complianceMgr', label: 'Compliance director', family: 'compliance', requiresJD: false,
    comp: [185000, 205000, 225000, 250000, 275000], bonusPct: 0.15, equityPct: 0.1, hours: 47, layoff: 0.04, prestige: 6, workLife: 6, stability: 7, tags: ['regulatory', 'compliance'],
    transitions: [{ to: 'cco', hazard: 0.05, minTenure: 4 }, { to: 'aiGovLead', hazard: 0.02 }] }),
  N({ id: 'cco', label: 'Chief compliance officer', family: 'compliance', requiresJD: false, comp: [320000, 360000, 400000], bonusPct: 0.3, equityPct: 0.3, hours: 52, prestige: 8, workLife: 5, tags: ['regulatory', 'compliance'] }),
  N({ id: 'privacyCounsel', label: 'Privacy / AI governance counsel (in-house)', family: 'inhouse',
    comp: [195000, 215000, 235000, 255000, 275000, 295000], bonusPct: 0.12, equityPct: 0.3, equitySd: 0.5, hours: 47, layoff: 0.05, prestige: 7, workLife: 6, stability: 6,
    tags: ['ai', 'privacy', 'tech', 'regulatory'], evidence: 'market', confidence: 'medium', sources: ['iapp-2025'],
    notes: 'IAPP 2025-26: tech-sector legal/compliance median ≈$205k; AI governance legal/compliance avg base ≈$190k.',
    transitions: [{ to: 'aiGovLead', hazard: 0.09, minTenure: 3 }, { to: 'inhouseSenior', hazard: 0.06, minTenure: 2 }, { to: 'govAffairsMgr', hazard: 0.015 }] }),
  N({ id: 'aiGovLead', label: 'Head of AI governance / Chief privacy officer', family: 'inhouse',
    comp: [300000, 330000, 360000, 390000], bonusPct: 0.2, equityPct: 0.5, equitySd: 0.55, hours: 50, layoff: 0.05, prestige: 9, workLife: 5, stability: 6,
    tags: ['ai', 'privacy', 'tech'], evidence: 'market', confidence: 'low', sources: ['iapp-2025'], transitions: [{ to: 'generalCounsel', hazard: 0.02 }] }),
  N({ id: 'govDA', label: 'Deputy district attorney (prosecutor)', family: 'gov',
    comp: [145000, 152000, 162000, 175000, 190000, 205000, 220000, 235000, 248000, 258000], realGrowthAfter: 0.005, hours: 50, layoff: 0.005, recessionSens: 1.5,
    pslf: true, pension: 'county', match: 0, prestige: 6, workLife: 6, flexibility: 4, stability: 9, tags: ['gov', 'lit'], evidence: 'institutional', confidence: 'high', sources: ['scc-da'],
    transitions: [{ to: 'smallFirm', hazard: 0.02, minTenure: 3, startTenure: 4 }, { to: 'midsizeAssoc', hazard: 0.015, minTenure: 3, startTenure: 4 }, { to: 'govStateAG', hazard: 0.015, minTenure: 2, startTenure: 3 }, { to: 'judge', hazard: 0.006, minTenure: 10 }, { to: 'compliance', hazard: 0.01, minTenure: 3 }] }),
  N({ id: 'govPD', label: 'Deputy public defender', family: 'gov',
    comp: [145000, 152000, 162000, 175000, 190000, 205000, 220000, 235000, 248000, 258000], realGrowthAfter: 0.005, hours: 52, layoff: 0.005, recessionSens: 1.5,
    pslf: true, pension: 'county', match: 0, prestige: 6, workLife: 5, flexibility: 4, stability: 9, burnout: 0.02, tags: ['gov', 'lit'], evidence: 'research', confidence: 'medium', sources: ['scc-da'],
    transitions: [{ to: 'smallFirm', hazard: 0.025, minTenure: 3, startTenure: 4 }, { to: 'publicInterest', hazard: 0.015, minTenure: 2 }, { to: 'judge', hazard: 0.005, minTenure: 10 }] }),
  N({ id: 'govLocal', label: 'City / county attorney (e.g., SF Deputy City Attorney)', family: 'gov',
    comp: [155000, 165000, 178000, 192000, 207000, 222000, 237000, 252000, 265000, 272000], realGrowthAfter: 0.003, hours: 45, layoff: 0.008, recessionSens: 1.5,
    pslf: true, pension: 'sfers', match: 0, prestige: 6, workLife: 8, flexibility: 4, stability: 9, tags: ['gov', 'regulatory', 'environment'], evidence: 'institutional', confidence: 'high', sources: ['sf-dca'],
    transitions: [{ to: 'midsizeAssoc', hazard: 0.01, minTenure: 3, startTenure: 4 }, { to: 'inhouseCounsel', hazard: 0.01, minTenure: 4 }, { to: 'judge', hazard: 0.004, minTenure: 10 }] }),
  N({ id: 'govStateAG', label: 'Deputy attorney general (California DOJ)', family: 'gov', market: 'state',
    comp: [125000, 133000, 143000, 155000, 167000, 179000, 190000, 198000, 205000], realGrowthAfter: 0.003, hours: 45, layoff: 0.008, recessionSens: 1.5,
    pslf: true, pension: 'calpers', match: 0, prestige: 7, workLife: 8, flexibility: 4, stability: 9, tags: ['gov', 'regulatory', 'privacy', 'environment', 'lit'], evidence: 'institutional', confidence: 'high', sources: ['ca-dag'],
    transitions: [{ to: 'biglaw', hazard: 0.006, minTenure: 3, startTenure: 4 }, { to: 'midsizeAssoc', hazard: 0.012, minTenure: 3, startTenure: 4 }, { to: 'privacyCounsel', hazard: 0.015, minTenure: 3 }, { to: 'inhouseCounsel', hazard: 0.01, minTenure: 4 }, { to: 'judge', hazard: 0.004, minTenure: 10 }] }),
  N({ id: 'agencyRegulatory', label: 'State regulatory agency counsel (CPPA, CPUC, CARB, CalEPA)', family: 'gov', market: 'state',
    comp: [120000, 130000, 142000, 155000, 168000, 180000, 190000, 198000], realGrowthAfter: 0.003, hours: 43, layoff: 0.01, recessionSens: 1.5,
    pslf: true, pension: 'calpers', match: 0, prestige: 6, workLife: 8, flexibility: 4, stability: 8, tags: ['gov', 'regulatory', 'privacy', 'ai', 'environment'], evidence: 'research', confidence: 'medium', sources: ['ca-dag'],
    notes: "State attorney classifications; agencies like the California Privacy Protection Agency are the most direct public-sector route into AI/privacy regulation.",
    transitions: [{ to: 'privacyCounsel', hazard: 0.04, minTenure: 2 }, { to: 'complianceMgr', hazard: 0.03, minTenure: 3 }, { to: 'govAffairsMgr', hazard: 0.03, minTenure: 2 }, { to: 'midsizeAssoc', hazard: 0.015, minTenure: 3, startTenure: 3 }, { to: 'biglaw', hazard: 0.004, minTenure: 3, startTenure: 3 }] }),
  N({ id: 'govFederal', label: 'Federal agency attorney (FTC, SEC, EPA, DOJ; GS-11→15)', family: 'gov', market: 'federal',
    comp: [93358, 111896, 133060, 157000, 175000, 186000, 192000, 197200], realGrowthAfter: 0, hours: 45, layoff: 0.025, recessionSens: 1.2,
    pslf: true, pension: 'fers', match: 0.05, prestige: 8, workLife: 8, flexibility: 5, stability: 7, tags: ['gov', 'regulatory', 'privacy', 'ai', 'environment'], evidence: 'government', confidence: 'high', sources: ['opm-2026-sf'],
    notes: 'SF locality 46.34%. Federal hiring and staffing are subject to political risk (2025 reductions in force); layoff rate set accordingly.',
    transitions: [{ to: 'biglaw', hazard: 0.015, minTenure: 3, startTenure: 4 }, { to: 'inhouseSenior', hazard: 0.015, minTenure: 5 }, { to: 'privacyCounsel', hazard: 0.03, minTenure: 3 }, { to: 'complianceMgr', hazard: 0.02, minTenure: 3 }] }),
  N({ id: 'legislativeCounsel', label: 'Legislative counsel / committee consultant', family: 'gov', market: 'state',
    comp: [105000, 115000, 128000, 140000, 152000, 165000, 175000], hours: 52, layoff: 0.04, recessionSens: 1, pslf: true, pension: 'calpers', match: 0,
    prestige: 6, workLife: 4, flexibility: 4, stability: 5, tags: ['policy', 'govaffairs', 'gov'], evidence: 'research', confidence: 'low',
    transitions: [{ to: 'govAffairsMgr', hazard: 0.1, minTenure: 2 }, { to: 'lobbyist', hazard: 0.08, minTenure: 2 }, { to: 'agencyRegulatory', hazard: 0.03 }] }),
  N({ id: 'judge', label: 'Superior Court judge', family: 'gov', market: 'state', comp: [255000, 258000, 262000, 266000], hours: 45, layoff: 0.002, recessionSens: 1, pslf: true, pension: 'judges', match: 0,
    prestige: 9, workLife: 7, flexibility: 2, stability: 10, tags: ['gov', 'lit'], evidence: 'research', confidence: 'medium' }),
  N({ id: 'fedClerk', label: 'Federal judicial clerk (JSP-11/12)', family: 'clerk', market: 'federal', comp: [100000, 112000], hours: 50, layoff: 0, pslf: true, pension: 'fers', match: 0.05,
    prestige: 9, workLife: 5, stability: 8, maxTenure: 1, tags: ['lit', 'gov'], evidence: 'government', confidence: 'high', sources: ['opm-2026-sf'],
    transitions: [{ to: 'biglaw', hazard: 0.6, startTenure: 1, comp: 1.0 }, { to: 'govFederal', hazard: 0.12, startTenure: 1 }, { to: 'govStateAG', hazard: 0.06, startTenure: 1 }, { to: 'agencyRegulatory', hazard: 0.05, startTenure: 1 }, { to: 'publicInterest', hazard: 0.05 }, { to: 'largeFirm', hazard: 0.12, startTenure: 1 }] }),
  N({ id: 'stateClerk', label: 'State court clerk / research attorney', family: 'clerk', market: 'state', comp: [95000, 100000], hours: 45, layoff: 0, pslf: true, pension: 'calpers', match: 0,
    prestige: 6, workLife: 7, stability: 8, maxTenure: 2, tags: ['lit', 'gov'],
    transitions: [{ to: 'midsizeAssoc', hazard: 0.3, startTenure: 1 }, { to: 'govDA', hazard: 0.15 }, { to: 'govStateAG', hazard: 0.15 }, { to: 'smallFirm', hazard: 0.2, startTenure: 1 }, { to: 'largeFirm', hazard: 0.1, startTenure: 1 }, { to: 'agencyRegulatory', hazard: 0.1 }] }),
  N({ id: 'publicInterest', label: 'Public interest attorney (nonprofit, environmental, impact)', family: 'pi',
    comp: [80000, 85000, 90000, 96000, 102000, 108000, 115000, 120000, 125000], hours: 47, layoff: 0.04, recessionSens: 1.5, pslf: true, match: 0.03,
    prestige: 6, workLife: 6, stability: 5, tags: ['environment', 'policy', 'lit', 'regulatory'], evidence: 'research', confidence: 'medium',
    transitions: [{ to: 'govStateAG', hazard: 0.03, minTenure: 2, startTenure: 2 }, { to: 'agencyRegulatory', hazard: 0.03, minTenure: 2, startTenure: 2 }, { to: 'govAffairsMgr', hazard: 0.025, minTenure: 2 }, { to: 'piDirector', hazard: 0.06, minTenure: 7 }, { to: 'lobbyist', hazard: 0.015 }] }),
  N({ id: 'piDirector', label: 'Legal director / executive director (nonprofit)', family: 'pi', comp: [150000, 165000, 180000, 195000], hours: 50, pslf: true, match: 0.03, prestige: 7, workLife: 5, tags: ['environment', 'policy'] }),
  N({ id: 'govAffairsMgr', label: 'Public policy / government affairs manager (in-house)', family: 'policy', requiresJD: false,
    comp: [150000, 165000, 180000, 195000], bonusPct: 0.12, equityPct: 0.25, hours: 50, layoff: 0.06, recessionSens: 2, prestige: 7, workLife: 5, stability: 5,
    tags: ['govaffairs', 'policy', 'ai', 'tech'], evidence: 'market', confidence: 'medium', sources: ['gr-pay'],
    transitions: [{ to: 'govAffairsDir', hazard: 0.18, minTenure: 3 }, { to: 'lobbyist', hazard: 0.03 }] }),
  N({ id: 'govAffairsDir', label: 'Director of public policy / government affairs', family: 'policy', requiresJD: false,
    comp: [215000, 240000, 260000, 280000], bonusPct: 0.2, equityPct: 0.4, equitySd: 0.55, hours: 52, layoff: 0.05, prestige: 8, workLife: 5, stability: 6, tags: ['govaffairs', 'policy', 'ai', 'tech'], sources: ['gr-pay'],
    transitions: [{ to: 'govAffairsVP', hazard: 0.07, minTenure: 4 }] }),
  N({ id: 'govAffairsVP', label: 'VP / head of global policy', family: 'policy', requiresJD: false, comp: [330000, 370000, 410000], bonusPct: 0.3, equityPct: 0.8, equitySd: 0.7, hours: 55, prestige: 9, workLife: 4, tags: ['govaffairs', 'policy', 'ai'] }),
  N({ id: 'lobbyist', label: 'Lobbyist / public affairs consultant (firm)', family: 'policy', requiresJD: false,
    comp: [100000, 115000, 130000, 150000, 172000, 192000, 210000], bonusPct: 0.1, hours: 52, layoff: 0.05, recessionSens: 1.5, prestige: 6, workLife: 4, stability: 5, tags: ['govaffairs', 'policy'], sources: ['gr-pay'],
    transitions: [{ to: 'lobbyPartner', hazard: 0.08, minTenure: 6 }, { to: 'govAffairsMgr', hazard: 0.05 }] }),
  N({ id: 'lobbyPartner', label: 'Partner, public affairs / lobbying firm', family: 'policy', requiresJD: false, comp: [250000, 300000, 350000, 400000], bonusPct: 0.3, equitySd: 0.7, hours: 52, prestige: 8, workLife: 4, tags: ['govaffairs', 'policy'] }),
  N({ id: 'mgmtConsulting', label: 'Management consulting (JD hire)', family: 'nonlaw', requiresJD: false, market: 'national',
    comp: [200000, 230000, 270000, 320000, 380000], bonusPct: 0.15, hours: 58, layoff: 0.07, recessionSens: 2, prestige: 8, workLife: 3, stability: 4, burnout: 0.05, tags: ['corporate'],
    transitions: [{ to: 'nonLegalExec', hazard: 0.08, minTenure: 2 }, { to: 'inhouseCounsel', hazard: 0.03 }] }),
  N({ id: 'legalOps', label: 'Legal operations / legal technology', family: 'jda', requiresJD: false,
    comp: [130000, 145000, 160000, 175000, 190000], bonusPct: 0.1, equityPct: 0.2, hours: 45, layoff: 0.06, prestige: 5, workLife: 7, stability: 5, tags: ['tech', 'ai'],
    transitions: [{ to: 'nonLegalExec', hazard: 0.03, minTenure: 4 }, { to: 'privacyCounsel', hazard: 0.02 }] }),
  N({ id: 'nonLegal', label: 'JD-advantage / non-legal corporate role', family: 'nonlaw', requiresJD: false,
    comp: [120000, 135000, 150000, 165000, 180000, 195000], bonusPct: 0.1, equityPct: 0.15, hours: 46, layoff: 0.05, prestige: 5, workLife: 6, stability: 5, tags: ['corporate'],
    transitions: [{ to: 'nonLegalExec', hazard: 0.05, minTenure: 4 }] }),
  N({ id: 'nonLegalExec', label: 'Non-legal corporate leadership (director/VP)', family: 'nonlaw', requiresJD: false, comp: [250000, 290000, 330000, 370000], bonusPct: 0.25, equityPct: 0.5, equitySd: 0.6, hours: 52, prestige: 8, workLife: 4, tags: ['corporate'] }),
  N({ id: 'education', label: 'Law school / academic administration', family: 'jda', requiresJD: false, comp: [80000, 85000, 90000, 95000, 100000], hours: 42, pslf: true, prestige: 5, workLife: 8, stability: 7, tags: ['policy'],
    transitions: [{ to: 'compliance', hazard: 0.05 }, { to: 'publicInterest', hazard: 0.04 }, { to: 'govLocal', hazard: 0.03 }] }),
  N({ id: 'entrepreneur', label: 'Founder / entrepreneur', family: 'founder', requiresJD: false,
    comp: [60000, 80000, 100000, 140000, 180000], equityPct: 0.6, equitySd: 1.6, hours: 60, layoff: 0.22, recessionSens: 1.5, prestige: 7, workLife: 3, flexibility: 8, stability: 1, burnout: 0.05, tags: ['tech', 'ai'],
    notes: 'Failure modeled as an annual exit hazard; outsized success via a fat-tailed equity draw. Not a typical outcome.' }),
  // transitional states
  N({ id: 'underemployed', label: 'Short-term / part-time legal work', family: 'transition', comp: [60000], hours: 40, layoff: 0, maxTenure: 1, prestige: 3, workLife: 6, stability: 2, tags: [] }),
  N({ id: 'gradSchool', label: 'Additional degree (LLM / MBA)', family: 'transition', comp: [0], hours: 45, layoff: 0, maxTenure: 1, prestige: 5, workLife: 5, stability: 3, tags: [] }),
  N({ id: 'unemployed', label: 'Unemployed / job search', family: 'transition', comp: [0], hours: 0, layoff: 0, maxTenure: 1, prestige: 0, workLife: 5, stability: 0, tags: [] }),
  // ---- No-law-school counterfactual (Luke's existing advocacy / campaign background) ----
  N({ id: 'nojdGovAffairsAssoc', label: 'Public affairs / government relations associate', family: 'nojd', requiresJD: false,
    comp: [68000, 75000, 82000, 90000, 98000], bonusPct: 0.04, hours: 47, layoff: 0.06, recessionSens: 1.8, prestige: 4, workLife: 5, stability: 5, tags: ['govaffairs', 'policy'], sources: ['gr-pay'],
    transitions: [{ to: 'nojdGovAffairsMgr', hazard: 0.25, minTenure: 2 }, { to: 'nojdLegStaff', hazard: 0.05 }, { to: 'nojdNonprofit', hazard: 0.04 }, { to: 'nojdLobbyist', hazard: 0.05, minTenure: 2 }] }),
  N({ id: 'nojdGovAffairsMgr', label: 'Government affairs manager (no JD)', family: 'nojd', requiresJD: false,
    comp: [115000, 125000, 135000, 148000, 160000], bonusPct: 0.1, equityPct: 0.12, hours: 48, layoff: 0.06, recessionSens: 1.8, prestige: 6, workLife: 5, stability: 5, tags: ['govaffairs', 'policy', 'tech'], sources: ['gr-pay'],
    transitions: [{ to: 'nojdGovAffairsDir', hazard: 0.13, minTenure: 3 }, { to: 'nojdLobbyist', hazard: 0.03 }] }),
  N({ id: 'nojdGovAffairsDir', label: 'Director of government affairs (no JD)', family: 'nojd', requiresJD: false,
    comp: [185000, 205000, 225000, 245000], bonusPct: 0.15, equityPct: 0.3, equitySd: 0.55, hours: 50, layoff: 0.05, prestige: 7, workLife: 5, stability: 6, tags: ['govaffairs', 'policy', 'tech'], sources: ['gr-pay'],
    transitions: [{ to: 'nojdGovAffairsVP', hazard: 0.05, minTenure: 4 }] }),
  N({ id: 'nojdGovAffairsVP', label: 'VP government affairs (no JD)', family: 'nojd', requiresJD: false, comp: [290000, 330000, 370000], bonusPct: 0.25, equityPct: 0.6, equitySd: 0.7, hours: 54, prestige: 8, workLife: 4, tags: ['govaffairs', 'policy'] }),
  N({ id: 'nojdLegStaff', label: 'Legislative staff / chief of staff', family: 'nojd', requiresJD: false, market: 'state',
    comp: [72000, 82000, 95000, 110000, 125000, 140000], hours: 52, layoff: 0.06, recessionSens: 1, pension: 'calpers', match: 0, prestige: 5, workLife: 4, stability: 4, tags: ['policy', 'govaffairs', 'gov'],
    transitions: [{ to: 'nojdGovAffairsMgr', hazard: 0.1, minTenure: 2 }, { to: 'nojdLobbyist', hazard: 0.08, minTenure: 2 }] }),
  N({ id: 'nojdLobbyist', label: 'Lobbyist / public affairs consultant (no JD)', family: 'nojd', requiresJD: false,
    comp: [90000, 110000, 130000, 160000, 190000, 220000], bonusPct: 0.1, hours: 52, layoff: 0.05, prestige: 6, workLife: 4, stability: 5, tags: ['govaffairs', 'policy'],
    transitions: [{ to: 'nojdGovAffairsDir', hazard: 0.04, minTenure: 3 }] }),
  N({ id: 'nojdNonprofit', label: 'Advocacy campaign / program director', family: 'nojd', requiresJD: false,
    comp: [70000, 78000, 88000, 98000, 110000, 120000], hours: 50, layoff: 0.05, prestige: 5, workLife: 5, stability: 5, tags: ['environment', 'policy'],
    transitions: [{ to: 'nojdGovAffairsMgr', hazard: 0.06, minTenure: 2 }, { to: 'nojdNonprofitED', hazard: 0.05, minTenure: 6 }] }),
  N({ id: 'nojdNonprofitED', label: 'Nonprofit executive director', family: 'nojd', requiresJD: false, comp: [140000, 160000, 180000], hours: 52, prestige: 7, workLife: 4, tags: ['environment', 'policy'] }),
];

// How each first-outcome category resolves to specific starting nodes (base weights; modified by
// targets, Tech Edge and background in access.ts).
export const CAT_SPLITS: Record<FirstCat, Record<string, number>> = {
  firm501: { biglaw: 1 },
  firm101: { largeFirm: 0.75, boutique: 0.25 },
  firm26: { midsizeAssoc: 0.8, boutique: 0.2 },
  firm11: { smallFirm: 1 },
  firm1: { smallFirm: 0.6, solo: 0.4 },
  business: { compliance: 0.28, inhouseCounsel: 0.12, inhouseTech: 0.08, privacyCounsel: 0.1, govAffairsMgr: 0.08, legalOps: 0.08, nonLegal: 0.18, mgmtConsulting: 0.03, startupCounsel: 0.05 },
  government: { govDA: 0.3, govPD: 0.14, govLocal: 0.14, govStateAG: 0.12, agencyRegulatory: 0.13, govFederal: 0.08, legislativeCounsel: 0.09 },
  publicInterest: { publicInterest: 1 },
  fedClerk: { fedClerk: 1 },
  stateClerk: { stateClerk: 1 },
  education: { education: 1 },
  otherEmployed: { underemployed: 1 },
  gradDegree: { gradSchool: 1 },
  unemployed: { unemployed: 1 },
};

// Tag sets associated with Luke's stated career targets (Q13).
export const TARGET_TAGS: Record<string, string[]> = {
  aiPrivacy: ['ai', 'privacy'],
  govAffairs: ['govaffairs', 'policy'],
  bigLaw: ['biglaw'],
  govRegulatory: ['gov', 'regulatory', 'environment'],
};
