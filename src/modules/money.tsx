import { useMemo, useState } from 'react';
import { useStore } from '../state/store';
import { Card, Ctl, Sel, Toggle, PageHead, ResetGroup, NeedsRun, useRealLabel, Stat, EvidenceBadge } from '../ui/components';
import { FanChart, Bars, Histogram, Cdf, LinesChart, useTheme, CAT, fmtPct } from '../ui/charts';
import { money, pct } from '../engine/registry';
import { dist, type Metric } from '../engine/montecarlo';
import { computeTax } from '../engine/tax';
import { runJob } from '../state/runner';
import type { Dimension } from '../engine/analysis';
import { useIx, useBands } from './shared';

function meanSeries(mc: any, keys: Metric[], real: boolean, maxAge = 95) {
  const ny = mc.years.length;
  return mc.years.map((year: number, i: number) => {
    const row: any = { year, age: mc.ages[i], label: String(mc.ages[i]) };
    for (const m of keys) { let s = 0; for (let k = 0; k < mc.n; k++) { const o = k * ny + i; s += real ? mc.metrics[m][o] / mc.metrics.cpi[o] : mc.metrics[m][o]; } row[m] = s / mc.n; }
    return row;
  }).filter((r: any) => r.age <= maxAge);
}

function useCompare(dims: Dimension[], n = 250) {
  const [res, setRes] = useState<any[] | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try { const { db, a } = useStore.getState(); setRes(await runJob({ type: 'opt', db, a, n, dims })); } finally { setBusy(false); }
  };
  return { res, busy, run };
}

export function Household() {
  const mc = useStore((s) => s.mc);
  const real = useStore((s) => s.real);
  const t = useTheme();
  const realLbl = useRealLabel();
  const spend = useBands('spend');
  const savings = useBands('savings');
  const comp = useMemo(() => (mc ? meanSeries(mc, ['taxes', 'pretax', 'housing', 'childcare', 'kids', 'living', 'loanPay', 'tuition', 'savings'], real).filter((_: any, i: number) => i % 2 === 0 && i < 50) : []), [mc, real]);
  const keys = ['taxes', 'pretax', 'housing', 'childcare', 'kids', 'living', 'loanPay', 'savings'];
  const labels = ['Taxes', 'Retirement contributions', 'Housing', 'Childcare', 'Other child costs', 'Living, travel, cars', 'Loans & tuition', 'Net savings'];
  const data = comp.map((r: any) => ({ ...r, loanPay: r.loanPay + r.tuition, savings: Math.max(0, r.savings) }));
  return (
    <>
      <PageHead title="Household finances & taxes" right={<ResetGroup prefix="household" />}>
        Annual cash flow: gross pay → federal, California (or other state) and payroll taxes → pre-tax retirement → spending → savings. Surplus goes to the emergency fund, then the house fund, extra loan payments, Roth IRAs and taxable investing. Deficits draw down savings, then become 10% shortfall debt.
      </PageHead>
      <div className="side">
        <div className="grid">
          <Card title="Spending">
            {['household.livingBase', 'household.healthcare', 'household.vacation', 'household.discretionaryPct', 'household.lifestyleElasticity', 'household.carPrice', 'household.carEvery', 'household.emergencyMonths'].map((p) => <Ctl key={p} path={p} />)}
            <Toggle path="household.roth" label="Fund Roth IRAs from surplus" />
          </Card>
          <Card title="Starting balances" sub="Not provided in discovery — editable placeholders">
            {['household.startCash', 'household.startRetirement', 'household.startTaxable', 'household.otherDebt'].map((p) => <Ctl key={p} path={p} />)}
          </Card>
          <Card title="Tax indexing"><Ctl path="tax.indexing" /></Card>
        </div>
        <div className="grid">
          <NeedsRun>
            <Card title="Where the money goes" sub={`Average across simulations, every other year of age · ${realLbl}`}>
              <Bars data={data} keys={keys} labels={labels} stacked height={320} colors={[...CAT(t)]} />
            </Card>
            <div className="grid g2">
              <Card title="Total spending" sub={realLbl}><FanChart bands={spend} height={240} /></Card>
              <Card title="Annual net savings" sub={`${realLbl} · negative = drawing down`}><FanChart bands={savings} height={240} /></Card>
            </div>
          </NeedsRun>
          <TaxCalc />
        </div>
      </div>
    </>
  );
}

