import { useEffect, useState, type ReactNode } from 'react';
import { EVIDENCE_LABEL, EVIDENCE_SHORT, SOURCE_BY_ID, type EvidenceClass } from '../data/sources';
import { useStore } from '../state/store';

// ───────── formatting ─────────
export const fmt$ = (v: number | null | undefined, digits = 0): string => {
  if (v == null || !Number.isFinite(v)) return '—';
  const a = Math.abs(v), s = v < 0 ? '−' : '';
  if (a >= 1e6) return `${s}$${(a / 1e6).toFixed(a >= 1e7 ? 1 : 2)}M`;
  if (a >= 1e4) return `${s}$${Math.round(a / 1e3).toLocaleString()}k`;
  if (a >= 1000) return `${s}$${(a / 1e3).toFixed(1)}k`;
  return `${s}$${a.toFixed(digits)}`;
};
export const fmtFull$ = (v: number) => (Number.isFinite(v) ? `${v < 0 ? '−' : ''}$${Math.round(Math.abs(v)).toLocaleString()}` : '—');
export const pct = (v: number | null | undefined, d = 0): string => (v == null || !Number.isFinite(v) ? '—' : `${(v * 100).toFixed(d)}%`);
export const pctSmart = (v: number) => (v < 0.01 && v > 0 ? `${(v * 100).toFixed(1)}%` : pct(v));

// Nominal toggle: deterministic inflation at the scenario's mean rate (documented approximation).
export function useMoney() {
  const real = useStore((s) => s.real);
  const infl = useStore((s) => s.sc().economy.inflation);
  return (v: number, year: number) => (real ? v : v * Math.pow(1 + infl, year - 2026));
}

// ───────── controls ─────────
export function Seg<T extends string>({ value, options, onChange, big }: { value: T; options: { value: T; label: ReactNode; title?: string }[]; onChange: (v: T) => void; big?: boolean }) {
  return (
    <div className={`seg ${big ? 'big' : ''}`} role="tablist">
      {options.map((o) => (
        <button key={o.value} className={o.value === value ? 'on' : ''} title={o.title} onClick={() => onChange(o.value)} role="tab" aria-selected={o.value === value}>{o.label}</button>
      ))}
    </div>
  );
}

export function NumInput({ value, onChange, min, max, step = 1, width, suffix }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; width?: number; suffix?: string }) {
  const [txt, setTxt] = useState(String(value));
  useEffect(() => setTxt(String(Math.round(value * 1e6) / 1e6)), [value]);
  const commit = () => {
    let v = parseFloat(txt.replace(/[$,%\s]/g, ''));
    if (!Number.isFinite(v)) { setTxt(String(value)); return; }
    if (min != null) v = Math.max(min, v);
    if (max != null) v = Math.min(max, v);
    onChange(v);
  };
  return (
    <span className="row" style={{ gap: 3 }}>
      <input type="number" value={txt} step={step} min={min} max={max} style={width ? { width } : undefined}
        onChange={(e) => setTxt(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') commit(); }} />
      {suffix && <span className="tiny muted">{suffix}</span>}
    </span>
  );
}

export function Slider({ label, value, onChange, min, max, step = 1, format, chips, ev, hint }: {
  label: ReactNode; value: number; onChange: (v: number) => void; min: number; max: number; step?: number; format?: (v: number) => string; chips?: number[]; ev?: EvidenceClass; hint?: ReactNode;
}) {
  return (
    <div className="field slider">
      <div className="top">
        <span className="lbl">{label}{ev && <Ev cls={ev} />}</span>
        <span className="row" style={{ gap: 6 }}>
          {format && <span className="small num dim">{format(value)}</span>}
          <NumInput value={value} onChange={onChange} min={min} max={max} step={step} width={70} />
        </span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} aria-label={typeof label === 'string' ? label : undefined} />
      {chips && (
        <div className="chips">{chips.map((c) => <button key={c} className={`chip ${c === value ? 'on' : ''}`} onClick={() => onChange(c)}>{format ? format(c) : c}</button>)}</div>
      )}
      {hint && <div className="note">{hint}</div>}
    </div>
  );
}

export function Field({ label, children, ev, title }: { label: ReactNode; children: ReactNode; ev?: EvidenceClass; title?: string }) {
  return (
    <div className="field" title={title}>
      <span className="lbl">{label}{ev && <Ev cls={ev} />}</span>
      <span className="ctl">{children}</span>
    </div>
  );
}

export function MoneyField({ label, value, onChange, step = 1000, ev, min = 0, max }: { label: ReactNode; value: number; onChange: (v: number) => void; step?: number; ev?: EvidenceClass; min?: number; max?: number }) {
  return <Field label={label} ev={ev}><NumInput value={value} onChange={onChange} step={step} min={min} max={max} width={96} /></Field>;
}

export function Check({ label, value, onChange, title }: { label: ReactNode; value: boolean; onChange: (v: boolean) => void; title?: string }) {
  return (
    <label className="check" title={title}><input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />{label}</label>
  );
}

export function Select<T extends string>({ value, options, onChange, width }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; width?: number }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value as T)} style={width ? { width } : undefined}>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

