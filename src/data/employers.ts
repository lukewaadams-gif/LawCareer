import type { Cat } from './schools';

// Employer database (Bay Area emphasis). Existence and Bay Area presence reflect general public knowledge
// as of 2025–26; office lists, hiring volumes and selectivity offsets are model inputs, not observed statistics.

export type Area = 'techtx' | 'corp' | 'ma' | 'lit' | 'ip' | 'patent' | 'privacy' | 'ai' | 'labor' | 'reg' | 'crim' | 'realestate' | 'public' | 'env' | 'finance';
export type Entry = 'oci' | 'direct' | 'lateral' | 'honors';

export const AREA_LABEL: Record<Area, string> = {
  techtx: 'Tech transactions', corp: 'Corporate / VC', ma: 'M&A', lit: 'Commercial litigation', ip: 'IP litigation', patent: 'Patent prosecution',
  privacy: 'Privacy & cybersecurity', ai: 'AI governance', labor: 'Labor & employment', reg: 'Regulatory', crim: 'Criminal / prosecution',
  realestate: 'Real estate / land use', public: 'Public law', env: 'Environmental', finance: 'Finance',
};

export interface Employer {
  id: string;
  name: string;
  cat: Cat;
  kind: string;
  office: string;
  region: 'bay' | 'sac' | 'sd' | 'other';
  areas: Area[];
  node: string; // career node entered
  sel: number; // selectivity offset (strength units) within category; + = harder
  vol: number; // relative entry-level hiring volume within category
  start: number; // first-year base, thousands 2026 $
  startBonus?: number; // thousands
  compBasis: 'verified' | 'market' | 'estimate';
  source: string;
  hours: number;
  entry: Entry;
  stem: 'none' | 'preferred' | 'required';
  tech: number; // 0..1 technology relevance (Tech Edge / STEM uplift weight)
  litW: number; // 0..1 litigation weight (mock trial/moot relevance)
  regW: number; // 0..1 regulatory/policy weight (prior political / regulatory experience relevance)
  barrier: string;
}

const BL = (id: string, name: string, office: string, areas: Area[], sel: number, vol: number, tech: number, litW = 0.3, regW = 0.1, stem: Employer['stem'] = 'none'): Employer => ({
  id, name, cat: 'biglaw', kind: 'Am Law / market-rate firm', office, region: 'bay', areas, node: 'biglaw', sel, vol, start: 235, startBonus: 21,
  compBasis: 'market', source: 'milbank-2026', hours: 60, entry: 'oci', stem, tech, litW, regW,
  barrier: sel > 0.55 ? 'Top-of-class grades at regional schools; very few seats per school' : 'Strong 1L grades for summer associate (2L) recruiting',
});

const FIRM = (cat: Cat, id: string, name: string, kind: string, office: string, areas: Area[], sel: number, vol: number, start: number, tech: number, litW: number, regW: number, node: string, basis: Employer['compBasis'] = 'estimate', region: Employer['region'] = 'bay', stem: Employer['stem'] = 'none'): Employer => ({
  id, name, cat, kind, office, region, areas, node, sel, vol, start, compBasis: basis, source: basis === 'market' ? 'milbank-2026' : 'assume', hours: node === 'small' ? 50 : 52,
  entry: cat === 'small' ? 'direct' : 'oci', stem, tech, litW, regW, barrier: 'Grades and demonstrated practice-area interest; many hire through 2L summer programs',
});

const DA = (id: string, county: string, start: number, src: string, basis: Employer['compBasis'], sel: number, vol: number): Employer => ({
  id, name: `${county} County District Attorney`, cat: 'government', kind: 'District attorney', office: county, region: 'bay', areas: ['crim', 'lit'], node: 'prosecutor',
  sel, vol, start, compBasis: basis, source: src, hours: 50, entry: 'direct', stem: 'none', tech: 0, litW: 1, regW: 0.3,
  barrier: 'Bar passage; clinic/externship or DA internship strongly valued; trial advocacy experience; background check',
});

