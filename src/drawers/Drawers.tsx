import { useRef, useState } from 'react';
import { EVELYN_PATHS, NODE, baseAt } from '../data/careers';
import { LOCATIONS, LOC_BY_ID, locationPrice } from '../data/locations';
import { CAT_SHORT, type Cat } from '../data/schools';
import { EVIDENCE_LABEL, SOURCES, type EvidenceClass } from '../data/sources';
import { PRESETS } from '../engine/presets';
import { AI_LABEL, validateCalibration } from '../engine/recruiting';
import { quantile } from '../engine/rng';
import type { AIScenario, LocStrategy, RepayPlan, Scenario } from '../engine/types';
import { LOCKABLE, useStore } from '../state/store';
import { workerMode } from '../state/runner';
import { C, FanChart, PALETTE } from '../ui/charts';
import { Check, ConfirmButton, CopyButton, Drawer, Ev, Field, MoneyField, NumInput, Panel, ProbPill, Section, Seg, Select, Slider, download, fmt$, pct } from '../ui/components';

export function Drawers() {
  const d = useStore((s) => s.drawer);
  const close = () => useStore.getState().set({ drawer: null });
  if (!d) return null;
  switch (d) {
    case 'scenarios': return <Drawer title="Scenarios" onClose={close} wide><Scenarios /></Drawer>;
    case 'evelyn': return <Drawer title="Evelyn's career" onClose={close}><Evelyn /></Drawer>;
    case 'household': return <Drawer title="Household" onClose={close}><Household /></Drawer>;
    case 'economy': return <Drawer title="Economy & AI" onClose={close}><Economy /></Drawer>;
    case 'compare': return <Drawer title="Saved comparisons" onClose={close} wide><Compare /></Drawer>;
    case 'research': return <Drawer title="Research & methodology" onClose={close} wide><Research /></Drawer>;
    case 'advanced': return <Drawer title="Advanced configuration" onClose={close}><Advanced /></Drawer>;
  }
}

// ───────── scenarios ─────────
function Scenarios() {
  const st = useStore();
  const sc = st.sc();
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [preset, setPreset] = useState(PRESETS[0].id);
  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="row wrap">
        <button className="btn primary" onClick={() => st.newScenario()}>New scenario</button>
        <button className="btn" onClick={() => st.duplicate()}>Duplicate active</button>
        <Select value={preset} onChange={setPreset} options={PRESETS.map((p) => ({ value: p.id, label: p.name }))} width={280} />
        <button className="btn" onClick={() => st.newScenario(preset)}>Add preset</button>
        <span className="spacer" />
        <button className="btn" onClick={() => download('career-planner-scenarios.json', JSON.stringify({ version: 1, scenarios: st.scenarios }, null, 2))}>Export all</button>
        <CopyButton text={() => JSON.stringify({ version: 1, scenarios: st.scenarios }, null, 2)} label="Copy all as JSON" />
        <button className="btn" onClick={() => file.current?.click()}>Import file</button>
        <input ref={file} type="file" accept="application/json" style={{ display: 'none' }} onChange={async (e) => {
          const f = e.target.files?.[0]; if (!f) return;
          const err = st.importScenarios(await f.text());
          setMsg(err ? `Import failed: ${err}` : `Imported from ${f.name}`);
          e.target.value = '';
        }} />
      </div>
      {msg && <div className="note">{msg}</div>}
      <table className="t">
        <thead><tr><th /><th>Name</th><th>School</th><th>Path</th><th className="n">Compare</th><th /></tr></thead>
        <tbody>{st.scenarios.map((s) => (
          <tr key={s.id} className={s.id === st.activeId ? 'sel' : ''}>
            <td><input type="radio" checked={s.id === st.activeId} onChange={() => st.activate(s.id)} title="Make active" /></td>
            <td><input value={s.name} onChange={(e) => st.rename(s.id, e.target.value)} style={{ width: '100%' }} /></td>
            <td className="small">{s.luke.attendLaw ? s.luke.school : 'no law'}</td>
            <td className="small muted">{s.career.mode === 'manual' ? 'manual' : s.offers.primary ?? 'modeled'}</td>
            <td className="n"><input type="checkbox" checked={st.compareIds.includes(s.id)} onChange={(e) => st.set({ compareIds: e.target.checked ? [...st.compareIds, s.id] : st.compareIds.filter((x) => x !== s.id) })} /></td>
            <td className="row" style={{ gap: 4 }}>
              <button className="btn sm ghost" onClick={() => st.duplicate(s.id)}>Copy</button>
              <button className="btn sm ghost" onClick={() => download(`${s.name.replace(/\W+/g, '-')}.json`, JSON.stringify(s, null, 2))}>Export</button>
              <ConfirmButton label="Delete" confirmLabel="Confirm delete" disabled={st.scenarios.length < 2} onConfirm={() => st.remove(s.id)} />
            </td>
          </tr>
        ))}</tbody>
      </table>
      <Panel title="Locked assumptions" sub="Locked groups in the active scenario are copied to every other scenario whenever you edit them — so comparisons isolate what differs">
        <div className="row wrap">
          {LOCKABLE.map((l) => (
            <Check key={l.key} label={l.label} value={sc.locks.includes(l.key)} onChange={(v) => st.update((s) => { s.locks = v ? [...s.locks, l.key] : s.locks.filter((k) => k !== l.key); })} />
          ))}
        </div>
      </Panel>
      <Field label="Notes"><textarea value={sc.notes ?? ''} onChange={(e) => st.update((s) => { s.notes = e.target.value; })} rows={3} style={{ width: 420 }} /></Field>
      <div className="row"><ConfirmButton className="btn ghost" label="Reset active scenario to defaults" confirmLabel="Click again to reset" onConfirm={() => st.resetActive()} /><span className="tiny muted">Scenarios are saved automatically in this browser (localStorage).</span></div>
    </div>
  );
}

