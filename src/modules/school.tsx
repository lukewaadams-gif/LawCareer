import { Fragment, useMemo, useState } from 'react';
import { useStore } from '../state/store';
import { Card, Ctl, Sel, Toggle, PageHead, ResetGroup, EvidenceBadge, Seg } from '../ui/components';
import { StackedArea, LinesChart, Bars, Histogram, useTheme, CAT, fmtPct, heatColor, textOn } from '../ui/charts';
import { money, pct } from '../engine/registry';
import { FIRST_CATS, FIRST_CAT_LABEL, FIRST_CAT_SHORT, type FirstCat } from '../data/schools';
import { admitProb, expectedGrant, firstJobProbs, barPassProb, calibrate, funnel, gpaAt, bandProbs } from '../engine/access';
import { invNorm } from '../engine/rng';
import { useIx } from './shared';

// Eight display groups for the 14 ABA categories.
const GROUPS: { label: string; cats: FirstCat[] }[] = [
  { label: 'Large firm (101+)', cats: ['firm501', 'firm101'] },
  { label: 'Mid / small firm', cats: ['firm26', 'firm11', 'firm1'] },
  { label: 'Business / industry', cats: ['business'] },
  { label: 'Government', cats: ['government'] },
  { label: 'Public interest', cats: ['publicInterest'] },
  { label: 'Clerkship', cats: ['fedClerk', 'stateClerk'] },
  { label: 'Other / education / grad', cats: ['education', 'otherEmployed', 'gradDegree'] },
  { label: 'Unemployed', cats: ['unemployed'] },
];
const grouped = (p: Record<FirstCat, number>) => Object.fromEntries(GROUPS.map((g) => [g.label, g.cats.reduce((s, c) => s + p[c], 0)]));