function TaxCalc() {
  const db = useStore((s) => s.db);
  const ix = useIx();
  const [x, setX] = useState({ year: 2031, married: true, l: 225000, e: 115000, preL: 24500, preE: 15000, kids: 0, loc: 'siliconvalley', mort: 0, bal: 0, prop: 0 });
  const r = computeTax(db.tax, { year: x.year, married: x.married, wages: [x.l, x.e], pretax: [x.preL, x.preE], ficaExempt: [false, false], otherOrdinary: 0, mortgageInterest: x.mort, mortgageBalance: x.bal, propertyTax: x.prop, kidsUnder17: x.kids, loc: ix.loc.get(x.loc)! }, useStore.getState().a.tax.indexing);
  const single = !x.married ? null : null;
  const num = (k: keyof typeof x, label: string, step = 1000) => <label className="small" style={{ display: 'grid', gap: 2 }}>{label}<input className="inp" type="number" step={step} value={x[k] as number} onChange={(e) => setX({ ...x, [k]: parseFloat(e.target.value) || 0 })} /></label>;
  return (
    <Card title="Tax calculator" sub="The same engine the simulation uses: 2026 federal brackets (OBBBA), SALT cap phase-down, CTC, FICA, California with SDI and mental-health surcharge, PA/Philadelphia, NY/NYC, DC">
      <div className="grid g4">
        {num('year', 'Tax year', 1)}{num('l', "Luke's wages")}{num('e', "Evelyn's wages")}{num('kids', 'Children under 17', 1)}
        {num('preL', 'Luke pre-tax 401(k)')}{num('preE', 'Evelyn pre-tax 457/pension')}{num('mort', 'Mortgage interest')}{num('prop', 'Property tax')}
        {num('bal', 'Mortgage balance', 10000)}
        <label className="small" style={{ display: 'grid', gap: 2 }}>Filing<select className="inp" value={String(x.married)} onChange={(e) => setX({ ...x, married: e.target.value === 'true' })}><option value="true">Married filing jointly</option><option value="false">Single (one return, both wages)</option></select></label>
        <label className="small" style={{ display: 'grid', gap: 2 }}>Location<select className="inp" value={x.loc} onChange={(e) => setX({ ...x, loc: e.target.value })}>{db.locations.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}</select></label>
      </div>
      <div className="grid g6" style={{ marginTop: 10 }}>
        <Stat label="Federal" value={money(r.fed)} /><Stat label="State" value={money(r.state)} /><Stat label="Local" value={money(r.local)} />
        <Stat label="FICA + SDI" value={money(r.fica)} /><Stat label="Total" value={money(r.total)} range={`Effective ${pct(r.effective, 1)}`} /><Stat label="Marginal (income tax)" value={pct(r.marginal, 1)} />
      </div>
      <p className="tiny muted" style={{ marginTop: 6 }}>Before marriage the simulation files two single returns and adds them. California 2026 brackets are inferred by indexing the 2024 schedule (verify with FTB). {single}</p>
    </Card>
  );
}

