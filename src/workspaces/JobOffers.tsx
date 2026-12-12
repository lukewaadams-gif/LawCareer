import { useMemo, useState } from 'react';
import { AREA_LABEL, EMPLOYERS, EMPLOYER_BY_ID, type Area } from '../data/employers';
import { NODE } from '../data/careers';
import { CAT_SHORT, SCHOOL_BY_ID, type Cat } from '../data/schools';
import { allEmployerProbs, employerCurve } from '../engine/recruiting';
import type { Scenario } from '../engine/types';
import { useStore } from '../state/store';
import { Lines, PALETTE } from '../ui/charts';
import { Check, Ev, Field, NumInput, Panel, ProbPill, RangeBar, Section, Select, Src, downloadCSV, fmt$, pct, pctSmart, useSort } from '../ui/components';

const CAT_OPTS: (Cat | 'all')[] = ['all', 'biglaw', 'large', 'mid', 'small', 'business', 'government', 'pi', 'clerk'];

export function JobOffers() {
  const st = useStore();
  const sc = st.sc();
  const upd = st.update;
  const school = SCHOOL_BY_ID[sc.luke.school];
  const [cat, setCat] = useState<Cat | 'all'>('all');
  const [area, setArea] = useState<Area | 'all'>('all');
  const [region, setRegion] = useState<'all' | 'bay' | 'other'>('bay');
  const [minP, setMinP] = useState(0);
  const [q, setQ] = useState('');
  const [entryOnly, setEntryOnly] = useState(false);
  const [curveIds, setCurveIds] = useState<string[]>(['cooley', 'hanson', 'da_sm', 'cadoj']);

  const key = JSON.stringify([sc.academics, sc.activities, sc.internships, sc.luke.school, sc.stem, sc.economy.ai]);
  const probs = useMemo(() => allEmployerProbs(sc), [key]);
  const probsStem = useMemo(() => (st.level !== 'explore' ? allEmployerProbs({ ...sc, stem: !sc.stem }) : null), [key, st.level]);

  const rows = EMPLOYERS.filter((e) => (cat === 'all' || e.cat === cat) && (area === 'all' || e.areas.includes(area)) && (region === 'all' || (region === 'bay' ? e.region === 'bay' : e.region !== 'bay'))
    && probs[e.id].p >= minP && (!entryOnly || e.entry !== 'lateral') && (!q || e.name.toLowerCase().includes(q.toLowerCase())));
  const { sorted, th } = useSort(rows, { key: 'p', dir: -1 }, {
    name: (e) => e.name, cat: (e) => e.cat, p: (e) => probs[e.id].p, start: (e) => e.start, hours: (e) => e.hours, sE: (e) => probs[e.id].sE,
  });

  const toggleSel = (id: string) => upd((s) => {
    const i = s.offers.selected.indexOf(id);
    if (i >= 0) { s.offers.selected.splice(i, 1); if (s.offers.primary === id) s.offers.primary = s.offers.selected[0] ?? null; }
    else { s.offers.selected.push(id); if (!s.offers.primary) s.offers.primary = id; }
  });

  const gen = st.generated;
  const curves = useMemo(() => (st.level !== 'explore' && curveIds.length ? employerCurve(sc, curveIds) : []), [key, st.level, curveIds.join()]);

  return (
    <div>
      <div className="wshead">
        <div><h4>Workspace 03</h4><h1>Job Offers</h1></div>
        <span className="q">Which employers are realistically accessible to me, and what offers might I receive?</span>
      </div>

      <div className="grid g2">
        <Panel title="Generate offers" sub="One simulated recruiting outcome, drawn from the same calibrated model as the Monte Carlo"
          right={<div className="row"><span className="tiny muted">Seed</span><NumInput value={sc.offers.seed} onChange={(v) => upd((s) => { s.offers.seed = Math.round(v); })} width={64} />
            <button className="btn primary" onClick={() => st.generateOffers()}>Generate offers</button>
            <button className="btn" onClick={() => st.generateOffers(Math.floor(Math.random() * 1e6))} title="New random seed">Regenerate</button></div>}>
          {!gen ? <div className="empty">Press <b>Generate offers</b> to simulate one recruiting season at {school.short}. The same seed always reproduces the same offers.</div> : (
            <>
              <div className="row small muted" style={{ marginBottom: 8 }}>
                Simulated ranks: 1L top {gen.ranks.r1L.toFixed(0)}% · graduation top {gen.ranks.rFinal.toFixed(0)}% · {gen.offers.length} offer{gen.offers.length === 1 ? '' : 's'}
                {gen.offers.length > 0 && <button className="btn sm" onClick={() => upd((s) => { s.offers.selected = Array.from(new Set([...s.offers.selected, ...gen.offers.map((o) => o.employer)])); s.offers.primary = s.offers.primary ?? gen.offers[0].employer; })}>Add all to comparison</button>}
              </div>
              {gen.offers.length === 0 && <div className="note">No offers in this draw — this outcome corresponds to the "not employed at 10 months" share. Graduates in this position typically continue searching, take short-term or JD-advantage work, or wait for bar results.</div>}
              <div className="cards">
                {gen.offers.map((o) => {
                  const e = EMPLOYER_BY_ID[o.employer];
                  const sel = sc.offers.selected.includes(e.id);
                  return (
                    <div key={e.id} className={`card ${sel ? 'sel' : ''}`}>
                      <div className="row"><b>{e.name}</b><span className="spacer" />{o.returnOffer && <span className="pill good">Return offer</span>}</div>
                      <div className="tiny muted">{e.kind} · {e.office}</div>
                      <div className="kv">
                        <span>Starting base</span><span>{fmt$(e.start * 1000)}{e.startBonus ? ` + ${fmt$(e.startBonus * 1000)}` : ''}</span>
                        <span>Expected hours</span><span>{e.hours}/wk</span>
                        <span>Career node</span><span>{NODE[e.node]?.label}</span>
                        <span>Practice areas</span><span>{e.areas.slice(0, 3).map((a) => AREA_LABEL[a]).join(', ')}</span>
                        <span>Ex-ante probability</span><span>{pctSmart(probs[e.id].p)}</span>
                        <span>Comp basis</span><span>{e.compBasis} <Src id={e.source} /></span>
                      </div>
                      <div className="row">
                        <button className={`btn sm ${sel ? 'on' : ''}`} onClick={() => toggleSel(e.id)}>{sel ? 'Selected' : 'Select'}</button>
                        {sel && <button className={`btn sm ${sc.offers.primary === e.id ? 'primary' : ''}`} onClick={() => upd((s) => { s.offers.primary = e.id; })}>{sc.offers.primary === e.id ? 'Primary ✓' : 'Make primary'}</button>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </Panel>

        <Panel title="Selected offers" sub="The primary offer conditions the main Outcomes simulation; all selected offers are compared in Workspace 04">
          {sc.offers.selected.length === 0 ? <div className="empty">No offers selected. Outcomes use the probabilistic recruiting model (a distribution of first jobs).</div> : (
            <table className="t">
              <thead><tr><th>Employer</th><th className="n">Start</th><th className="n">Probability</th><th>Primary</th><th /></tr></thead>
              <tbody>{sc.offers.selected.map((id) => {
                const e = EMPLOYER_BY_ID[id], p = probs[id];
                return (
                  <tr key={id}>
                    <td>{e.name}{!p.eligible && <span className="badc small"> · ineligible</span>}</td>
                    <td className="n">{fmt$(e.start * 1000)}</td>
                    <td className="n"><ProbPill p={p.p} /></td>
                    <td><input type="radio" checked={sc.offers.primary === id} onChange={() => upd((s) => { s.offers.primary = id; })} /></td>
                    <td><button className="btn sm ghost" onClick={() => toggleSel(id)}>Remove</button></td>
                  </tr>
                );
              })}</tbody>
            </table>
          )}
          <div className="row" style={{ marginTop: 10 }}>
            {sc.offers.primary && <button className="btn" onClick={() => upd((s) => { s.offers.primary = null; })}>Use modeled distribution instead</button>}
            <span className="spacer" />
            <button className="btn primary" onClick={() => { st.setWs(4); if (sc.offers.selected.length) st.runOffers(); }}>Compare in Outcomes →</button>
          </div>
        </Panel>
      </div>

      <div style={{ height: 12 }} />
      <Panel title="Employer explorer" sub={`${EMPLOYERS.length} employers · probability of an offer for your current profile at ${school.short}`}
        right={<button className="btn sm ghost" onClick={() => downloadCSV('employers.csv', sorted.map((e) => ({ employer: e.name, category: e.cat, office: e.office, start: e.start * 1000, hours: e.hours, p: probs[e.id].p, lo: probs[e.id].lo, hi: probs[e.id].hi, competitiveness: probs[e.id].competitiveness })))}>CSV</button>}>
        <div className="row wrap" style={{ gap: 10, marginBottom: 10 }}>
          <input placeholder="Search employers" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 180 }} />
          <Select value={cat} onChange={setCat} options={CAT_OPTS.map((c) => ({ value: c, label: c === 'all' ? 'All categories' : CAT_SHORT[c] }))} />
          <Select value={area} onChange={setArea} options={[{ value: 'all' as const, label: 'All practice areas' }, ...(Object.keys(AREA_LABEL) as Area[]).map((a) => ({ value: a, label: AREA_LABEL[a] }))]} />
          <Select value={region} onChange={setRegion} options={[{ value: 'bay', label: 'Bay Area' }, { value: 'other', label: 'Outside Bay Area' }, { value: 'all', label: 'All regions' }]} />
          <Select value={String(minP)} onChange={(v) => setMinP(+v)} options={[{ value: '0', label: 'Any probability' }, { value: '0.01', label: '≥ 1%' }, { value: '0.05', label: '≥ 5%' }, { value: '0.15', label: '≥ 15%' }]} />
          <Check label="Entry-level hiring only" value={entryOnly} onChange={setEntryOnly} />
          <span className="tiny muted">{sorted.length} shown</span>
        </div>
        <div className="scroll" style={{ maxHeight: 560 }}>
          <table className="t">
            <thead><tr>
              <th style={{ width: 22 }} />{th('name', 'Employer')}{th('cat', 'Category')}<th>Practice areas</th>{th('start', 'Start', 'n')}{th('hours', 'Hrs', 'n')}
              {th('p', 'P(offer)', 'n')}<th style={{ width: 110 }}>Range</th>{th('sE', 'Position')}{st.level !== 'explore' && <><th className="n">P(interview)</th><th className="n">{sc.stem ? 'w/o STEM' : 'w/ STEM'}</th></>}<th>Main barrier</th>
            </tr></thead>
            <tbody>{sorted.map((e) => {
              const p = probs[e.id];
              const sel = sc.offers.selected.includes(e.id);
              return (
                <tr key={e.id} className={sel ? 'sel' : ''}>
                  <td><input type="checkbox" checked={sel} onChange={() => toggleSel(e.id)} title="Select as a (hypothetical) offer" /></td>
                  <td><div>{e.name}</div><div className="tiny muted">{e.kind} · {e.office}{e.entry === 'lateral' ? ' · lateral hiring' : ''}</div></td>
                  <td>{CAT_SHORT[e.cat]}</td>
                  <td className="small muted">{e.areas.slice(0, 3).map((a) => AREA_LABEL[a]).join(', ')}</td>
                  <td className="n">{fmt$(e.start * 1000)} <Src id={e.source} /></td>
                  <td className="n">{e.hours}</td>
                  <td className="n">{p.eligible ? <ProbPill p={p.p} /> : <span className="pill neutral" title={p.note}>n/a</span>}</td>
                  <td><RangeBar lo={p.lo} mid={p.p} hi={p.hi} max={Math.max(0.5, p.hi)} /></td>
                  <td className="small">{p.competitiveness}</td>
                  {st.level !== 'explore' && <><td className="n">{pctSmart(p.interview)}</td><td className="n">{probsStem ? pctSmart(probsStem[e.id].p) : '—'}</td></>}
                  <td className="tiny muted" style={{ maxWidth: 240 }}>{p.note ?? e.barrier}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
        <div className="note" style={{ marginTop: 8 }}>
          P(offer) = P(access to the category, calibrated to {school.short}'s NALP outcomes) × P(this employer among the category's offers, weighted by hiring volume, selectivity and fit). Ranges reflect calibration and model uncertainty <Ev cls="statistical" />.
          Employer hiring volumes and selectivity offsets are <b>model inputs</b> <Ev cls="research-informed" />, not published statistics. Probabilities are not additive across employers.
        </div>
      </Panel>

      {st.level !== 'explore' && (
        <>
          <div style={{ height: 12 }} />
          <div className="grid g2">
            <Panel title="Offer probability by class rank" sub="Selected employers · dashed line = current graduation rank">
              <div className="row wrap" style={{ marginBottom: 6 }}>
                <Select value="" onChange={(v) => v && setCurveIds((c) => (c.includes(v) ? c : [...c, v].slice(-5)))} options={[{ value: '', label: '+ Add employer' }, ...EMPLOYERS.map((e) => ({ value: e.id, label: e.name }))]} width={220} />
                {curveIds.map((id) => <button key={id} className="chip on" onClick={() => setCurveIds((c) => c.filter((x) => x !== id))}>{EMPLOYER_BY_ID[id]?.name.split(/[,(—]/)[0]} ✕</button>)}
              </div>
              <Lines data={curves} x="rank" xLabel="Class rank (top %)" lines={curveIds.map((id, i) => ({ key: id, label: EMPLOYER_BY_ID[id]?.name.split(/[,(—]/)[0] ?? id, color: PALETTE[i % 5] }))} />
            </Panel>
            <Panel title="Recruiting funnel" sub="Illustrative stages for the employers in your comparison">
              {(sc.offers.selected.length ? sc.offers.selected : curveIds).slice(0, 5).map((id) => <Funnel key={id} sc={sc} id={id} p={probs[id]?.p ?? 0} />)}
              <div className="note">Application → screening → interview → callback → offer → acceptance. Interview and callback rates are research-informed placeholders <Ev cls="research-informed" />; only the offer probability is calibrated.</div>
            </Panel>
          </div>
        </>
      )}

      {st.level === 'configure' && (
        <Section title="Employer data sources & notes">
          <div className="note">Employer names and Bay Area presence reflect public information. BigLaw starting salaries follow the Milbank 2026 scale <Src id="milbank-2026" />; government salaries come directly from the published county/state schedules (San Mateo DDA, SF 8177, CalHR DAG). Smaller firms, in-house and nonprofit salaries are labeled estimates. Edit <code>src/data/employers.ts</code> to add or recalibrate employers.</div>
        </Section>
      )}
    </div>
  );
}

function Funnel({ sc, id, p }: { sc: Scenario; id: string; p: number }) {
  const e = EMPLOYER_BY_ID[id];
  if (!e) return null;
  const interview = Math.min(0.95, p * 2.2 + 0.02);
  const screen = Math.min(0.98, interview * 1.8 + 0.05);
  const callback = Math.min(interview, p * 1.4 + 0.01);
  const accept = sc.offers.primary === id ? 1 : 0.5;
  const stages = [['Apply', 1], ['Screen', screen], ['Interview', interview], ['Callback', callback], ['Offer', p], ['Accept', p * accept]] as const;
  return (
    <div style={{ marginBottom: 8 }}>
      <div className="small" style={{ marginBottom: 3 }}>{e.name}</div>
      <div className="funnel">{stages.map(([l, v]) => <div key={l}><div className="l">{l}</div><div className="v">{pct(v)}</div></div>)}</div>
    </div>
  );
}

export default JobOffers;
