import type { Assumptions } from './types';
import { DEFAULTS, setPath } from './defaults';

// Ready-made scenarios. Each is a set of edits on top of the defaults (your discovery answers).
export interface Preset { id: string; name: string; description: string; edits: [string, any][] }

export const PRESETS: Preset[] = [
  { id: 'base', name: 'Baseline (your answers)', description: 'Santa Clara, 2027 entry, probabilistic career, buy when comfortable.', edits: [] },
  { id: 'biglawExit', name: 'BigLaw → in-house tech', description: 'Aim for a firm 2L summer, exit to in-house after 4 years.', edits: [['luke.strategy', 'biglawExit'], ['luke.targets.bigLaw', 1.8], ['luke.exitTarget', 'inhouseTech']] },
  { id: 'policy', name: 'Policy / gov affairs track', description: 'Lean on your public-affairs background: in-house gov affairs, lobbying, policy counsel.', edits: [['luke.strategy', 'policy'], ['luke.targets.govAffairs', 2], ['luke.targets.bigLaw', 0.5]] },
  { id: 'pslf', name: 'Public service + PSLF', description: 'Government / regulatory career with PSLF and a pension.', edits: [['luke.strategy', 'publicService'], ['loans.plan', 'pslf'], ['luke.targets.govRegulatory', 2]] },
  { id: 'aiPrivacy', name: 'AI governance / privacy', description: 'Specialize early (CIPP/AIGP, tech clinics) and target privacy roles.', edits: [['luke.strategy', 'inhouseDirect'], ['luke.targets.aiPrivacy', 2], ['luke.specialization', 9]] },
  { id: 'ucsf', name: 'UC Law SF instead', description: 'Lower tuition, larger SF market; admission and residency modeled.', edits: [['luke.school', 'ucsf']] },
  { id: 'topClass', name: 'Strong 1L year', description: '1L rank centered at the 85th percentile.', edits: [['luke.rank1L', 85]] },
  { id: 'lowClass', name: 'Difficult 1L year', description: '1L rank centered at the 25th percentile.', edits: [['luke.rank1L', 25]] },
  { id: 'rentForever', name: 'Rent and invest', description: 'Never buy; invest the difference.', edits: [['housing.mode', 'rent']] },
  { id: 'sacramento', name: 'Move to Sacramento (2031)', description: 'Lower costs, state-capital policy market; Evelyn changes employers.', edits: [['location.timeline', [{ year: 2027, loc: 'siliconvalley' }, { year: 2031, loc: 'sacramento' }]]] },
  { id: 'evPhd', name: 'Evelyn starts a PhD (2030)', description: 'Five years on a stipend, then research / senior roles.', edits: [['evelyn.path', 'phd'], ['evelyn.phdStartYear', 2030]] },
  { id: 'stress', name: 'Stress test', description: 'Weak legal market, more recessions, lower returns, higher layoffs.', edits: [['access.hiringCycle', -1], ['macro.pRecession', 0.2], ['invest.eqReturn', 0.065], ['career.layoffMult', 1.6]] },
  { id: 'noLaw', name: 'No law school', description: 'Counterfactual: stay in public affairs / government relations.', edits: [['luke.attendLaw', false]] },
];

export function applyPreset(p: Preset, base: Assumptions = DEFAULTS): Assumptions {
  return p.edits.reduce((acc, [path, v]) => setPath(acc, path, v), base);
}
