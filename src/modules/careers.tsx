import { useMemo, useState } from 'react';
import { useStore } from '../state/store';
import { Card, Ctl, Sel, Toggle, PageHead, ResetGroup, EvidenceBadge, NeedsRun, useRealLabel } from '../ui/components';
import { FanChart, StackedArea, SankeyChart, Histogram, useTheme, fmtPct, heatColor, textOn } from '../ui/charts';
import { money, pct } from '../engine/registry';
import { EVELYN_LANES, lukeLane, evelynLane } from '../engine/montecarlo';
import { EVELYN_PATHS } from '../data/evelyn';
import type { CareerNode } from '../data/careers';
import type { ManualStep } from '../engine/types';
import { FIRST_CAT_SHORT } from '../data/schools';
import { useIx, useBands, groupShares, LUKE_GROUPS, laneToGroup, lukeGroupColors, evelynColors } from './shared';

function NodeTable({ nodes, onPick, picked }: { nodes: CareerNode[]; onPick: (id: string) => void; picked: string | null }) {
  return (
    <div className="scroll"><table className="t">
      <thead><tr><th>Role</th><th className="r">Base, yr 1 → top</th><th className="r">Bonus</th><th className="r">Equity</th><th className="r">Hours</th><th className="r">Layoff/yr</th><th>Benefits</th><th>Data</th></tr></thead>
      <tbody>{nodes.map((n) => (
        <tr key={n.id} className={picked === n.id ? 'sel' : ''} onClick={() => onPick(n.id)} style={{ cursor: 'pointer' }}>
          <td>{n.label}</td><td className="r">{money(n.comp[0])} → {money(n.comp[n.comp.length - 1])}</td><td className="r">{pct(n.bonusPct)}</td><td className="r">{pct(n.equityPct)}</td><td className="r">{n.hours}</td><td className="r">{pct(n.layoff, 1)}</td>
          <td className="small">{[n.pslf && 'PSLF', n.pension !== 'none' && n.pension.toUpperCase(), !n.ssCovered && 'no SS'].filter(Boolean).join(' · ')}</td>
          <td><EvidenceBadge ev={n.evidence} conf={n.confidence} src={n.sources} /></td>
        </tr>))}</tbody>
    </table></div>
  );
}

function NodeDetail({ id }: { id: string }) {
  const ix = useIx();
  const n = ix.node.get(id);
  if (!n) return null;
  return (
    <Card title={n.label} sub={`${n.family} · ${n.market} pay market`}>
      <div className="kv">
        <span>Base pay by year in role (2026$)</span><span>{n.comp.map((c) => money(c)).join(' · ')}</span>
        <span>Growth after the scale</span><span>{pct(n.realGrowthAfter, 1)}/yr real</span>
        <span>Prestige · work-life · stability</span><span>{n.prestige} · {n.workLife} · {n.stability} (of 10)</span>
        {n.maxTenure != null && <><span>Typical maximum tenure</span><span>{n.maxTenure} yrs</span></>}
        {n.burnout > 0 && <><span>Burnout hazard (above 55 h)</span><span>{pct(n.burnout, 1)}/yr</span></>}
      </div>
      {n.notes && <p className="small" style={{ marginTop: 8 }}>{n.notes}</p>}
      {n.transitions.length > 0 && <><h4 style={{ marginTop: 10 }}>Exits (base annual hazard)</h4>
        <table className="t"><tbody>{n.transitions.map((tr) => <tr key={tr.to}><td>{ix.node.get(tr.to)?.label ?? tr.to}</td><td className="r">{pct(tr.hazard, 1)}</td><td className="small muted">{tr.minTenure ? `after ${tr.minTenure} yrs` : ''}{tr.startTenure ? ` · enters at yr ${tr.startTenure}` : ''}</td></tr>)}</tbody></table></>}
    </Card>
  );
}

