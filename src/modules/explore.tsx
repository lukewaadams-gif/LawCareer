import { useMemo, useState } from 'react';
import { useStore } from '../state/store';
import { Card, Ctl, PageHead, NeedsRun, useRealLabel, Seg, Stat } from '../ui/components';
import { FanChart, Histogram, Cdf, LinesChart, Tornado, ParetoScatter, useTheme, fmtPct, fmtNum } from '../ui/charts';
import { money, pct } from '../engine/registry';
import { METRICS, METRIC_LABEL, PCTS, dist, representative, bands, type Metric } from '../engine/montecarlo';
import { simulate } from '../engine/simulate';
import { milestoneProb, DEFAULT_MILESTONES, SENS_PARAMS, type Milestone, type MilestoneKind, type Dimension, type SensOutcome } from '../engine/analysis';
import { PRESETS, applyPreset } from '../engine/presets';
import { DEFAULTS, getPath } from '../engine/defaults';
import { runJob } from '../state/runner';
import type { TrajectorySummary } from '../engine/types';
import { useIx, useBands } from './shared';

const SUMMARY_FIELDS: { key: keyof TrajectorySummary; label: string; money?: boolean }[] = [
  { key: 'nw45', label: 'Net worth at 45', money: true }, { key: 'nw65', label: 'Net worth at 65', money: true }, { key: 'lukeStartPay', label: "Luke's first full-year pay", money: true },
  { key: 'lukeEarningsReal', label: "Luke's lifetime earnings", money: true }, { key: 'evelynEarningsReal', label: "Evelyn's lifetime earnings", money: true },
  { key: 'peakHHIncomeReal', label: 'Peak household income', money: true }, { key: 'debtAtGrad', label: 'Debt at graduation (nominal)', money: true },
  { key: 'homeAge', label: 'Age at first home purchase' }, { key: 'fiAge', label: 'Financial-independence age' }, { key: 'avgHours10', label: 'Avg weekly hours, first 10 yrs' },
  { key: 'rank1L', label: '1L class rank (pct)' }, { key: 'minLiquidReal', label: 'Lowest liquid balance', money: true },
];

export function MonteCarlo() {
  const mc = useStore((s) => s.mc);
  const noLaw = useStore((s) => s.mcNoLaw);
  const real = useStore((s) => s.real);
  const realLbl = useRealLabel();
  const [metric, setMetric] = useState<Metric>('nw');
  const [field, setField] = useState<keyof TrajectorySummary>('nw45');
  const b = useBands(metric);
  const bNo = useBands(metric, 'noLaw');
  const f = SUMMARY_FIELDS.find((x) => x.key === field)!;
  const fmt = f.money ? (v: number) => money(v) : (v: number) => fmtNum(v);
  const vals = mc ? mc.summaries.map((s) => s[field] as number | null).filter((v): v is number => v != null) : [];
  const valsNo = noLaw ? noLaw.summaries.map((s) => s[field] as number | null).filter((v): v is number => v != null) : [];
  const d = dist(vals);
  const fmtM = metric === 'lukeHours' ? (v: number) => `${Math.round(v)} h` : (v: number) => money(v);
  const ages = [30, 35, 40, 45, 50, 55, 60, 65, 75, 85];
  return (
    <>
      <PageHead title="Monte Carlo explorer" right={<div className="row"><Ctl path="sim.nSims" compact /><Ctl path="sim.seed" compact /></div>}>
        Each simulation draws its own admission, scholarship, grades, bar result, first job, career moves, layoffs, family timing, inflation, recessions, market returns and home prices. Correlations come from one shared business cycle. The same seed always reproduces the same results.
      </PageHead>
      <NeedsRun>
        {mc && <div className="grid">
          <Card title={METRIC_LABEL[metric]} sub={`${mc.n.toLocaleString()} simulations · ${realLbl}`} right={<select className="inp" value={metric} onChange={(e) => setMetric(e.target.value as Metric)}>{METRICS.filter((m) => m !== 'cpi').map((m) => <option key={m} value={m}>{METRIC_LABEL[m]}</option>)}</select>}>
            <FanChart bands={b} fmt={fmtM} overlays={bNo.length ? [{ label: 'No law school', bands: bNo }] : []} showP99 height={320} />
            <div className="scroll-x" style={{ marginTop: 8 }}><table className="t">
              <thead><tr><th>Age</th>{PCTS.map((p) => <th key={p} className="r">{p}th</th>)}<th className="r">Mean</th></tr></thead>
              <tbody>{ages.map((age) => { const x = b.find((z) => z.age === age); return x ? <tr key={age}><td>{age} <span className="muted tiny">({x.year})</span></td>{PCTS.map((p) => <td key={p} className="r">{fmtM(x.p[p])}</td>)}<td className="r">{fmtM(x.mean)}</td></tr> : null; })}</tbody>
            </table></div>
          </Card>
          <div className="grid g2">
            <Card title="Outcome distribution" right={<select className="inp" value={field} onChange={(e) => setField(e.target.value as keyof TrajectorySummary)}>{SUMMARY_FIELDS.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}</select>} sub={`Median ${fmt(d.p[50])} · 10th ${fmt(d.p[10])} · 90th ${fmt(d.p[90])} · n = ${d.n}`}>
              <Histogram values={vals} fmt={fmt} marks={[{ x: d.p[50], label: 'median' }]} />
            </Card>
            <Card title="Cumulative distribution" sub="Law school vs. counterfactual">
              <Cdf series={[{ label: 'With law school', values: vals }, ...(valsNo.length ? [{ label: 'No law school', values: valsNo }] : [])]} fmt={fmt} />
            </Card>
          </div>
          <Inspector />
          <p className="small muted">Percentiles of a sum are not the sum of percentiles: a single simulation is rarely at the median of every measure. Use the inspector to follow one complete life. Values are {real ? 'deflated by each simulation’s own inflation path' : 'nominal'}.</p>
        </div>}
      </NeedsRun>
    </>
  );
}

