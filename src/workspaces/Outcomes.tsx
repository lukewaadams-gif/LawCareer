import { useMemo, useState } from 'react';
import { NODE, NODES } from '../data/careers';
import { EMPLOYER_BY_ID } from '../data/employers';
import { LOC_BY_ID } from '../data/locations';
import { CAT_SHORT, type Cat } from '../data/schools';
import { quantile } from '../engine/rng';
import type { MCSummary, Milestone } from '../engine/types';
import { useStore } from '../state/store';
import { C, Distribution, FanChart, GroupBars, HBars, Lines, PALETTE } from '../ui/charts';
import { Check, Ev, Field, NumInput, Panel, ProbPill, Section, Seg, Select, Stat, downloadCSV, fmt$, pct, useMoney, useSort } from '../ui/components';

const med = (a: number[] | undefined) => (a && a.length ? quantile(a, 0.5) : NaN);
const q = (a: number[] | undefined, p: number) => (a && a.length ? quantile(a, p) : NaN);

const MS_UNIT: Record<Milestone['kind'], string> = {
  gradYear: 'year', marriage: 'by age', child1: 'by age', kids: 'children', home: 'by age', comp: '$ / yr', hoursKids: 'hrs/wk max', hhHoursKids: 'hrs/wk max',
  hoursLate: 'hrs/wk max', nw: '$ real', noInherit: '—',
};