function ManualPath({ who }: { who: 'luke' | 'evelyn' }) {
  const path = `${who}.manualPath`;
  const steps = useStore((s) => (who === 'luke' ? s.a.luke.manualPath : s.a.evelyn.manualPath)) as ManualStep[] | null;
  const set = useStore((s) => s.set);
  const ix = useIx();
  const db = useStore((s) => s.db);
  const nodes = who === 'luke' ? db.lukeNodes : db.evelynNodes;
  const on = steps != null;
  const startYear = who === 'luke' ? useStore.getState().a.luke.enrollYear + 3 : 2027;
  return (
    <Card title="Manual trajectory" sub="Fix the jobs and years yourself. Random job changes and layoffs are turned off; pay, taxes, markets and family events stay stochastic.">
      <div className="row" style={{ marginBottom: 8 }}>
        <button className={`btn sm ${on ? '' : 'primary'}`} onClick={() => set(path, on ? null : [{ year: startYear + (who === 'luke' ? 1 : 0), node: nodes[0].id }])}>{on ? 'Return to probabilistic' : 'Build a manual path'}</button>
      </div>
      {on && <>
        {steps!.map((st, i) => (
          <div className="row" key={i} style={{ marginBottom: 6 }}>
            <input className="inp" type="number" value={st.year} style={{ width: 76 }} onChange={(e) => set(path, steps!.map((x, j) => (j === i ? { ...x, year: parseInt(e.target.value) || x.year } : x)))} />
            <select className="inp" style={{ flex: 1, minWidth: 0 }} value={st.node} onChange={(e) => set(path, steps!.map((x, j) => (j === i ? { ...x, node: e.target.value } : x)))}>
              {nodes.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}
            </select>
            <button className="icon-btn" aria-label="remove step" onClick={() => set(path, steps!.filter((_, j) => j !== i))}>✕</button>
          </div>
        ))}
        <button className="btn sm" onClick={() => set(path, [...steps!, { year: (steps![steps!.length - 1]?.year ?? startYear) + 3, node: steps![steps!.length - 1]?.node ?? nodes[0].id }])}>+ Add step</button>
        <p className="tiny muted" style={{ marginTop: 6 }}>{who === 'luke' ? 'Steps before graduation are ignored; the first job still depends on the bar result.' : ''} {ix.node.size} roles available.</p>
      </>}
    </Card>
  );
}