function Inspector() {
  const mc = useStore((s) => s.mc)!;
  const a = useStore((s) => s.a);
  const ix = useIx();
  const real = useStore((s) => s.real);
  const [mode, setMode] = useState<'pct' | 'index' | 'det'>('pct');
  const [q, setQ] = useState(50);
  const [idx, setIdx] = useState(0);
  const age45 = mc.ages.indexOf(45);
  const k = mode === 'pct' ? representative(mc, 'nw', Math.max(0, age45), q / 100, true) : Math.min(mc.n - 1, Math.max(0, idx));
  const tr = useMemo(() => simulate(ix, a, mc.seeds[k], { deterministic: mode === 'det' }), [ix, a, mc, k, mode]);
  const R = (v: number, cpi: number) => (real ? v / cpi : v);
  const chart = tr.rows.filter((r) => r.lukeAge <= 80).map((r) => ({ age: r.lukeAge, Luke: R(r.lukeGross, r.cpi), Evelyn: R(r.evelynGross, r.cpi), 'Net worth': R(r.nw, r.cpi) }));
  const s = tr.summary;
  const label = (id: string) => (id === 'lawSchool' ? 'Law school' : id === 'preLaw' ? 'Before law school' : id === 'retired' ? 'Retired' : ix.node.get(id)?.label ?? id);
  return (
    <Card title="Trajectory inspector" sub="Follow one simulated life year by year" right={<div className="row">
      <Seg value={mode} options={[{ value: 'pct', label: 'By percentile' }, { value: 'index', label: 'By index' }, { value: 'det', label: 'No-shock path' }]} onChange={setMode} />
      {mode === 'pct' && <select className="inp" value={q} onChange={(e) => setQ(+e.target.value)}>{[5, 10, 25, 50, 75, 90, 95, 99].map((x) => <option key={x} value={x}>{x}th pct net worth at 45</option>)}</select>}
      {mode === 'index' && <input className="inp" type="number" min={0} max={mc.n - 1} value={idx} onChange={(e) => setIdx(+e.target.value)} />}
    </div>}>
      {mode === 'det' && <p className="small note neutral">The no-shock path sets every random draw to its midpoint and picks the single most likely option at each branch. It is a reference line, not a median outcome.</p>}
      <div className="grid g4" style={{ margin: '8px 0' }}>
        <Stat label="School" value={s.attended ? (ix.school.get(s.school)?.short ?? s.school) : 'No law school'} range={s.attended ? `1L rank ${Math.round(s.rank1L)}th → grad ${Math.round(s.rankGrad)}th${s.techEdge ? ' · Tech Edge' : ''}` : ''} />
        <Stat label="First job" value={<span style={{ fontSize: 15 }}>{label(s.firstNode)}</span>} range={s.attended ? `Bar: ${s.barFirst ? 'passed first time' : 'repeat or failed'}` : ''} />
        <Stat label="Net worth at 45 / 65" value={<span style={{ fontSize: 18 }}>{money(s.nw45)} / {money(s.nw65)}</span>} range={`Seed ${mc.seeds[k]}`} />
        <Stat label="Home" value={s.homeAge ? `Age ${s.homeAge}` : 'Rents'} range={s.homeAge ? `${money(s.homePriceReal)} in today's $` : ''} />
      </div>
      <LinesChart data={chart} series={[{ key: 'Luke', label: "Luke's earnings" }, { key: 'Evelyn', label: "Evelyn's earnings" }]} height={200} />
      <LinesChart data={chart} series={[{ key: 'Net worth', label: 'Net worth' }]} height={160} />
      <div className="grid g2">
        <div><h4 style={{ margin: '8px 0' }}>Events</h4><div className="timeline scroll" style={{ maxHeight: 300 }}>{tr.events.map((e, i) => <div className="ev" key={i}><b>{e.year}</b><span className="muted">{e.who}</span><span>{e.text}</span></div>)}</div></div>
        <div><h4 style={{ margin: '8px 0' }}>Year by year</h4><div className="scroll" style={{ maxHeight: 300 }}><table className="t"><thead><tr><th>Year</th><th>Age</th><th>Luke</th><th className="r">Luke $</th><th className="r">Evelyn $</th><th className="r">Taxes</th><th className="r">Spend</th><th className="r">Net worth</th></tr></thead>
          <tbody>{tr.rows.map((r) => <tr key={r.year}><td>{r.year}</td><td>{r.lukeAge}</td><td className="small">{label(r.lukeNode)}</td><td className="r">{money(R(r.lukeGross, r.cpi))}</td><td className="r">{money(R(r.evelynGross, r.cpi))}</td><td className="r">{money(R(r.taxes, r.cpi))}</td><td className="r">{money(R(r.spend, r.cpi))}</td><td className="r">{money(R(r.nw, r.cpi))}</td></tr>)}</tbody></table></div></div>
      </div>
    </Card>
  );
}