export function Outcomes() {
  const st = useStore();
  const sc = st.sc();
  const m = st.main;
  const money = useMoney();
  const upd = st.update;

  if (!m) return (
    <div>
      <Head />
      <div className="empty" style={{ padding: 40 }}>{st.running.main ? `Running ${sc.sim.n.toLocaleString()} simulations…` : 'No results yet.'} <button className="btn primary" onClick={() => st.run()}>Run simulation</button></div>
    </div>
  );

  const s = m.series;
  const tf = (v: number, y: number) => money(v, y);
  const home38 = m.buyByAge.find((b) => b.age === 38)?.p ?? 0;
  const lukeLabel = sc.offers.primary ? `Conditioned on ${EMPLOYER_BY_ID[sc.offers.primary].name}` : sc.career.mode === 'manual' ? 'Manual career path' : 'Modeled first-job distribution';

  return (
    <div>
      <Head />
      <div className="row small muted" style={{ marginBottom: 10 }}>
        <span>{m.n.toLocaleString()} simulations · seed {m.seed} · {lukeLabel} · {st.real ? 'real 2026 dollars' : 'nominal dollars (mean inflation)'}</span>
      </div>
      <div className="stats" style={{ marginBottom: 12 }}>
        <Stat label="Joint objective probability" value={pct(m.jointP)} sub={sc.milestones.filter((x) => x.enabled && x.joint).map((x) => x.label.split(/[ ,(]/)[0]).join(' + ')} color={C.house} />
        <Stat label="Median net worth at retirement" value={fmt$(money(med(m.dist.nwRetire), sc.luke.birthYear + sc.luke.retireAge))} sub={`10–90%: ${fmt$(q(m.dist.nwRetire, 0.1))} – ${fmt$(q(m.dist.nwRetire, 0.9))} (real)`} />
        <Stat label="+ pension value" value={fmt$(med(m.dist.nwTotal))} sub="median, real" />
        <Stat label={`Home in ${LOC_BY_ID[sc.household.homeLoc]?.name} by 38`} value={pct(home38)} sub={`median purchase age ${Number.isFinite(med(m.dist.buyAge)) ? med(m.dist.buyAge) : '—'}`} />
        <Stat label="Luke lifetime earnings" value={fmt$(med(m.dist.lifetimeLuke))} sub="median, real, gross" color={C.luke} />
        <Stat label="Evelyn lifetime earnings" value={fmt$(med(m.dist.lifetimeEv))} sub="median, real, gross" color={C.evelyn} />
        <Stat label="Financial independence age" value={Number.isFinite(med(m.dist.fiAge)) ? String(med(m.dist.fiAge)) : '—'} sub={`${pct(m.dist.fiAge.length / m.n)} reach FI before retirement`} />
        <Stat label="Cash-shortfall risk" value={pct(m.shortfallP)} sub="share of runs with ≥1 deficit year" color={m.shortfallP > 0.2 ? 'var(--bad)' : undefined} />
      </div>

      <div className="grid g2">
        <Panel title="Individual compensation"><FanChart series={[{ key: 'l', label: 'Luke', band: s.lukeComp, color: C.luke }, { key: 'e', label: 'Evelyn', band: s.evComp, color: C.evelyn }]} ages={m.ages} years={m.years} transform={tf} /></Panel>
        <Panel title="Household net worth" sub="Excludes pension present value"><FanChart series={[{ key: 'nw', label: 'Net worth', band: s.netWorth, color: C.house }]} ages={m.ages} years={m.years} transform={tf} threshold={{ v: money(sc.milestones.find((x) => x.kind === 'nw')?.target ?? 1e7, 2066), label: 'Retirement target' }} /></Panel>
      </div>

      {st.level !== 'explore' && (
        <>
          <div style={{ height: 12 }} />
          <div className="grid g2">
            <Panel title="Household income"><FanChart series={[{ key: 'g', label: 'Gross', band: s.gross, color: C.house }, { key: 'a', label: 'After tax', band: s.afterTax, color: PALETTE[1] }]} ages={m.ages} years={m.years} transform={tf} /></Panel>
            <Panel title="Balance sheet components" sub="Medians by component (do not sum to median net worth)">
              <FanChart bands={false} series={[{ key: 'liq', label: 'Taxable + cash', band: s.taxable, color: PALETTE[0] }, { key: 'ret', label: 'Retirement', band: s.retirement, color: PALETTE[3] }, { key: 'hv', label: 'Home value', band: s.homeValue, color: PALETTE[1] }, { key: 'mb', label: 'Mortgage', band: s.mortgageBal, color: PALETTE[4] }]} ages={m.ages} years={m.years} transform={tf} />
            </Panel>
            <Panel title="Student loans" sub={`Repayment plan: ${sc.luke.repay.toUpperCase()}`}><FanChart series={[{ key: 'lb', label: 'Loan balance', band: s.loanBal, color: C.coral }]} ages={m.ages} years={m.years} transform={tf} xTo={50} /></Panel>
            <Panel title="Weekly working hours" sub="Hours fall during parental leave and Evelyn's part-time years">
              <FanChart money={false} fmt={(v) => `${Math.round(v)} h`} series={[{ key: 'lh', label: 'Luke', band: s.lukeHours, color: C.luke }, { key: 'eh', label: 'Evelyn', band: s.evHours, color: C.evelyn }]} ages={m.ages} years={m.years} />
            </Panel>
            <Panel title="Annual spending" sub="Median household outlays by category">
              <FanChart bands={false} series={[{ key: 'sp', label: 'Living', band: s.spend, color: PALETTE[0] }, { key: 'ho', label: 'Housing', band: s.housing, color: PALETTE[1] }, { key: 'cc', label: 'Childcare', band: s.childcare, color: PALETTE[2] }, { key: 'tx', label: 'Taxes', band: s.tax, color: PALETTE[4] }, { key: 'lp', label: 'Loan payments', band: s.loanPay, color: PALETTE[3] }]} ages={m.ages} years={m.years} transform={tf} />
            </Panel>
            <Panel title="Luke's career position by age" sub="Share of simulations in each role family"><CareerShare m={m} /></Panel>
          </div>
        </>
      )}

      <div style={{ height: 12 }} />
      <Milestones m={m} />

      {st.level !== 'explore' && (
        <>
          <div style={{ height: 12 }} />
          <div className="grid g3">
            <Panel title="Net worth at retirement" sub="Real 2026 $, excl. pension"><Distribution sorted={m.dist.nwRetire} threshold={sc.milestones.find((x) => x.kind === 'nw')?.target} label="Net worth" /></Panel>
            <Panel title="Home purchase age" sub={`${pct(m.dist.buyAge.length / m.n)} of runs buy before retirement`}>
              <Lines data={m.buyByAge.filter((b) => b.age <= 55) as any} x="age" lines={[{ key: 'p', label: 'P(owned by age)', color: C.house }]} refX={38} height={200} />
            </Panel>
            <Panel title="First job (simulated)" sub="Category of Luke's first post-JD role">
              <HBars data={Object.entries(m.firstCat).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => ({ label: CAT_SHORT[k as Cat] ?? (k === 'nolaw' ? 'No law school' : k), v, color: k === 'unemployed' ? C.coral : C.luke }))} />
            </Panel>
          </div>
        </>
      )}

      <div style={{ height: 12 }} />
      <Housing />
      <div style={{ height: 12 }} />
      <OfferComparison />
      <div style={{ height: 12 }} />
      <CareerPath />
      {st.level !== 'explore' && <><div style={{ height: 12 }} /><Inspector m={m} /></>}
    </div>
  );
}

