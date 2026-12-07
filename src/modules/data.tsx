import { Fragment, useState } from 'react';
import { useStore } from '../state/store';
import { Card, PageHead, EvidenceBadge } from '../ui/components';
import { EVIDENCE_LABEL, type Evidence } from '../data/sources';
import { cloneDB } from '../data/db';
import { REGISTRY } from '../engine/registry';

export function DataMethods() {
  const db = useStore((s) => s.db);
  const edited = useStore((s) => s.dbEdited);
  const { setDB, resetDB } = useStore.getState();
  const [ev, setEv] = useState<Evidence | 'all'>('all');
  const [q, setQ] = useState('');
  const [txt, setTxt] = useState('');
  const [msg, setMsg] = useState('');
  const sources = db.sources.filter((s) => (ev === 'all' || s.evidence === ev) && (!q || `${s.title} ${s.publisher} ${s.id}`.toLowerCase().includes(q.toLowerCase())));
  const counts = REGISTRY.reduce((m, r) => ((m[r.ev] = (m[r.ev] ?? 0) + 1), m), {} as Record<string, number>);
  const exportDB = async () => {
    const s = JSON.stringify(db, (_k, v) => (v === Infinity ? 'Infinity' : v), 1);
    try { await navigator.clipboard.writeText(s); setMsg('Research database copied to clipboard.'); } catch { setTxt(s); setMsg('Clipboard unavailable: JSON placed in the editor below.'); }
  };
  const importDB = () => {
    try { const j = cloneDB(JSON.parse(txt)); if (!j.schools || !j.lukeNodes || !j.locations || !j.tax) throw new Error('missing schools / lukeNodes / locations / tax'); setDB({ ...db, ...j }); setMsg('Research database replaced. Simulations re-run with the edited data.'); }
    catch (e: any) { setMsg(`Import failed: ${e.message}`); }
  };
  return (
    <>
      <PageHead title="Data & methods">What the model uses, where it came from, and how sure we are. Every default is classified by evidence type; low-confidence items are marked with dashed badges throughout the app.</PageHead>
      <div className="grid g2">
        <Card title="How the simulation works">
          <ol className="small" style={{ paddingLeft: 18, margin: 0, display: 'grid', gap: 6 }}>
            <li><b>Admission & aid.</b> Admission probability is a logistic function of an LSAT/GPA index against each school's 25th/50th/75th percentiles, anchored to its acceptance rate. Merit aid scales from the school's median grant. Conditional scholarships are kept or reduced based on 1L rank.</li>
            <li><b>Grades.</b> 1L rank is drawn around your expected percentile with wide uncertainty (law grades are weakly predicted by LSAT/GPA). Graduation rank moves from 1L rank with smaller noise.</li>
            <li><b>Bar.</b> A logit in graduation rank, calibrated so the class average equals the school's first-time California pass rate. Up to three attempts; repeat odds are lower.</li>
            <li><b>First job.</b> A multinomial logit over the 14 ABA outcome categories. Intercepts are fit (iterative proportional fitting) so a class with ranks spread evenly reproduces each school's observed outcomes exactly. 1L rank dominates firm and clerkship hiring; graduation rank matters more elsewhere. Your profile, targets, Tech Edge, the hiring cycle and a recession at OCI shift utilities.</li>
            <li><b>Careers.</b> Annual Markov transitions on a role graph (Luke: 60+ roles; Evelyn: 25). Pay follows tenure scales in 2026 dollars with persistent individual dispersion and raise noise, location multipliers, recession-sensitive bonuses and lognormal equity. Layoffs, burnout, maximum tenures (clerkships, PhD), relocation and strategies alter paths.</li>
            <li><b>Household.</b> Annual cash flow with 2026 federal law (OBBBA brackets, SALT cap and phase-down, CTC), state and local taxes, FICA/SDI, pre-tax savings, pensions (PEPRA, SFERS, CalSTRS, FERS) and approximate Social Security. Spending scales with income through a lifestyle-creep elasticity; childcare and rents vary by location.</li>
            <li><b>Debt & housing.</b> OBBBA loan limits, tiered standard plan, RAP, PSLF with policy risk, refinancing, prepayment. Home purchases test lender qualification and a stricter comfort rule; prices follow location appreciation with shocks.</li>
            <li><b>Macro & Monte Carlo.</b> A two-state recession chain correlates hiring, layoffs, bonuses, stock returns, inflation and home prices. Each simulation uses seeded, independent random streams so results are reproducible and scenario comparisons use common random numbers.</li>
          </ol>
        </Card>
        <Card title="Known limitations">
          <ul className="small" style={{ paddingLeft: 18, margin: 0, display: 'grid', gap: 6 }}>
            <li>School websites and ABA PDFs could not be fetched directly from this environment; school figures come from search-result summaries of those documents and are marked medium/low confidence. Verify against each school's ABA 509 report and Employment Summary.</li>
            <li>Santa Clara's grading curve and the exact conditions on its scholarships are not verified. Check your award letter.</li>
            <li>California 2026 tax brackets are inferred by indexing the 2024 schedule.</li>
            <li>Whether Sunnyvale positions pay into Social Security, and how your 2024–26 Philadelphia period affects UC residency, are open questions. Both are toggles.</li>
            <li>Career transition hazards, in-house and policy pay beyond published surveys, factor loadings in the access model, and funnel conversion ratios are research-informed or illustrative assumptions, not measured facts.</li>
            <li>The model does not capture job satisfaction, health, relationships, or the meaning of the work, all of which may matter more than anything here.</li>
          </ul>
        </Card>
        <Card title="Assumption mix" sub={`${REGISTRY.length} adjustable inputs by evidence type`}>
          <div className="kv">{Object.entries(counts).map(([k, v]) => <Fragment key={k}><span><EvidenceBadge ev={k as Evidence} /> {EVIDENCE_LABEL[k as Evidence]}</span><span>{v}</span></Fragment>)}</div>
        </Card>
        <Card title="Edit the research database" sub={edited ? 'Using an edited database' : 'Using the built-in database (version ' + db.version + ')'}>
          <div className="row" style={{ marginBottom: 8 }}>
            <button className="btn sm" onClick={exportDB}>Copy database JSON</button>
            <button className="btn sm" onClick={() => setTxt(JSON.stringify(db, (_k, v) => (v === Infinity ? 'Infinity' : v), 1))}>Open in editor</button>
            <button className="btn sm primary" disabled={!txt.trim()} onClick={importDB}>Apply edited JSON</button>
            {edited && <button className="btn sm" onClick={() => { resetDB(); setMsg('Restored built-in database.'); }}>Restore built-in</button>}
          </div>
          {msg && <p className="small note neutral">{msg}</p>}
          <textarea className="code" value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="Schools (outcomes, tuition, curves), career nodes (pay, hazards, transitions), locations, tax parameters and sources." />
        </Card>
      </div>
      <Card title="Sources" sub={`${db.sources.length} entries`} right={<div className="row"><input className="inp" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} /><select className="inp" value={ev} onChange={(e) => setEv(e.target.value as any)}><option value="all">All evidence types</option>{Object.entries(EVIDENCE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>}>
        <div className="scroll" style={{ maxHeight: 640 }}><table className="t">
          <thead><tr><th>Source</th><th>Publisher</th><th>Date</th><th>Type</th><th>Population / method</th></tr></thead>
          <tbody>{sources.map((s) => <tr key={s.id}><td>{s.url ? <a href={s.url} target="_blank" rel="noreferrer">{s.title}</a> : s.title}<div className="tiny muted">{s.id}{s.retrieval ? ` · ${s.retrieval}` : ''}</div></td><td className="small">{s.publisher}</td><td className="small">{s.date}</td><td><EvidenceBadge ev={s.evidence} /></td><td className="small">{s.population}{s.method ? ` · ${s.method}` : ''}</td></tr>)}</tbody>
        </table></div>
      </Card>
    </>
  );
}
