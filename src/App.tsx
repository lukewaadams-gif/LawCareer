import { useEffect } from 'react';
import { EMPLOYER_BY_ID } from './data/employers';
import { EVELYN_PATHS } from './data/careers';
import { LOC_BY_ID } from './data/locations';
import { SCHOOL_BY_ID } from './data/schools';
import { AI_LABEL } from './engine/recruiting';
import { consistencyFlags, useStore, type Drawer } from './state/store';
import { workerMode } from './state/runner';
import { Seg } from './ui/components';
import { Admissions } from './workspaces/Admissions';
import { LawSchool } from './workspaces/LawSchool';
import { JobOffers } from './workspaces/JobOffers';
import { Outcomes } from './workspaces/Outcomes';
import { Drawers } from './drawers/Drawers';

const WS = [
  { n: 1 as const, label: 'Admissions', C: Admissions },
  { n: 2 as const, label: 'Law School', C: LawSchool },
  { n: 3 as const, label: 'Job Offers', C: JobOffers },
  { n: 4 as const, label: 'Outcomes', C: Outcomes },
];

export default function App() {
  const st = useStore();
  const sc = st.sc();
  useEffect(() => { if (!useStore.getState().main) useStore.getState().run(); }, []);
  useEffect(() => { document.querySelector('.main')?.scrollTo(0, 0); }, [st.workspace]);
  const W = WS.find((w) => w.n === st.workspace)!;
  const flags = consistencyFlags(sc);
  const a = sc.academics;
  const rankLabel = a.mode === 'manual' ? `Top ${a.rankFinal}%` : a.mode === 'neutral' ? 'Neutral dist.' : `Top ${a.personal.exp}% (exp.)`;
  const emp = sc.offers.primary ? EMPLOYER_BY_ID[sc.offers.primary] : null;
  const openD = (d: Drawer) => st.set({ drawer: d });
  const cell = (l: string, v: string, ws?: 1 | 2 | 3 | 4, cls = '', title?: string) => (
    <div className="pcell" onClick={() => ws && st.setWs(ws)} title={title}><span className="l">{l}</span><span className={`v ${cls}`}>{v}</span></div>
  );

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand"><span className="mark">§</span>Career Planner <span className="muted">—</span> Law<span className="sub">Luke &amp; Evelyn</span></div>
        <nav className="wstabs" aria-label="Workspaces">
          {WS.map((w) => (
            <button key={w.n} className={`wstab ${st.workspace === w.n ? 'on' : ''}`} onClick={() => st.setWs(w.n)}><span className="k">0{w.n}</span>{w.label}</button>
          ))}
        </nav>
        <span className="spacer" />
        <Seg value={st.level} onChange={(v) => st.set({ level: v })} options={[
          { value: 'explore', label: 'Explore', title: 'Most important controls and consequences' },
          { value: 'analyze', label: 'Analyze', title: 'Detailed visualizations, probabilities, breakdowns' },
          { value: 'configure', label: 'Configure', title: 'Advanced assumptions, sources and model parameters' },
        ]} />
        <Seg value={st.real ? 'real' : 'nom'} onChange={(v) => st.set({ real: v === 'real' })} options={[{ value: 'real', label: '2026 $' }, { value: 'nom', label: 'Nominal' }]} />
        <div className="row small muted" style={{ minWidth: 150, justifyContent: 'flex-end' }}>
          {st.running.main ? <><div className="progress"><span style={{ width: `${Math.round(st.progress * 100)}%` }} /></div>Simulating</> : st.main ? <span title={workerMode()}>{st.main.n.toLocaleString()} runs · {Math.round(st.main.elapsedMs)} ms</span> : null}
          {st.error && <span className="badc" title={st.error}>Error</span>}
        </div>
        <label className="check" title="Re-run the simulation automatically after each change"><input type="checkbox" checked={st.autoRun} onChange={(e) => st.set({ autoRun: e.target.checked })} />Auto</label>
        <button className="btn primary" onClick={() => st.run()} disabled={st.running.main}>Run</button>
      </header>

      <div className="profile">
        <div className="pcell" onClick={() => openD("scenarios")} title="Open scenario manager"><span className="l">Scenario</span><span className="v">{sc.name.length > 28 ? sc.name.slice(0, 27) + "…" : sc.name}</span></div>
        {cell('LSAT', `${sc.luke.lsatAug} → ${sc.luke.lsatJan}`, 1)}
        {cell('GPA', sc.luke.gpa.toFixed(2), 1, 'lock', 'LSAC GPA is locked')}
        {cell('School', sc.luke.attendLaw ? SCHOOL_BY_ID[sc.luke.school].short : 'No law school', 1)}
        {cell('Class rank', sc.luke.attendLaw ? rankLabel : '—', 2)}
        {cell('Program', sc.luke.school === 'scu-te' ? 'Tech Edge' : sc.stem ? 'STEM (hyp.)' : 'JD', 2)}
        {cell('Employer', emp ? emp.name.split(/[,—(]/)[0].trim() : sc.career.mode === 'manual' ? 'Manual path' : 'Modeled', 3)}
        {cell('Evelyn', EVELYN_PATHS.find((p) => p.id === sc.evelyn.path)?.label ?? sc.evelyn.path)}
        {cell('Home', LOC_BY_ID[sc.household.homeLoc]?.name ?? '—', 4)}
        {cell('AI scenario', AI_LABEL[sc.economy.ai].name)}
        <div className="pdrawers">
          <button className="btn sm" onClick={() => openD('scenarios')}>Scenarios</button>
          <button className="btn sm" onClick={() => openD('evelyn')}>Evelyn</button>
          <button className="btn sm" onClick={() => openD('household')}>Household</button>
          <button className="btn sm" onClick={() => openD('economy')}>Economy</button>
          <button className="btn sm" onClick={() => openD('compare')}>Compare</button>
          <button className="btn sm" onClick={() => openD('research')}>Research</button>
          <button className="btn sm" onClick={() => openD('advanced')}>Advanced</button>
        </div>
      </div>

      <main className="main">
        {flags.length > 0 && (
          <div className="flags">
            {flags.map((f, i) => (
              <div key={i} className={`flag ${f.level}`}><span className="ic">{f.level === 'warn' ? '!' : 'i'}</span><span>{f.text}</span>{f.ws && f.ws !== st.workspace && <button className="btn sm ghost" onClick={() => st.setWs(f.ws!)}>Go to 0{f.ws}</button>}</div>
            ))}
          </div>
        )}
        <W.C />
      </main>
      <Drawers />
    </div>
  );
}