// ───────── Evelyn ─────────
function Evelyn() {
  const st = useStore();
  const sc = st.sc();
  const E = sc.evelyn;
  const upd = st.update;
  const node = NODE[E.path];
  return (
    <div className="col" style={{ gap: 12 }}>
      <Field label="Career path">
        <Select value={E.path} onChange={(v) => upd((s) => { s.evelyn.path = v; s.evelyn.startComp = null; })} options={EVELYN_PATHS.map((p) => ({ value: p.id, label: p.label }))} width={260} />
      </Field>
      <div className="note">{node?.label}: modeled 2027 pay {fmt$(baseAt(node, 1))}, typical {node?.hours} hrs/wk{node?.pension ? `, pension: ${node.pension.system}` : ''}. Source <Ev cls="verified-external" src={node?.source} /></div>
      <MoneyField label="Starting salary override (0 = modeled)" value={E.startComp ?? 0} onChange={(v) => upd((s) => { s.evelyn.startComp = v > 0 ? v : null; })} ev="user" />
      <Slider label="Work FTE while a child is under 6" value={E.ptAfterKids} min={0} max={1} step={0.1} onChange={(v) => upd((s) => { s.evelyn.ptAfterKids = v; })} format={(v) => (v >= 1 ? 'Full time' : v === 0 ? 'Pause' : `${Math.round(v * 100)}%`)} ev="user" />
      <Slider label="Parental leave per child (months)" value={E.leaveMonths} min={0} max={12} onChange={(v) => upd((s) => { s.evelyn.leaveMonths = v; })} ev="user" hint="CA Paid Family Leave replaces part of wages for up to 8 weeks; the remainder is modeled as unpaid." />
      <Slider label="Retirement age" value={E.retireAge} min={55} max={70} onChange={(v) => upd((s) => { s.evelyn.retireAge = v; })} />
      <MoneyField label="Teaching credential cost (if teaching path)" value={E.credentialCost} onChange={(v) => upd((s) => { s.evelyn.credentialCost = v; })} />
      <div className="note">Paths are semi-Markov chains (promotions, moves between public and private roles). Government and teaching paths accrue CalPERS / CalSTRS pensions valued at retirement; the corporate paths carry 401(k) matching instead.</div>
    </div>
  );
}