export function Debt() {
  const a = useStore((s) => s.a);
  const mc = useStore((s) => s.mc);
  const loans = useBands('loans');
  const realLbl = useRealLabel();
  const cmp = useCompare([{ path: 'loans.plan', label: 'Plan', options: [{ value: 'standard', label: 'Standard (tiered)' }, { value: 'rap', label: 'RAP (income-based)' }, { value: 'pslf', label: 'RAP + PSLF' }, { value: 'refinance', label: 'Refinance privately' }, { value: 'aggressive', label: 'Aggressive payoff' }] }]);
  const S = mc?.summaries.filter((s) => s.attended) ?? [];
  const debt = dist(S.map((s) => s.debtAtGrad));
  const borrowers = S.filter((s) => s.borrowed > 0).length / Math.max(1, S.length);
  return (
    <>
      <PageHead title="Student debt" right={<ResetGroup prefix="loans" />}>
        Law school is financed by scholarships, parent help, Evelyn's income and Luke's earnings first; any remaining gap becomes federal Direct Unsubsidized loans (capped at $50k/yr and $200k total for new professional borrowers since 7/1/2026), then private loans. Interest accrues in school and capitalizes at repayment.
      </PageHead>
      <div className="side">
        <div className="grid">
          <Card title="Repayment">
            <Sel path="loans.plan" label="Repayment plan" options={[{ value: 'standard', label: 'Standard (10–25 yrs by balance)' }, { value: 'rap', label: 'Repayment Assistance Plan (RAP)' }, { value: 'pslf', label: 'RAP + Public Service Loan Forgiveness' }, { value: 'refinance', label: 'Refinance privately' }, { value: 'aggressive', label: 'Aggressive payoff (50% of surplus)' }]} help="PSLF needs 10 years of qualifying payments while in a PSLF-eligible job (government, 501(c)(3), clerkships)." />
            {a.loans.plan === 'refinance' && <><Ctl path="loans.refiRate" /><Ctl path="loans.refiYear" /></>}
            {a.loans.plan === 'pslf' && <Ctl path="loans.pslfRisk" />}
            <Ctl path="loans.extraPct" />
          </Card>
          <Card title="Loan terms">{['loans.fedRate', 'loans.futureRate', 'loans.origFee', 'loans.privateRate', 'loans.fedAnnualCap', 'loans.fedAggregateCap'].map((p) => <Ctl key={p} path={p} />)}</Card>
          <Card title="Funding sources"><Ctl path="family.parentTuitionLow" /><Ctl path="family.parentTuitionHigh" /><Ctl path="luke.schoolYearIncome" /></Card>
        </div>
        <NeedsRun>
          <div className="grid">
            <div className="grid g3">
              <Stat label="Borrow anything" value={pct(borrowers)} range="Share of law-school simulations" />
              <Stat label="Debt at graduation (median)" value={money(debt.p[50])} range={`75th ${money(debt.p[75])} · 95th ${money(debt.p[95])}`} />
              <Stat label="Median total repaid (today’s $)" value={money(dist(S.map((s) => s.loanPaidReal)).p[50])} range={`Forgiven via PSLF/RAP in ${pct(S.filter((s) => s.pslfForgiven > 0).length / Math.max(1, S.length))} of runs`} />
            </div>
            <Card title="Loan balance" sub={realLbl}><FanChart bands={loans.filter((b) => b.age <= 60)} height={240} /></Card>
            <Card title="Debt at graduation" sub="Distribution across simulations (nominal)"><Histogram values={S.map((s) => s.debtAtGrad)} /></Card>
            <Card title="Compare repayment plans" sub="250 simulations each, same random draws · medians in today's dollars" right={<button className="btn primary sm" disabled={cmp.busy} onClick={cmp.run}>{cmp.busy ? 'Running…' : 'Compare plans'}</button>}>
              {cmp.res ? <table className="t"><thead><tr><th>Plan</th><th className="r">Total repaid</th><th className="r">Debt-free year</th><th className="r">Net worth at 45</th><th className="r">Net worth at 65</th><th className="r">Shortfall risk</th></tr></thead>
                <tbody>{cmp.res.map((r) => <tr key={r.labels[0]} className={r.values[0] === a.loans.plan ? 'sel' : ''}><td>{r.labels[0]}</td><td className="r">{money(r.stats.loanPaid)}</td><td className="r">{r.stats.debtFree >= 2100 ? '—' : Math.round(r.stats.debtFree)}</td><td className="r">{money(r.stats.nw45)}</td><td className="r">{money(r.stats.nw65)}</td><td className="r">{pct(r.stats.pShort)}</td></tr>)}</tbody></table>
                : <p className="muted small">Runs each plan against the current scenario.</p>}
            </Card>
          </div>
        </NeedsRun>
      </div>
    </>
  );
}

