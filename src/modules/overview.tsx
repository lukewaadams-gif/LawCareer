import { useMemo } from 'react';
import { useStore } from '../state/store';
import { Card, Stat, PageHead, NeedsRun, useRealLabel } from '../ui/components';
import { FanChart, StackedArea, useTheme, fmtPct } from '../ui/charts';
import { money, pct } from '../engine/registry';
import { dist } from '../engine/montecarlo';
import { milestoneProb } from '../engine/analysis';
import { useBands, groupShares, LUKE_GROUPS, lukeGroupColors, share } from './shared';

export function Overview() {
  return <NeedsRun><OverviewInner /></NeedsRun>;
}

function OverviewInner() {
  const mc = useStore((s) => s.mc)!;
  const noLaw = useStore((s) => s.mcNoLaw);
  const a = useStore((s) => s.a);
  const ms = useStore((s) => s.milestones);
  const t = useTheme();
  const realLbl = useRealLabel();
  const nw = useBands('nw');
  const nwNo = useBands('nw', 'noLaw');
  const gross = useBands('gross');
  const S = mc.summaries;
  const d = useMemo(() => ({
    nw45: dist(S.map((s) => s.nw45)), nw65: dist(S.map((s) => s.nw65)), start: dist(S.filter((s) => s.attended).map((s) => s.lukeStartPay)),
    debt: dist(S.filter((s) => s.attended).map((s) => s.debtAtGrad)), fi: dist(S.map((s) => s.fiAge ?? 99)), home: dist(S.map((s) => s.homeAge ?? 99)),
    bar: share(S.filter((s) => s.attended).map((s) => s.barFirst)), lasts: share(S.map((s) => s.moneyLasts)), home40: share(S.map((s) => s.homeAge != null && s.homeAge <= 40)),
    attended: share(S.map((s) => s.attended)), te: share(S.filter((s) => s.attended).map((s) => s.techEdge)),
  }), [S]);
  const cmp = useMemo(() => {
    if (!noLaw) return null;
    const n = Math.min(noLaw.n, mc.n);
    let better45 = 0, better65 = 0, earn = 0;
    const dNw45: number[] = [], dLife: number[] = [];
    for (let k = 0; k < n; k++) {
      const x = S[k], y = noLaw.summaries[k];
      if (x.nw45 > y.nw45) better45++;
      if (x.nw65 > y.nw65) better65++;
      dNw45.push(x.nw45 - y.nw45); dLife.push(x.lukeEarningsReal - y.lukeEarningsReal); earn += x.lukeEarningsReal - y.lukeEarningsReal;
    }
    return { better45: better45 / n, better65: better65 / n, dNw45: dist(dNw45), dLife: dist(dLife), hours: dist(S.map((s) => s.avgHours10)).p[50] - dist(noLaw.summaries.map((s) => s.avgHours10)).p[50], n };
  }, [S, noLaw, mc.n]);
  const groups = useMemo(() => groupShares(mc), [mc]);
  const workAges = groups.filter((g) => g.age <= Math.max(a.luke.retireAge + 1, 40));
  const f$ = (v: number) => money(v);
  return (
    <>
      <PageHead title="Overview">
        {mc.n.toLocaleString()} simulated lifetimes for Luke and Evelyn, from 2027 to Luke's age {a.sim.endAge}, in {realLbl}. Every number below is a distribution, not a forecast; ranges show the 10th–90th percentile.
      </PageHead>
      <div className="grid g4" style={{ marginBottom: 14 }}>
        <Stat label="Net worth at 45 (median)" value={f$(d.nw45.p[50])} range={`${f$(d.nw45.p[10])} – ${f$(d.nw45.p[90])}`} />
        <Stat label="Luke's first full-year pay (median)" value={f$(d.start.p[50])} range={`${f$(d.start.p[10])} – ${f$(d.start.p[90])}`} />
        <Stat label="Student debt at graduation (median)" value={f$(d.debt.p[50])} range={`90th percentile ${f$(d.debt.p[90])}`} />
        <Stat label="Pass the bar on first attempt" value={pct(d.bar)} range={`Attends law school in ${pct(d.attended)} of runs${d.te > 0 ? ` · Tech Edge ${pct(d.te)}` : ''}`} />
        <Stat label="Own a home by 40" value={pct(d.home40)} range={`Median purchase age ${d.home.p[50] >= 99 ? 'never' : Math.round(d.home.p[50])}`} />
        <Stat label="Financial independence age (median)" value={d.fi.p[50] >= 99 ? 'Not reached' : Math.round(d.fi.p[50])} range={`25th–75th: ${Math.round(d.fi.p[25])} – ${d.fi.p[75] >= 99 ? 'not reached' : Math.round(d.fi.p[75])}`} />
        <Stat label="Net worth at 65 (median)" value={f$(d.nw65.p[50])} range={`${f$(d.nw65.p[10])} – ${f$(d.nw65.p[90])}`} />
        <Stat label="Money lasts to 95" value={pct(d.lasts)} range="No shortfall debt and positive net worth at the end" />
      </div>
      <div className="grid g2">
        <Card title="Household net worth" sub={`By Luke's age, to 70 · ${realLbl}${nwNo.length ? ' · dashed: no-law-school counterfactual' : ''}`}>
          <FanChart bands={nw.filter((b) => b.age <= 70)} overlays={nwNo.length ? [{ label: 'No law school', bands: nwNo.filter((b) => b.age <= 70), color: t.c2 }] : []} refX={[{ x: a.luke.enrollYear - a.luke.birthYear, label: 'JD' }]} />
        </Card>
        <Card title="Household gross income" sub={`Luke + Evelyn + retirement income · ${realLbl}`}>
          <FanChart bands={gross} />
        </Card>
        <Card title="Where Luke works" sub="Share of simulations in each type of role, by age">
          <StackedArea data={workAges} keys={LUKE_GROUPS} colors={lukeGroupColors(t)} fmt={fmtPct} />
        </Card>
        <div className="grid">
          {cmp && (
            <Card title="Law school vs. staying in public affairs" sub={`Paired comparison on ${cmp.n.toLocaleString()} matched economies (same recessions, markets, family events)`}>
              <div className="kv">
                <span>Higher net worth at 45 with the JD</span><span>{pct(cmp.better45)} of runs</span>
                <span>Higher net worth at 65 with the JD</span><span>{pct(cmp.better65)} of runs</span>
                <span>Difference in net worth at 45 (median)</span><span>{money(cmp.dNw45.p[50])}</span>
                <span>… 10th to 90th percentile</span><span>{money(cmp.dNw45.p[10])} to {money(cmp.dNw45.p[90])}</span>
                <span>Difference in Luke's lifetime earnings (median)</span><span>{money(cmp.dLife.p[50])}</span>
                <span>Difference in weekly hours, first 10 years</span><span>{cmp.hours >= 0 ? '+' : ''}{cmp.hours.toFixed(0)} h</span>
              </div>
              <p className="small muted" style={{ marginTop: 8 }}>The counterfactual starts at your stated $55K–$75K public-affairs range and follows its own career graph. It is a model, not advice: it counts money and hours, not meaning, risk tolerance or the work itself.</p>
            </Card>
          )}
          <Card title="Milestones" sub="Probability across simulations · edit on the Milestones page">
            <table className="t"><tbody>
              {ms.filter((m) => m.enabled).slice(0, 9).map((m) => { const p = milestoneProb(mc, m).p; return (
                <tr key={m.id}><td>{m.label}</td><td style={{ width: 120 }}><div className="bar-inline"><span style={{ width: `${p * 100}%` }} /></div></td><td className="r" style={{ width: 50 }}><b>{pct(p)}</b></td></tr>
              ); })}
            </tbody></table>
          </Card>
        </div>
      </div>
      <p className="small muted" style={{ marginTop: 14 }}>Simulation took {(mc.ms / 1000).toFixed(1)} s. Assumptions come from the 24 discovery answers plus researched defaults; each one is labeled by evidence type on its control and in Data &amp; methods.</p>
    </>
  );
}