// ───────── household ─────────
function Household() {
  const st = useStore();
  const sc = st.sc();
  const H = sc.household, L = sc.luke;
  const upd = st.update;
  const loc = LOC_BY_ID[H.homeLoc];
  return (
    <div className="col" style={{ gap: 4 }}>
      <Section title="Family timeline">
        <Slider label="Marriage age" value={H.marriageAge} min={25} max={40} onChange={(v) => upd((s) => { s.household.marriageAge = v; })} ev="user" />
        <Slider label="Number of children" value={H.kids} min={0} max={3} onChange={(v) => upd((s) => { s.household.kids = v; })} ev="user" />
        {H.kids >= 1 && <Slider label="First child at age" value={H.child1Age} min={27} max={44} onChange={(v) => upd((s) => { s.household.child1Age = v; })} />}
        {H.kids >= 2 && <Slider label="Second child at age" value={H.child2Age} min={H.child1Age + 1} max={46} onChange={(v) => upd((s) => { s.household.child2Age = v; })} />}
        <MoneyField label="Childcare cost per child under 5 (/yr)" value={H.childcareCost} onChange={(v) => upd((s) => { s.household.childcareCost = v; })} ev="research-informed" />
        <MoneyField label="Other child costs (/yr per child)" value={H.childCost} onChange={(v) => upd((s) => { s.household.childCost = v; })} ev="research-informed" />
      </Section>
      <Section title="Spending & savings">
        <MoneyField label="Current household spending (/yr)" value={H.spendNow} onChange={(v) => upd((s) => { s.household.spendNow = v; })} ev="user" />
        <MoneyField label="Target lifestyle spending (/yr, real)" value={H.lifestyle} onChange={(v) => upd((s) => { s.household.lifestyle = v; })} ev="user" />
        <Slider label="Lifestyle creep on after-tax income above $250k" value={H.lifestyleCreep} min={0} max={0.3} step={0.01} onChange={(v) => upd((s) => { s.household.lifestyleCreep = v; })} format={(v) => pct(v)} />
        <Slider label="401(k) contribution (Luke)" value={L.k401Pct} min={0} max={0.2} step={0.01} onChange={(v) => upd((s) => { s.luke.k401Pct = v; })} format={(v) => pct(v)} />
        <Slider label="Cash reserve (months of expenses)" value={H.reserveMonths} min={1} max={18} onChange={(v) => upd((s) => { s.household.reserveMonths = v; })} />
        <MoneyField label="Luke cash" value={H.cashLuke} onChange={(v) => upd((s) => { s.household.cashLuke = v; })} ev="user" />
        <MoneyField label="Luke investments" value={H.investLuke} onChange={(v) => upd((s) => { s.household.investLuke = v; })} ev="user" />
        <MoneyField label="Evelyn cash" value={H.cashEvelyn} onChange={(v) => upd((s) => { s.household.cashEvelyn = v; })} ev="user" />
        <MoneyField label="Evelyn investments" value={H.investEvelyn} onChange={(v) => upd((s) => { s.household.investEvelyn = v; })} ev="user" />
        <MoneyField label="Interim income Jan–Aug 2027" value={L.interimIncome} onChange={(v) => upd((s) => { s.luke.interimIncome = v; })} ev="user" />
        <MoneyField label="Luke school-year income (3L)" value={L.schoolYearIncome} onChange={(v) => upd((s) => { s.luke.schoolYearIncome = v; })} />
      </Section>
      <Section title="Family support">
        <MoneyField label="Law school assistance (/yr)" value={H.lsAssist} onChange={(v) => upd((s) => { s.household.lsAssist = v; })} ev="user" />
        <MoneyField label="Down-payment assistance" value={H.downAssist} onChange={(v) => upd((s) => { s.household.downAssist = v; })} step={25000} ev="user" />
        <Slider label="Childcare assistance (share covered)" value={H.childcareAssist} min={0} max={1} step={0.05} onChange={(v) => upd((s) => { s.household.childcareAssist = v; })} format={(v) => pct(v)} ev="user" />
        <Check label="Include an inheritance" value={H.inheritOn} onChange={(v) => upd((s) => { s.household.inheritOn = v; })} />
        {H.inheritOn && <><MoneyField label="Inheritance (real)" value={H.inheritAmount} onChange={(v) => upd((s) => { s.household.inheritAmount = v; })} step={100000} /><Slider label="Received at Luke's age" value={H.inheritAge} min={40} max={75} onChange={(v) => upd((s) => { s.household.inheritAge = v; })} /></>}
      </Section>
      <Section title="Housing">
        <Field label="Home market"><Select value={H.homeLoc} onChange={(v) => upd((s) => { s.household.homeLoc = v; s.household.muni = ''; s.household.priceOverride = null; })} options={LOCATIONS.map((l) => ({ value: l.id, label: `${l.name} — ${fmt$(l.price)}` }))} width={260} /></Field>
        {loc?.municipalities && <Field label="Municipality"><Select value={H.muni} onChange={(v) => upd((s) => { s.household.muni = v; })} options={[{ value: '', label: 'Market typical' }, ...loc.municipalities.map((m) => ({ value: m.id, label: `${m.name} — ${fmt$(m.price)}` }))]} width={260} /></Field>}
        {loc?.note && <div className="note">{loc.note}</div>}
        <MoneyField label={`Price override (0 = ${fmt$(locationPrice(loc, H.muni))})`} value={H.priceOverride ?? 0} onChange={(v) => upd((s) => { s.household.priceOverride = v > 0 ? v : null; })} step={25000} ev="user" />
        <Check label="Plan to buy a home" value={H.buy} onChange={(v) => upd((s) => { s.household.buy = v; })} />
        <Slider label="Earliest purchase age" value={H.purchaseAgeMin} min={28} max={50} onChange={(v) => upd((s) => { s.household.purchaseAgeMin = v; })} />
        <Slider label="Down payment" value={H.downPct} min={0.05} max={0.4} step={0.01} onChange={(v) => upd((s) => { s.household.downPct = v; })} format={(v) => pct(v)} />
        <Slider label="Max housing cost / gross income" value={H.maxFront} min={0.2} max={0.5} step={0.01} onChange={(v) => upd((s) => { s.household.maxFront = v; })} format={(v) => pct(v)} />
        <Slider label="Mortgage rate (mean)" value={H.mortgageRate} min={0.03} max={0.1} step={0.0025} onChange={(v) => upd((s) => { s.household.mortgageRate = v; })} format={(v) => pct(v, 2)} ev="research-informed" />
        <Field label="Location strategy"><Seg value={H.strategy} onChange={(v: LocStrategy) => upd((s) => { s.household.strategy = v; })} options={[{ value: 'bay', label: 'Bay Area anchored' }, { value: 'follow', label: 'Follow best job' }, { value: 'luke', label: "Luke's career" }, { value: 'balanced', label: 'Balanced' }]} /></Field>
        <Slider label="Max one-way commute (min)" value={H.commuteMax} min={10} max={90} step={5} onChange={(v) => upd((s) => { s.household.commuteMax = v; })} />
      </Section>
      <Section title="Student loans & school living">
        <Field label="Repayment plan"><Seg value={L.repay} onChange={(v: RepayPlan) => upd((s) => { s.luke.repay = v; })} options={[{ value: 'standard', label: 'Standard (tiered)' }, { value: 'rap', label: 'RAP' }, { value: 'pslf', label: 'PSLF' }, { value: 'aggressive', label: 'Aggressive' }]} /></Field>
        <div className="note">OBBBA (2025) rules: Grad PLUS ends for new borrowers from July 2026; Direct Unsubsidized limited to $50k/yr and $200k aggregate for professional students; remaining need is modeled as private loans. New borrowers choose the tiered Standard plan or the income-based Repayment Assistance Plan; PSLF still applies to qualifying public employment.</div>
        <Check label="Luke reduces hours when kids are young (hours-cap preference)" value={L.hoursCaps} onChange={(v) => upd((s) => { s.luke.hoursCaps = v; })} />
        <Slider label="Luke retirement age" value={L.retireAge} min={55} max={72} onChange={(v) => upd((s) => { s.luke.retireAge = v; })} />
      </Section>
    </div>
  );
}