export function Schools() {
  const a = useStore((s) => s.a);
  const set = useStore((s) => s.set);
  const db = useStore((s) => s.db);
  const ix = useIx();
  const t = useTheme();
  const best = Math.max(a.luke.lsat, a.luke.lsatRetake);
  const rows = db.schools.map((s) => {
    const tuition = a.luke.residentCA ? s.tuitionResident : s.tuitionNonresident;
    const grant = expectedGrant(s, best, a.luke.gpa, a.luke.residentCA);
    const parent = (a.family.parentTuitionLow + a.family.parentTuitionHigh) / 2;
    let net = 0;
    for (let y = 0; y < 3; y++) net += Math.max(0, tuition * Math.pow(1 + s.tuitionGrowth, a.luke.enrollYear + y - 2026) - grant - parent);
    return { s, admit: admitProb(s, best, a.luke.gpa), grant, tuition, net };
  });
  const outcomeData = db.schools.map((s) => ({ label: s.short, ...grouped(s.outcomes as any) })).map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === 'number' ? v / 100 : v])));
  const cur = ix.school.get(a.luke.school)!;
  return (
    <>
      <PageHead title="Schools & admissions" right={<ResetGroup prefix={['luke.lsat', 'luke.lsatRetake', 'luke.gpa', 'luke.school', 'luke.admission', 'luke.fallback', 'luke.techEdge', 'luke.pTechEdge', 'luke.scholarshipOverride', 'luke.scholarshipUncertainty', 'luke.scholarshipRetention', 'luke.residentCA']} />}>
        Admission chances and merit aid are modeled from each school's published 25th/50th/75th percentile LSAT and GPA (ABA 509 reports) and acceptance rate. They are estimates; your actual decisions replace them.
      </PageHead>
      <div className="side">
        <div className="grid">
          <Card title="Your application">
            <Ctl path="luke.lsat" /><Ctl path="luke.lsatRetake" /><Ctl path="luke.gpa" />
            <Toggle path="luke.residentCA" label="California resident for tuition" help="UC tuition is lower for residents. Your 2024–26 time in Philadelphia may matter for UC residency classification: verify with the school." />
            <Ctl path="luke.enrollYear" />
          </Card>
          <Card title="Choice">
            <Sel path="luke.school" label="School you attend" options={db.schools.map((s) => ({ value: s.id, label: s.name }))} />
            <Sel path="luke.admission" label="Admission" options={[{ value: 'model', label: 'Model the decision (probabilistic)' }, { value: 'assume', label: 'Assume admitted' }]} />
            <Sel path="luke.fallback" label="If not admitted" options={[{ value: 'none', label: 'Skip law school this cycle' }, ...db.schools.map((s) => ({ value: s.id, label: `Attend ${s.short}` }))]} />
            {cur.techEdge && <Sel path="luke.techEdge" label="Tech Edge JD (Santa Clara)" options={[{ value: 'model', label: 'Awaiting decision: model it' }, { value: 'yes', label: 'Admitted' }, { value: 'no', label: 'Not in program' }]} />}
            {cur.techEdge && a.luke.techEdge === 'model' && <Ctl path="luke.pTechEdge" />}
          </Card>
          <Card title="Scholarship">
            <div className="ctl"><div className="ctl-top"><label>Annual scholarship</label>
              <Seg value={a.luke.scholarshipOverride == null ? 'model' : 'fixed'} options={[{ value: 'model', label: 'Modeled' }, { value: 'fixed', label: 'Known amount' }]} onChange={(v) => set('luke.scholarshipOverride', v === 'model' ? null : expectedGrant(cur, best, a.luke.gpa, a.luke.residentCA))} /></div></div>
            {a.luke.scholarshipOverride != null && <Ctl path="luke.scholarshipOverride" label="Scholarship ($/yr)" min={0} max={80000} step={500} fmt="$" />}
            <Ctl path="luke.scholarshipUncertainty" /><Ctl path="luke.scholarshipRetention" />
            <p className="small muted">{cur.conditional ? `${cur.short}: modeled as conditional — kept in full if 1L rank ≥ ${cur.conditionalRank}th percentile (unverified; check your award letter).` : `${cur.short}: modeled as unconditional.`}</p>
          </Card>
        </div>
        <div className="grid">
          <Card title="Compare schools" sub={`Using your best LSAT (${best}) and GPA ${a.luke.gpa.toFixed(2)} · net tuition subtracts modeled aid and midpoint parent help`}>
            <div className="scroll-x"><table className="t">
              <thead><tr><th>School</th><th className="r">LSAT 25/50/75</th><th className="r">GPA 50th</th><th className="r">Admit chance</th><th className="r">Tuition</th><th className="r">Expected aid/yr</th><th className="r">3-yr net tuition</th><th className="r">101+ firms</th><th className="r">Gov + PI</th><th className="r">Unemployed</th><th className="r">CA bar</th><th>Data</th><th /></tr></thead>
              <tbody>{rows.map(({ s, admit, grant, tuition, net }) => (
                <tr key={s.id} className={s.id === a.luke.school ? 'sel' : ''}>
                  <td><b>{s.short}</b><div className="tiny muted">{ix.loc.get(s.location)?.label.split(' (')[0] ?? s.location}</div></td>
                  <td className="r">{s.lsat.join(' / ')}</td><td className="r">{s.gpa[1].toFixed(2)}</td>
                  <td className="r"><b>{pct(admit)}</b></td><td className="r">{money(tuition)}</td><td className="r">{money(grant)}</td><td className="r">{money(net)}</td>
                  <td className="r">{(s.outcomes.firm501 + s.outcomes.firm101).toFixed(1)}%</td><td className="r">{(s.outcomes.government + s.outcomes.publicInterest).toFixed(1)}%</td>
                  <td className="r">{s.outcomes.unemployed.toFixed(1)}%</td><td className="r">{pct(s.barPass)}</td>
                  <td><EvidenceBadge ev={s.evidence} conf={s.confidence} src={s.sources} /></td>
                  <td>{s.id !== a.luke.school && <button className="btn sm" onClick={() => set('luke.school', s.id)}>Select</button>}</td>
                </tr>))}</tbody>
            </table></div>
          </Card>
          <Card title="First-job outcomes by school" sub="Share of graduates ~10 months after graduation (reconciled from ABA employment summaries; see each school's notes)">
            <Bars data={outcomeData} keys={GROUPS.map((g) => g.label)} stacked fmt={fmtPct} height={300} max={1} colors={[...CAT(t).slice(0, 7), t.ink3]} />
          </Card>
          <Card title={`About ${cur.name}`}>
            <p className="small">{cur.notes}</p>
            {cur.history.length > 0 && <table className="t"><thead><tr><th>Class</th><th className="r">Grads</th><th className="r">FT/LT bar-req</th><th className="r">501+ firms</th><th className="r">Unemployed</th><th>Note</th></tr></thead>
              <tbody>{cur.history.map((h) => <tr key={h.classYear}><td>{h.classYear}</td><td className="r">{h.grads}</td><td className="r">{h.ftltBarRequiredPct != null ? `${h.ftltBarRequiredPct}%` : '—'}</td><td className="r">{h.firm501Pct != null ? `${h.firm501Pct}%` : '—'}</td><td className="r">{h.unemployedPct != null ? `${h.unemployedPct}%` : '—'}</td><td className="small">{h.note}</td></tr>)}</tbody></table>}
          </Card>
        </div>
      </div>
    </>
  );
}