export function Housing() {
  const a = useStore((s) => s.a);
  const db = useStore((s) => s.db);
  const set = useStore((s) => s.set);
  const mc = useStore((s) => s.mc);
  const t = useTheme();
  const realLbl = useRealLabel();
  const home = useBands('homeValue');
  const housing = useBands('housing');
  const cmp = useCompare([{ path: 'housing.mode', label: 'Mode', options: [{ value: 'rent', label: 'Rent and invest' }, { value: 'buyEarliest', label: 'Buy when comfortable' }, { value: 'buyYear', label: `Buy in ${a.housing.buyYear} (if qualified)` }] }]);
  const tl = a.location.timeline;
  const S = mc?.summaries ?? [];
  const curve = useMemo(() => {
    const out = [];
    for (let age = 28; age <= 60; age++) out.push({ age, own: S.filter((s) => s.homeAge != null && s.homeAge <= age).length / Math.max(1, S.length), qualify: S.filter((s) => s.qualifyYear != null && s.qualifyYear - a.luke.birthYear <= age).length / Math.max(1, S.length), comfortable: S.filter((s) => s.comfortableYear != null && s.comfortableYear - a.luke.birthYear <= age).length / Math.max(1, S.length) });
    return out;
  }, [S, a.luke.birthYear]);
  return (
    <>
      <PageHead title="Housing & geography" right={<ResetGroup prefix={['housing', 'location']} />}>
        Rent or buy, where to live, and when. "Can qualify" means a lender would approve (debt-to-income ≤ {pct(a.housing.qualifyDTI)}, minimum down payment). "Comfortable" means housing ≤ {pct(a.housing.frontRatio)} of gross income, total debt ≤ {pct(a.housing.backRatio)}, {pct(a.housing.downPct)} down, and {a.housing.reserveMonths} months of reserves left after closing.
      </PageHead>
      <div className="side">
        <div className="grid">
          <Card title="Where you live" sub="Moves change jobs (local and government roles must be re-found), taxes, prices and childcare">
            {tl.map((st, i) => (
              <div className="row" key={i} style={{ marginBottom: 6 }}>
                <input className="inp" type="number" style={{ width: 76 }} value={st.year} disabled={i === 0} onChange={(e) => set('location.timeline', tl.map((x, j) => (j === i ? { ...x, year: parseInt(e.target.value) || x.year } : x)))} />
                <select className="inp" style={{ flex: 1, minWidth: 0 }} value={st.loc} onChange={(e) => set('location.timeline', tl.map((x, j) => (j === i ? { ...x, loc: e.target.value } : x)))}>{db.locations.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}</select>
                {i > 0 && <button className="icon-btn" aria-label="remove move" onClick={() => set('location.timeline', tl.filter((_, j) => j !== i))}>✕</button>}
              </div>
            ))}
            <button className="btn sm" onClick={() => set('location.timeline', [...tl, { year: Math.max(a.luke.enrollYear + 4, tl[tl.length - 1].year + 3), loc: 'sf' }])}>+ Add a move</button>
          </Card>
          <Card title="Home purchase">
            <Sel path="housing.mode" label="Strategy" options={[{ value: 'buyEarliest', label: 'Buy as soon as it’s comfortable' }, { value: 'buyYear', label: 'Buy in a target year (if qualified)' }, { value: 'rent', label: 'Rent indefinitely' }]} />
            {a.housing.mode === 'buyYear' && <Ctl path="housing.buyYear" />}
            <Sel path="housing.target" label="What you buy" options={[{ value: 'condo', label: 'Condo / townhome (local typical)' }, { value: 'house', label: 'Single-family home (local typical)' }, { value: 'custom', label: 'Custom price' }]} />
            {a.housing.target === 'custom' && <Ctl path="housing.customPrice" />}
            {['housing.downPct', 'housing.rate', 'housing.rateSd', 'housing.closingPct', 'housing.sellPct', 'housing.maintPct', 'housing.appreciationSd', 'housing.frontRatio', 'housing.backRatio', 'housing.qualifyDTI', 'housing.reserveMonths'].map((p) => <Ctl key={p} path={p} compact />)}
            <Ctl path="family.parentHomeGift" />
          </Card>
        </div>
        <div className="grid">
          <NeedsRun>
            <Card title="When can you buy?" sub="Share of simulations by Luke's age">
              <LinesChart data={curve} series={[{ key: 'qualify', label: 'Could qualify for a mortgage', color: t.c4 }, { key: 'comfortable', label: 'Comfortable to buy', color: t.c1 }, { key: 'own', label: 'Owns a home (chosen strategy)', color: t.accent }]} fmt={fmtPct} yDomain={[0, 1]} />
            </Card>
            <div className="grid g2">
              <Card title="Home value" sub={realLbl}><FanChart bands={home.filter((b) => b.age <= 80)} height={220} /></Card>
              <Card title="Housing cost per year" sub={`Rent or mortgage + tax + insurance + upkeep · ${realLbl}`}><FanChart bands={housing.filter((b) => b.age <= 80)} height={220} /></Card>
            </div>
            <Card title="Rent vs. buy" sub="250 simulations each, same random draws" right={<button className="btn primary sm" disabled={cmp.busy} onClick={cmp.run}>{cmp.busy ? 'Running…' : 'Compare'}</button>}>
              {cmp.res ? <table className="t"><thead><tr><th>Strategy</th><th className="r">Own by 40</th><th className="r">Median purchase age</th><th className="r">Net worth at 45</th><th className="r">Net worth at 65</th><th className="r">10th pct at 45</th></tr></thead>
                <tbody>{cmp.res.map((r) => <tr key={r.labels[0]}><td>{r.labels[0]}</td><td className="r">{pct(r.stats.pHome40)}</td><td className="r">{r.stats.homeAge >= 99 ? '—' : Math.round(r.stats.homeAge)}</td><td className="r">{money(r.stats.nw45)}</td><td className="r">{money(r.stats.nw65)}</td><td className="r">{money(r.stats.p10nw45)}</td></tr>)}</tbody></table>
                : <p className="small muted">Compares renting forever, buying when comfortable and buying in your target year.</p>}
            </Card>
          </NeedsRun>
          <Card title="Locations" sub="2026 typical prices; rents monthly. Opportunity indexes scale job availability by field.">
            <div className="scroll-x"><table className="t"><thead><tr><th>Location</th><th className="r">House</th><th className="r">Condo</th><th className="r">Rent 2BR</th><th className="r">Infant care</th><th className="r">Pay ×</th><th className="r">BigLaw ×</th><th>Tax</th><th>Data</th></tr></thead>
              <tbody>{db.locations.map((l) => <tr key={l.id}><td>{l.label}</td><td className="r">{money(l.homePrice)}</td><td className="r">{money(l.condoPrice)}</td><td className="r">{money(l.rent2br)}</td><td className="r">{money(l.childcareInfant)}</td><td className="r">{l.wageMult.toFixed(2)}</td><td className="r">{l.biglawMult.toFixed(2)}</td><td className="small">{l.state}{l.localTax !== 'none' ? ` + ${l.localTax}` : ''}</td><td><EvidenceBadge ev={l.evidence} conf={l.confidence} src={l.sources} /></td></tr>)}</tbody></table></div>
            <p className="tiny muted">Outside California, legal jobs need another bar admission: modeled as fewer openings and a transition-year income loss.</p>
          </Card>
        </div>
      </div>
    </>
  );
}