// ───────── economy ─────────
function Economy() {
  const st = useStore();
  const sc = st.sc();
  const E = sc.economy;
  const upd = st.update;
  return (
    <div className="col" style={{ gap: 12 }}>
      <Panel title="AI scenario">
        <div className="col" style={{ gap: 6 }}>
          {(Object.keys(AI_LABEL) as AIScenario[]).map((k) => (
            <label key={k} className={`card ${E.ai === k ? 'sel' : ''}`} style={{ cursor: 'pointer' }}>
              <span className="row"><input type="radio" checked={E.ai === k} onChange={() => upd((s) => { s.economy.ai = k; })} /><b>{AI_LABEL[k].name}</b></span>
              <span className="small muted">{AI_LABEL[k].desc}</span>
            </label>
          ))}
        </div>
        <div className="note" style={{ marginTop: 6 }}>Effects: category access shifts in recruiting (e.g. compression lowers BigLaw/large-firm access), demand boosts for AI/privacy employers, and layoff/compensation adjustments by role exposure. All are illustrative assumptions <Ev cls="illustrative" />.</div>
      </Panel>
      <Field label="Stress test"><Select value={E.stress} onChange={(v) => upd((s) => { s.economy.stress = v; })} options={[{ value: 'none', label: 'None (stochastic)' }, { value: 'recession2030', label: 'Recession at graduation (2030)' }, { value: 'lostDecade', label: 'Lost decade for equities' }, { value: 'highInflation', label: 'High inflation 2027–2032' }]} width={260} /></Field>
      <Slider label="Expected real equity return" value={E.equity} min={0} max={0.09} step={0.0025} onChange={(v) => upd((s) => { s.economy.equity = v; })} format={(v) => pct(v, 1)} ev="research-informed" />
      <Slider label="Equity volatility" value={E.equityVol} min={0.05} max={0.3} step={0.01} onChange={(v) => upd((s) => { s.economy.equityVol = v; })} format={(v) => pct(v)} />
      <Slider label="Real bond / cash return" value={E.bond} min={-0.01} max={0.04} step={0.0025} onChange={(v) => upd((s) => { s.economy.bond = v; })} format={(v) => pct(v, 1)} />
      <Slider label="Mean inflation" value={E.inflation} min={0.01} max={0.06} step={0.0025} onChange={(v) => upd((s) => { s.economy.inflation = v; })} format={(v) => pct(v, 1)} />
      <Slider label="Inflation volatility" value={E.inflationVol} min={0} max={0.03} step={0.0025} onChange={(v) => upd((s) => { s.economy.inflationVol = v; })} format={(v) => pct(v, 1)} />
      <Slider label="Annual recession probability" value={E.recession} min={0} max={0.3} step={0.01} onChange={(v) => upd((s) => { s.economy.recession = v; })} format={(v) => pct(v)} />
      <Slider label="Home price volatility" value={E.homeVol} min={0} max={0.15} step={0.01} onChange={(v) => upd((s) => { s.economy.homeVol = v; })} format={(v) => pct(v)} />
    </div>
  );
}

