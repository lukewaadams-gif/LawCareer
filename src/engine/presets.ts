import { defaultScenario } from './defaults';
import type { Scenario } from './types';

const manualRank = (s: Scenario, r: number) => { s.academics.mode = 'manual'; s.academics.rank1L = r; s.academics.rank2L = r; s.academics.rankFinal = r; };

export const PRESETS: { id: string; name: string; apply: (s: Scenario) => void }[] = [
  { id: 'te10', name: 'Santa Clara Tech Edge — top 10%', apply: (s) => { s.luke.school = 'scu-te'; manualRank(s, 10); } },
  { id: 'te25', name: 'Santa Clara Tech Edge — top 25%', apply: (s) => { s.luke.school = 'scu-te'; manualRank(s, 25); } },
  { id: 'scu50', name: 'Santa Clara — median graduate', apply: (s) => { s.luke.school = 'scu'; manualRank(s, 50); } },
  { id: 'uclsf25', name: 'UC Law SF — top 25%', apply: (s) => { s.luke.school = 'uclsf'; manualRank(s, 25); } },
  { id: 'uclsf50', name: 'UC Law SF — median graduate', apply: (s) => { s.luke.school = 'uclsf'; manualRank(s, 50); } },
  { id: 'ucdcorp', name: 'UC Davis — corporate practice', apply: (s) => { s.luke.school = 'ucd'; manualRank(s, 25); s.luke.prefOrder = ['biglaw', 'large', 'mid', 'business', 'small', 'government', 'clerk', 'pi', 'other']; } },
  { id: 'usdsd', name: 'USD — San Diego practice', apply: (s) => { s.luke.school = 'usd'; manualRank(s, 25); s.household.homeLoc = 'sandiego'; s.household.strategy = 'follow'; } },
  {
    id: 'bl2ih', name: 'BigLaw to in-house technology counsel', apply: (s) => {
      s.career.mode = 'manual';
      s.career.manual = [{ fromAge: 29, node: 'biglaw' }, { fromAge: 32, node: 'inhouse' }, { fromAge: 35, node: 'inhouse_sr' }, { fromAge: 39, node: 'deputygc' }, { fromAge: 46, node: 'gc' }];
    },
  },
  { id: 'midsize', name: 'Regional midsize firm', apply: (s) => { s.career.mode = 'manual'; s.career.manual = [{ fromAge: 29, node: 'mid', comp: 165000 }, { fromAge: 37, node: 'midpartner' }]; } },
  { id: 'smda', name: 'San Mateo County prosecutor', apply: (s) => { s.career.mode = 'manual'; s.career.manual = [{ fromAge: 29, node: 'prosecutor' }, { fromAge: 41, node: 'prosecutor_sup' }]; s.offers.selected = ['da_sm']; s.offers.primary = 'da_sm'; s.luke.repay = 'pslf'; } },
  { id: 'sfda', name: 'San Francisco prosecutor', apply: (s) => { s.career.mode = 'manual'; s.career.manual = [{ fromAge: 29, node: 'prosecutor', comp: 155428 }, { fromAge: 41, node: 'prosecutor_sup' }]; s.offers.selected = ['da_sf']; s.offers.primary = 'da_sf'; s.household.homeLoc = 'sf'; s.luke.repay = 'pslf'; } },
  { id: 'aigov', name: 'AI governance and corporate compliance', apply: (s) => { s.career.mode = 'manual'; s.career.manual = [{ fromAge: 29, node: 'jdadv' }, { fromAge: 31, node: 'aipolicy' }, { fromAge: 37, node: 'inhouse_sr' }, { fromAge: 44, node: 'deputygc' }]; } },
  { id: 'nolaw', name: 'No law school', apply: (s) => { s.luke.attendLaw = false; } },
  { id: 'adverse', name: 'Adverse economic conditions', apply: (s) => { s.economy.ai = 'compression'; s.economy.stress = 'recession2030'; s.economy.equity = 0.035; s.economy.recession = 0.18; } },
];

export function presetScenario(id: string): Scenario {
  const p = PRESETS.find((x) => x.id === id)!;
  const s = defaultScenario();
  p.apply(s);
  s.id = `p_${id}_${Date.now().toString(36)}`;
  s.name = p.name;
  return s;
}