export function Academics() {
  const a = useStore((s) => s.a);
  const mc = useStore((s) => s.mc);
  const ix = useIx();
  const t = useTheme();
  const s = ix.school.get(a.luke.school)!;
  const curve = useMemo(() => {
    const rows = [];
    for (let r = 2; r <= 98; r += 2) {
      const p = r / 100;
      const pr = firstJobProbs(ix, a, s.id, p, p, { techEdge: false, recession: false });
      rows.push({ rank: r, ...grouped(pr), bar: barPassProb(s, p, a.luke.barAdjust), gpa: gpaAt(s, p, invNorm), keep: s.conditional ? (r >= s.conditionalRank ? 1 : a.luke.scholarshipRetention) : 1 });
    }
    return rows;
  }, [ix, a, s]);
  const ranks1L = mc ? mc.summaries.filter((x) => x.attended).map((x) => x.rank1L) : [];
  const ranksG = mc ? mc.summaries.filter((x) => x.attended).map((x) => x.rankGrad) : [];
  return (
    <>
      <PageHead title="Grades & class rank" right={<ResetGroup prefix={['luke.rank1L', 'luke.rankSpread', 'luke.rankDrift', 'luke.rankChangeSd', 'luke.lawReview', 'luke.mootCourt', 'luke.barAdjust']} />}>
        Class rank is the strongest single driver of early legal outcomes. 1L grades matter most for summer hiring (OCI happens before 2L grades exist); graduation rank matters more for bar passage, clerkships and later laterals.
      </PageHead>
      <div className="side">
        <div className="grid">
          <Card title="Your rank">
            <Ctl path="luke.rank1L" /><Ctl path="luke.rankSpread" /><Ctl path="luke.rankDrift" /><Ctl path="luke.rankChangeSd" />
            <Toggle path="luke.lawReview" label="Law review / journal editor" help="Raises large-firm and clerkship odds." />
            <Toggle path="luke.mootCourt" label="Moot court / trial team" />
          </Card>
          <Card title="Bar exam">
            <Ctl path="luke.barAdjust" />
            <div className="ctl"><div className="ctl-top"><label>Override first-time pass probability</label>
              <Seg value={a.luke.barOverride == null ? 'model' : 'fixed'} options={[{ value: 'model', label: 'Model' }, { value: 'fixed', label: 'Fixed' }]} onChange={(v) => useStore.getState().set('luke.barOverride', v === 'model' ? null : 0.8)} /></div></div>
            {a.luke.barOverride != null && <Ctl path="luke.barOverride" label="First-time pass probability" min={0} max={1} step={0.01} fmt="%" />}
            <p className="small muted">{s.short} first-time California pass rate used for calibration: {pct(s.barPass)}. Repeat-taker pass rates are modeled at ~55% of your first-time odds.</p>
          </Card>
        </div>
        <div className="grid">
          <Card title={`What rank does at ${s.short}`} sub="Probability of each first-job type by class rank (school average graduate otherwise; your profile adjustments are on the Access page)">
            <StackedArea data={curve} keys={GROUPS.map((g) => g.label)} colors={[...CAT(t).slice(0, 7), t.ink3]} xKey="rank" />
          </Card>
          <div className="grid g2">
            <Card title="Bar passage vs. rank" sub="First attempt">
              <LinesChart data={curve} series={[{ key: 'bar', label: 'Pass probability' }]} fmt={fmtPct} xKey="rank" height={220} yDomain={[0, 1]} />
            </Card>
            <Card title="Implied GPA and scholarship kept" sub={s.curveMean ? `Curve mean ${s.curveMean}, sd ${s.curveSd} (estimated)` : 'Curve not modeled'}>
              <LinesChart data={curve} series={[{ key: 'keep', label: 'Share of scholarship kept' }]} fmt={fmtPct} xKey="rank" height={220} yDomain={[0, 1]} />
              <p className="small muted">GPA at 25th / 50th / 75th rank: {[0.25, 0.5, 0.75].map((p) => gpaAt(s, p, invNorm).toFixed(2)).join(' / ')}</p>
            </Card>
          </div>
          {mc && <Card title="Simulated rank outcomes" sub="Where you land across simulations (percentile, 100 = top of class)">
            <div className="grid g2">
              <div><h4>1L rank</h4><Histogram values={ranks1L} fmt={(v) => `${Math.round(v)}`} bins={20} color={t.c1} /></div>
              <div><h4>Graduation rank</h4><Histogram values={ranksG} fmt={(v) => `${Math.round(v)}`} bins={20} color={t.c7} /></div>
            </div>
          </Card>}
        </div>
      </div>
    </>
  );
}