function Head() {
  return (
    <div className="wshead">
      <div><h4>Workspace 04</h4><h1>Outcomes</h1></div>
      <span className="q">What career and household outcomes are likely if I follow this path?</span>
    </div>
  );
}

const FAMILY_OF = (id: string) => {
  const n = NODE[id];
  if (!n) return 'Other';
  if (id.startsWith('biglaw') || id === 'counsel' || id === 'partner') return 'BigLaw';
  if (n.family === 'firm') return 'Other firm';
  if (n.family === 'inhouse') return 'In-house';
  if (n.family === 'gov') return 'Government';
  if (n.family === 'policy') return 'Policy / JD-adv.';
  if (n.family === 'pi') return 'Public interest';
  if (n.family === 'nolaw') return 'Non-law career';
  return 'Searching / other';
};

function CareerShare({ m }: { m: MCSummary }) {
  const fams = ['BigLaw', 'Other firm', 'In-house', 'Government', 'Policy / JD-adv.', 'Public interest', 'Non-law career', 'Searching / other'];
  const data = m.nodeShareByAge.map(({ age, shares }) => {
    const row: Record<string, any> = { label: String(age) };
    for (const f of fams) row[f] = 0;
    for (const [id, v] of Object.entries(shares)) row[FAMILY_OF(id)] += v;
    return row;
  });
  const used = fams.filter((f) => data.some((d) => d[f] > 0.005));
  const colors = [...PALETTE, '#7586a3', '#5b6b85', '#3f4c63'];
  return <GroupBars data={data} keys={used.map((f, i) => ({ key: f, label: f, color: colors[i] }))} stacked fmt={(v) => pct(v)} />;
}