const TECH = (id: string, name: string, office: string, areas: Area[], sel: number): Employer => ({
  id, name, cat: 'business', kind: 'Technology company legal department', office, region: 'bay', areas, node: 'inhouse', sel, vol: 0.15, start: 235,
  compBasis: 'estimate', source: 'assume', hours: 47, entry: 'lateral', stem: 'none', tech: 1, litW: 0.1, regW: 0.5,
  barrier: 'Legal roles typically require 3–6 years of firm or agency experience; entry-level JD hiring is rare (fellowships, policy or compliance roles excepted)',
});

export const EMPLOYERS: Employer[] = [
  // Market-rate / Am Law firms with Bay Area offices
  BL('wsgr', 'Wilson Sonsini Goodrich & Rosati', 'Palo Alto / SF', ['techtx', 'corp', 'privacy', 'lit', 'ai'], 0.35, 1.6, 1),
  BL('cooley', 'Cooley', 'Palo Alto / SF', ['techtx', 'corp', 'privacy', 'lit', 'ai'], 0.35, 1.6, 1),
  BL('fenwick', 'Fenwick & West', 'Mountain View / SF', ['techtx', 'corp', 'privacy', 'ip'], 0.45, 1.0, 1),
  BL('mofo', 'Morrison Foerster', 'San Francisco / Palo Alto', ['lit', 'privacy', 'techtx', 'ip'], 0.35, 1.0, 0.8),
  BL('orrick', 'Orrick', 'San Francisco / Menlo Park', ['techtx', 'corp', 'lit', 'privacy'], 0.3, 1.0, 0.8),
  BL('latham', 'Latham & Watkins', 'San Francisco / Bay Area', ['ma', 'corp', 'lit', 'privacy'], 0.6, 1.0, 0.6),
  BL('gibson', 'Gibson Dunn & Crutcher', 'San Francisco / Palo Alto', ['lit', 'corp', 'reg'], 0.65, 0.8, 0.5, 0.6),
  BL('kirkland', 'Kirkland & Ellis', 'San Francisco / Bay Area', ['ma', 'corp', 'ip', 'lit'], 0.6, 1.0, 0.5),
  BL('skadden', 'Skadden, Arps', 'Palo Alto', ['ma', 'corp', 'lit'], 0.65, 0.4, 0.5),
  BL('goodwin', 'Goodwin Procter', 'San Francisco / Silicon Valley', ['techtx', 'corp', 'lit'], 0.35, 0.9, 0.9),
  BL('dla', 'DLA Piper', 'East Palo Alto / SF', ['techtx', 'corp', 'lit', 'privacy'], 0.2, 0.8, 0.7),
  BL('perkins', 'Perkins Coie', 'Palo Alto / SF', ['techtx', 'privacy', 'lit', 'ip', 'reg'], 0.2, 0.6, 0.8, 0.3, 0.4),
  BL('davispolk', 'Davis Polk & Wardwell', 'Menlo Park', ['corp', 'ma'], 0.75, 0.3, 0.6),
  BL('stb', 'Simpson Thacher & Bartlett', 'Palo Alto', ['ma', 'corp'], 0.75, 0.3, 0.5),
  BL('ropes', 'Ropes & Gray', 'San Francisco / Silicon Valley', ['corp', 'ip', 'lit'], 0.5, 0.5, 0.6),
  BL('paulhastings', 'Paul Hastings', 'San Francisco / Palo Alto', ['corp', 'labor', 'lit'], 0.35, 0.6, 0.5, 0.4),
  BL('sidley', 'Sidley Austin', 'San Francisco / Palo Alto', ['lit', 'reg', 'privacy', 'corp'], 0.45, 0.6, 0.5, 0.4, 0.4),
  BL('covington', 'Covington & Burling', 'San Francisco / Palo Alto', ['privacy', 'ai', 'reg', 'lit'], 0.55, 0.4, 0.7, 0.4, 0.8),
  BL('wilmer', 'WilmerHale', 'Palo Alto / SF', ['ip', 'lit', 'reg', 'privacy'], 0.5, 0.4, 0.6, 0.5, 0.5),
  BL('jonesday', 'Jones Day', 'San Francisco / Silicon Valley', ['lit', 'corp', 'labor'], 0.3, 0.6, 0.4, 0.5),
  BL('freshfields', 'Freshfields', 'Redwood City / SF', ['ma', 'corp', 'lit'], 0.55, 0.4, 0.6),
  BL('omm', "O'Melveny & Myers", 'San Francisco / Silicon Valley', ['lit', 'corp', 'labor'], 0.4, 0.5, 0.5, 0.5),
  BL('quinn', 'Quinn Emanuel Urquhart & Sullivan', 'San Francisco / Redwood Shores', ['lit', 'ip'], 0.55, 0.6, 0.4, 1),
  BL('mto', 'Munger, Tolles & Olson', 'San Francisco', ['lit', 'reg'], 0.85, 0.2, 0.3, 1, 0.3),
  BL('baker', 'Baker McKenzie', 'Palo Alto / SF', ['corp', 'techtx', 'reg'], 0.2, 0.5, 0.6, 0.2, 0.3),
  BL('mayer', 'Mayer Brown', 'Palo Alto / SF', ['corp', 'lit', 'reg'], 0.3, 0.4, 0.5),
  BL('hogan', 'Hogan Lovells', 'San Francisco / Silicon Valley', ['privacy', 'reg', 'ip'], 0.3, 0.4, 0.6, 0.3, 0.6),
  BL('pillsbury', 'Pillsbury Winthrop Shaw Pittman', 'San Francisco / Palo Alto', ['techtx', 'corp', 'lit', 'realestate'], 0.1, 0.6, 0.6),
  BL('morganlewis', 'Morgan Lewis', 'San Francisco / Silicon Valley', ['labor', 'lit', 'corp'], 0.25, 0.7, 0.4, 0.4),
  BL('crowell', 'Crowell & Moring', 'San Francisco', ['reg', 'lit', 'privacy'], 0.2, 0.3, 0.4, 0.4, 0.6),
  BL('sheppard', 'Sheppard Mullin', 'San Francisco / Palo Alto', ['corp', 'labor', 'lit', 'realestate'], 0.1, 0.7, 0.4),
  BL('kilpatrick', 'Kilpatrick Townsend', 'San Francisco / Silicon Valley', ['ip', 'techtx', 'lit'], 0.1, 0.4, 0.7, 0.4, 0.1, 'preferred'),
  BL('fish', 'Fish & Richardson', 'Redwood City / San Diego', ['ip', 'patent', 'lit'], 0.4, 0.6, 0.9, 0.5, 0, 'preferred'),
  BL('venable', 'Venable', 'San Francisco', ['privacy', 'reg', 'corp'], 0.2, 0.3, 0.5, 0.2, 0.5),
  BL('manatt', 'Manatt, Phelps & Phillips', 'San Francisco', ['reg', 'public', 'lit'], 0.1, 0.3, 0.4, 0.3, 0.9),
  { ...BL('littler', 'Littler Mendelson', 'San Francisco / San Jose', ['labor', 'lit'], -0.1, 0.8, 0.2, 0.5, 0.3), node: 'mid', start: 190, startBonus: 10, compBasis: 'estimate', source: 'assume', hours: 55, barrier: 'Large employment-law firm that pays below the market scale; labor & employment interest valued' },
  // 101–500 & market-paying boutiques
  FIRM('large', 'gunderson', 'Gunderson Dettmer', 'Emerging-companies boutique', 'Redwood City / SF', ['corp', 'techtx'], 0.4, 1.0, 235, 1, 0, 0.1, 'biglaw', 'market'),
  FIRM('large', 'farella', 'Farella Braun + Martel', 'Regional firm', 'San Francisco', ['lit', 'realestate', 'labor', 'env'], 0.35, 0.8, 210, 0.3, 0.8, 0.3, 'mid'),
  FIRM('large', 'hanson', 'Hanson Bridgett', 'Regional firm (public agencies)', 'San Francisco', ['public', 'labor', 'realestate', 'lit'], -0.1, 1.0, 165, 0.1, 0.5, 0.7, 'mid'),
  FIRM('large', 'buchalter', 'Buchalter', 'Regional firm', 'San Francisco', ['lit', 'corp', 'realestate'], -0.2, 0.8, 175, 0.2, 0.5, 0.1, 'mid'),
  FIRM('large', 'allen', 'Allen Matkins', 'Regional firm', 'San Francisco', ['realestate', 'lit', 'corp'], -0.05, 0.6, 190, 0.1, 0.4, 0.2, 'mid'),
  FIRM('large', 'seyfarth', 'Seyfarth Shaw', 'National L&E-focused firm', 'San Francisco', ['labor', 'lit'], 0.0, 0.6, 185, 0.1, 0.5, 0.2, 'mid'),
  FIRM('large', 'jacksonlewis', 'Jackson Lewis', 'National L&E firm', 'San Francisco / San Jose', ['labor', 'lit'], -0.3, 0.9, 155, 0.1, 0.6, 0.2, 'mid'),
  FIRM('large', 'fisherphillips', 'Fisher Phillips', 'National L&E firm', 'San Francisco / Bay Area', ['labor', 'lit'], -0.3, 0.7, 150, 0.1, 0.6, 0.2, 'mid'),
  FIRM('large', 'lewisbrisbois', 'Lewis Brisbois', 'National litigation firm', 'San Francisco', ['lit', 'labor'], -0.6, 1.2, 130, 0.1, 0.8, 0.1, 'mid'),
  FIRM('large', 'knobbe', 'Knobbe Martens', 'IP firm', 'San Francisco / San Diego', ['patent', 'ip'], 0.3, 0.6, 225, 1, 0.4, 0, 'biglaw', 'estimate', 'bay', 'required'),
  FIRM('large', 'procopio', 'Procopio', 'Regional firm', 'San Diego', ['corp', 'lit', 'realestate'], -0.2, 0.8, 175, 0.4, 0.5, 0.2, 'mid', 'estimate', 'sd'),
  FIRM('large', 'downey', 'Downey Brand', 'Regional firm', 'Sacramento', ['env', 'public', 'lit', 'realestate'], -0.2, 0.7, 150, 0.1, 0.5, 0.6, 'mid', 'estimate', 'sac'),
  FIRM('mid', 'keker', 'Keker, Van Nest & Peters', 'Elite litigation boutique', 'San Francisco', ['lit', 'ip'], 1.0, 0.3, 225, 0.4, 1, 0.2, 'biglaw'),
  FIRM('mid', 'coblentz', 'Coblentz Patch Duffy & Bass', 'Midsize firm', 'San Francisco', ['realestate', 'lit', 'corp', 'public'], 0.15, 0.6, 185, 0.2, 0.6, 0.4, 'mid'),
  FIRM('mid', 'shartsis', 'Shartsis Friese', 'Midsize firm', 'San Francisco', ['lit', 'corp', 'finance'], 0.05, 0.4, 180, 0.2, 0.6, 0.1, 'mid'),
  FIRM('mid', 'msr', 'Miller Starr Regalia', 'Real estate & land use firm', 'Walnut Creek / SF', ['realestate', 'env', 'lit'], -0.2, 0.6, 160, 0.1, 0.5, 0.4, 'mid'),
  FIRM('mid', 'hoge', 'Hoge Fenton', 'Midsize firm', 'San Jose', ['lit', 'corp', 'realestate', 'labor'], -0.4, 0.7, 145, 0.3, 0.6, 0.1, 'mid'),
  FIRM('mid', 'berliner', 'Berliner Cohen', 'Midsize firm', 'San Jose', ['realestate', 'lit', 'corp'], -0.4, 0.6, 140, 0.2, 0.5, 0.2, 'mid'),
  FIRM('mid', 'wendel', 'Wendel Rosen', 'Midsize firm', 'Oakland', ['realestate', 'env', 'lit'], -0.3, 0.5, 145, 0.1, 0.5, 0.3, 'mid'),
  FIRM('mid', 'techlitboutique', 'Tech / IP litigation boutique (representative)', 'Tech/IP litigation boutique (representative)', 'San Francisco', ['ip', 'lit', 'techtx'], 0.7, 0.3, 215, 0.8, 0.8, 0.1, 'biglaw'),
  FIRM('small', 'mcmanis', 'McManis Faulkner', 'Litigation boutique', 'San Jose', ['lit'], -0.3, 0.4, 120, 0.2, 0.9, 0.1, 'small'),
  FIRM('small', 'smallplaintiff', 'Plaintiff-side employment boutique (representative)', 'Small firm (representative)', 'Bay Area', ['labor', 'lit'], -0.6, 1.5, 105, 0.1, 0.8, 0.3, 'small'),
  FIRM('small', 'smallbiz', 'Small business & startup practice (representative)', 'Small firm (representative)', 'Silicon Valley', ['corp', 'techtx'], -0.5, 1.5, 115, 0.6, 0.1, 0.1, 'small'),
  FIRM('small', 'smallre', 'Real estate / estate planning practice (representative)', 'Small firm (representative)', 'Peninsula', ['realestate'], -0.7, 1.5, 105, 0, 0.2, 0.1, 'small'),
  // Technology companies (lateral-oriented)
  TECH('meta', 'Meta', 'Menlo Park', ['privacy', 'ai', 'techtx', 'reg'], 0.6),
  TECH('google', 'Google', 'Mountain View', ['privacy', 'ai', 'techtx', 'reg'], 0.6),
  TECH('apple', 'Apple', 'Cupertino', ['techtx', 'privacy', 'ip'], 0.65),
  TECH('microsoft', 'Microsoft', 'Mountain View / Redmond', ['techtx', 'privacy', 'ai'], 0.55),
  TECH('openai', 'OpenAI', 'San Francisco', ['ai', 'privacy', 'reg'], 0.8),
  TECH('anthropic', 'Anthropic', 'San Francisco', ['ai', 'reg', 'privacy'], 0.8),
  TECH('nvidia', 'Nvidia', 'Santa Clara', ['techtx', 'ip', 'corp'], 0.6),
  TECH('adobe', 'Adobe', 'San Jose', ['techtx', 'privacy', 'ip'], 0.45),
  TECH('salesforce', 'Salesforce', 'San Francisco', ['techtx', 'privacy', 'ai'], 0.45),
  TECH('uber', 'Uber', 'San Francisco', ['labor', 'reg', 'privacy', 'lit'], 0.45),
  TECH('stripe', 'Stripe', 'South San Francisco', ['finance', 'reg', 'techtx'], 0.6),
  // JD-advantage / compliance / policy
  { id: 'deloitte', name: 'Deloitte — Risk & Regulatory (privacy / AI assurance)', cat: 'business', kind: 'Big 4 advisory (JD-advantage)', office: 'San Francisco / San Jose', region: 'bay', areas: ['privacy', 'ai', 'reg'], node: 'jdadv', sel: 0.0, vol: 1.0, start: 115, compBasis: 'estimate', source: 'assume', hours: 48, entry: 'oci', stem: 'none', tech: 0.7, litW: 0, regW: 0.8, barrier: 'Analytical/technical fluency; JD-advantage role (not practicing law)' },
  { id: 'fintechcomp', name: 'Fintech compliance analyst / counsel (representative)', cat: 'business', kind: 'Compliance (JD-advantage)', office: 'Bay Area', region: 'bay', areas: ['finance', 'reg', 'privacy'], node: 'jdadv', sel: -0.1, vol: 1.2, start: 110, compBasis: 'estimate', source: 'assume', hours: 46, entry: 'direct', stem: 'none', tech: 0.6, litW: 0, regW: 0.8, barrier: 'Regulatory coursework and compliance internships' },
  { id: 'techpolicyorg', name: 'Tech policy organization / trade association (representative)', cat: 'business', kind: 'Policy (JD-advantage)', office: 'SF / Sacramento', region: 'bay', areas: ['ai', 'privacy', 'reg', 'public'], node: 'aipolicy', sel: 0.2, vol: 0.5, start: 130, compBasis: 'estimate', source: 'assume', hours: 46, entry: 'direct', stem: 'none', tech: 0.6, litW: 0, regW: 1, barrier: 'Policy and legislative experience is the main differentiator' },
  { id: 'aigovstart', name: 'AI governance / trust & safety team at growth-stage startup (representative)', cat: 'business', kind: 'AI governance (JD-advantage / junior counsel)', office: 'San Francisco', region: 'bay', areas: ['ai', 'privacy', 'reg'], node: 'aipolicy', sel: 0.45, vol: 0.4, start: 170, compBasis: 'estimate', source: 'illus', hours: 50, entry: 'direct', stem: 'preferred', tech: 1, litW: 0, regW: 0.9, barrier: 'Few junior seats; networks and demonstrated AI-policy work matter most' },
  // Government — DAs (all nine Bay Area counties)
  DA('da_sf', 'San Francisco', 155.4, 'sf-8177-2026', 'verified', 0.25, 1.0),
  DA('da_sm', 'San Mateo', 127.5, 'smc-dda-2026', 'verified', 0.1, 0.6),
  DA('da_scl', 'Santa Clara', 127.5, 'assume', 'estimate', 0.05, 1.0),
  DA('da_ala', 'Alameda', 131.5, 'alameda-dda', 'verified', 0.0, 1.0),
  DA('da_cc', 'Contra Costa', 120, 'assume', 'estimate', -0.15, 0.7),
  DA('da_marin', 'Marin', 120, 'assume', 'estimate', 0.1, 0.2),
  DA('da_sonoma', 'Sonoma', 115, 'assume', 'estimate', -0.2, 0.4),
  DA('da_napa', 'Napa', 112, 'assume', 'estimate', -0.15, 0.15),
  DA('da_solano', 'Solano', 112, 'assume', 'estimate', -0.3, 0.3),
  // Government — regulators and municipal counsel
  { id: 'cadoj', name: 'California Department of Justice (Deputy AG)', cat: 'government', kind: 'State AG', office: 'San Francisco / Oakland / Sacramento', region: 'bay', areas: ['privacy', 'reg', 'lit', 'public', 'env'], node: 'govreg', sel: 0.45, vol: 0.6, start: 106, compBasis: 'verified', source: 'calhr-dag-2026', hours: 45, entry: 'direct', stem: 'none', tech: 0.3, litW: 0.6, regW: 1, barrier: 'Competitive; strong writing, clerkship or agency externship helps' },
  { id: 'cppa', name: 'California Privacy Protection Agency', cat: 'government', kind: 'State privacy regulator', office: 'Sacramento / remote', region: 'sac', areas: ['privacy', 'ai', 'reg'], node: 'govreg', sel: 0.6, vol: 0.15, start: 106, compBasis: 'estimate', source: 'calhr-dag-2026', hours: 45, entry: 'lateral', stem: 'none', tech: 0.7, litW: 0.3, regW: 1, barrier: 'Small agency; most attorney roles seek prior privacy experience' },
  { id: 'ftc', name: 'Federal Trade Commission — Western Region SF', cat: 'government', kind: 'Federal regulator', office: 'San Francisco', region: 'bay', areas: ['privacy', 'ai', 'reg', 'lit'], node: 'govreg', sel: 0.8, vol: 0.15, start: 118, compBasis: 'estimate', source: 'assume', hours: 45, entry: 'honors', stem: 'none', tech: 0.6, litW: 0.5, regW: 1, barrier: 'Honors-program style hiring; extremely competitive; hiring freezes possible' },
  { id: 'sec', name: 'SEC — San Francisco Regional Office', cat: 'government', kind: 'Federal regulator', office: 'San Francisco', region: 'bay', areas: ['finance', 'reg', 'lit'], node: 'govreg', sel: 0.75, vol: 0.1, start: 140, compBasis: 'estimate', source: 'assume', hours: 45, entry: 'lateral', stem: 'none', tech: 0.2, litW: 0.6, regW: 0.9, barrier: 'Typically hires attorneys with several years of experience' },
  { id: 'sfcityatty', name: 'San Francisco City Attorney', cat: 'government', kind: 'Municipal law office', office: 'San Francisco', region: 'bay', areas: ['public', 'lit', 'reg', 'labor'], node: 'govreg', sel: 0.55, vol: 0.4, start: 155.4, compBasis: 'verified', source: 'sf-8177-2026', hours: 45, entry: 'direct', stem: 'none', tech: 0.2, litW: 0.6, regW: 0.8, barrier: 'Competitive; fellowships and clerkships common pathways' },
  { id: 'smccounsel', name: 'San Mateo County Attorney', cat: 'government', kind: 'County counsel', office: 'Redwood City', region: 'bay', areas: ['public', 'labor', 'lit'], node: 'govreg', sel: 0.3, vol: 0.25, start: 130, compBasis: 'estimate', source: 'assume', hours: 44, entry: 'direct', stem: 'none', tech: 0.1, litW: 0.5, regW: 0.8, barrier: 'Small entry classes' },
  { id: 'sccounsel', name: 'Santa Clara County Counsel', cat: 'government', kind: 'County counsel', office: 'San Jose', region: 'bay', areas: ['public', 'labor', 'lit'], node: 'govreg', sel: 0.3, vol: 0.3, start: 130, compBasis: 'estimate', source: 'assume', hours: 44, entry: 'direct', stem: 'none', tech: 0.2, litW: 0.5, regW: 0.8, barrier: 'Small entry classes' },
  { id: 'calleg', name: 'California Legislature — committee counsel / consultant', cat: 'government', kind: 'Legislative', office: 'Sacramento', region: 'sac', areas: ['public', 'reg', 'ai', 'privacy'], node: 'govreg', sel: 0.1, vol: 0.4, start: 105, compBasis: 'estimate', source: 'assume', hours: 50, entry: 'direct', stem: 'none', tech: 0.3, litW: 0, regW: 1, barrier: 'Political/legislative networks decisive; your campaign and advocacy record is directly relevant' },
  { id: 'sfpd_pub', name: 'San Francisco Public Defender', cat: 'pi', kind: 'Public defender', office: 'San Francisco', region: 'bay', areas: ['crim', 'lit'], node: 'pi', sel: 0.15, vol: 0.5, start: 155.4, compBasis: 'estimate', source: 'sf-8177-2026', hours: 50, entry: 'direct', stem: 'none', tech: 0, litW: 1, regW: 0.2, barrier: 'Clinic and trial advocacy experience valued' },
  // Public interest
  { id: 'eff', name: 'Electronic Frontier Foundation', cat: 'pi', kind: 'Digital-rights nonprofit', office: 'San Francisco', region: 'bay', areas: ['privacy', 'ai', 'lit', 'ip'], node: 'pi', sel: 0.9, vol: 0.1, start: 95, compBasis: 'estimate', source: 'assume', hours: 45, entry: 'direct', stem: 'none', tech: 0.8, litW: 0.6, regW: 0.6, barrier: 'Very few positions; fellowships typical' },
  { id: 'bayleg', name: 'Bay Area Legal Aid', cat: 'pi', kind: 'Legal services', office: 'Oakland / SF / San Jose', region: 'bay', areas: ['lit', 'labor', 'public'], node: 'pi', sel: -0.2, vol: 0.6, start: 82, compBasis: 'estimate', source: 'assume', hours: 45, entry: 'direct', stem: 'none', tech: 0, litW: 0.7, regW: 0.3, barrier: 'Demonstrated public-interest commitment' },
  { id: 'envnonprofit', name: 'Environmental advocacy nonprofit (representative)', cat: 'pi', kind: 'Environmental nonprofit', office: 'San Francisco / Oakland', region: 'bay', areas: ['env', 'reg', 'public'], node: 'pi', sel: 0.3, vol: 0.3, start: 85, compBasis: 'estimate', source: 'assume', hours: 45, entry: 'direct', stem: 'none', tech: 0.1, litW: 0.4, regW: 1, barrier: 'Your PFAS legislative record is directly relevant' },
  // Clerkships
  { id: 'ndcal', name: 'U.S. District Court, N.D. Cal. — clerkship', cat: 'clerk', kind: 'Federal clerkship', office: 'San Francisco / San Jose / Oakland', region: 'bay', areas: ['lit', 'public'], node: 'clerk', sel: 1.0, vol: 0.4, start: 85, compBasis: 'estimate', source: 'assume', hours: 50, entry: 'direct', stem: 'none', tech: 0.2, litW: 0.8, regW: 0.3, barrier: 'Law review and top grades usually required' },
  { id: 'cacoa', name: 'California Court of Appeal / Superior Court — clerkship / research attorney', cat: 'clerk', kind: 'State clerkship', office: 'Bay Area', region: 'bay', areas: ['lit', 'public'], node: 'clerk', sel: 0.3, vol: 0.6, start: 80, compBasis: 'estimate', source: 'assume', hours: 45, entry: 'direct', stem: 'none', tech: 0, litW: 0.7, regW: 0.3, barrier: 'Strong writing and grades' },
];

export const EMPLOYER_BY_ID: Record<string, Employer> = Object.fromEntries(EMPLOYERS.map((e) => [e.id, e]));