export function LukeCareer() {
  const a = useStore((s) => s.a);
  const db = useStore((s) => s.db);
  const mc = useStore((s) => s.mc);
  const t = useTheme();
  const ix = useIx();
  const [picked, setPicked] = useState<string | null>('biglaw');
  const earn = useBands('lukeGross');
  const realLbl = useRealLabel();
  const groups = useMemo(() => (mc ? groupShares(mc).filter((g) => g.age <= a.luke.retireAge + 1) : []), [mc, a.luke.retireAge]);
  const reach = useMemo(() => {
    if (!mc) return null;
    const ever = (f: (x: any) => boolean) => mc.summaries.filter(f).length / mc.n;
    return { biglaw: ever((x) => x.everBiglaw), inhouse: ever((x) => x.everInhouse), gc: ever((x) => x.everGC), partner: ever((x) => x.everPartner), compliance: ever((x) => x.everCompliance), govt: ever((x) => x.everGovt), tech: ever((x) => x.everTech), layoff: ever((x) => x.layoffs > 0) };
  }, [mc]);
  const nodes = db.lukeNodes.filter((n) => n.family !== 'nojd');
  return (
    <>
      <PageHead title="Luke's career" right={<ResetGroup prefix={['luke.strategy', 'luke.biglawExitYear', 'luke.exitTarget', 'luke.firstJobOverride', 'career', 'luke.retireAge', 'luke.k401Pct']} />}>
        A graph of {nodes.length} legal and law-adjacent roles. Each year Luke may be promoted, move laterally, burn out, get laid off (more likely in recessions) or leave law, with odds shaped by his targets, the strategy below and the local job market.
      </PageHead>
      <div className="side">
        <div className="grid">
          <Card title="Strategy">
            <Sel path="luke.strategy" label="Career strategy" options={[
              { value: 'probabilistic', label: 'Follow opportunities (probabilistic)' }, { value: 'biglawExit', label: 'BigLaw, then planned exit' }, { value: 'stayBiglaw', label: 'Stay in firms, aim for partner' },
              { value: 'publicService', label: 'Public service (PSLF, pension)' }, { value: 'inhouseDirect', label: 'Go in-house / compliance early' }, { value: 'policy', label: 'Policy / government affairs' }]} />
            {a.luke.strategy === 'biglawExit' && <><Ctl path="luke.biglawExitYear" /><Sel path="luke.exitTarget" label="Exit to" options={nodes.filter((n) => n.family !== 'lawfirm').map((n) => ({ value: n.id, label: n.label }))} /></>}
            <Sel path="luke.firstJobOverride" label="Force the first job" options={[{ value: null as any, label: 'No — use the access model' }, ...nodes.map((n) => ({ value: n.id, label: n.label }))]} />
            <Ctl path="luke.retireAge" /><Ctl path="luke.k401Pct" />
          </Card>
          <ManualPath who="luke" />
          <Card title="Career dynamics">
            {['career.layoffMult', 'career.transitionMult', 'career.burnoutMult', 'career.equityMult', 'career.compSd', 'career.raiseSd', 'career.leaveLawHazard'].map((p) => <Ctl key={p} path={p} compact />)}
          </Card>
        </div>
        <NeedsRun>
          <div className="grid">
            <Card title="Role mix over time" sub="Share of simulations by type of role">
              <StackedArea data={groups} keys={LUKE_GROUPS} colors={lukeGroupColors(t)} />
            </Card>
            <Card title="Luke's annual earnings" sub={`Salary + bonus + equity · ${realLbl}`}><FanChart bands={earn.filter((b) => b.age <= a.luke.retireAge + 1)} showP99 /></Card>
            {reach && <Card title="Ever reaches…" sub="Share of lifetimes">
              <div className="grid g4">
                {([['BigLaw / large firm', reach.biglaw], ['In-house', reach.inhouse], ['Compliance', reach.compliance], ['Government', reach.govt], ['Tech-sector role', reach.tech], ['Partner', reach.partner], ['General counsel', reach.gc], ['A layoff', reach.layoff]] as [string, number][]).map(([l, v]) => <div key={l} className="stat"><div className="label">{l}</div><div className="value">{pct(v)}</div></div>)}
              </div>
            </Card>}
            {mc && <Card title="Weekly hours, first 10 working years" sub="Average per simulation"><Histogram values={mc.summaries.filter((s) => s.attended).map((s) => s.avgHours10)} fmt={(v) => `${Math.round(v)} h`} bins={20} /></Card>}
            <div className="grid g2">
              <Card title="Role explorer" sub="Click a role for details. Pay is 2026 dollars before location adjustment."><NodeTable nodes={nodes} onPick={setPicked} picked={picked} /></Card>
              {picked && <NodeDetail id={picked} />}
            </div>
            <p className="small muted">Node data draw on Milbank's 2026 associate scale, government pay schedules (SF, Santa Clara County, CA DOJ, OPM), BarkerGilmore, IAPP and Levels.fyi summaries. Several in-house and policy figures are research-informed estimates (low confidence). {ix.node.size} nodes in total, including Evelyn's.</p>
          </div>
        </NeedsRun>
      </div>
    </>
  );
}