function Milestones({ m }: { m: MCSummary }) {
  const st = useStore();
  const sc = st.sc();
  const upd = st.update;
  const set = (i: number, f: (x: Milestone) => void) => upd((s) => f(s.milestones[i]));
  return (
    <Panel title="Milestones & objectives" sub="Probability each milestone is met; the joint probability counts runs meeting every milestone marked Joint"
      right={<span className="row"><span className="small muted">Joint</span><span className="pill good" style={{ fontSize: 14 }}>{pct(m.jointP)}</span></span>}>
      <table className="t">
        <thead><tr><th>On</th><th>Milestone</th><th className="n">Target</th><th>Unit</th><th className="n">Age</th><th className="n">Probability</th><th style={{ width: 160 }} /><th>Joint</th></tr></thead>
        <tbody>{sc.milestones.map((ms, i) => {
          const p = m.milestoneP[ms.id] ?? 0;
          return (
            <tr key={ms.id} style={{ opacity: ms.enabled ? 1 : 0.45 }}>
              <td><input type="checkbox" checked={ms.enabled} onChange={(e) => set(i, (x) => { x.enabled = e.target.checked; if (!x.enabled) x.joint = false; })} /></td>
              <td>{ms.label}</td>
              <td className="n">{ms.kind === 'noInherit' ? '—' : <NumInput value={ms.target} onChange={(v) => set(i, (x) => { x.target = v; })} width={ms.kind === 'nw' || ms.kind === 'comp' ? 100 : 60} step={ms.kind === 'nw' ? 500000 : ms.kind === 'comp' ? 10000 : 1} />}</td>
              <td className="small muted">{MS_UNIT[ms.kind]}</td>
              <td className="n">{ms.age != null ? <NumInput value={ms.age} onChange={(v) => set(i, (x) => { x.age = Math.round(v); })} width={50} /> : ''}</td>
              <td className="n">{ms.enabled ? <ProbPill p={p} /> : '—'}</td>
              <td><div className="bar"><i style={{ width: `${p * 100}%`, background: ms.joint ? C.house : C.luke }} /></div></td>
              <td><input type="checkbox" checked={ms.joint} disabled={!ms.enabled} onChange={(e) => set(i, (x) => { x.joint = e.target.checked; })} /></td>
            </tr>
          );
        })}</tbody>
      </table>
      <div className="note" style={{ marginTop: 6 }}>Edits re-run the simulation. "Two children, financially supported" requires both children by the planned ages with no cash-shortfall years while they are under 18. Inheritance dependence = the joint objective is met without any inheritance.</div>
    </Panel>
  );
}