const WEIGHTS = ['academic', 'reputation', 'experience', 'networking', 'interview', 'geography', 'specialization', 'internships', 'relationships', 'economy', 'hiringCycle', 'effort', 'relocation'];

export function Access() {
  const a = useStore((s) => s.a);
  const set = useStore((s) => s.set);
  const ix = useIx();
  const t = useTheme();
  const [withShifts, setWithShifts] = useState<'you' | 'avg'>('you');
  const [cat, setCat] = useState<FirstCat>('firm501');
  const s = ix.school.get(a.luke.school)!;
  const te = !!s.techEdge && a.luke.techEdge === "yes";
  const bandsDef = [[0, 0.1], [0.1, 0.2], [0.2, 0.3], [0.3, 0.4], [0.4, 0.5], [0.5, 0.6], [0.6, 0.7], [0.7, 0.8], [0.8, 0.9], [0.9, 0.95], [0.95, 0.99], [0.99, 1]];
  const heat = useMemo(() => bandsDef.map(([lo, hi]) => ({ lo, hi, p: bandProbs(ix, a, s.id, Math.max(0.005, lo), Math.min(0.995, hi), { techEdge: te, recession: false }, withShifts === 'you') })), [ix, a, s, withShifts, te]);
  const maxV = Math.max(...heat.flatMap((r) => FIRST_CATS.map((c) => r.p[c])));
  const mine = firstJobProbs(ix, a, s.id, a.luke.rank1L / 100, Math.min(0.995, Math.max(0.005, (a.luke.rank1L + a.luke.rankDrift) / 100)), { techEdge: te, recession: false });
  const cal = calibrate(s);
  const check = useMemo(() => {
    const acc = Object.fromEntries(FIRST_CATS.map((c) => [c, 0])) as Record<FirstCat, number>;
    const K = 40;
    for (let i = 0; i < K; i++) { const p = (i + 0.5) / K; const pr = firstJobProbs(ix, { ...a, access: { ...a.access, override: null, w: { ...a.access.w, academic: 1, reputation: 1 } } }, s.id, p, p, { techEdge: false, recession: false }, false); for (const c of FIRST_CATS) acc[c] += pr[c] / K; }
    return acc;
  }, [ix, a, s]);
  const f = funnel(mine[cat], cat);
  const ov = a.access.override ?? {};
  return (
    <>
      <PageHead title="Career accessibility" right={<ResetGroup prefix={['access', 'luke.priorExperience', 'luke.networking', 'luke.interview', 'luke.geoTies', 'luke.specialization', 'luke.internships', 'luke.relationships', 'luke.effort', 'luke.targets']} />}>
        A multinomial model of first jobs, calibrated so that a {s.short} class with ranks spread evenly reproduces the school's published outcome mix (fit error {(cal.fitError * 100).toFixed(2)} pts). Rank, school, background and the market then shift your personal odds.
      </PageHead>
      <div className="side">
        <div className="grid">
          <Card title="Your profile" sub="5 = average admitted student">
            {['priorExperience', 'networking', 'interview', 'geoTies', 'specialization', 'internships', 'relationships', 'effort'].map((k) => <Ctl key={k} path={`luke.${k}`} compact />)}
            <Toggle path="luke.relocate" label="Willing to relocate for the first job" />
          </Card>
          <Card title="Targets" sub="Where you aim applications (1 = neutral)">
            {['aiPrivacy', 'govAffairs', 'bigLaw', 'govRegulatory'].map((k) => <Ctl key={k} path={`luke.targets.${k}`} compact />)}
          </Card>
          <Card title="Market"><Ctl path="access.hiringCycle" /><Ctl path="access.techEdgeEffect" /></Card>
          <Card title="Factor weights" sub="How much each factor counts (1 = calibrated default)">
            {WEIGHTS.map((k) => <Ctl key={k} path={`access.w.${k}`} compact />)}
          </Card>
        </div>
        <div className="grid">
          <Card title={`First-job odds by class rank · ${s.short}`} sub="Rows: class-rank band (graduation = 1L for this view). Cells: probability of each first-job category." right={<Seg value={withShifts} options={[{ value: 'you', label: 'With your profile' }, { value: 'avg', label: 'Average student' }]} onChange={setWithShifts} />}>
            <div className="scroll-x">
              <div className="heat" style={{ gridTemplateColumns: `90px repeat(${FIRST_CATS.length}, minmax(44px, 1fr))` }}>
                <div />
                {FIRST_CATS.map((c) => <div key={c} className="hdr" title={FIRST_CAT_LABEL[c]}>{FIRST_CAT_SHORT[c]}</div>)}
                {[...heat].reverse().map((r) => (
                  <Fragment key={r.lo}>
                    <div className="rowh">{r.hi === 1 ? 'Top 1%' : `${Math.round(r.lo * 100)}–${Math.round(r.hi * 100)}th`}</div>
                    {FIRST_CATS.map((c) => <div key={`${r.lo}${c}`} className="cell" title={`${FIRST_CAT_LABEL[c]}, rank ${Math.round(r.lo * 100)}–${Math.round(r.hi * 100)}th: ${pct(r.p[c], 1)}`} style={{ background: heatColor(t, r.p[c], maxV), color: textOn(t, r.p[c], maxV) }}>{(r.p[c] * 100).toFixed(r.p[c] < 0.1 ? 1 : 0)}</div>)}
                  </Fragment>
                ))}
              </div>
            </div>
            <p className="tiny muted" style={{ marginTop: 6 }}>Values in %. Color: sequential scale, darker = more likely.</p>
          </Card>
          <div className="grid g2">
            <Card title="Pathway funnel" sub={`At your expected rank (${a.luke.rank1L}th) · conversion ratios are illustrative`} right={<select className="inp" value={cat} onChange={(e) => setCat(e.target.value as FirstCat)}>{FIRST_CATS.filter((c) => c !== 'unemployed').map((c) => <option key={c} value={c}>{FIRST_CAT_SHORT[c]}</option>)}</select>}>
              {([['Qualify to apply', f.qualify], ['Competitive', f.competitive], ['Interview', f.interview], ['Offer', f.offer], ['Enter (first job)', f.enter]] as [string, number][]).map(([l, v]) => (
                <div className="funnel-step" key={l}><span>{l}</span><div className="b" style={{ width: `${Math.max(1, v * 100)}%` }} /><b className="num">{pct(v, v < 0.1 ? 1 : 0)}</b></div>
              ))}
              <p className="small muted">"Enter" comes from the calibrated model. Later stages (remaining, transitions) are simulated on the careers pages.</p>
            </Card>
            <Card title="You vs. the school average" sub="First-job distribution at your expected rank">
              <Bars data={GROUPS.map((g) => ({ label: g.label, you: g.cats.reduce((x, c) => x + mine[c], 0), avg: g.cats.reduce((x, c) => x + s.outcomes[c] / 100, 0) }))} keys={['you', 'avg']} labels={['You (expected rank)', `${s.short} average`]} fmt={fmtPct} layout="vertical" height={300} />
            </Card>
          </div>
          <Card title="Direct overrides" sub="Fix any category's probability (% of outcomes); the rest rescale proportionally. Leave blank to use the model.">
            <div className="grid g4">
              {FIRST_CATS.map((c) => (
                <label key={c} className="small" style={{ display: 'grid', gap: 2 }}>{FIRST_CAT_LABEL[c]}
                  <input className="inp" type="number" min={0} max={100} placeholder={(mine[c] * 100).toFixed(1)} value={ov[c] ?? ''} onChange={(e) => { const next: any = { ...ov }; if (e.target.value === '') delete next[c]; else next[c] = parseFloat(e.target.value); set('access.override', Object.keys(next).length ? next : null); }} />
                </label>
              ))}
            </div>
          </Card>
          <Card title="Calibration check" sub="Model average over a uniform class (no personal adjustments) vs. the school's observed outcomes">
            <table className="t"><thead><tr><th>Category</th><th className="r">Observed</th><th className="r">Model</th><th className="r">Rank sensitivity</th></tr></thead>
              <tbody>{FIRST_CATS.map((c) => <tr key={c}><td>{FIRST_CAT_LABEL[c]}</td><td className="r">{s.outcomes[c].toFixed(1)}%</td><td className="r">{(check[c] * 100).toFixed(1)}%</td><td className="r">{heat[heat.length - 1].p[c] > heat[0].p[c] ? '↑ with rank' : '↓ with rank'}</td></tr>)}</tbody></table>
          </Card>
        </div>
      </div>
    </>
  );
}