export function EvelynCareer() {
  const a = useStore((s) => s.a);
  const db = useStore((s) => s.db);
  const mc = useStore((s) => s.mc);
  const t = useTheme();
  const [picked, setPicked] = useState<string | null>('eCityAnalyst');
  const earn = useBands('evelynGross');
  const realLbl = useRealLabel();
  const shares = useMemo(() => {
    if (!mc) return [];
    const ny = mc.years.length;
    return mc.years.map((year, i) => { const c = new Array(EVELYN_LANES.length).fill(0); for (let k = 0; k < mc.n; k++) c[mc.evLane[k * ny + i]]++; const row: any = { year, age: mc.ages[i] }; EVELYN_LANES.forEach((l, j) => (row[l] = c[j] / mc.n)); return row; }).filter((r) => r.age <= a.evelyn.retireAge + 2);
  }, [mc, a.evelyn.retireAge]);
  return (
    <>
      <PageHead title="Evelyn's career" right={<ResetGroup prefix="evelyn" />}>
        Evelyn's career runs on its own graph and its own random draws. She has a Penn Master of Environmental Studies and works as a sustainability analyst for the City of Sunnyvale (over $90K, CalPERS). It shares only the economy, location moves and family events with Luke's.
      </PageHead>
      <div className="side">
        <div className="grid">
          <Card title="Direction">
            <Sel path="evelyn.path" label="Career direction" options={Object.entries(EVELYN_PATHS).map(([k, v]) => ({ value: k, label: v.label }))} />
            {a.evelyn.path === 'phd' && <Ctl path="evelyn.phdStartYear" />}
            {a.evelyn.path === 'teaching' && <Ctl path="evelyn.teachStartYear" />}
            <Sel path="evelyn.startNode" label="Current role" options={db.evelynNodes.map((n) => ({ value: n.id, label: n.label }))} />
            <Ctl path="evelyn.startPay" /><Ctl path="evelyn.startTenure" />
            <Toggle path="evelyn.ssCovered" label="City job covered by Social Security" help="Some CalPERS cities don't participate in Social Security. Check your pay stub for OASDI." />
            <Ctl path="evelyn.k457Pct" /><Ctl path="evelyn.retireAge" />
          </Card>
          <Card title="Leave & part-time">
            <Ctl path="evelyn.leaveMonths" /><Ctl path="evelyn.leaveReplacement" />
            <Toggle path="evelyn.partTimeAfterKids" label="Part-time after first child" />
            {a.evelyn.partTimeAfterKids && <><Ctl path="evelyn.partTimeYears" /><Ctl path="evelyn.partTimeFraction" /></>}
          </Card>
          <ManualPath who="evelyn" />
        </div>
        <NeedsRun>
          <div className="grid">
            <Card title="Evelyn's role mix" sub="Share of simulations by field, by Luke's age (they're the same age)"><StackedArea data={shares} keys={[...EVELYN_LANES]} colors={evelynColors(t)} /></Card>
            <Card title="Evelyn's annual earnings" sub={realLbl}><FanChart bands={earn.filter((b) => b.age <= a.evelyn.retireAge + 1)} /></Card>
            <div className="grid g2">
              <Card title="Role explorer"><NodeTable nodes={db.evelynNodes} onPick={setPicked} picked={picked} /></Card>
              {picked && <NodeDetail id={picked} />}
            </div>
          </div>
        </NeedsRun>
      </div>
    </>
  );
}