function Housing() {
  const st = useStore();
  const sc = st.sc();
  const H = sc.household;
  const locs = st.locs;
  const loc = LOC_BY_ID[H.homeLoc];
  const rows = locs ?? [];
  const { sorted, th } = useSort(rows, { key: 'p38', dir: -1 }, {
    name: (r) => LOC_BY_ID[r.loc].name, price: (r) => r.price, p35: (r) => r.pBy[35], p38: (r) => r.pBy[38], p40: (r) => r.pBy[40], p45: (r) => r.pBy[45], req: (r) => r.reqIncome, joint: (r) => r.pJoint, commute: (r) => r.commute,
  });
  return (
    <Panel title="Housing: where can we buy?" sub={`Home market: ${loc?.name} · detached 3–4 bd, 1,800–2,500 sq ft · purchase rule: ≥${H.downPct * 100}% down, housing ≤ ${H.maxFront * 100}% of gross, ${H.reserveMonths}-month reserve`}
      right={<button className="btn primary" onClick={() => st.runLocations()} disabled={st.running.locs}>{st.running.locs ? 'Running…' : locs ? 'Re-run all markets' : 'Compare all markets'}</button>}>
      {!locs ? <div className="empty">Runs {Math.min(sc.sim.locN, sc.sim.n)} paired simulations for each of 13 markets (same random draws, only the market changes).</div> : (
        <div className="scroll">
          <table className="t">
            <thead><tr>{th('name', 'Market')}{th('price', 'Typical price', 'n')}<th className="n">Down payment</th><th className="n">Monthly (PITI+maint.)</th>{th('req', 'Income required', 'n')}{th('p35', <span title={`Earliest purchase age is set to ${H.purchaseAgeMin} (Household drawer)`}>By 35</span>, 'n')}{th('p38', 'By 38', 'n')}{th('p40', 'By 40', 'n')}{th('p45', 'By 45', 'n')}<th className="n">Median age</th><th className="n">Secure after</th>{th('joint', 'Joint obj.', 'n')}{th('commute', 'Commute', 'n')}<th /></tr></thead>
            <tbody>{sorted.map((r) => {
              const L = LOC_BY_ID[r.loc];
              return (
                <tr key={r.loc} className={r.loc === H.homeLoc ? 'sel' : ''}>
                  <td>{L.name}{r.flagged && <span className="warnc small" title="Conflicts with Bay-Area-anchored strategy"> ⚑</span>}{L.group === 'additional' && <span className="tiny muted"> · additional</span>}</td>
                  <td className="n">{fmt$(r.price)} <Ev cls={L.source === 'zillow-user-2026-12' ? 'user' : 'illustrative'} src={L.source} /></td>
                  <td className="n">{fmt$(r.down)}</td>
                  <td className="n">{fmt$(r.monthly)}</td>
                  <td className="n">{fmt$(r.reqIncome)}</td>
                  {[35, 38, 40, 45].map((a) => <td key={a} className="n"><ProbPill p={r.pBy[a]} /></td>)}
                  <td className="n">{r.medianAge ?? '—'}</td>
                  <td className="n">{pct(r.pSecure)}</td>
                  <td className="n">{pct(r.pJoint)}</td>
                  <td className="n">{r.commute >= 300 ? '—' : `${r.commute} min`}</td>
                  <td>{r.loc !== H.homeLoc && <button className="btn sm" onClick={() => st.update((s) => { s.household.homeLoc = r.loc; s.household.muni = ''; s.household.priceOverride = null; })}>Use</button>}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      )}
      <div className="note" style={{ marginTop: 6 }}>Pacifica and San Francisco prices are anchored to your December 2026 Zillow screenshots; other markets are labeled estimates. Purchase timing uses the scenario's family down-payment assistance (${(H.downAssist / 1000).toFixed(0)}k) and market mortgage rates. Edit details in the Household drawer.</div>
    </Panel>
  );
}

function OfferComparison() {
  const st = useStore();
  const sc = st.sc();
  const cmp = st.offerCmp;
  return (
    <Panel title="Offer comparison" sub="Each selected offer simulated as Luke's first job against the no-law-school counterfactual (paired random draws)"
      right={<button className="btn primary" disabled={!sc.offers.selected.length || st.running.offers} onClick={() => st.runOffers()}>{st.running.offers ? 'Running…' : 'Compare offers'}</button>}>
      {!sc.offers.selected.length ? <div className="empty">Select offers in Workspace 03 (generated or hypothetical) to compare them here. <button className="btn sm" onClick={() => st.setWs(3)}>Go to Job Offers</button></div>
        : !cmp ? <div className="empty">{sc.offers.selected.length} offer(s) selected. Press <b>Compare offers</b>.</div> : (
          <>
            <table className="t">
              <thead><tr><th>Path</th><th className="n">Luke lifetime</th><th className="n">Comp at 35</th><th className="n">Comp at 45</th><th className="n">NW at 45</th><th className="n">NW at retirement</th><th className="n">+ pension</th><th className="n">Home by 38</th><th className="n">Hours ≤ 50 w/ kids</th><th className="n">Joint</th></tr></thead>
              <tbody>{cmp.map((o) => {
                const x = o.summary;
                const at = (age: number) => { const i = x.ages.indexOf(age); return i >= 0 ? x.series.lukeComp.p50[i] : NaN; };
                return (
                  <tr key={o.id}>
                    <td>{o.label}</td>
                    <td className="n">{fmt$(med(x.dist.lifetimeLuke))}</td>
                    <td className="n">{fmt$(at(35))}</td>
                    <td className="n">{fmt$(at(45))}</td>
                    <td className="n">{fmt$(med(x.dist.nw45))}</td>
                    <td className="n">{fmt$(med(x.dist.nwRetire))}</td>
                    <td className="n">{fmt$(med(x.dist.nwTotal))}</td>
                    <td className="n">{pct(x.buyByAge.find((b) => b.age === 38)?.p)}</td>
                    <td className="n">{pct(x.milestoneP.hoursKids)}</td>
                    <td className="n"><ProbPill p={x.jointP} /></td>
                  </tr>
                );
              })}</tbody>
            </table>
            {st.level !== 'explore' && (
              <div style={{ marginTop: 10 }}>
                <FanChart bands={false} title="Median household net worth by path" series={cmp.map((o, i) => ({ key: o.id, label: o.label.split(/[,(—]/)[0], band: o.summary.series.netWorth, color: o.id === 'nolaw' ? '#7586a3' : PALETTE[i % 5] }))} ages={cmp[0].summary.ages} years={cmp[0].summary.years} />
              </div>
            )}
            <div className="note" style={{ marginTop: 6 }}>Medians in real 2026 dollars, {cmp[0].summary.n.toLocaleString()} runs each. Later transitions (e.g. BigLaw → in-house) remain probabilistic after the first job. Firms on the same lockstep scale produce the same financial projection — differences between them are practice area, culture and exit options, not modeled pay.</div>
          </>
        )}
    </Panel>
  );
}

function CareerPath() {
  const st = useStore();
  const sc = st.sc();
  const upd = st.update;
  const lukeNodes = NODES.filter((n) => n.person === 'luke');
  const opts = lukeNodes.map((n) => ({ value: n.id, label: n.label }));
  const cp = sc.career;
  return (
    <Panel title="Career path" sub="Probabilistic progression (default) or a manually defined path">
      <Seg value={cp.mode} onChange={(v) => upd((s) => {
        s.career.mode = v;
        if (v === 'manual' && !s.career.manual.length) s.career.manual = [{ fromAge: 29, node: 'biglaw' }, { fromAge: 33, node: 'inhouse' }];
      })} options={[{ value: 'probabilistic', label: 'Probabilistic' }, { value: 'manual', label: 'Manual path' }]} />
      <div style={{ height: 10 }} />
      {cp.mode === 'probabilistic' ? (
        <div className="row wrap" style={{ gap: 16 }}>
          <Field label="Lock first job for at least"><NumInput value={cp.stayYears} onChange={(v) => upd((s) => { s.career.stayYears = Math.round(v); })} min={0} max={20} width={50} suffix="years" /></Field>
          <Field label="Then move to"><Select value={cp.exitTo ?? ''} onChange={(v) => upd((s) => { s.career.exitTo = v || null; })} options={[{ value: '', label: '— modeled transitions —' }, ...opts]} width={220} /></Field>
          {cp.exitTo && <Field label="After"><NumInput value={cp.exitAfter} onChange={(v) => upd((s) => { s.career.exitAfter = Math.round(v); })} min={1} max={25} width={50} suffix="years" /></Field>}
          <div className="note" style={{ flexBasis: '100%' }}>Transitions use annual hazard rates by role and tenure (e.g. BigLaw → in-house ≈ 13%/yr after year 2; partnership is rare and late). Layoffs rise in recessions and in exposed roles under the selected AI scenario.</div>
        </div>
      ) : (
        <>
          <table className="t">
            <thead><tr><th className="n">From age</th><th>Role</th><th className="n">Comp override</th><th className="n">Hours override</th><th /></tr></thead>
            <tbody>{cp.manual.map((step, i) => (
              <tr key={i}>
                <td className="n"><NumInput value={step.fromAge} onChange={(v) => upd((s) => { s.career.manual[i].fromAge = Math.round(v); s.career.manual.sort((a, b) => a.fromAge - b.fromAge); })} width={50} /></td>
                <td><Select value={step.node} onChange={(v) => upd((s) => { s.career.manual[i].node = v; })} options={opts} width={240} /></td>
                <td className="n"><NumInput value={step.comp ?? 0} onChange={(v) => upd((s) => { s.career.manual[i].comp = v > 0 ? v : null; })} width={90} step={5000} /></td>
                <td className="n"><NumInput value={step.hours ?? 0} onChange={(v) => upd((s) => { s.career.manual[i].hours = v > 0 ? v : null; })} width={50} /></td>
                <td><button className="btn sm ghost" onClick={() => upd((s) => { s.career.manual.splice(i, 1); })}>✕</button></td>
              </tr>
            ))}</tbody>
          </table>
          <button className="btn sm" style={{ marginTop: 6 }} onClick={() => upd((s) => { const last = s.career.manual[s.career.manual.length - 1]; s.career.manual.push({ fromAge: (last?.fromAge ?? 29) + 4, node: 'inhouse_sr' }); })}>+ Add step</button>
          <div className="note" style={{ marginTop: 6 }}>Overrides of 0 use the role's modeled scale (real 2026 $). Manual paths bypass the recruiting model; consistency flags warn when the first role is unlikely.</div>
        </>
      )}
    </Panel>
  );
}

function Inspector({ m }: { m: MCSummary }) {
  const st = useStore();
  const money = useMoney();
  const [i, setI] = useState(0);
  const samples = m.samples.filter((x) => x.years.length);
  const r = samples[Math.min(i, samples.length - 1)];
  const sortedIdx = useMemo(() => samples.map((x, k) => [x.nwRetire, k] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]), [m]);
  if (!r) return null;
  const pickPct = (p: number) => setI(sortedIdx[Math.min(sortedIdx.length - 1, Math.floor(p * sortedIdx.length))]);
  return (
    <Section title={<>Trajectory inspector <span className="tiny muted">— individual simulated lives ({samples.length} kept)</span></>} open={st.level === 'configure'}>
      <div className="row wrap" style={{ marginBottom: 8 }}>
        <button className="btn sm" onClick={() => setI((i - 1 + samples.length) % samples.length)}>‹ Prev</button>
        <span className="small num">Run {i + 1} / {samples.length}</span>
        <button className="btn sm" onClick={() => setI((i + 1) % samples.length)}>Next ›</button>
        <span className="tiny muted">Jump to:</span>
        {[0.1, 0.5, 0.9].map((p) => <button key={p} className="chip" onClick={() => pickPct(p)}>P{p * 100} net worth</button>)}
        <span className="spacer" />
        <button className="btn sm ghost" onClick={() => downloadCSV(`trajectory-${i + 1}.csv`, r.years as any)}>CSV</button>
      </div>
      <div className="row wrap small" style={{ gap: 14, marginBottom: 8 }}>
        <span>First job: <b>{r.firstEmployer ? EMPLOYER_BY_ID[r.firstEmployer]?.name : NODE[r.firstNode]?.label}</b></span>
        <span>Graduation rank: top {r.rankFinal.toFixed(0)}%</span>
        <span>Bar first attempt: {r.barPassedFirst ? 'passed' : 'failed'}</span>
        <span>Home purchase: {r.buyAge ?? 'never'}</span>
        <span>FI age: {r.fiAge ?? '—'}</span>
        <span>Joint objective: {r.joint ? '✓' : '✗'}</span>
      </div>
      <div className="scroll" style={{ maxHeight: 360 }}>
        <table className="t">
          <thead><tr><th className="n">Year</th><th className="n">Age</th><th>Luke</th><th className="n">Comp</th><th>Evelyn</th><th className="n">Comp</th><th className="n">After tax</th><th className="n">Housing</th><th className="n">Loans</th><th className="n">Net worth</th><th className="n">Kids</th><th /></tr></thead>
          <tbody>{r.years.map((y) => (
            <tr key={y.year}>
              <td className="n">{y.year}</td><td className="n">{y.age}</td>
              <td className="small">{NODE[y.lukeNode]?.label ?? y.lukeNode}</td><td className="n">{fmt$(money(y.lukeComp, y.year))}</td>
              <td className="small">{NODE[y.evNode]?.label ?? y.evNode}</td><td className="n">{fmt$(money(y.evComp, y.year))}</td>
              <td className="n">{fmt$(money(y.afterTax, y.year))}</td><td className="n">{fmt$(money(y.housing, y.year))}</td><td className="n">{fmt$(money(y.loanBal, y.year))}</td>
              <td className="n">{fmt$(money(y.netWorth, y.year))}</td><td className="n">{y.kids}</td>
              <td className="tiny">{y.recession ? <span className="warnc">recession</span> : ''}{y.shortfall > 0 ? <span className="badc"> shortfall</span> : ''}{y.owner ? ' · owner' : ''}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </Section>
  );
}

export default Outcomes;
