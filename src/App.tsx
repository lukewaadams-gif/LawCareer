import { useEffect, useState } from 'react';
import { useStore } from './state/store';
import { workerMode } from './state/runner';
import { Seg } from './ui/components';
import { Overview } from './modules/overview';
import { Schools, Academics, Access } from './modules/school';
import { LukeCareer, EvelynCareer, Flows } from './modules/careers';
import { Household, Debt, Housing, Family, Retirement } from './modules/money';
import { MonteCarlo, Milestones, Scenarios, Sensitivity, DecisionLab } from './modules/explore';
import { DataMethods } from './modules/data';

const ROUTES: { id: string; label: string; group: string; C: () => JSX.Element }[] = [
  { id: 'overview', label: 'Overview', group: 'Plan', C: Overview },
  { id: 'schools', label: 'Schools & admissions', group: 'Law school', C: Schools },
  { id: 'academics', label: 'Grades & class rank', group: 'Law school', C: Academics },
  { id: 'access', label: 'Career accessibility', group: 'Law school', C: Access },
  { id: 'luke', label: "Luke's career", group: 'Careers', C: LukeCareer },
  { id: 'evelyn', label: "Evelyn's career", group: 'Careers', C: EvelynCareer },
  { id: 'flows', label: 'Career flows', group: 'Careers', C: Flows },
  { id: 'household', label: 'Household & taxes', group: 'Money', C: Household },
  { id: 'debt', label: 'Student debt', group: 'Money', C: Debt },
  { id: 'housing', label: 'Housing & geography', group: 'Money', C: Housing },
  { id: 'family', label: 'Family', group: 'Money', C: Family },
  { id: 'retirement', label: 'Retirement & FI', group: 'Money', C: Retirement },
  { id: 'montecarlo', label: 'Monte Carlo explorer', group: 'Analysis', C: MonteCarlo },
  { id: 'milestones', label: 'Milestones', group: 'Analysis', C: Milestones },
  { id: 'scenarios', label: 'Scenarios', group: 'Analysis', C: Scenarios },
  { id: 'sensitivity', label: 'Sensitivity', group: 'Analysis', C: Sensitivity },
  { id: 'decision', label: 'Decision lab', group: 'Analysis', C: DecisionLab },
  { id: 'data', label: 'Data & methods', group: 'Reference', C: DataMethods },
];

function useRoute() {
  const get = () => (location.hash.replace(/^#\/?/, '') || 'overview').split('?')[0];
  const [r, setR] = useState(get);
  useEffect(() => { const f = () => setR(get()); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  return r;
}

export default function App() {
  const route = useRoute();
  const [open, setOpen] = useState(false);
  const { running, progress, auto, real, error, mc } = useStore();
  const { run, setAuto, setReal } = useStore.getState();
  useEffect(() => { if (!useStore.getState().mc) run(); }, []);
  useEffect(() => { document.querySelector('.main')?.scrollTo(0, 0); setOpen(false); }, [route]);
  const R = ROUTES.find((x) => x.id === route) ?? ROUTES[0];
  let lastGroup = '';
  return (
    <div className="app">
      <header className="topbar">
        <button className="btn sm menu-btn" aria-label="menu" onClick={() => setOpen(!open)}>☰</button>
        <div className="brand"><span className="mark">§</span><span>Law School &amp; Life Planner</span><span className="muted small hide-sm" style={{ fontWeight: 500 }}>Luke &amp; Evelyn</span></div>
        <div className="spacer" />
        <div className="status">
          {running ? <><div className="progress"><span style={{ width: `${Math.round(progress * 100)}%` }} /></div><span>Simulating…</span></> : mc ? <span className="hide-sm">{mc.n.toLocaleString()} runs · {workerMode()}</span> : null}
          {error && <span style={{ color: 'var(--bad)' }} title={error}>Error</span>}
        </div>
        <Seg value={real ? 'real' : 'nominal'} options={[{ value: 'real', label: "Today's $" }, { value: 'nominal', label: 'Nominal $' }]} onChange={(v) => setReal(v === 'real')} />
        <label className="small row hide-sm" title="Re-run automatically after every change"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> Auto-run</label>
        <button className="btn primary" onClick={run} disabled={running}>Run</button>
      </header>
      <nav className={`nav ${open ? 'open' : ''}`} aria-label="Modules">
        {ROUTES.map((x) => {
          const g = x.group !== lastGroup ? <div className="group" key={`g${x.group}`}>{x.group}</div> : null;
          lastGroup = x.group;
          return [g, <a key={x.id} href={`#${x.id}`} className={x.id === R.id ? 'active' : ''}>{x.label}</a>];
        })}
        <p className="tiny muted" style={{ margin: '18px 10px 0' }}>Neutral by design: the planner shows tradeoffs and uncertainty and does not recommend for or against law school.</p>
      </nav>
      <main className="main"><R.C /></main>
    </div>
  );
}