export function Flows() {
  const mc = useStore((s) => s.mc);
  const ix = useIx();
  const t = useTheme();
  const data = useMemo(() => {
    if (!mc) return null;
    const S = mc.summaries.filter((s) => s.attended);
    const cats = Array.from(new Set(S.map((s) => s.firstCat)));
    const g = (id: string) => laneToGroup[lukeLane(ix, id)];
    const nodes: { name: string; col: number }[] = [];
    const idx = new Map<string, number>();
    const nodeOf = (col: number, name: string) => { const k = `${col}|${name}`; if (!idx.has(k)) { idx.set(k, nodes.length); nodes.push({ name, col }); } return idx.get(k)!; };
    const links = new Map<string, number>();
    const add = (a: number, b: number) => links.set(`${a}|${b}`, (links.get(`${a}|${b}`) ?? 0) + 1);
    const order = cats.sort((x, y) => S.filter((s) => s.firstCat === y).length - S.filter((s) => s.firstCat === x).length);
    order.forEach((c) => nodeOf(0, FIRST_CAT_SHORT[c as keyof typeof FIRST_CAT_SHORT] ?? c));
    LUKE_GROUPS.forEach((gname) => nodeOf(1, `${gname} `));
    LUKE_GROUPS.forEach((gname) => nodeOf(2, `${gname}  `));
    for (const s of S) {
      const a0 = nodeOf(0, FIRST_CAT_SHORT[s.firstCat as keyof typeof FIRST_CAT_SHORT] ?? s.firstCat);
      const b = nodeOf(1, `${LUKE_GROUPS[g(s.node5)]} `), c = nodeOf(2, `${LUKE_GROUPS[g(s.node10)]}  `);
      add(a0, b); add(b, c);
    }
    const used = new Set<number>(); for (const k of links.keys()) k.split('|').forEach((x) => used.add(+x));
    const remap = new Map<number, number>(); const outNodes: typeof nodes = [];
    nodes.forEach((n, i) => { if (used.has(i)) { remap.set(i, outNodes.length); outNodes.push(n); } });
    const outLinks = [...links.entries()].map(([k, v]) => { const [a0, b] = k.split('|').map(Number); return { source: remap.get(a0)!, target: remap.get(b)!, value: v }; });
    // transition matrix age 30 → 40
    const ny = mc.years.length;
    const i30 = mc.ages.indexOf(30), i40 = mc.ages.indexOf(40);
    const M = LUKE_GROUPS.map(() => new Array(LUKE_GROUPS.length).fill(0));
    if (i30 >= 0 && i40 >= 0) for (let k = 0; k < mc.n; k++) M[laneToGroup[mc.lukeLane[k * ny + i30]]][laneToGroup[mc.lukeLane[k * ny + i40]]]++;
    const evM = EVELYN_LANES.map(() => new Array(EVELYN_LANES.length).fill(0));
    const e0 = 0, e40 = i40;
    if (e40 >= 0) for (let k = 0; k < mc.n; k++) evM[mc.evLane[k * ny + e0]][mc.evLane[k * ny + e40]]++;
    return { nodes: outNodes, links: outLinks, M, evM, n: S.length };
  }, [mc, ix]);
  const colsL = lukeGroupColors(t);
  return (
    <>
      <PageHead title="Career flows">How first jobs branch into later careers. The left column is the first-job category (ABA buckets), the middle is Luke's role type 5 years into work, and the right is 10 years in.</PageHead>
      <NeedsRun>
        {data && <div className="grid">
          <Card title="First job → year 5 → year 10" sub={`${data.n.toLocaleString()} simulated careers (law school attended)`}>
            <SankeyChart nodes={data.nodes} links={data.links} colors={data.nodes.map((n) => n.col === 0 ? t.ink3 : colsL[LUKE_GROUPS.indexOf(n.name.trim())] ?? t.c1)} />
          </Card>
          <div className="grid g2">
            <Card title="Luke: role at 30 → role at 40" sub="Row = role type at 30; cell = share of that row at 40">
              <Matrix labels={LUKE_GROUPS} M={data.M} />
            </Card>
            <Card title="Evelyn: field in 2027 → field at 40" sub="Starting field (row) to field at 40">
              <Matrix labels={[...EVELYN_LANES]} M={data.evM} />
            </Card>
          </div>
        </div>}
      </NeedsRun>
    </>
  );
}

function Matrix({ labels, M }: { labels: string[]; M: number[][] }) {
  const t = useTheme();
  const rows = M.map((r, i) => ({ i, tot: r.reduce((a, b) => a + b, 0), r })).filter((x) => x.tot > 0);
  const cols = labels.map((_, j) => j).filter((j) => M.some((r) => r[j] > 0));
  return (
    <div className="scroll-x"><div className="heat" style={{ gridTemplateColumns: `150px repeat(${cols.length}, minmax(40px, 1fr))` }}>
      <div />{cols.map((j) => <div key={j} className="hdr" title={labels[j]}>{labels[j].split(' ')[0]}</div>)}
      {rows.map(({ i, tot, r }) => [
        <div key={`h${i}`} className="rowh" title={labels[i]}>{labels[i]}</div>,
        ...cols.map((j) => { const v = r[j] / tot; return <div key={`${i}-${j}`} className="cell" title={`${labels[i]} → ${labels[j]}: ${pct(v)}`} style={{ background: heatColor(t, v, 1), color: textOn(t, v, 1) }}>{v >= 0.005 ? Math.round(v * 100) : ''}</div>; }),
      ])}
    </div><p className="tiny muted">Values in % of the row. Rows with no simulations omitted.</p></div>
  );
}
void evelynLane;