// ───────── display ─────────
export function Ev({ cls, src }: { cls: EvidenceClass; src?: string }) {
  const s = src ? SOURCE_BY_ID[src] : undefined;
  const title = `${EVIDENCE_LABEL[cls]}${s ? ` — ${s.title} (${s.publisher}${s.year ? `, ${s.year}` : ''})${s.limitations ? `\n${s.limitations}` : ''}` : ''}`;
  return <span className={`badge ${EVIDENCE_SHORT[cls]}`} title={title}>{EVIDENCE_SHORT[cls]}</span>;
}

export function Src({ id }: { id: string }) {
  const s = SOURCE_BY_ID[id];
  if (!s) return null;
  return <Ev cls={s.cls} src={id} />;
}

export function Panel({ title, right, children, className, sub }: { title?: ReactNode; right?: ReactNode; children: ReactNode; className?: string; sub?: ReactNode }) {
  return (
    <div className={`panel ${className ?? ''}`}>
      {(title || right) && (
        <div className="ph">
          <div className="col" style={{ gap: 0 }}>{title && <h3>{title}</h3>}{sub && <span className="tiny muted">{sub}</span>}</div>
          <span className="spacer" />{right}
        </div>
      )}
      {children}
    </div>
  );
}

export function Section({ title, children, open = true, right }: { title: ReactNode; children: ReactNode; open?: boolean; right?: ReactNode }) {
  return (
    <details className="section" open={open}>
      <summary>{title}<span className="spacer" style={{ flex: 1 }} />{right}</summary>
      <div className="body">{children}</div>
    </details>
  );
}

export function Stat({ label, value, sub, color }: { label: ReactNode; value: ReactNode; sub?: ReactNode; color?: string }) {
  return (
    <div className="stat">
      <span className="l">{label}</span>
      <span className="v" style={color ? { color } : undefined}>{value}</span>
      {sub && <span className="s">{sub}</span>}
    </div>
  );
}

export function ProbPill({ p }: { p: number }) {
  const cls = p >= 0.6 ? 'good' : p >= 0.25 ? 'mid' : p > 0 ? 'bad' : 'neutral';
  return <span className={`pill ${cls}`}>{pctSmart(p)}</span>;
}

export function RangeBar({ lo, mid, hi, max = 1 }: { lo: number; mid: number; hi: number; max?: number }) {
  const x = (v: number) => `${Math.max(0, Math.min(100, (v / max) * 100))}%`;
  return (
    <div className="range" title={`${pctSmart(lo)} – ${pctSmart(hi)} (central ${pctSmart(mid)})`}>
      <div className="track" />
      <div className="span" style={{ left: x(lo), width: `calc(${x(hi)} - ${x(lo)})` }} />
      <div className="pt" style={{ left: x(mid) }} />
    </div>
  );
}

