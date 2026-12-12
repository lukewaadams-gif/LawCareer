import { useMemo, useState, type ReactNode } from 'react';
import {
  Area, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import type { Band } from '../engine/types';
import { downloadCSV, fmt$, pct } from './components';

export const PALETTE = ['#4f8dfb', '#c0880f', '#9b72f0', '#13a89a', '#dc6b58']; // validated (dark surface): fixed order
export const C = { luke: '#4f8dfb', evelyn: '#13a89a', house: '#9b72f0', amber: '#c0880f', coral: '#dc6b58', good: '#2fbf8a', grid: '#1e2b44', axis: '#7586a3' };

const axisProps = { stroke: C.axis, tick: { fill: C.axis, fontSize: 11 }, tickLine: false, axisLine: { stroke: '#22304a' } } as const;

function TT({ active, payload, label, fmt, labelFmt }: any) {
  if (!active || !payload?.length) return null;
  const seen = new Set<string>();
  return (
    <div className="chart-tt">
      <div className="h">{labelFmt ? labelFmt(label) : label}</div>
      {payload.filter((p: any) => p.name && !String(p.name).startsWith('_') && !seen.has(p.name) && seen.add(p.name)).map((p: any) => (
        <div className="r" key={p.name}><span className="row" style={{ gap: 5 }}><i style={{ width: 8, height: 3, background: p.color ?? p.stroke, display: 'inline-block', borderRadius: 2 }} />{p.name}</span><b>{fmt(Array.isArray(p.value) ? p.value[1] : p.value)}</b></div>
      ))}
    </div>
  );
}

export function Legend({ items, off, toggle }: { items: { key: string; label: string; color: string }[]; off?: Set<string>; toggle?: (k: string) => void }) {
  return (
    <div className="legend">
      {items.map((i) => (
        <span key={i.key} className={`li ${off?.has(i.key) ? 'off' : ''}`} onClick={() => toggle?.(i.key)}><i className="sw" style={{ background: i.color }} />{i.label}</span>
      ))}
    </div>
  );
}

export interface FanSeries { key: string; label: string; band: Band; color: string }

// Monte Carlo fan chart: 10–90 and 25–75 bands with median line; multiple series overlay.
export function FanChart({ series, ages, years, height = 240, fmt = fmt$, money = true, threshold, title, bands: bandsDefault = true, xFrom, xTo, transform }: {
  series: FanSeries[]; ages: number[]; years: number[]; height?: number; fmt?: (v: number) => string; money?: boolean; threshold?: { v: number; label: string };
  title?: ReactNode; bands?: boolean; xFrom?: number; xTo?: number; transform?: (v: number, year: number) => number;
}) {
  const [off, setOff] = useState<Set<string>>(new Set());
  const [bands, setBands] = useState(bandsDefault);
  const [range, setRange] = useState<'all' | '40' | '50'>('all');
  const tf = transform ?? ((v: number) => v);
  const data = useMemo(() => ages.map((a, i) => {
    const row: Record<string, number | number[]> = { age: a, year: years[i] };
    for (const s of series) {
      row[s.key] = tf(s.band.p50[i], years[i]);
      row[`_${s.key}_o`] = [tf(s.band.p10[i], years[i]), tf(s.band.p90[i], years[i])];
      row[`_${s.key}_i`] = [tf(s.band.p25[i], years[i]), tf(s.band.p75[i], years[i])];
    }
    return row;
  }).filter((r) => (xFrom == null || (r.age as number) >= xFrom) && (xTo == null || (r.age as number) <= xTo) && (range === 'all' || (r.age as number) <= +range)), [series, ages, years, xFrom, xTo, range, tf]);
  const toggle = (k: string) => setOff((o) => { const n = new Set(o); n.has(k) ? n.delete(k) : n.add(k); return n; });
  const exportCsv = () => downloadCSV('fan-chart.csv', ages.map((a, i) => {
    const r: Record<string, unknown> = { age: a, year: years[i] };
    for (const s of series) { r[`${s.key}_p10`] = s.band.p10[i]; r[`${s.key}_p25`] = s.band.p25[i]; r[`${s.key}_p50`] = s.band.p50[i]; r[`${s.key}_p75`] = s.band.p75[i]; r[`${s.key}_p90`] = s.band.p90[i]; }
    return r;
  }));
  return (
    <div>
      <div className="row" style={{ marginBottom: 6 }}>
        {title && <h3>{title}</h3>}
        {series.length > 1 ? <Legend items={series.map((s) => ({ key: s.key, label: s.label, color: s.color }))} off={off} toggle={toggle} /> : <span className="tiny muted">median, 25–75 and 10–90% bands</span>}
        <span className="spacer" />
        <button className={`btn sm ${bands ? 'on' : ''}`} onClick={() => setBands(!bands)} title="Probability bands">Bands</button>
        <select value={range} onChange={(e) => setRange(e.target.value as any)} title="Time range"><option value="all">To retirement</option><option value="50">To 50</option><option value="40">To 40</option></select>
        <button className="btn sm ghost" onClick={exportCsv} title="Export CSV">CSV</button>
      </div>
      <ResponsiveContainer width="100%" height={height}>
        <ComposedChart data={data} margin={{ top: 6, right: 12, bottom: 0, left: 4 }}>
          <CartesianGrid stroke={C.grid} vertical={false} />
          <XAxis dataKey="age" {...axisProps} />
          <YAxis {...axisProps} tickFormatter={(v) => (money ? fmt$(v) : fmt(v))} width={58} />
          <Tooltip content={<TT fmt={fmt} labelFmt={(a: number) => `Age ${a} · ${(data.find((d) => d.age === a)?.year as number) ?? ''}`} />} />
          {series.filter((s) => !off.has(s.key)).map((s) => [
            bands && <Area key={`${s.key}o`} dataKey={`_${s.key}_o`} stroke="none" fill={s.color} fillOpacity={0.1} isAnimationActive={false} name={`_${s.key}o`} />,
            bands && <Area key={`${s.key}i`} dataKey={`_${s.key}_i`} stroke="none" fill={s.color} fillOpacity={0.18} isAnimationActive={false} name={`_${s.key}i`} />,
            <Line key={s.key} dataKey={s.key} stroke={s.color} strokeWidth={2} dot={false} isAnimationActive={false} name={s.label} />,
          ])}
          {threshold && <ReferenceLine y={threshold.v} stroke={C.amber} strokeDasharray="4 4" label={{ value: threshold.label, fill: '#e3b341', fontSize: 11, position: 'insideTopLeft' }} />}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Lines({ data, x, lines, height = 220, yFmt = (v: number) => pct(v), xLabel, refX, xFmt }: {
  data: Record<string, number>[]; x: string; lines: { key: string; label: string; color: string; dash?: boolean }[]; height?: number; yFmt?: (v: number) => string; xLabel?: string; refX?: number; xFmt?: (v: number) => string;
}) {
  const [off, setOff] = useState<Set<string>>(new Set());
  const toggle = (k: string) => setOff((o) => { const n = new Set(o); n.has(k) ? n.delete(k) : n.add(k); return n; });
  return (
    <div>
      <div className="row" style={{ marginBottom: 4 }}>
        {lines.length > 1 && <Legend items={lines.map((l) => ({ key: l.key, label: l.label, color: l.color }))} off={off} toggle={toggle} />}
        <span className="spacer" />
        <button className="btn sm ghost" onClick={() => downloadCSV('chart.csv', data)}>CSV</button>
      </div>
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={data} margin={{ top: 6, right: 12, bottom: xLabel ? 14 : 0, left: 4 }}>
          <CartesianGrid stroke={C.grid} vertical={false} />
          <XAxis dataKey={x} {...axisProps} tickFormatter={xFmt} label={xLabel ? { value: xLabel, position: 'insideBottom', offset: -6, fill: C.axis, fontSize: 11 } : undefined} />
          <YAxis {...axisProps} tickFormatter={yFmt} width={52} />
          <Tooltip content={<TT fmt={yFmt} labelFmt={(v: number) => (xLabel ? `${xLabel}: ${xFmt ? xFmt(v) : v}` : v)} />} />
          {refX != null && <ReferenceLine x={refX} stroke={C.amber} strokeDasharray="3 3" />}
          {lines.filter((l) => !off.has(l.key)).map((l) => (
            <Line key={l.key} dataKey={l.key} name={l.label} stroke={l.color} strokeWidth={2} strokeDasharray={l.dash ? '5 4' : undefined} dot={false} isAnimationActive={false} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function HBars({ data, height, fmt = (v: number) => pct(v), color = C.luke, max }: { data: { label: string; v: number; v2?: number; color?: string }[]; height?: number; fmt?: (v: number) => string; color?: string; max?: number }) {
  const h = height ?? Math.max(120, data.length * 26 + 20);
  return (
    <ResponsiveContainer width="100%" height={h}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 40, bottom: 0, left: 4 }} barCategoryGap={4}>
        <XAxis type="number" hide domain={[0, max ?? 'auto']} />
        <YAxis type="category" dataKey="label" {...axisProps} width={150} />
        <Tooltip cursor={{ fill: 'rgba(255,255,255,0.03)' }} content={<TT fmt={fmt} />} />
        <Bar dataKey="v" name="Value" radius={[0, 4, 4, 0]} isAnimationActive={false} label={{ position: 'right', fill: '#a9b6cc', fontSize: 11, formatter: fmt }}>
          {data.map((d, i) => <Cell key={i} fill={d.color ?? color} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function GroupBars({ data, keys, height = 220, fmt = fmt$, stacked }: { data: Record<string, any>[]; keys: { key: string; label: string; color: string }[]; height?: number; fmt?: (v: number) => string; stacked?: boolean }) {
  return (
    <div>
      {keys.length > 1 && <Legend items={keys} />}
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 4 }} barGap={2}>
          <CartesianGrid stroke={C.grid} vertical={false} />
          <XAxis dataKey="label" {...axisProps} interval={0} />
          <YAxis {...axisProps} tickFormatter={fmt} width={58} />
          <Tooltip cursor={{ fill: 'rgba(255,255,255,0.03)' }} content={<TT fmt={fmt} />} />
          {keys.map((k) => <Bar key={k.key} dataKey={k.key} name={k.label} fill={k.color} stackId={stacked ? 's' : undefined} radius={stacked ? 0 : [4, 4, 0, 0]} isAnimationActive={false} stroke="#111a2b" strokeWidth={stacked ? 1 : 0} />)}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// Histogram + cumulative curve of a sorted per-simulation scalar
export function Distribution({ sorted, fmt = fmt$, color = C.house, threshold, height = 200, bins = 30, label }: { sorted: number[]; fmt?: (v: number) => string; color?: string; threshold?: number; height?: number; bins?: number; label?: string }) {
  const data = useMemo(() => {
    if (!sorted.length) return [];
    const lo = sorted[Math.floor(sorted.length * 0.01)], hi = sorted[Math.floor(sorted.length * 0.99)];
    const w = (hi - lo) / bins || 1;
    const counts = new Array(bins).fill(0);
    for (const v of sorted) { const b = Math.min(bins - 1, Math.max(0, Math.floor((v - lo) / w))); counts[b]++; }
    let cum = 0;
    return counts.map((c, i) => { cum += c; return { x: lo + (i + 0.5) * w, share: c / sorted.length, cdf: cum / sorted.length }; });
  }, [sorted, bins]);
  if (!data.length) return <div className="empty">No data</div>;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={data} margin={{ top: 6, right: 12, bottom: 0, left: 4 }}>
        <CartesianGrid stroke={C.grid} vertical={false} />
        <XAxis dataKey="x" {...axisProps} tickFormatter={fmt} type="number" domain={['dataMin', 'dataMax']} />
        <YAxis yAxisId="a" {...axisProps} tickFormatter={(v) => pct(v)} width={44} />
        <Tooltip content={<TT fmt={(v: number) => pct(v, 1)} labelFmt={(x: number) => `${label ?? 'Value'} ≈ ${fmt(x)}`} />} />
        <Bar yAxisId="a" dataKey="share" name="Share of simulations" fill={color} radius={[3, 3, 0, 0]} isAnimationActive={false} />
        <Line yAxisId="a" dataKey="cdf" name="Cumulative (≤ x)" stroke="#e6ecf5" strokeWidth={1.5} dot={false} isAnimationActive={false} strokeDasharray="3 3" />
        {threshold != null && <ReferenceLine yAxisId="a" x={threshold} stroke={C.amber} strokeDasharray="4 4" />}
      </ComposedChart>
    </ResponsiveContainer>
  );
}