// ───────── compare ─────────
function Compare() {
  const st = useStore();
  const res = st.scenarioCmp;
  const ids = st.compareIds.length ? st.compareIds : st.scenarios.map((s) => s.id);
  const scs = st.scenarios.filter((s) => ids.includes(s.id)).slice(0, 6);
  const name = (id: string) => st.scenarios.find((s) => s.id === id)?.name ?? id;
  const med = (a: number[]) => (a.length ? quantile(a, 0.5) : NaN);
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="row">
        <span className="small">{scs.length} scenario(s): {scs.map((s) => s.name).join(' · ')}</span>
        <span className="spacer" />
        <button className="btn primary" disabled={st.running.scen} onClick={() => st.runScenarioCompare()}>{st.running.scen ? 'Running…' : 'Run comparison'}</button>
      </div>
      <div className="note">Select scenarios with the Compare checkboxes in the Scenarios drawer (default: all, max 6). Runs use the same seed (paired draws), up to 1,000 simulations each.</div>
      {scs.length >= 2 && <Diff scs={scs} />}
      {res && (
        <>
          <table className="t">
            <thead><tr><th>Scenario</th><th className="n">Joint</th><th className="n">Luke lifetime</th><th className="n">NW at 45</th><th className="n">NW at retirement</th><th className="n">+ pension</th><th className="n">Home by 38</th><th className="n">Median buy age</th><th className="n">Shortfall risk</th></tr></thead>
            <tbody>{res.map((r) => (
              <tr key={r.id}>
                <td>{name(r.id)}</td>
                <td className="n"><ProbPill p={r.summary.jointP} /></td>
                <td className="n">{fmt$(med(r.summary.dist.lifetimeLuke))}</td>
                <td className="n">{fmt$(med(r.summary.dist.nw45))}</td>
                <td className="n">{fmt$(med(r.summary.dist.nwRetire))}</td>
                <td className="n">{fmt$(med(r.summary.dist.nwTotal))}</td>
                <td className="n">{pct(r.summary.buyByAge.find((b) => b.age === 38)?.p)}</td>
                <td className="n">{med(r.summary.dist.buyAge) || '—'}</td>
                <td className="n">{pct(r.summary.shortfallP)}</td>
              </tr>
            ))}</tbody>
          </table>
          <FanChart bands={false} title="Median net worth" series={res.map((r, i) => ({ key: r.id, label: name(r.id).slice(0, 30), band: r.summary.series.netWorth, color: PALETTE[i % 5] }))} ages={res[0].summary.ages} years={res[0].summary.years} />
        </>
      )}
    </div>
  );
}