export function Family() {
  const a = useStore((s) => s.a);
  const mc = useStore((s) => s.mc);
  const set = useStore((s) => s.set);
  const care = useBands('childcare');
  const kids = useBands('kids');
  const realLbl = useRealLabel();
  const kc = useMemo(() => { if (!mc) return []; const c: Record<number, number> = {}; for (const s of mc.summaries) c[s.kidsBorn] = (c[s.kidsBorn] ?? 0) + 1; return Object.entries(c).map(([k, v]) => ({ label: `${k} children`, share: v / mc.n })); }, [mc]);
  return (
    <>
      <PageHead title="Family" right={<ResetGroup prefix="family" />}>Marriage (affects filing status and RAP payments), children (childcare, leave, costs, tax credits) and family support. Your answers: marry after law school, kids in the mid-2030s, parents helping with tuition.</PageHead>
      <div className="side">
        <div className="grid">
          <Card title="Timeline">
            <Ctl path="family.marriageYear" /><Ctl path="family.kids" /><Ctl path="family.kid1Year" /><Ctl path="family.kidSpacing" />
            <Toggle path="family.kidsUncertain" label="Treat children as uncertain" help="Each planned child occurs with ~85% probability, with timing ±1 year (illustrative)." />
          </Card>
          <Card title="Costs & help">
            <Ctl path="family.grandparentCare" />
            <div className="ctl"><div className="ctl-top"><label>Childcare cost</label>
              <select className="inp" value={a.family.childcareOverride == null ? 'loc' : 'fixed'} onChange={(e) => set('family.childcareOverride', e.target.value === 'loc' ? null : 30000)}><option value="loc">Location default</option><option value="fixed">Fixed amount</option></select></div></div>
            {a.family.childcareOverride != null && <Ctl path="family.childcareOverride" label="Infant/toddler care (2026$/yr)" min={0} max={60000} step={500} fmt="$" />}
            <Ctl path="family.kidCost" /><Ctl path="family.college529" />
            <Toggle path="family.privateSchool" label="Private K-12" />
            {a.family.privateSchool && <Ctl path="family.privateTuition" />}
            <Ctl path="luke.leaveMonths" /><Ctl path="evelyn.leaveMonths" /><Ctl path="evelyn.leaveReplacement" />
          </Card>
        </div>
        <NeedsRun>
          <div className="grid">
            <div className="grid g2">
              <Card title="Childcare cost" sub={realLbl}><FanChart bands={care.filter((b) => b.age <= 55)} height={220} /></Card>
              <Card title="Other child costs" sub={`Food, activities, 529, college gap · ${realLbl}`}><FanChart bands={kids.filter((b) => b.age <= 65)} height={220} /></Card>
            </div>
            <Card title="Number of children across simulations"><Bars data={kc} keys={['share']} fmt={fmtPct} height={200} /></Card>
          </div>
        </NeedsRun>
      </div>
    </>
  );
}

