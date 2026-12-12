import { useMemo } from 'react';
import { EMPLOYERS, EMPLOYER_BY_ID } from '../data/employers';
import { CAT_SHORT, SCHOOL_BY_ID, type Cat } from '../data/schools';
import { Rng } from '../engine/rng';
import { INTERNSHIP_OPTIONS, RETURN_OFFER, accessCurve, categoryAccess, firstJobDistribution, internshipAccess, internshipCat, rankToZ, sampleRanks, scenarioRanks } from '../engine/recruiting';
import type { Scenario } from '../engine/types';
import { useStore } from '../state/store';
import { C, HBars, Lines, PALETTE } from '../ui/charts';
import { Check, Ev, Field, Panel, ProbPill, Section, Seg, Select, Slider, fmt$, pct } from '../ui/components';

const CURVE_CATS: { key: Cat; color: string }[] = [
  { key: 'biglaw', color: PALETTE[0] }, { key: 'large', color: PALETTE[1] }, { key: 'business', color: PALETTE[2] }, { key: 'government', color: PALETTE[3] }, { key: 'clerk', color: PALETTE[4] },
];
const SUMMER_PAY: Partial<Record<Cat, string>> = { biglaw: '≈ $4.5k/wk', large: '≈ $3–4k/wk', mid: '≈ $2k/wk', small: '≈ $1k/wk', business: '≈ $1.5–2k/wk', government: 'Stipend / unpaid', pi: 'Stipend / unpaid', clerk: 'Unpaid (credit)', other: 'Varies' };

function expectedStart(sc: Scenario, M = 1500, seed = 11) {
  const d = firstJobDistribution(sc, M, seed);
  let e = 0;
  for (const [id, p] of Object.entries(d.employer)) e += p * EMPLOYER_BY_ID[id].start * 1000;
  return { ...d, start: e };
}