export function Bar({ v, max = 1, color }: { v: number; max?: number; color?: string }) {
  return <div className="bar"><i style={{ width: `${Math.max(0, Math.min(100, (v / max) * 100))}%`, background: color }} /></div>;
}

export function Drawer({ title, onClose, children, wide, right }: { title: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean; right?: ReactNode }) {
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [onClose]);
  return (
    <>
      <div className="drawer-bg" onClick={onClose} />
      <aside className={`drawer ${wide ? 'wide' : ''}`} role="dialog" aria-label={typeof title === 'string' ? title : 'panel'}>
        <div className="dh"><h2>{title}</h2><span className="spacer" />{right}<button className="btn ghost" onClick={onClose} aria-label="Close">✕</button></div>
        <div className="db">{children}</div>
      </aside>
    </>
  );
}

export function useSort<T>(rows: T[], initial: { key: string; dir: 1 | -1 }, getters: Record<string, (r: T) => number | string>) {
  const [sort, setSort] = useState(initial);
  const g = getters[sort.key];
  const sorted = g ? [...rows].sort((a, b) => { const x = g(a), y = g(b); return (x < y ? -1 : x > y ? 1 : 0) * sort.dir; }) : rows;
  const th = (key: string, label: ReactNode, cls = '') => (
    <th className={`sortable ${cls}`} onClick={() => setSort({ key, dir: sort.key === key ? (-sort.dir as 1 | -1) : -1 })}>
      {label}{sort.key === key ? (sort.dir === 1 ? ' ▲' : ' ▼') : ''}
    </th>
  );
  return { sorted, th };
}

export function downloadCSV(name: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  const keys = Object.keys(rows[0]);
  const csv = [keys.join(','), ...rows.map((r) => keys.map((k) => JSON.stringify(r[k] ?? '')).join(','))].join('\n');
  download(name, csv, 'text/csv');
}

// In the hosted artifact viewer, files go through the platform's `downloads` capability; elsewhere a plain link.
let dlCap: Promise<any> | null = null;
function downloadsCap(): Promise<any> {
  const c = (window as any).claude;
  if (!c?.use) return Promise.resolve(null);
  if (!dlCap) dlCap = Promise.race([c.use('downloads').catch(() => null), new Promise((r) => setTimeout(() => r(null), 3000))]);
  return dlCap;
}

export async function download(name: string, text: string, type = 'application/json') {
  const cap = await downloadsCap();
  if (cap) {
    try { await cap.save({ filename: name, data: text }); } catch { /* declined or refused */ }
    return;
  }
  try {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  } catch { /* downloads blocked */ }
}

// Two-step confirmation button (window.confirm is blocked in sandboxed viewers).
export function ConfirmButton({ label, confirmLabel = 'Click again to confirm', onConfirm, className = 'btn sm ghost', disabled }: { label: ReactNode; confirmLabel?: ReactNode; onConfirm: () => void; className?: string; disabled?: boolean }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), 4000); return () => clearTimeout(t); }, [armed]);
  return <button className={`${className} ${armed ? 'danger' : ''}`} disabled={disabled} onClick={() => { if (armed) { setArmed(false); onConfirm(); } else setArmed(true); }}>{armed ? confirmLabel : label}</button>;
}

// Copy text to the clipboard (downloads may be blocked in sandboxed viewers).
export function CopyButton({ text, label = 'Copy JSON', className = 'btn' }: { text: () => string; label?: ReactNode; className?: string }) {
  const [done, setDone] = useState<string | null>(null);
  return <button className={className} onClick={async () => { try { await navigator.clipboard.writeText(text()); setDone('Copied'); } catch { setDone('Copy blocked'); } setTimeout(() => setDone(null), 2000); }}>{done ?? label}</button>;
}