export function Retirement() {
  const a = useStore((s) => s.a);
  const mc = useStore((s) => s.mc);
  const t = useTheme();
  const realLbl = useRealLabel();
  const ret = useBands('retirement');
  const liquid = useBands('liquid');
  const pen = useBands('pensionIncome');
  const ss = useBands('ss');
  const S = mc?.summaries ?? [];
  return (
    <>
      <PageHead title="Retirement & independence" right={<ResetGroup prefix={['invest', 'macro', 'luke.retireAge', 'evelyn.retireAge', 'household.retireSpendRatio']} />}>
        Financial independence = investable assets × safe withdrawal rate + pension income ≥ current spending. Pensions use CalPERS/county PEPRA, SFERS, CalSTRS and FERS formulas; Social Security uses an approximate PIA from covered earnings, claimed at 67.
      </PageHead>
      <div className="side">
        <div className="grid">
          <Card title="Retirement"><Ctl path="luke.retireAge" /><Ctl path="evelyn.retireAge" /><Ctl path="household.retireSpendRatio" /><Ctl path="invest.swr" /><Ctl path="sim.endAge" /></Card>
          <Card title="Markets">{['invest.eqReturn', 'invest.eqVol', 'invest.bondReturn', 'invest.bondVol', 'invest.eqShare', 'invest.eqShareRetire', 'invest.cashReturn', 'invest.taxDrag', 'invest.inflation', 'invest.inflationVol', 'invest.realWageGrowth'].map((p) => <Ctl key={p} path={p} compact />)}</Card>
          <Card title="Recessions" sub="One shared business cycle drives hiring, layoffs, bonuses, stocks and home prices">{['macro.pRecession', 'macro.pStay', 'macro.coupling', 'macro.recessionEquity', 'macro.recessionHome'].map((p) => <Ctl key={p} path={p} compact />)}</Card>
        </div>
        <NeedsRun>
          <div className="grid">
            <div className="grid g3">
              <Stat label="Money lasts to the end of plan" value={pct(S.filter((s) => s.moneyLasts).length / Math.max(1, S.length))} />
              <Stat label="Financially independent by 50" value={pct(S.filter((s) => s.fiAge != null && s.fiAge <= 50).length / Math.max(1, S.length))} />
              <Stat label="… by Luke's retirement age" value={pct(S.filter((s) => s.fiAge != null && s.fiAge <= a.luke.retireAge).length / Math.max(1, S.length))} />
            </div>
            <Card title="Financial-independence age" sub="Distribution (never reached excluded)"><Histogram values={S.filter((s) => s.fiAge != null).map((s) => s.fiAge!)} fmt={(v) => `${Math.round(v)}`} bins={25} color={t.c3} /></Card>
            <div className="grid g2">
              <Card title="Retirement accounts" sub={realLbl}><FanChart bands={ret} height={220} /></Card>
              <Card title="Liquid savings" sub={realLbl}><FanChart bands={liquid} height={220} /></Card>
              <Card title="Pension income" sub={realLbl}><FanChart bands={pen.filter((b) => b.age >= 55)} height={200} /></Card>
              <Card title="Social Security" sub={realLbl}><FanChart bands={ss.filter((b) => b.age >= 60)} height={200} /></Card>
            </div>
            <Card title="Net worth at 65" sub="Cumulative distribution"><Cdf series={[{ label: 'Net worth at 65', values: S.map((s) => s.nw65) }]} /></Card>
          </div>
        </NeedsRun>
      </div>
    </>
  );
}
