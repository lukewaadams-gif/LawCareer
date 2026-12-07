import React, { useEffect, useState } from 'react';
import { useStore } from '../state/store';
import { META, fmtVal, type Fmt } from '../engine/registry';
import { getPath } from '../engine/defaults';
import { DEFAULTS } from '../engine/defaults';
import { EVIDENCE_LABEL, sourceById, type Evidence, type Confidence } from '../data/sources';

export function EvidenceBadge({ ev, conf, src }: { ev: Evidence; conf?: Confidence; src?: string[] }) {
  const titles = (src ?? []).map((s) => sourceById(s)?.title).filter(Boolean).join('\n');
  return (
    <span className={`badge ev-${ev} ${conf === 'low' ? 'conf-low' : ''}`} title={`${EVIDENCE_LABEL[ev]}${conf ? ` · ${conf} confidence` : ''}${titles ? `\n${titles}` : ''}`}>
      <span className="dot" />{EVIDENCE_LABEL[ev].split(' ')[0]}{conf ? ` · ${conf}` : ''}
    </span>
  );
}

// Slider + number input bound to an assumption path, with lock, reset, and evidence badge.
export function Ctl({ path, label, min, max, step, fmt, help, compact }: { path: string; label?: string; min?: number; max?: number; step?: number; fmt?: Fmt; help?: string; compact?: boolean }) {
  const meta = META.get(path);
  const v = useStore((s) => getPath(s.a, path)) as number | null;
  const set = useStore((s) => s.set);
  const reset = useStore((s) => s.reset);
  const locked = useStore((s) => s.locks.includes(path));
  const toggleLock = useStore((s) => s.toggleLock);
  const lo = min ?? meta?.min ?? 0, hi = max ?? meta?.max ?? 100, st = step ?? meta?.step ?? 1, f = fmt ?? meta?.fmt ?? 'n';
  const isPct = f === '%';
  const [txt, setTxt] = useState('');
  useEffect(() => { setTxt(v == null ? '' : String(isPct ? +(v * 100).toFixed(4) : v)); }, [v, isPct]);
  const def = getPath(DEFAULTS, path);
  const changed = JSON.stringify(def) !== JSON.stringify(v);
  const commit = (s: string) => {
    const x = parseFloat(s);
    if (!Number.isFinite(x)) return;
    set(path, isPct ? x / 100 : x);
  };
  return (
    <div className={`ctl ${locked ? 'locked' : ''}`}>
      <div className="ctl-top">
        <label htmlFor={`c-${path}`}>{label ?? meta?.label ?? path}</label>
        {meta && !compact && <EvidenceBadge ev={meta.ev} conf={meta.conf} src={meta.src} />}
        <button className={`icon-btn ${locked ? 'on' : ''}`} title={locked ? 'Unlock' : 'Lock (protect from edits and resets)'} aria-label="lock" onClick={() => toggleLock(path)}>{locked ? '🔒' : '🔓'}</button>
        <button className="icon-btn" title={`Reset to default (${fmtVal(def, f)})`} aria-label="reset" disabled={!changed || locked} onClick={() => reset(path)} style={{ visibility: changed ? 'visible' : 'hidden' }}>↺</button>
      </div>
      <div className="ctl-row">
        <input type="range" min={lo} max={hi} step={st} value={v ?? lo} disabled={locked} onChange={(e) => set(path, parseFloat(e.target.value))} aria-label={label ?? meta?.label} />
        <input id={`c-${path}`} type="number" value={txt} disabled={locked} step={isPct ? st * 100 : st} onChange={(e) => setTxt(e.target.value)} onBlur={(e) => commit(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && commit((e.target as HTMLInputElement).value)} />
        <span className="small muted" style={{ width: 54 }}>{isPct ? '%' : f === '$' ? 'USD' : ''}</span>
      </div>
      {(help ?? meta?.help) && !compact && <div className="help">{help ?? meta?.help}</div>}
    </div>
  );
}

export function Sel<T extends string | number | boolean>({ path, label, options, help }: { path: string; label: string; options: { value: T; label: string }[]; help?: string }) {
  const v = useStore((s) => getPath(s.a, path));
  const set = useStore((s) => s.set);
  const locked = useStore((s) => s.locks.includes(path));
  return (
    <div className="ctl">
      <div className="ctl-top"><label>{label}</label></div>
      <div className="ctl-row">
        <select className="inp wide" value={String(v)} disabled={locked} onChange={(e) => { const o = options.find((x) => String(x.value) === e.target.value); set(path, o ? o.value : e.target.value); }}>
          {options.map((o) => <option key={String(o.value)} value={String(o.value)}>{o.label}</option>)}
        </select>
      </div>
      {help && <div className="help">{help}</div>}
    </div>
  );
}

export function Toggle({ path, label, help }: { path: string; label: string; help?: string }) {
  const v = !!useStore((s) => getPath(s.a, path));
  const set = useStore((s) => s.set);
  return (
    <div className="ctl">
      <div className="ctl-top">
        <label>{label}</label>
        <div className="seg"><button className={v ? 'on' : ''} onClick={() => set(path, true)}>Yes</button><button className={!v ? 'on' : ''} onClick={() => set(path, false)}>No</button></div>
      </div>
      {help && <div className="help">{help}</div>}
    </div>
  );
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return <div className="seg" role="group">{options.map((o) => <button key={o.value} className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)}>{o.label}</button>)}</div>;
}

export function Card({ title, sub, children, right, className }: { title?: React.ReactNode; sub?: React.ReactNode; children: React.ReactNode; right?: React.ReactNode; className?: string }) {
  return (
    <section className={`card ${className ?? ''}`}>
      {(title || right) && <div className="card-head"><div>{title && <h3>{title}</h3>}{sub && <div className="sub" style={{ marginBottom: 0 }}>{sub}</div>}</div>{right}</div>}
      {children}
    </section>
  );
}

export function Stat({ label, value, range, title }: { label: string; value: React.ReactNode; range?: React.ReactNode; title?: string }) {
  return <div className="stat" title={title}><div className="label">{label}</div><div className="value">{value}</div>{range && <div className="range">{range}</div>}</div>;
}

export function PageHead({ title, children, right }: { title: string; children?: React.ReactNode; right?: React.ReactNode }) {
  return <div className="page-head"><div><h1>{title}</h1>{children && <p>{children}</p>}</div>{right}</div>;
}

export function ResetGroup({ prefix, label = 'Reset section' }: { prefix: string | string[]; label?: string }) {
  const r = useStore((s) => s.resetPrefix);
  return <button className="btn sm" onClick={() => (Array.isArray(prefix) ? prefix : [prefix]).forEach(r)}>{label}</button>;
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string }[]; value: T; onChange: (t: T) => void }) {
  return <div className="tabs" role="tablist">{tabs.map((t) => <button key={t.id} role="tab" aria-selected={t.id === value} className={t.id === value ? 'on' : ''} onClick={() => onChange(t.id)}>{t.label}</button>)}</div>;
}

export function NeedsRun({ children }: { children: React.ReactNode }) {
  const mc = useStore((s) => s.mc);
  const running = useStore((s) => s.running);
  const run = useStore((s) => s.run);
  if (!mc) return <div className="card"><p className="muted">{running ? 'Running simulations…' : 'No simulation results yet.'}</p>{!running && <button className="btn primary" onClick={run}>Run simulation</button>}</div>;
  return <>{children}</>;
}

export function useRealLabel() {
  const real = useStore((s) => s.real);
  return real ? 'today’s dollars (2026)' : 'nominal dollars';
}