export function LawSchool() {
  const st = useStore();
  const sc = st.sc();
  const a = sc.academics, A = sc.activities;
  const upd = st.update;
  const school = SCHOOL_BY_ID[sc.luke.school];
  const ranks = scenarioRanks(sc);
  const acc = categoryAccess(sc);
  const accOf = (c: Cat) => acc.find((x) => x.cat === c)!;
  const gpaMedian = school.id === 'ucd' ? 3.35 : 3.3; // illustrative mandatory-median assumption
  const gpaAt = (topPct: number) => Math.min(4.0, gpaMedian + 0.32 * rankToZ(topPct));

  const fj = useMemo(() => expectedStart(sc), [JSON.stringify([sc.academics, sc.activities, sc.internships, sc.luke.school, sc.stem, sc.economy.ai, sc.luke.prefOrder])]);

  const curves = useMemo(() => (st.level !== 'explore' ? accessCurve(sc, CURVE_CATS.map((c) => c.key)) : []), [st.level, JSON.stringify([sc.activities, sc.internships, sc.luke.school, sc.stem, sc.economy.ai])]);

  const rankDist = useMemo(() => {
    if (st.level === 'explore') return [];
    const rng = new Rng(3);
    const bins = new Array(10).fill(0);
    for (let i = 0; i < 4000; i++) { const r = sampleRanks(sc, rng).rFinal; bins[Math.min(9, Math.floor((r - 0.001) / 10))]++; }
    return bins.map((b, i) => ({ label: `Top ${i * 10 + 10}%`, v: b / 4000, color: C.luke }));
  }, [st.level, JSON.stringify(sc.academics)]);

  const marginal = useMemo(() => {
    if (st.level === 'explore') return [];
    const base = fj;
    const variants: { label: string; f: (s: Scenario) => void }[] = [
      { label: 'Class rank +10 points', f: (s) => { s.academics.mode = 'manual'; const r = scenarioRanks(sc); s.academics.rank1L = Math.max(1, r.r1L - 10); s.academics.rank2L = Math.max(1, r.r2L - 10); s.academics.rankFinal = Math.max(1, r.rFinal - 10); } },
      { label: 'Join law review', f: (s) => { s.activities.lawReview = true; } },
      { label: school.parent || sc.luke.school === 'scu' ? (sc.luke.school === 'scu-te' ? 'Without Tech Edge (SCU JD)' : 'Add Tech Edge') : 'Tech Edge (n/a at this school)', f: (s) => { if (s.luke.school === 'scu-te') s.luke.school = 'scu'; else if (s.luke.school === 'scu') s.luke.school = 'scu-te'; } },
      { label: '2L summer at a large firm', f: (s) => { s.internships.l2 = 'cat:biglaw'; } },
      { label: '2L summer at a tech company', f: (s) => { s.internships.l2 = 'cat:tech'; } },
      { label: 'Clinic + mock trial', f: (s) => { s.activities.clinic = true; s.activities.mockTrial = true; } },
      { label: 'CIPP certification + tech coursework', f: (s) => { s.activities.cipp = true; s.activities.techCourses = 2; } },
      { label: 'Maximum networking & alumni', f: (s) => { s.activities.networking = 2; s.activities.alumni = 2; } },
      { label: 'Hypothetical STEM undergraduate', f: (s) => { s.stem = true; } },
    ];
    return variants.map((v) => {
      const c: Scenario = JSON.parse(JSON.stringify(sc));
      v.f(c);
      const r = expectedStart(c);
      return { label: v.label, dBig: (r.cat.biglaw ?? 0) - (base.cat.biglaw ?? 0), dBiz: (r.cat.business ?? 0) - (base.cat.business ?? 0), dGov: (r.cat.government ?? 0) - (base.cat.government ?? 0), dUnemp: (r.cat.unemployed ?? 0) - (base.cat.unemployed ?? 0), dStart: r.start - base.start };
    });
  }, [st.level, fj]);

  const internRow = (which: 'l1' | 'l2') => {
    const code = sc.internships[which];
    const ia = internshipAccess(sc, which, code);
    const cat = internshipCat(code);
    const empOpts = EMPLOYERS.filter((e) => e.entry !== 'lateral' || which === 'l2').map((e) => ({ value: `emp:${e.id}`, label: `· ${e.name}` }));
    return (
      <div className="col" style={{ gap: 6 }}>
        <Field label={which === 'l1' ? '1L summer (2028)' : '2L summer (2029)'}>
          <Select value={code} width={260} onChange={(v) => upd((s) => { s.internships[which] = v; })} options={[...INTERNSHIP_OPTIONS.map((o) => ({ value: o.code, label: o.label })), ...empOpts]} />
        </Field>
        {cat && code !== 'cat:none' && (
          <div className="row wrap small" style={{ gap: 12 }}>
            <span>Accessibility <ProbPill p={ia.p} /> <span className="muted">{ia.label}</span></span>
            <span className="muted">Pay {SUMMER_PAY[cat]}</span>
            {which === 'l2' && RETURN_OFFER[cat] && <span className="muted">Return-offer rate ≈ {pct(RETURN_OFFER[cat]!)} <Ev cls="research-informed" /></span>}
            <span className="muted">Timeline: {which === 'l1' ? 'applications Dec–Mar of 1L' : cat === 'biglaw' || cat === 'large' ? 'interviews summer after 1L (1L grades only)' : 'fall–spring of 2L'}</span>
            {ia.flag && <span className="warnc">⚠ Flagged as an assumed, unlikely outcome</span>}
          </div>
        )}
      </div>
    );
  };

  return (
    <div>
      <div className="wshead">
        <div><h4>Workspace 02</h4><h1>Law School</h1></div>
        <span className="q">How do academic performance and professional development influence my opportunities at {school.short}?</span>
      </div>

      <div className="grid g-side">
        <div className="col" style={{ gap: 12 }}>
          <Panel title="Academic performance" sub="Convention: Top 1% = strongest · Top 100% = bottom of class">
            <Seg big value={a.mode} onChange={(v) => upd((s) => { s.academics.mode = v; })} options={[{ value: 'manual', label: 'Manual' }, { value: 'neutral', label: 'Neutral' }, { value: 'personalized', label: 'Personalized' }]} />
            <div style={{ height: 10 }} />
            {a.mode === 'manual' && (
              <>
                <Slider label="1L class rank (top %)" value={a.rank1L} min={1} max={100} onChange={(v) => upd((s) => { s.academics.rank1L = Math.round(v); })} format={(v) => `GPA ≈ ${gpaAt(v).toFixed(2)}`} chips={[5, 10, 25, 33, 50, 75]} />
                <Slider label="2L cumulative rank" value={a.rank2L} min={1} max={100} onChange={(v) => upd((s) => { s.academics.rank2L = Math.round(v); })} format={(v) => `GPA ≈ ${gpaAt(v).toFixed(2)}`} />
                <Slider label="Graduation rank" value={a.rankFinal} min={1} max={100} onChange={(v) => upd((s) => { s.academics.rankFinal = Math.round(v); })} format={(v) => `GPA ≈ ${gpaAt(v).toFixed(2)}`} />
                <Check label="First-semester override (very early recruiting)" value={a.firstSem != null} onChange={(v) => upd((s) => { s.academics.firstSem = v ? s.academics.rank1L : null; })} />
                {a.firstSem != null && <Slider label="First-semester rank" value={a.firstSem} min={1} max={100} onChange={(v) => upd((s) => { s.academics.firstSem = Math.round(v); })} />}
              </>
            )}
            {a.mode === 'neutral' && <div className="note">Grades are drawn from a neutral class distribution (every percentile equally likely), with realistic persistence from 1L to graduation. Your LSAT and GPA are deliberately <b>not</b> translated into a law school rank.</div>}
            {a.mode === 'personalized' && (
              <>
                <Slider label="Pessimistic (top %)" value={a.personal.pess} min={1} max={100} onChange={(v) => upd((s) => { s.academics.personal.pess = Math.max(Math.round(v), s.academics.personal.exp + 1); })} ev="user" />
                <Slider label="Expected (top %)" value={a.personal.exp} min={1} max={100} onChange={(v) => upd((s) => { s.academics.personal.exp = Math.min(Math.max(Math.round(v), s.academics.personal.opt + 1), s.academics.personal.pess - 1); })} ev="user" />
                <Slider label="Optimistic (top %)" value={a.personal.opt} min={1} max={100} onChange={(v) => upd((s) => { s.academics.personal.opt = Math.min(Math.round(v), s.academics.personal.exp - 1); })} ev="user" />
                <div className="note">Your subjective expectations (≈50–60 hrs/week of study). A separate neutral model is kept for comparison — switch to Neutral to see it.</div>
              </>
            )}
            <div className="note" style={{ marginTop: 6 }}>GPA equivalents assume a ~{gpaMedian.toFixed(1)} mandatory median <Ev cls="illustrative" /> — check the {school.short} grading curve.</div>
          </Panel>

          <Panel title="Activities & experience" sub="Effects are pathway-specific, never universal">
            <div className="grid g2" style={{ gap: 0 }}>
              <Check label={<>Tech Edge {sc.luke.school === 'scu-te' ? '' : <span className="muted">(select SCU Tech Edge)</span>}</>} value={sc.luke.school === 'scu-te'} onChange={(v) => upd((s) => { if (s.luke.school.startsWith('scu')) s.luke.school = v ? 'scu-te' : 'scu'; })} />
              <Check label="Law review" value={A.lawReview} onChange={(v) => upd((s) => { s.activities.lawReview = v; if (!v) s.activities.lrEditor = false; })} />
              <Check label="Law review editor" value={A.lrEditor} onChange={(v) => upd((s) => { s.activities.lrEditor = v; if (v) s.activities.lawReview = true; })} />
              <Check label="Secondary journal" value={A.secondaryJournal} onChange={(v) => upd((s) => { s.activities.secondaryJournal = v; })} />
              <Check label="Journal leadership" value={A.journalLead} onChange={(v) => upd((s) => { s.activities.journalLead = v; })} />
              <Check label="Moot court" value={A.moot} onChange={(v) => upd((s) => { s.activities.moot = v; })} />
              <Check label="Mock trial" value={A.mockTrial} onChange={(v) => upd((s) => { s.activities.mockTrial = v; })} />
              <Check label="Legal clinic" value={A.clinic} onChange={(v) => upd((s) => { s.activities.clinic = v; })} />
              <Check label="Judicial externship" value={A.judicialExtern} onChange={(v) => upd((s) => { s.activities.judicialExtern = v; })} />
              <Check label="Faculty research assistant" value={A.ra} onChange={(v) => upd((s) => { s.activities.ra = v; })} />
              <Check label="Student org member" value={A.orgMember} onChange={(v) => upd((s) => { s.activities.orgMember = v; })} />
              <Check label="Student org leader" value={A.orgLeader} onChange={(v) => upd((s) => { s.activities.orgLeader = v; })} />
              <Check label="CIPP privacy certification" value={A.cipp} onChange={(v) => upd((s) => { s.activities.cipp = v; })} />
              <Check label="Prior regulatory experience" value={A.priorReg} onChange={(v) => upd((s) => { s.activities.priorReg = v; })} title="PFAS regulation, multi-state analysis" />
              <Check label="Prior political experience" value={A.priorPol} onChange={(v) => upd((s) => { s.activities.priorPol = v; })} title="Campaigns, legislative advocacy, fundraising" />
              <Check label="Bay Area geographic ties" value={A.geoTies} onChange={(v) => upd((s) => { s.activities.geoTies = v; })} />
            </div>
            <div className="hr" />
            <Slider label="Technology coursework" value={A.techCourses} min={0} max={2} step={1} onChange={(v) => upd((s) => { s.activities.techCourses = v; })} format={(v) => ['None', 'Some', 'Concentration'][v]} />
            <Slider label="Networking effort" value={A.networking} min={0} max={2} step={1} onChange={(v) => upd((s) => { s.activities.networking = v; })} format={(v) => ['Low', 'Typical+', 'Intensive'][v]} hint="Bay Area & Meta-adjacent connections modeled as networking advantage only — never as guaranteed interviews." />
            <Slider label="Alumni relationships" value={A.alumni} min={0} max={2} step={1} onChange={(v) => upd((s) => { s.activities.alumni = v; })} format={(v) => ['Typical', 'Strong', 'Very strong'][v]} />
            <Slider label="Interview performance" value={A.interview} min={-1} max={1} step={0.25} onChange={(v) => upd((s) => { s.activities.interview = v; })} format={(v) => (v > 0 ? 'Above typical' : v < 0 ? 'Below typical' : 'Typical')} />
            <Slider label="Recruiting effort" value={A.effort} min={0} max={2} step={1} onChange={(v) => upd((s) => { s.activities.effort = v; })} format={(v) => ['Low', 'Typical', 'Very high'][v]} />
            <Check label="Compare: hypothetical STEM (engineering) undergraduate" value={sc.stem} onChange={(v) => upd((s) => { s.stem = v; })} />
          </Panel>
        </div>

        <div className="col" style={{ gap: 12, minWidth: 0 }}>
          <Panel title="Recruiting snapshot" sub={`Category access at current profile · ${school.short} calibrated to ${school.outcomes.cls}`}>
            <div className="stats">
              {(['biglaw', 'large', 'business', 'government', 'mid', 'clerk'] as Cat[]).map((c) => (
                <div className="stat" key={c}><span className="l">{CAT_SHORT[c]} access</span><span className="v">{pct(accOf(c).p)}</span><span className="s">{pct(accOf(c).lo)}–{pct(accOf(c).hi)}</span></div>
              ))}
              <div className="stat"><span className="l">Expected starting salary</span><span className="v">{fmt$(fj.start)}</span><span className="s">across simulated first jobs</span></div>
              <div className="stat"><span className="l">Not employed at 10 months</span><span className="v" style={{ color: 'var(--bad)' }}>{pct(fj.cat.unemployed ?? 0)}</span><span className="s">school base {pct(school.outcomes.counts.unemployed / school.outcomes.n)}</span></div>
            </div>
            <div className="note" style={{ marginTop: 8 }}>"Access" = probability of receiving at least one offer in that category given grades at the time it recruits (BigLaw uses 1L grades). Categories overlap; the first-job distribution below applies your preference order. Ranks used: 1L top {ranks.r1L.toFixed(0)}%, final top {ranks.rFinal.toFixed(0)}%.</div>
          </Panel>

          <Panel title="Summer employment" sub="Separate 1L and 2L selectors · unlikely selections are allowed but flagged">
            <div className="col" style={{ gap: 12 }}>{internRow('l1')}{internRow('l2')}</div>
          </Panel>

          <div className="grid g2">
            <Panel title="First-job distribution" sub="Mutually exclusive · your preference order">
              <HBars data={Object.entries(fj.cat).sort((x, y) => y[1] - x[1]).map(([k, v]) => ({ label: CAT_SHORT[k as Cat] ?? k, v, color: k === 'unemployed' ? C.coral : C.luke }))} />
            </Panel>
            {st.level !== 'explore' ? (
              <Panel title="Simulated graduation rank" sub={`Mode: ${a.mode}`}>
                <HBars data={rankDist} color={C.house} />
              </Panel>
            ) : (
              <Panel title="Next">
                <div className="note">Switch to <b>Analyze</b> for accessibility curves, rank distributions and the marginal value of each activity.</div>
                <button className="btn primary" style={{ marginTop: 10 }} onClick={() => st.setWs(3)}>Continue to Job Offers →</button>
              </Panel>
            )}
          </div>

          {st.level !== 'explore' && (
            <>
              <Panel title="Career accessibility curves" sub="P(at least one offer) by class rank · dashed = current graduation rank">
                <Lines data={curves} x="rank" refX={Math.round(ranks.rFinal)} xLabel="Class rank (top %)" lines={CURVE_CATS.map((c) => ({ key: c.key, label: CAT_SHORT[c.key], color: c.color }))} />
              </Panel>
              <Panel title="Marginal value analysis" sub="Change versus current profile (paired simulation, 1,500 draws each)">
                <table className="t">
                  <thead><tr><th>Change</th><th className="n">Δ BigLaw first job</th><th className="n">Δ Business / tech</th><th className="n">Δ Government</th><th className="n">Δ Unemployed</th><th className="n">Δ Expected start</th></tr></thead>
                  <tbody>{marginal.map((m) => (
                    <tr key={m.label}>
                      <td>{m.label}</td>
                      {[m.dBig, m.dBiz, m.dGov].map((d, i) => <td key={i} className="n" style={{ color: d > 0.005 ? 'var(--good)' : d < -0.005 ? 'var(--bad)' : undefined }}>{d >= 0 ? '+' : ''}{(d * 100).toFixed(1)} pts</td>)}
                      <td className="n" style={{ color: m.dUnemp < -0.005 ? 'var(--good)' : m.dUnemp > 0.005 ? 'var(--bad)' : undefined }}>{m.dUnemp >= 0 ? '+' : ''}{(m.dUnemp * 100).toFixed(1)} pts</td>
                      <td className="n" style={{ color: m.dStart > 1000 ? 'var(--good)' : m.dStart < -1000 ? 'var(--bad)' : undefined }}>{m.dStart >= 0 ? '+' : '−'}{fmt$(Math.abs(m.dStart))}</td>
                    </tr>
                  ))}</tbody>
                </table>
                <div className="note" style={{ marginTop: 6 }}>Activity effects are <b>research-informed assumptions</b> (adjustable in code/config), applied only to relevant pathways — e.g. mock trial affects litigation and prosecution employers, Tech Edge affects technology-relevant employers, prior political/regulatory work affects government and policy roles.</div>
              </Panel>
            </>
          )}

          {st.level === 'configure' && (
            <Section title="First-job preference order">
              <div className="note">Order used to choose among simulated offers (BigLaw first by default, per your stated preference).</div>
              <div className="col" style={{ marginTop: 8 }}>
                {sc.luke.prefOrder.map((c, i) => (
                  <div key={c} className="row"><span className="num muted" style={{ width: 18 }}>{i + 1}</span><span style={{ width: 180 }}>{CAT_SHORT[c as Cat]}</span>
                    <button className="btn sm" disabled={i === 0} onClick={() => upd((s) => { const o = s.luke.prefOrder; [o[i - 1], o[i]] = [o[i], o[i - 1]]; })}>↑</button>
                    <button className="btn sm" disabled={i === sc.luke.prefOrder.length - 1} onClick={() => upd((s) => { const o = s.luke.prefOrder; [o[i + 1], o[i]] = [o[i], o[i + 1]]; })}>↓</button>
                  </div>
                ))}
              </div>
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}