// Shallow list of differing inputs between scenarios (relative to the first one)
function Diff({ scs }: { scs: Scenario[] }) {
  const flat = (o: any, p = '', out: Record<string, string> = {}) => {
    for (const [k, v] of Object.entries(o)) {
      if (['id', 'name', 'notes', 'tracker', 'locks'].includes(k) && !p) continue;
      const key = p ? `${p}.${k}` : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) flat(v, key, out); else out[key] = JSON.stringify(v);
    }
    return out;
  };
  const fs = scs.map((s) => flat(s));
  const keys = Object.keys(fs[0]).filter((k) => fs.some((f) => f[k] !== fs[0][k]));
  if (!keys.length) return <div className="note">The selected scenarios have identical inputs.</div>;
  return (
    <div className="scroll" style={{ maxHeight: 240 }}>
      <table className="t">
        <thead><tr><th>Input that differs</th>{scs.map((s) => <th key={s.id}>{s.name.slice(0, 24)}</th>)}</tr></thead>
        <tbody>{keys.slice(0, 40).map((k) => <tr key={k}><td className="small muted">{k}</td>{fs.map((f, i) => <td key={i} className="small num">{(f[k] ?? '—').slice(0, 40)}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

// ───────── research ─────────
function Research() {
  const [cls, setCls] = useState<EvidenceClass | 'all'>('all');
  const [cal, setCal] = useState<Record<string, Record<Cat, number>> | null>(null);
  const rows = SOURCES.filter((s) => cls === 'all' || s.cls === cls);
  return (
    <div className="col" style={{ gap: 12 }}>
      <Section title="Evidence classification">
        <div className="row wrap" style={{ gap: 12 }}>
          {(Object.keys(EVIDENCE_LABEL) as EvidenceClass[]).map((c) => <span key={c} className="row small"><Ev cls={c} /> {EVIDENCE_LABEL[c]}</span>)}
        </div>
        <div className="note">Every important input carries one of these badges (hover for source details). Verified figures come from institutions or official third parties; statistical estimates are derived by this app from verified inputs; assumptions are labeled as such.</div>
      </Section>
      <Section title={`Sources (${SOURCES.length})`}>
        <Select value={cls} onChange={setCls} options={[{ value: 'all', label: 'All classes' }, ...(Object.keys(EVIDENCE_LABEL) as EvidenceClass[]).map((c) => ({ value: c, label: EVIDENCE_LABEL[c] }))]} />
        <div className="scroll" style={{ maxHeight: 420, marginTop: 8 }}>
          <table className="t">
            <thead><tr><th>Class</th><th>Source</th><th>Publisher</th><th>Year</th><th>Confidence</th><th>Limitations</th></tr></thead>
            <tbody>{rows.map((s) => (
              <tr key={s.id}>
                <td><Ev cls={s.cls} /></td>
                <td>{s.url ? <a href={s.url} target="_blank" rel="noreferrer">{s.title}</a> : s.title}</td>
                <td className="small">{s.publisher}</td>
                <td className="small num">{s.year ?? s.published ?? ''}</td>
                <td className="small">{s.confidence}</td>
                <td className="tiny muted" style={{ maxWidth: 320 }}>{s.limitations}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </Section>
      <Section title="Methodology summary">
        <div className="col small" style={{ gap: 8, lineHeight: 1.5 }}>
          <p><b>Admissions.</b> Index z = 0.6·z(LSAT) + 0.4·z(GPA) against each school's enrolled quartiles (σ = IQR/1.349). P(admit) = logistic(logit(p at medians) + 1.7·z), anchored so applicants at both medians are admitted at a school-specific rate consistent with the acceptance rate. Ranges vary the anchor (±0.6 logit) and slope (1.3–2.1). Tech Edge = P(SCU) × P(Tech Edge | SCU).</p>
          <p><b>Scholarships.</b> Expected award = max share of tuition × logistic(slope·(z − z₀)); actual awards entered in the tracker replace projections. Conditional scholarships are flagged.</p>
          <p><b>Recruiting.</b> Each employer category c has access probability logistic(a_c + b_c·s_c), where s_c combines class rank at the time the category recruits (BigLaw uses 1L grades) with pathway-specific activity effects. Intercepts a_c are solved per school so a neutral class reproduces the school's NALP/ABA employment distribution (validated within 2 points). Category draws are correlated (Gaussian copula, ρ = 0.35). Within a category, offers are drawn from employers weighted by hiring volume × exp(1.4·(strength + fit − selectivity)).</p>
          <p><b>Careers.</b> Annual semi-Markov transitions with tenure-dependent hazards, layoffs (higher in recessions and AI-exposed roles), bar passage, pensions (PEPRA formulas) and published pay scales.</p>
          <p><b>Household finance.</b> Annual steps in real 2026 dollars; 2026 federal (OBBBA) and California taxes, FICA and SDI; OBBBA student-loan limits and repayment plans; home purchase when down payment + reserves and the front-end ratio allow; stochastic equity, bond, inflation, home price and mortgage-rate paths with recession regimes.</p>
          <p><b>Monte Carlo.</b> Common random numbers: simulation i uses identical economic and life draws across scenarios, offers and housing markets, so differences reflect the decision, not noise.</p>
        </div>
      </Section>
      <Section title="Calibration check" open={false}>
        <button className="btn sm" onClick={() => setCal(Object.fromEntries(['scu', 'uclsf', 'ucd', 'usd'].map((id) => [id, validateCalibration(id, 8000)])))}>Run calibration check</button>
        {cal && (
          <table className="t" style={{ marginTop: 8 }}>
            <thead><tr><th>Category</th>{Object.keys(cal).map((k) => <th key={k} className="n">{k} (model − NALP)</th>)}</tr></thead>
            <tbody>{(Object.keys(cal.scu) as Cat[]).map((c) => <tr key={c}><td>{CAT_SHORT[c]}</td>{Object.values(cal).map((v, i) => <td key={i} className="n">{(v[c] * 100).toFixed(1)} pts</td>)}</tr>)}</tbody>
          </table>
        )}
      </Section>
    </div>
  );
}

// ───────── advanced ─────────
function Advanced() {
  const st = useStore();
  const sc = st.sc();
  const upd = st.update;
  return (
    <div className="col" style={{ gap: 12 }}>
      <Field label="Monte Carlo runs"><Seg value={String(sc.sim.n)} onChange={(v) => upd((s) => { s.sim.n = +v; })} options={['100', '1000', '2000', '5000', '10000'].map((v) => ({ value: v, label: (+v).toLocaleString() }))} /></Field>
      <Field label="Custom run count"><NumInput value={sc.sim.n} onChange={(v) => upd((s) => { s.sim.n = Math.round(v); })} min={50} max={20000} width={90} /></Field>
      <Field label="Random seed"><span className="row"><NumInput value={sc.sim.seed} onChange={(v) => upd((s) => { s.sim.seed = Math.round(v); })} width={110} /><button className="btn sm" onClick={() => upd((s) => { s.sim.seed = Math.floor(Math.random() * 1e8); })}>Randomize</button></span></Field>
      <Field label="Runs per housing market"><NumInput value={sc.sim.locN} onChange={(v) => upd((s) => { s.sim.locN = Math.round(v); })} min={50} max={5000} width={90} /></Field>
      <div className="note">Same seed + same inputs = identical results. Simulation runs in a {workerMode()}; ~2,000 runs take under a second on a typical laptop, 10,000 a few seconds.</div>
      <Field label="Soft-factor admissions adjustment (index units)"><NumInput value={sc.luke.softAdj} onChange={(v) => upd((s) => { s.luke.softAdj = v; })} step={0.05} min={-1} max={1} width={70} /></Field>
      <div className="note">Model parameters (recruiting slopes, activity effects, hazards, AI shifts) live in <code>src/engine/recruiting.ts</code> and <code>src/data/careers.ts</code>; datasets in <code>src/data/</code>. See METHODOLOGY.md and RESEARCH.md in the repository.</div>
      <ConfirmButton className="btn ghost" label="Clear saved data" confirmLabel="Click again to clear all scenarios" onConfirm={() => { try { localStorage.removeItem('career-planner-law-v1'); } catch { /* storage unavailable */ } location.reload(); }} />
    </div>
  );
}

export default Drawers;