const KIND_LABEL: Record<MilestoneKind, string> = { metricByAge: 'Value reached by age', metricAtAge: 'Value at a specific age', summaryFlag: 'Happens at least once', summaryLe: 'Summary ≤ value', summaryGe: 'Summary ≥ value', laneByAge: 'Role type by age' };
const FLAG_FIELDS = ['barFirst', 'everBiglaw', 'everInhouse', 'everGC', 'everPartner', 'everCompliance', 'everTech', 'everGovt', 'moneyLasts', 'attended', 'techEdge'];
const NUM_FIELDS = ['homeAge', 'fiAge', 'debtFreeYear', 'debtAtGrad', 'nw45', 'nw65', 'lukeStartPay', 'avgHours10', 'layoffs', 'rank1L', 'rankGrad', 'missionScore'];

export function Milestones() {
  const mc = useStore((s) => s.mc);
  const ms = useStore((s) => s.milestones);
  const setMs = useStore((s) => s.setMilestones);
  const upd = (i: number, patch: Partial<Milestone>) => setMs(ms.map((m, j) => (j === i ? { ...m, ...patch } : m)));
  return (
    <>
      <PageHead title="Milestones" right={<div className="row"><button className="btn sm" onClick={() => setMs([...ms, { id: `m${Date.now()}`, label: 'New milestone', kind: 'metricByAge', metric: 'nw', cmp: '>=', value: 500000, age: 40, enabled: true }])}>+ Add milestone</button><button className="btn sm" onClick={() => setMs(DEFAULT_MILESTONES)}>Reset list</button></div>}>
        Define what matters to you. Each milestone is evaluated on every simulated life; the probability updates as soon as results change. Money thresholds are in today's dollars.
      </PageHead>
      <NeedsRun>
        <Card>
          <div className="scroll-x"><table className="t">
            <thead><tr><th>On</th><th>Milestone</th><th>Test</th><th>Measure</th><th>Rule</th><th>Age</th><th className="r">Probability</th><th /></tr></thead>
            <tbody>{ms.map((m, i) => { const r = mc ? milestoneProb(mc, m) : null; return (
              <tr key={m.id}>
                <td><input type="checkbox" checked={m.enabled} onChange={(e) => upd(i, { enabled: e.target.checked })} aria-label="enabled" /></td>
                <td><input className="inp" style={{ width: 260 }} value={m.label} onChange={(e) => upd(i, { label: e.target.value })} /></td>
                <td><select className="inp" value={m.kind} onChange={(e) => upd(i, { kind: e.target.value as MilestoneKind })}>{Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></td>
                <td>{m.kind.startsWith('metric') ? <select className="inp" value={m.metric} onChange={(e) => upd(i, { metric: e.target.value as Metric })}>{METRICS.filter((x) => x !== 'cpi').map((x) => <option key={x} value={x}>{METRIC_LABEL[x]}</option>)}</select>
                  : m.kind === 'laneByAge' ? <select className="inp" value={m.lane} onChange={(e) => upd(i, { lane: +e.target.value })}>{[[1, 'BigLaw / large firm'], [2, 'Mid / small firm'], [3, 'In-house or compliance/privacy'], [5, 'Government'], [6, 'Public interest'], [7, 'Clerkship'], [8, 'Policy / gov affairs'], [10, 'Founder']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                  : <select className="inp" value={String(m.field)} onChange={(e) => upd(i, { field: e.target.value as keyof TrajectorySummary })}>{(m.kind === 'summaryFlag' ? FLAG_FIELDS : NUM_FIELDS).map((x) => <option key={x} value={x}>{x}</option>)}</select>}</td>
                <td>{m.kind.startsWith('metric') ? <span className="row"><select className="inp" value={m.cmp} onChange={(e) => upd(i, { cmp: e.target.value as any })}><option value=">=">≥</option><option value="<=">≤</option></select><input className="inp" type="number" value={m.value ?? 0} onChange={(e) => upd(i, { value: +e.target.value })} /></span>
                  : m.kind === 'summaryLe' || m.kind === 'summaryGe' ? <input className="inp" type="number" value={m.value ?? 0} onChange={(e) => upd(i, { value: +e.target.value })} /> : null}</td>
                <td>{m.kind === 'metricByAge' || m.kind === 'metricAtAge' || m.kind === 'laneByAge' ? <input className="inp" style={{ width: 60 }} type="number" value={m.age ?? 40} onChange={(e) => upd(i, { age: +e.target.value })} /> : null}</td>
                <td className="r">{r && m.enabled ? <span><b>{pct(r.p)}</b> <span className="tiny muted">±{(r.se * 196).toFixed(1)}</span></span> : '—'}</td>
                <td><button className="icon-btn" aria-label="delete" onClick={() => setMs(ms.filter((_, j) => j !== i))}>✕</button></td>
              </tr>); })}</tbody>
          </table></div>
          <p className="tiny muted" style={{ marginTop: 6 }}>± is the 95% Monte Carlo error from the number of simulations, not model uncertainty. Increase simulations to narrow it.</p>
        </Card>
      </NeedsRun>
    </>
  );
}

function flatten(o: any, base = '', out: Record<string, any> = {}) {
  for (const [k, v] of Object.entries(o)) { const p = base ? `${base}.${k}` : k; if (v && typeof v === 'object' && !Array.isArray(v)) flatten(v, p, out); else out[p] = v; }
  return out;
}

export function Scenarios() {
  const a = useStore((s) => s.a);
  const scenarios = useStore((s) => s.scenarios);
  const { saveScenario, deleteScenario, renameScenario, setA } = useStore.getState();
  const t = useTheme();
  const [name, setName] = useState('');
  const [sel, setSel] = useState<string[]>([]);
  const [cmp, setCmp] = useState<any[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [io, setIo] = useState('');
  const [msg, setMsg] = useState('');
  const list = [{ id: 'current', name: 'Current settings', a }, ...scenarios.filter((s) => sel.includes(s.id)), ...PRESETS.filter((p) => sel.includes(p.id)).map((p) => ({ id: p.id, name: p.name, a: applyPreset(p) }))];
  const runCmp = async () => { setBusy(true); try { setCmp(await runJob({ type: 'multi', db: useStore.getState().db, list: list.map((x) => ({ name: x.name, a: x.a })), n: 400 })); } finally { setBusy(false); } };
  const diff = (b: any) => { const fa = flatten(a), fb = flatten(b); return Object.keys(fb).filter((k) => JSON.stringify(fa[k]) !== JSON.stringify(fb[k]) && !k.startsWith('sim.')).map((k) => ({ k, cur: fa[k], other: fb[k] })); };
  const toggle = (id: string) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  const copy = async (text: string) => { try { await navigator.clipboard.writeText(text); setMsg('Copied to clipboard.'); } catch { setIo(text); setMsg('Clipboard unavailable: the JSON is in the box below; select and copy it.'); } };
  const doImport = (text: string) => {
    try {
      const j = JSON.parse(text);
      if (j.scenarios) { for (const s of j.scenarios) useStore.setState({ scenarios: [...useStore.getState().scenarios, { ...s, id: `s${Date.now()}${Math.random().toString(36).slice(2, 6)}` }] }); setMsg(`Imported ${j.scenarios.length} scenarios.`); }
      else if (j.luke && j.evelyn) { setA(j); setMsg('Loaded assumptions into current settings.'); }
      else setMsg('Unrecognized file: expected an assumptions object or {scenarios: [...]}.');
    } catch (e: any) { setMsg(`Could not parse JSON: ${e.message}`); }
  };
  const chartData = cmp ? cmp[0].ages.map((age: number, i: number) => Object.fromEntries([['age', age], ...cmp.map((c, k) => [`s${k}`, c.nw[i]])])).filter((r: any) => r.age <= 80) : [];
  return (
    <>
      <PageHead title="Scenarios">Save, compare and share versions of the plan. Presets are starting points built on your answers; loading one replaces current settings (save first if you want to keep them).</PageHead>
      <div className="grid g2">
        <Card title="Save current settings">
          <div className="row"><input className="inp" style={{ flex: 1 }} placeholder="Scenario name" value={name} onChange={(e) => setName(e.target.value)} /><button className="btn primary" disabled={!name.trim()} onClick={() => { saveScenario(name.trim()); setName(''); }}>Save</button></div>
          <h4 style={{ margin: '12px 0 6px' }}>Saved</h4>
          {scenarios.length === 0 && <p className="small muted">None yet.</p>}
          <table className="t"><tbody>{scenarios.map((s) => <tr key={s.id}>
            <td><input type="checkbox" checked={sel.includes(s.id)} onChange={() => toggle(s.id)} aria-label="compare" /></td>
            <td><input className="inp" value={s.name} onChange={(e) => renameScenario(s.id, e.target.value)} style={{ width: '100%' }} /><div className="tiny muted">{s.created} · {diff(s.a).length} differences from current</div></td>
            <td className="r" style={{ whiteSpace: 'nowrap' }}><button className="btn sm" onClick={() => setA(s.a)}>Load</button> <button className="btn sm" onClick={() => copy(JSON.stringify(s.a, null, 1))}>Copy</button> <button className="icon-btn" aria-label="delete" onClick={() => deleteScenario(s.id)}>✕</button></td>
          </tr>)}</tbody></table>
        </Card>
        <Card title="Presets">
          <table className="t"><tbody>{PRESETS.map((p) => <tr key={p.id}>
            <td><input type="checkbox" checked={sel.includes(p.id)} onChange={() => toggle(p.id)} aria-label="compare" /></td>
            <td><b>{p.name}</b><div className="tiny muted">{p.description}</div></td>
            <td className="r"><button className="btn sm" onClick={() => setA(applyPreset(p))}>Load</button></td>
          </tr>)}</tbody></table>
        </Card>
      </div>
      <Card title="Compare" sub={`Current settings plus ${list.length - 1} selected · 400 simulations each`} right={<button className="btn primary" disabled={busy || list.length < 2} onClick={runCmp}>{busy ? 'Running…' : 'Run comparison'}</button>} className="spanall">
        {cmp ? <>
          <LinesChart data={chartData} series={cmp.map((c, k) => ({ key: `s${k}`, label: c.name, dash: k > 0 && k % 2 === 0 }))} height={280} />
          <div className="scroll-x"><table className="t"><thead><tr><th>Scenario</th><th className="r">NW 45 (median)</th><th className="r">NW 45 (10th)</th><th className="r">NW 65</th><th className="r">Lifetime HH earnings</th><th className="r">Hours (yrs 1–10)</th><th className="r">Home by 40</th><th className="r">Money lasts</th><th className="r">Objective score</th></tr></thead>
            <tbody>{cmp.map((c) => <tr key={c.name}><td>{c.name}</td><td className="r">{money(c.stats.nw45)}</td><td className="r">{money(c.stats.p10nw45)}</td><td className="r">{money(c.stats.nw65)}</td><td className="r">{money(c.stats.lifetime)}</td><td className="r">{c.stats.hours.toFixed(0)}</td><td className="r">{pct(c.stats.pHome40)}</td><td className="r">{pct(c.stats.pLast)}</td><td className="r"><b>{c.score.total.toFixed(2)}</b></td></tr>)}</tbody></table></div>
        </> : <p className="small muted">Tick saved scenarios or presets, then run. Net worth medians are in today's dollars.</p>}
        {list.slice(1).map((x) => { const d = diff(x.a); return d.length ? <details key={x.id} style={{ marginTop: 8 }}><summary className="small"><b>{x.name}</b>: {d.length} assumptions differ from current</summary><table className="t"><tbody>{d.slice(0, 60).map((r) => <tr key={r.k}><td className="small">{r.k}</td><td className="small r">{JSON.stringify(r.cur)}</td><td className="small r" style={{ color: t.accent }}>{JSON.stringify(r.other)}</td></tr>)}</tbody></table></details> : null; })}
      </Card>
      <Card title="Import / export" sub="Downloads are blocked in this viewer, so export copies JSON to the clipboard. Import accepts pasted JSON or a file.">
        <div className="row" style={{ marginBottom: 8 }}>
          <button className="btn sm" onClick={() => copy(JSON.stringify(a, null, 1))}>Copy current assumptions</button>
          <button className="btn sm" onClick={() => copy(JSON.stringify({ scenarios }, null, 1))}>Copy all saved scenarios</button>
          <label className="btn sm">Import file<input type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={async (e) => { const f = e.target.files?.[0]; if (f) doImport(await f.text()); }} /></label>
          <button className="btn sm" disabled={!io.trim()} onClick={() => doImport(io)}>Import pasted JSON</button>
          <button className="btn sm" onClick={() => setA(DEFAULTS)}>Reset everything to defaults</button>
        </div>
        {msg && <p className="small note neutral">{msg}</p>}
        <textarea className="code" value={io} onChange={(e) => setIo(e.target.value)} placeholder="Paste a scenario JSON here…" />
      </Card>
    </>
  );
}

const OUTCOMES: { id: SensOutcome; label: string; fmt: (v: number) => string }[] = [
  { id: 'nw45', label: 'Median net worth at 45', fmt: (v) => money(v) }, { id: 'nw65', label: 'Median net worth at 65', fmt: (v) => money(v) },
  { id: 'p10nw45', label: '10th-percentile net worth at 45', fmt: (v) => money(v) }, { id: 'lifetime', label: 'Median lifetime household earnings', fmt: (v) => money(v) },
  { id: 'pHome40', label: 'Probability of owning a home by 40', fmt: (v) => pct(v) }, { id: 'homeAge', label: 'Median age at purchase', fmt: (v) => v.toFixed(1) },
];

export function Sensitivity() {
  const { sens, sensRunning, sensProgress, runSens } = useStore();
  const a = useStore((s) => s.a);
  const [chosen, setChosen] = useState<string[]>(SENS_PARAMS.map((p) => p.path));
  const [n, setN] = useState(200);
  const [out, setOut] = useState<SensOutcome>('nw45');
  const o = OUTCOMES.find((x) => x.id === out)!;
  const params = SENS_PARAMS.filter((p) => chosen.includes(p.path)).map((p) => (p.path === 'luke.scholarshipOverride' && a.luke.scholarshipOverride == null ? p : p));
  const val = (st: any) => (out === 'pHome40' ? st.pHome40 : (st as any)[out]);
  return (
    <>
      <PageHead title="Sensitivity" right={<button className="btn primary" disabled={sensRunning} onClick={() => runSens(params, n)}>{sensRunning ? `Running… ${Math.round(sensProgress * 100)}%` : 'Run sensitivity'}</button>}>
        Which assumptions move the result most? Each input is set to a low and a high value while everything else stays as is. Runs use common random numbers, so differences reflect the input, not noise.
      </PageHead>
      <div className="side">
        <Card title="Inputs to test">
          <label className="small">Simulations per run <input className="inp" type="number" min={50} max={1000} step={50} value={n} onChange={(e) => setN(+e.target.value)} /></label>
          <p className="tiny muted">{params.length * 2 + 1} runs × {n} = {((params.length * 2 + 1) * n).toLocaleString()} simulations.</p>
          {SENS_PARAMS.map((p) => <label key={p.path} className="row small" style={{ padding: '3px 0' }}><input type="checkbox" checked={chosen.includes(p.path)} onChange={() => setChosen(chosen.includes(p.path) ? chosen.filter((x) => x !== p.path) : [...chosen, p.path])} />{p.label} <span className="muted tiny">({String(p.lo)} – {String(p.hi)}; now {String(getPath(a, p.path) ?? 'modeled')})</span></label>)}
        </Card>
        <Card title="Tornado" right={<select className="inp" value={out} onChange={(e) => setOut(e.target.value as SensOutcome)}>{OUTCOMES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select>}>
          {sens ? <Tornado base={val(sens.base)} fmt={o.fmt} rows={sens.rows.map((r: any) => ({ label: r.label, lo: val(r.lo), hi: val(r.hi), loLabel: String(r.loV), hiLabel: String(r.hiV) }))} /> : <p className="muted">Run to see which inputs matter most.</p>}
        </Card>
      </div>
    </>
  );
}

const DIMS: Dimension[] = [
  { path: 'luke.school', label: 'School', options: [{ value: 'scu', label: 'Santa Clara' }, { value: 'ucsf', label: 'UC Law SF' }, { value: 'davis', label: 'UC Davis' }] },
  { path: 'luke.strategy', label: 'Career strategy', options: [{ value: 'probabilistic', label: 'Follow opportunities' }, { value: 'biglawExit', label: 'BigLaw → exit' }, { value: 'publicService', label: 'Public service' }, { value: 'inhouseDirect', label: 'In-house early' }, { value: 'policy', label: 'Policy track' }] },
  { path: 'loans.plan', label: 'Loan plan', options: [{ value: 'standard', label: 'Standard' }, { value: 'pslf', label: 'PSLF' }, { value: 'aggressive', label: 'Aggressive' }] },
  { path: 'housing.mode', label: 'Housing', options: [{ value: 'buyEarliest', label: 'Buy when comfortable' }, { value: 'rent', label: 'Rent' }] },
  { path: 'housing.target', label: 'Home type', options: [{ value: 'condo', label: 'Condo' }, { value: 'house', label: 'House' }] },
  { path: 'location.timeline', label: 'Location', options: [{ value: [{ year: 2027, loc: 'siliconvalley' }], label: 'Stay in Silicon Valley' }, { value: [{ year: 2027, loc: 'siliconvalley' }, { year: 2031, loc: 'sf' }], label: 'SF from 2031' }, { value: [{ year: 2027, loc: 'siliconvalley' }, { year: 2031, loc: 'sacramento' }], label: 'Sacramento from 2031' }] },
  { path: 'luke.attendLaw', label: 'Law school', options: [{ value: true, label: 'Attend' }, { value: false, label: 'Skip' }] },
  { path: 'evelyn.path', label: "Evelyn's direction", options: [{ value: 'mixed', label: 'Open' }, { value: 'gov', label: 'Local gov' }, { value: 'corporate', label: 'Corporate' }, { value: 'phd', label: 'PhD' }] },
];
const OBJ: [string, string][] = [['wealth', 'Long-run wealth'], ['downside', 'Protect the downside'], ['hours', 'Reasonable hours'], ['mission', 'Fit with your targets'], ['security', 'Security / no shortfalls'], ['flexibility', 'Work-life quality'], ['homeEarly', 'Own a home early']];

export function DecisionLab() {
  const { opt, optRunning, optProgress, runOpt } = useStore();
  const [dims, setDims] = useState<string[]>(['luke.strategy', 'housing.mode']);
  const [n, setN] = useState(150);
  const sel = DIMS.filter((d) => dims.includes(d.path));
  const combos = sel.reduce((x, d) => x * d.options.length, 1);
  const rows = opt ? [...opt.rows].sort((x: any, y: any) => y.score.total - x.score.total) : [];
  return (
    <>
      <PageHead title="Decision lab" right={<button className="btn primary" disabled={optRunning || combos > 96} onClick={() => runOpt(sel, n)}>{optRunning ? `Running… ${Math.round(optProgress * 100)}%` : `Evaluate ${combos} combinations`}</button>}>
        Search combinations of decisions and rank them by your own priorities. The score is a weighted blend of seven outcomes, each scaled 0–10. Change the weights to see how the best choice depends on what you value. There is no built-in preference for or against law school.
      </PageHead>
      <div className="side">
        <div className="grid">
          <Card title="Decisions to vary">
            {DIMS.map((d) => <label key={d.path} className="row small" style={{ padding: '3px 0' }}><input type="checkbox" checked={dims.includes(d.path)} onChange={() => setDims(dims.includes(d.path) ? dims.filter((x) => x !== d.path) : [...dims, d.path])} /><b>{d.label}</b><span className="muted tiny">{d.options.map((o) => o.label).join(' / ')}</span></label>)}
            <label className="small">Simulations per combination <input className="inp" type="number" min={50} max={600} step={50} value={n} onChange={(e) => setN(+e.target.value)} /></label>
            {combos > 96 && <p className="small" style={{ color: 'var(--bad)' }}>Too many combinations ({combos}); limit is 96.</p>}
          </Card>
          <Card title="Your priorities" sub="Relative weights (0 = ignore)">{OBJ.map(([k, l]) => <Ctl key={k} path={`objectives.${k}`} label={l} min={0} max={3} step={0.1} fmt="x" compact />)}</Card>
        </div>
        <div className="grid">
          {opt ? <>
            <Card title="Ranked options" sub="Scores recompute when you change weights; rerun to refresh outcomes">
              <div className="scroll"><table className="t">
                <thead><tr><th>#</th>{opt.dims.map((d: Dimension) => <th key={d.path}>{d.label}</th>)}<th className="r">Score</th><th className="r">NW 65</th><th className="r">NW 45 (10th)</th><th className="r">Hours</th><th className="r">Target fit</th><th className="r">Home by 40</th><th>Pareto</th></tr></thead>
                <tbody>{rows.map((r: any, i: number) => <tr key={i}><td>{i + 1}</td>{r.labels.map((l: string, j: number) => <td key={j}>{l}</td>)}<td className="r"><b>{rescore(r).toFixed(2)}</b></td><td className="r">{money(r.stats.nw65)}</td><td className="r">{money(r.stats.p10nw45)}</td><td className="r">{r.stats.hours.toFixed(0)}</td><td className="r">{r.stats.mission.toFixed(1)}</td><td className="r">{pct(r.stats.pHome40)}</td><td>{r.pareto ? '●' : ''}</td></tr>)}</tbody>
              </table></div>
            </Card>
            <Card title="Wealth vs. hours" sub="Pareto frontier: no other option is better on wealth, hours and target fit at once">
              <ParetoScatter points={opt.rows.map((r: any) => ({ x: r.stats.nw65, y: r.stats.hours, label: r.labels.join(' · '), pareto: r.pareto }))} xLabel="Median net worth at 65" yLabel="Avg weekly hours (yrs 1–10)" fmtY={(v) => `${Math.round(v)} h`} />
            </Card>
          </> : <Card><p className="muted">Pick decisions and run. Each combination uses the same random draws.</p></Card>}
        </div>
      </div>
    </>
  );
}
function rescore(r: any) {
  const w = useStore.getState().a.objectives;
  const s = r.score;
  const ws = w.wealth + w.downside + w.hours + w.mission + w.security + w.flexibility + w.homeEarly || 1;
  return (s.wealth * w.wealth + s.downside * w.downside + s.hours * w.hours + s.mission * w.mission + s.security * w.security + s.flexibility * w.flexibility + s.homeEarly * w.homeEarly) / ws;
}
void bands; void fmtPct; void useIx;
