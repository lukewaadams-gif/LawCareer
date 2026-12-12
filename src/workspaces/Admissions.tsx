import { useState } from 'react';
import { SCHOOLS, SCHOOL_BY_ID } from '../data/schools';
import { SOURCE_BY_ID } from '../data/sources';
import { admitFor, costFor, effectiveLsat, lsatSweep, scholarshipFor } from '../engine/admissions';
import type { AppStatus, Tracker } from '../engine/types';
import { useStore } from '../state/store';
import { C, GroupBars, Lines, PALETTE } from '../ui/charts';
import { Ev, Field, NumInput, Panel, ProbPill, RangeBar, Section, Seg, Select, Slider, Src, fmt$, pct } from '../ui/components';

const STATUSES: AppStatus[] = ['considering', 'preparing', 'submitted', 'complete', 'review', 'interview', 'accepted', 'waitlisted', 'rejected', 'withdrawn', 'enrolled'];
const SCHOOL_COLORS: Record<string, string> = { scu: PALETTE[0], 'scu-te': PALETTE[1], uclsf: PALETTE[2], ucd: PALETTE[3], usd: PALETTE[4] };

export function Admissions() {
  const st = useStore();
  const sc = st.sc();
  const [mode, setMode] = useState<'percent' | 'bands'>('percent');
  const L = sc.luke;
  const lsat = effectiveLsat(sc);
  const rows = SCHOOLS.map((s) => {
    const a = admitFor(sc, s.id), sch = scholarshipFor(sc, s.id), c = costFor(sc, s.id, sch);
    return { s, a, sch, c, t: sc.tracker[s.id] ?? { status: 'considering' as AppStatus } };
  });
  const sel = rows.find((r) => r.s.id === L.school)!;
  const upd = (f: Parameters<typeof st.update>[0]) => st.update(f);
  const setTrack = (id: string, p: Partial<Tracker>) => upd((s) => { s.tracker[id] = { ...(s.tracker[id] ?? { status: 'considering' }), ...p }; });

  const sweeps = st.level !== 'explore' ? SCHOOLS.map((s) => ({ id: s.id, data: lsatSweep(sc, s.id, 150, 180) })) : [];
  const probCurve = sweeps.length ? sweeps[0].data.map((d, i) => Object.fromEntries([['lsat', d.lsat], ...sweeps.map((sw) => [sw.id, sw.data[i].p])])) : [];
  const costCurve = sweeps.length ? sweeps[0].data.map((d, i) => Object.fromEntries([['lsat', d.lsat], ...sweeps.map((sw) => [sw.id, sw.data[i].net])])) : [];

  return (
    <div>
      <div className="wshead">
        <div><h4>Workspace 01</h4><h1>Admissions</h1></div>
        <span className="q">Where can I realistically get admitted, and at what cost?</span>
        <span className="spacer" />
        <Seg value={mode} onChange={setMode} options={[{ value: 'percent', label: 'Model %' }, { value: 'bands', label: 'Qualitative bands' }]} />
      </div>

      <div className="grid g-side">
        <div className="col" style={{ gap: 12 }}>
          <Panel title="LSAT & GPA">
            <Field label="LSAC cumulative GPA" ev="user"><span className="num" style={{ fontWeight: 600 }}>{L.gpa.toFixed(2)} 🔒</span></Field>
            <Field label="Existing LSAT (Aug 2026)" ev="user"><span className="num" style={{ fontWeight: 600 }}>{L.lsatAug}</span></Field>
            <div className="hr" />
            <Slider label="January 2027 LSAT" value={L.lsatJan} min={150} max={180} onChange={(v) => upd((s) => { s.luke.lsatJan = Math.round(v); })} chips={[162, 164, 166, 168, 170, 172, 175]} ev="user"
              hint={<>Schools generally consider your highest score; the model uses <b>{lsat}</b>. Score release ≈ 3 weeks after the test. {L.lsatJan < L.lsatAug && 'A January score below 162 does not lower your reportable high score.'}</>} />
            {st.level === 'configure' && (
              <Slider label={<span className="tip" title="Shifts the admissions index for all schools. Default 0: the model does not assign numerical advantages to essays, experience or ties without evidence.">Soft-factor adjustment (index)</span>} value={L.softAdj} min={-0.5} max={0.5} step={0.05} onChange={(v) => upd((s) => { s.luke.softAdj = v; })} ev="user" />
            )}
          </Panel>
          <Panel title="Selected program" sub="Carries into Law School, Job Offers and Outcomes">
            <div className="col">
              {SCHOOLS.map((s) => (
                <label key={s.id} className="check" style={{ color: s.id === L.school ? 'var(--text)' : undefined }}>
                  <input type="radio" name="school" checked={L.school === s.id} onChange={() => upd((x) => { x.luke.school = s.id; x.luke.attendLaw = true; })} />
                  <i style={{ width: 8, height: 8, borderRadius: 2, background: SCHOOL_COLORS[s.id], display: 'inline-block' }} />{s.short}
                  <span className="spacer" /><span className="num small">{mode === 'percent' ? pct(rows.find((r) => r.s.id === s.id)!.a.p) : rows.find((r) => r.s.id === s.id)!.a.band}</span>
                </label>
              ))}
              <label className="check"><input type="radio" name="school" checked={!L.attendLaw} onChange={() => upd((x) => { x.luke.attendLaw = false; })} />No law school (counterfactual)</label>
            </div>
            <div className="hr" />
            <div className="stats" style={{ gridTemplateColumns: '1fr 1fr' }}>
              <div className="stat"><span className="l">Net 3-yr cost</span><span className="v">{fmt$(sel.c.net3)}</span><span className="s">after expected scholarship</span></div>
              <div className="stat"><span className="l">Est. borrowing</span><span className="v" style={{ color: sel.c.borrow > 0 ? 'var(--warn)' : undefined }}>{fmt$(sel.c.borrow)}</span><span className="s">fed {fmt$(sel.c.borrowFed)} · private {fmt$(sel.c.borrowPrivate)}</span></div>
            </div>
            <button className="btn primary" style={{ marginTop: 10, width: '100%', justifyContent: 'center' }} onClick={() => st.setWs(2)}>Continue to Law School →</button>
          </Panel>
        </div>

        <div className="col" style={{ gap: 12, minWidth: 0 }}>
          <Panel title="School comparison" sub={`Index uses LSAT ${lsat} and GPA ${L.gpa.toFixed(2)} against each school's enrolled quartiles · ranges reflect model-parameter uncertainty`} className="flush">
            <div className="scroll">
              <table className="t">
                <thead><tr>
                  <th>Program</th><th>Status</th><th>{mode === 'percent' ? 'Admission (range · central)' : 'Band'}</th>
                  {mode === 'percent' && <th className="n">Waitlist</th>}<th className="n">Scholarship / yr</th><th className="n">Tuition / yr</th><th className="n">Net 3-yr</th><th className="n">Borrow</th>
                  <th>LSAT vs class</th><th>GPA vs class</th><th>Jan score</th><th>Confidence</th><th />
                </tr></thead>
                <tbody>
                  {rows.map(({ s, a, sch, c, t }) => (
                    <tr key={s.id} className={s.id === L.school ? 'sel' : ''}>
                      <td><div className="row" style={{ gap: 6 }}><i style={{ width: 8, height: 8, borderRadius: 2, background: SCHOOL_COLORS[s.id], display: 'inline-block' }} /><b>{s.short}</b></div><div className="tiny muted">{s.deadline}</div></td>
                      <td><span className={`pill ${t.status === 'accepted' || t.status === 'enrolled' ? 'good' : t.status === 'rejected' ? 'bad' : t.status === 'waitlisted' ? 'mid' : 'neutral'}`}>{t.status}</span></td>
                      <td>{mode === 'percent'
                        ? <div className="row"><RangeBar lo={a.lo} mid={a.p} hi={a.hi} /><ProbPill p={a.p} /></div>
                        : <span className={`pill ${a.band === 'Likely' ? 'good' : a.band === 'Target' ? 'mid' : 'bad'}`}>{a.band}</span>}</td>
                      {mode === 'percent' && <td className="n">{pct(a.waitlist)}</td>}
                      <td className="n">{fmt$(sch.expected)}{sch.actual ? <span className="pill good" style={{ marginLeft: 4 }}>actual</span> : <div className="tiny muted">{fmt$(sch.p25)}–{fmt$(sch.p75)}</div>}</td>
                      <td className="n">{fmt$(s.tuition)} <Src id={s.tuitionSource} /></td>
                      <td className="n">{fmt$(c.net3)}</td>
                      <td className="n" style={{ color: c.borrow > 0 ? 'var(--warn)' : undefined }}>{fmt$(c.borrow)}</td>
                      <td className="small">{a.lsatPos}<div className="tiny muted">{s.lsat.p25}/{s.lsat.p50}/{s.lsat.p75}</div></td>
                      <td className="small">{a.gpaPos}<div className="tiny muted">{s.gpa.p25.toFixed(2)}/{s.gpa.p50.toFixed(2)}/{s.gpa.p75.toFixed(2)}</div></td>
                      <td className="small" title={s.janScoreNote}>{s.janScoreConsidered}</td>
                      <td><span className={`pill ${a.confidence === 'medium' ? 'mid' : 'bad'}`}>{a.confidence}</span> <Src id={s.admissionsSource} /></td>
                      <td><button className="btn sm" onClick={() => { upd((x) => { x.luke.school = s.id; x.luke.attendLaw = true; }); st.setWs(2); }}>Select →</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="note" style={{ padding: '8px 14px 12px' }}>
              Admission probabilities are <b>statistical estimates</b> from enrolled-class quartiles (LSAT weighted 60%, GPA 40%) anchored to a judged chance at the medians; enrolled quartiles do not identify individual odds, so ranges are wide.
              Tech Edge is modeled as conditional on Santa Clara JD admission. Scholarships are modeled from the same index; actual awards entered in the tracker replace projections. Net cost = 3-year tuition − scholarship + your share of housing + fees; borrowing is net of family assistance ({fmt$(sc.household.lsAssist)}/yr) and savings.
            </div>
          </Panel>

          {st.level !== 'explore' && (
            <div className="grid g2">
              <Panel title="Admission probability vs. LSAT" sub="As if your highest score were x · dashed line = current">
                <Lines data={probCurve} x="lsat" refX={lsat} lines={SCHOOLS.map((s) => ({ key: s.id, label: s.short, color: SCHOOL_COLORS[s.id] }))} xLabel="LSAT" />
              </Panel>
              <Panel title="Net 3-year cost vs. LSAT" sub="Financial implication of an improved score (scholarship effect)">
                <Lines data={costCurve} x="lsat" refX={lsat} lines={SCHOOLS.map((s) => ({ key: s.id, label: s.short, color: SCHOOL_COLORS[s.id] }))} yFmt={(v) => fmt$(v)} xLabel="LSAT" />
              </Panel>
              <Panel title="Three-year cost of attendance" sub="Stacked: net tuition, housing share, fees & books">
                <GroupBars stacked data={rows.map((r) => ({ label: r.s.short, net: r.c.tuition3 - r.c.schol3, housing: r.c.living3, other: r.c.other3 }))}
                  keys={[{ key: 'net', label: 'Net tuition', color: C.luke }, { key: 'housing', label: 'Housing share', color: C.house }, { key: 'other', label: 'Fees, books, health', color: C.amber }]} />
              </Panel>
              <Panel title="Scholarship & borrowing comparison">
                <GroupBars data={rows.map((r) => ({ label: r.s.short, schol: r.c.schol3, borrow: r.c.borrow }))}
                  keys={[{ key: 'schol', label: '3-yr scholarship (expected)', color: C.good }, { key: 'borrow', label: 'Borrowing', color: C.coral }]} />
              </Panel>
              <Panel title="Scholarship break-even" sub={`Annual scholarship each school would need to match the net cost of ${sel.s.short}`}>
                <table className="t"><thead><tr><th>Program</th><th className="n">Expected / yr</th><th className="n">Break-even / yr</th><th className="n">Gap</th></tr></thead>
                  <tbody>{rows.filter((r) => r.s.id !== sel.s.id).map((r) => {
                    const be = Math.max(0, (r.c.gross3 - sel.c.net3) / 3);
                    return <tr key={r.s.id}><td>{r.s.short}</td><td className="n">{fmt$(r.sch.expected)}</td><td className="n">{fmt$(be)}</td><td className="n" style={{ color: be > r.sch.expected ? 'var(--bad)' : 'var(--good)' }}>{fmt$(be - r.sch.expected)}</td></tr>;
                  })}</tbody></table>
              </Panel>
              <Panel title="What a better January score is worth" sub={`${sel.s.short}: expected scholarship and borrowing by LSAT`}>
                <table className="t"><thead><tr><th className="n">LSAT</th><th className="n">P(admit)</th><th className="n">Scholarship / yr</th><th className="n">Net 3-yr</th><th className="n">Borrow</th></tr></thead>
                  <tbody>{[162, 164, 166, 168, 170, 172, 175].map((l) => {
                    const d = sweeps.find((x) => x.id === sel.s.id)!.data.find((x) => x.lsat === l)!;
                    return <tr key={l} className={l === lsat ? 'sel' : ''}><td className="n">{l}</td><td className="n">{pct(d.p)}</td><td className="n">{fmt$(d.schol)}</td><td className="n">{fmt$(d.net)}</td><td className="n">{fmt$(d.borrow)}</td></tr>;
                  })}</tbody></table>
              </Panel>
            </div>
          )}

          <Section title="Application tracker" open={st.level !== 'explore'} right={<span className="tiny muted">Actual decisions and awards replace projections everywhere</span>}>
            <div className="scroll">
              <table className="t">
                <thead><tr><th>Program</th><th>Status</th><th>Submitted</th><th>Decision</th><th className="n">Award / yr</th><th>Negotiation / reconsideration</th><th className="n">Deposit</th><th>Deposit due</th><th>Enroll due</th><th>Notes</th></tr></thead>
                <tbody>
                  {SCHOOLS.map((s) => {
                    const t = sc.tracker[s.id] ?? { status: 'considering' as AppStatus };
                    return (
                      <tr key={s.id}>
                        <td><b>{s.short}</b></td>
                        <td><Select value={t.status} options={STATUSES.map((x) => ({ value: x, label: x }))} onChange={(v) => setTrack(s.id, { status: v })} /></td>
                        <td><input type="text" style={{ width: 92 }} value={t.submitted ?? ''} placeholder="YYYY-MM-DD" onChange={(e) => setTrack(s.id, { submitted: e.target.value })} /></td>
                        <td><input type="text" style={{ width: 92 }} value={t.decision ?? ''} placeholder="YYYY-MM-DD" onChange={(e) => setTrack(s.id, { decision: e.target.value })} /></td>
                        <td className="n"><NumInput value={t.scholarship ?? 0} step={1000} min={0} onChange={(v) => setTrack(s.id, { scholarship: v > 0 ? v : null })} width={80} /></td>
                        <td><input type="text" style={{ width: 160 }} value={t.negotiation ?? ''} onChange={(e) => setTrack(s.id, { negotiation: e.target.value })} /></td>
                        <td className="n"><NumInput value={t.deposit ?? 0} step={100} min={0} onChange={(v) => setTrack(s.id, { deposit: v || null })} width={70} /></td>
                        <td><input type="text" style={{ width: 92 }} value={t.depositDeadline ?? ''} onChange={(e) => setTrack(s.id, { depositDeadline: e.target.value })} /></td>
                        <td><input type="text" style={{ width: 92 }} value={t.enrollDeadline ?? ''} onChange={(e) => setTrack(s.id, { enrollDeadline: e.target.value })} /></td>
                        <td><input type="text" style={{ minWidth: 160 }} value={t.notes ?? ''} onChange={(e) => setTrack(s.id, { notes: e.target.value })} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Section>

          {st.level === 'configure' && (
            <Section title="School data, living arrangements & sources">
              <table className="t">
                <thead><tr><th>Program</th><th>LSAT 25/50/75</th><th>GPA 25/50/75</th><th className="n">Accept rate</th><th className="n">P(admit) at medians</th><th>Scholarship terms</th><th>Housing during school</th><th>Sources</th></tr></thead>
                <tbody>{SCHOOLS.map((s) => (
                  <tr key={s.id}>
                    <td><b>{s.short}</b></td>
                    <td className="num">{s.lsat.p25}/{s.lsat.p50}/{s.lsat.p75}</td>
                    <td className="num">{s.gpa.p25.toFixed(2)}/{s.gpa.p50.toFixed(2)}/{s.gpa.p75.toFixed(2)}</td>
                    <td className="n">{pct(s.acceptRate)}</td>
                    <td className="n">{pct(s.admitAtMedian)} <Ev cls="research-informed" /></td>
                    <td className="small" style={{ maxWidth: 260 }}>{s.schol.conditional}</td>
                    <td>
                      <Select value={sc.luke.living[s.id] ?? s.living.mode} onChange={(v) => upd((x) => { x.luke.living[s.id] = v; })}
                        options={[{ value: 'rent', label: `Rent near school with Evelyn (${fmt$(s.living.rentNear)}/yr)` }, { value: 'family', label: `Family home, San Carlos (commute ${fmt$(s.living.familyCommute)}/yr)` }]} />
                    </td>
                    <td className="row"><Src id={s.admissionsSource} /><Src id={s.tuitionSource} /><Src id={s.outcomes.source} /></td>
                  </tr>
                ))}</tbody>
              </table>
              <div className="note" style={{ marginTop: 8 }}>{SCHOOLS.flatMap((s) => s.notes.map((n) => `${s.short}: ${n}`)).join(' · ')}</div>
              <div className="note">Sources: {[...new Set(SCHOOLS.flatMap((s) => [s.admissionsSource, s.tuitionSource]))].map((id) => SOURCE_BY_ID[id]?.title).join('; ')}.</div>
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}
