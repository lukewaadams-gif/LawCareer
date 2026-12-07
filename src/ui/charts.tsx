import React, { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer, ComposedChart, Area, Line, XAxis, YAxis, CartesianGrid, Tooltip, AreaChart, BarChart, Bar, ScatterChart, Scatter, ZAxis,
  Sankey, Layer, Rectangle, ReferenceLine, Cell,
} from 'recharts';
import { money } from '../engine/registry';
import type { Band } from '../engine/montecarlo';

// Resolve CSS custom properties so SVG marks follow the light/dark theme.
const VARS = ['--c1', '--c2', '--c3', '--c4', '--c5', '--c6', '--c7', '--c8', '--s1', '--s2', '--s3', '--s4', '--s5', '--s6', '--s7', '--ink', '--ink2', '--ink3', '--grid', '--panel', '--rule', '--accent'];
export type Theme = Record<string, string>;
function readTheme(): Theme {
  const cs = getComputedStyle(document.documentElement);
  return Object.fromEntries(VARS.map((v) => [v.slice(2), cs.getPropertyValue(v).trim() || '#888']));
}
export function useTheme(): Theme {
  const [t, setT] = useState<Theme>(() => (typeof document !== 'undefined' ? readTheme() : {}));
  useEffect(() => {
    const upd = () => setT(readTheme());
    const mo = new MutationObserver(upd);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class', 'style'] });
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    mq?.addEventListener?.('change', upd);
    return () => { mo.disconnect(); mq?.removeEventListener?.('change', upd); };
  }, []);
  return t;
}
export const CAT = (t: Theme) => [t.c1, t.c2, t.c3, t.c4, t.c5, t.c6, t.c7, t.c8];

export type Fmt = (v: number) => string;
export const fmtMoney: Fmt = (v) => money(v);
export const fmtPct: Fmt = (v) => `${Math.round(v * 100)}%`;
export const fmtNum: Fmt = (v) => (Math.abs(v) >= 100 ? Math.round(v).toLocaleString() : v.toFixed(1));

const axisProps = (t: Theme) => ({ stroke: t.rule, tick: { fill: t.ink3, fontSize: 11 }, tickLine: false });

export function Legend({ items }: { items: { label: string; color: string; dash?: boolean }[] }) {
  return <div className="legend">{items.map((i) => <span key={i.label}><span className="sw" style={{ background: i.dash ? 'transparent' : i.color, border: i.dash ? `2px dashed ${i.color}` : undefined }} />{i.label}</span>)}</div>;
}

function TT({ active, payload, label, fmt, xLabel, rows }: any) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="tt">
      <div className="h">{xLabel ? `${xLabel} ${label}` : label}{p.year ? <span className="muted"> · {p.year}</span> : null}</div>
      {(rows ? rows(p) : payload.map((x: any) => ({ label: x.name, value: Array.isArray(x.value) ? `${fmt(x.value[0])} – ${fmt(x.value[1])}` : fmt(x.value), color: x.color || x.stroke || x.fill }))).map((r: any) => (
        <div className="row" key={r.label}><span><span className="sw" style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: r.color, marginRight: 6 }} />{r.label}</span><b>{r.value}</b></div>
      ))}
    </div>
  );
}

// Fan chart: 5–95 and 25–75 percentile bands with the median, optional overlay medians.
export function FanChart({ bands, fmt = fmtMoney, height = 280, overlays = [], xKey = 'age', refX, showP99 = false }: { bands: Band[]; fmt?: Fmt; height?: number; overlays?: { label: string; bands: Band[]; color?: string }[]; xKey?: 'age' | 'year'; refX?: { x: number; label: string }[]; showP99?: boolean }) {
  const t = useTheme();
  const data = useMemo(() => bands.map((b, i) => {
    const row: any = { age: b.age, year: b.year, outer: [b.p[5], b.p[95]], inner: [b.p[25], b.p[75]], p10: b.p[10], p90: b.p[90], median: b.p[50], mean: b.mean, p99: b.p[99] };
    overlays.forEach((o, k) => (row[`o${k}`] = o.bands[i]?.p[50]));
    return row;
  }), [bands, overlays]);
  const cols = CAT(t);
  return (
    <div className="chart-wrap">
      <Legend items={[{ label: 'Median', color: t.s6 }, { label: '25th–75th percentile', color: t.s3 }, { label: '5th–95th percentile', color: t.s1 }, ...overlays.map((o, k) => ({ label: `${o.label} (median)`, color: o.color ?? cols[(k + 1) % 8], dash: true })), ...(showP99 ? [{ label: '99th percentile', color: t.ink3, dash: true }] : [])]} />
      <ResponsiveContainer width="100%" height={height}>
        <ComposedChart data={data} margin={{ top: 6, right: 12, left: 4, bottom: 0 }}>
          <CartesianGrid stroke={t.grid} vertical={false} />
          <XAxis dataKey={xKey} {...axisProps(t)} minTickGap={18} />
          <YAxis {...axisProps(t)} tickFormatter={fmt} width={64} />
          <Tooltip content={<TT fmt={fmt} xLabel={xKey === 'age' ? 'Age' : 'Year'} rows={(p: any) => [
            { label: '95th', value: fmt(p.outer[1]), color: t.s1 }, { label: '75th', value: fmt(p.inner[1]), color: t.s3 }, { label: 'Median', value: fmt(p.median), color: t.s6 },
            { label: '25th', value: fmt(p.inner[0]), color: t.s3 }, { label: '5th', value: fmt(p.outer[0]), color: t.s1 }, { label: 'Mean', value: fmt(p.mean), color: t.ink3 },
            ...overlays.map((o, k) => ({ label: o.label, value: fmt(p[`o${k}`]), color: o.color ?? cols[(k + 1) % 8] })),
          ]} />} />
          {refX?.map((r) => <ReferenceLine key={r.label} x={r.x} stroke={t.ink3} strokeDasharray="3 3" label={{ value: r.label, fill: t.ink3, fontSize: 10, position: 'insideTopLeft' }} />)}
          <Area dataKey="outer" stroke="none" fill={t.s1} fillOpacity={0.9} isAnimationActive={false} name="5–95%" />
          <Area dataKey="inner" stroke="none" fill={t.s3} fillOpacity={0.9} isAnimationActive={false} name="25–75%" />
          <Line dataKey="median" stroke={t.s6} strokeWidth={2} dot={false} isAnimationActive={false} name="Median" />
          {showP99 && <Line dataKey="p99" stroke={t.ink3} strokeWidth={1.5} strokeDasharray="4 3" dot={false} isAnimationActive={false} name="99th" />}
          {overlays.map((o, k) => <Line key={k} dataKey={`o${k}`} stroke={o.color ?? cols[(k + 1) % 8]} strokeWidth={2} strokeDasharray="6 3" dot={false} isAnimationActive={false} name={o.label} />)}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function LinesChart({ data, series, fmt = fmtMoney, height = 260, xKey = 'age', yDomain }: { data: any[]; series: { key: string; label: string; color?: string; dash?: boolean }[]; fmt?: Fmt; height?: number; xKey?: string; yDomain?: [any, any] }) {
  const t = useTheme(); const cols = CAT(t);
  return (
    <div className="chart-wrap">
      {series.length > 1 && <Legend items={series.map((s, i) => ({ label: s.label, color: s.color ?? cols[i % 8], dash: s.dash }))} />}
      <ResponsiveContainer width="100%" height={height}>
        <ComposedChart data={data} margin={{ top: 6, right: 12, left: 4, bottom: 0 }}>
          <CartesianGrid stroke={t.grid} vertical={false} />
          <XAxis dataKey={xKey} {...axisProps(t)} minTickGap={18} type={typeof data[0]?.[xKey] === 'number' ? 'number' : 'category'} domain={['dataMin', 'dataMax']} />
          <YAxis {...axisProps(t)} tickFormatter={fmt} width={64} domain={yDomain ?? ['auto', 'auto']} />
          <Tooltip content={<TT fmt={fmt} xLabel={xKey === 'age' ? 'Age' : xKey === 'rank' ? 'Rank pct' : ''} />} />
          {series.map((s, i) => <Line key={s.key} dataKey={s.key} name={s.label} stroke={s.color ?? cols[i % 8]} strokeWidth={2} strokeDasharray={s.dash ? '6 3' : undefined} dot={false} isAnimationActive={false} />)}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function StackedArea({ data, keys, colors, fmt = fmtPct, height = 280, xKey = 'age' }: { data: any[]; keys: string[]; colors: string[]; fmt?: Fmt; height?: number; xKey?: string }) {
  const t = useTheme();
  return (
    <div className="chart-wrap">
      <Legend items={keys.map((k, i) => ({ label: k, color: colors[i] }))} />
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={data} margin={{ top: 6, right: 12, left: 4, bottom: 0 }}>
          <CartesianGrid stroke={t.grid} vertical={false} />
          <XAxis dataKey={xKey} {...axisProps(t)} minTickGap={18} />
          <YAxis {...axisProps(t)} tickFormatter={fmt} width={48} domain={[0, 'auto']} />
          <Tooltip content={<TT fmt={fmt} xLabel={xKey === 'age' ? 'Age' : xKey === 'rank' ? 'Rank pct' : ''} rows={(p: any) => keys.filter((k) => p[k] > 0.0005).map((k) => ({ label: k, value: fmt(p[k]), color: colors[keys.indexOf(k)] })).reverse()} />} />
          {keys.map((k, i) => <Area key={k} dataKey={k} stackId="1" stroke={t.panel} strokeWidth={1} fill={colors[i]} fillOpacity={1} isAnimationActive={false} />)}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Bars({ data, keys, colors, labels, fmt = fmtMoney, height = 260, xKey = 'label', stacked = false, layout = 'horizontal', max }: { data: any[]; keys: string[]; colors?: string[]; labels?: string[]; fmt?: Fmt; height?: number; xKey?: string; stacked?: boolean; layout?: 'horizontal' | 'vertical'; max?: number }) {
  const t = useTheme(); const cols = colors ?? CAT(t);
  const vertical = layout === 'vertical';
  return (
    <div className="chart-wrap">
      {keys.length > 1 && <Legend items={keys.map((k, i) => ({ label: labels?.[i] ?? k, color: cols[i % cols.length] }))} />}
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} layout={layout} margin={{ top: 6, right: 12, left: 4, bottom: 0 }} barCategoryGap="18%">
          <CartesianGrid stroke={t.grid} vertical={vertical} horizontal={!vertical} />
          {vertical ? <><XAxis type="number" {...axisProps(t)} tickFormatter={fmt} /><YAxis type="category" dataKey={xKey} {...axisProps(t)} width={150} /></>
            : <><XAxis dataKey={xKey} {...axisProps(t)} minTickGap={8} /><YAxis {...axisProps(t)} tickFormatter={fmt} width={64} domain={max ? [0, max] : [0, 'auto']} allowDataOverflow={!!max} /></>}
          <Tooltip cursor={{ fill: t.grid, opacity: 0.4 }} content={<TT fmt={fmt} />} />
          {keys.map((k, i) => <Bar key={k} dataKey={k} name={labels?.[i] ?? k} stackId={stacked ? 's' : undefined} fill={cols[i % cols.length]} stroke={t.panel} strokeWidth={stacked ? 1 : 0} radius={stacked ? 0 : vertical ? [0, 3, 3, 0] : [3, 3, 0, 0]} isAnimationActive={false} />)}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Histogram({ values, bins = 30, fmt = fmtMoney, height = 220, marks = [], color }: { values: number[]; bins?: number; fmt?: Fmt; height?: number; marks?: { x: number; label: string }[]; color?: string }) {
  const t = useTheme();
  const data = useMemo(() => {
    const v = values.filter(Number.isFinite).sort((a, b) => a - b);
    if (!v.length) return [];
    const lo = v[Math.floor(v.length * 0.005)], hi = v[Math.floor(v.length * 0.995)];
    const w = (hi - lo) / bins || 1;
    const out = Array.from({ length: bins }, (_, i) => ({ x0: lo + i * w, x: lo + (i + 0.5) * w, n: 0 }));
    for (const x of v) { const i = Math.min(bins - 1, Math.max(0, Math.floor((x - lo) / w))); out[i].n++; }
    return out.map((b) => ({ ...b, share: b.n / v.length }));
  }, [values, bins]);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 6, right: 12, left: 4, bottom: 0 }} barCategoryGap={1}>
        <CartesianGrid stroke={t.grid} vertical={false} />
        <XAxis dataKey="x" {...axisProps(t)} tickFormatter={fmt} minTickGap={30} type="number" domain={['dataMin', 'dataMax']} />
        <YAxis {...axisProps(t)} tickFormatter={fmtPct} width={40} />
        <Tooltip content={({ active, payload }: any) => active && payload?.length ? <div className="tt"><div className="h">{fmt(payload[0].payload.x0)} – {fmt(payload[0].payload.x0 + (data[1]?.x0 - data[0]?.x0 || 0))}</div><div className="row"><span>Share of simulations</span><b>{fmtPct(payload[0].payload.share)}</b></div></div> : null} />
        {marks.map((m) => <ReferenceLine key={m.label} x={m.x} stroke={t.ink} strokeDasharray="3 3" label={{ value: m.label, fill: t.ink2, fontSize: 10, position: 'top' }} />)}
        <Bar dataKey="share" fill={color ?? t.c1} radius={[2, 2, 0, 0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function Cdf({ series, fmt = fmtMoney, height = 240 }: { series: { label: string; values: number[]; color?: string }[]; fmt?: Fmt; height?: number }) {
  const t = useTheme(); const cols = CAT(t);
  const data = useMemo(() => {
    const qs = Array.from({ length: 51 }, (_, i) => i / 50);
    const sorted = series.map((s) => s.values.filter(Number.isFinite).sort((a, b) => a - b));
    return qs.map((q) => { const row: any = { q }; sorted.forEach((v, k) => (row[`s${k}`] = v.length ? v[Math.min(v.length - 1, Math.floor(q * (v.length - 1)))] : null)); return row; });
  }, [series]);
  return (
    <div className="chart-wrap">
      {series.length > 1 && <Legend items={series.map((s, i) => ({ label: s.label, color: s.color ?? cols[i % 8] }))} />}
      <ResponsiveContainer width="100%" height={height}>
        <ComposedChart data={data} layout="vertical" margin={{ top: 6, right: 16, left: 4, bottom: 0 }}>
          <CartesianGrid stroke={t.grid} />
          <XAxis type="number" {...axisProps(t)} tickFormatter={fmt} domain={['auto', 'auto']} />
          <YAxis type="number" dataKey="q" {...axisProps(t)} tickFormatter={fmtPct} width={40} domain={[0, 1]} reversed={false} />
          <Tooltip content={({ active, payload }: any) => active && payload?.length ? <div className="tt"><div className="h">{fmtPct(payload[0].payload.q)} of outcomes at or below</div>{payload.map((p: any) => <div className="row" key={p.name}><span>{p.name}</span><b>{fmt(p.value)}</b></div>)}</div> : null} />
          {series.map((s, i) => <Line key={i} dataKey={`s${i}`} name={s.label} stroke={s.color ?? cols[i % 8]} strokeWidth={2} dot={false} isAnimationActive={false} />)}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

// Tornado: horizontal diverging bars around the base value.
export function Tornado({ rows, base, fmt = fmtMoney }: { rows: { label: string; lo: number; hi: number; loLabel: string; hiLabel: string }[]; base: number; fmt?: Fmt }) {
  const t = useTheme();
  const sorted = [...rows].sort((a, b) => Math.abs(b.hi - b.lo) - Math.abs(a.hi - a.lo));
  const ext = Math.max(1e-9, ...sorted.flatMap((r) => [Math.abs(r.lo - base), Math.abs(r.hi - base)]));
  return (
    <div>
      <Legend items={[{ label: 'Low input value', color: t.c2 }, { label: 'High input value', color: t.c1 }]} />
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(140px, 220px) 1fr', gap: '4px 10px', alignItems: 'center', fontSize: 12 }}>
        {sorted.map((r) => {
          const seg = (v: number, c: string, lbl: string) => {
            const d = v - base; const w = (Math.abs(d) / ext) * 50;
            return <div title={`${lbl}: ${fmt(v)} (${d >= 0 ? '+' : ''}${fmt(d)})`} style={{ position: 'absolute', top: 2, bottom: 2, left: d >= 0 ? '50%' : `${50 - w}%`, width: `${w}%`, background: c, borderRadius: d >= 0 ? '0 3px 3px 0' : '3px 0 0 3px' }} />;
          };
          return (
            <React.Fragment key={r.label}>
              <div style={{ textAlign: 'right', color: 'var(--ink2)' }}>{r.label}<div className="tiny muted">{r.loLabel} → {r.hiLabel}</div></div>
              <div style={{ position: 'relative', height: 26 }}>
                <div style={{ position: 'absolute', left: '50%', top: 0, bottom: 0, width: 1, background: t.ink3 }} />
                {seg(r.lo, t.c2, r.loLabel)}{seg(r.hi, t.c1, r.hiLabel)}
                <span className="tiny num" style={{ position: 'absolute', left: 2, top: 6, color: 'var(--ink3)' }}>{fmt(Math.min(r.lo, r.hi))}</span>
                <span className="tiny num" style={{ position: 'absolute', right: 2, top: 6, color: 'var(--ink3)' }}>{fmt(Math.max(r.lo, r.hi))}</span>
              </div>
            </React.Fragment>
          );
        })}
      </div>
      <div className="tiny muted" style={{ textAlign: 'center', marginTop: 6 }}>Center line = current scenario ({fmt(base)})</div>
    </div>
  );
}

export function SankeyChart({ nodes, links, height = 460, colors }: { nodes: { name: string; col: number }[]; links: { source: number; target: number; value: number }[]; height?: number; colors: string[] }) {
  const t = useTheme();
  const total = links.filter((l) => nodes[l.source].col === 0).reduce((s, l) => s + l.value, 0) || 1;
  const NodeShape = (p: any) => {
    const { x, y, width, height: h, payload } = p;
    const c = colors[p.index % colors.length];
    const right = payload.col === 2;
    return (
      <Layer>
        <Rectangle x={x} y={y} width={width} height={h} fill={c} fillOpacity={1} radius={2} />
        {h > 9 && <text x={right ? x - 6 : x + width + 6} y={y + h / 2} textAnchor={right ? 'end' : 'start'} dominantBaseline="middle" fontSize={11} fill={t.ink}>{payload.name} <tspan fill={t.ink3}>{fmtPct(payload.value / total)}</tspan></text>}
      </Layer>
    );
  };
  if (!links.length) return <p className="muted">No flows.</p>;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <Sankey data={{ nodes, links }} node={<NodeShape />} nodePadding={10} nodeWidth={10} margin={{ top: 10, right: 150, bottom: 10, left: 10 }} link={{ stroke: t.s2, strokeOpacity: 0.35 } as any} iterations={48}>
        <Tooltip content={({ active, payload }: any) => {
          if (!active || !payload?.length) return null;
          const p = payload[0].payload?.payload ?? payload[0].payload;
          if (p.source && p.target) return <div className="tt"><div className="h">{p.source.name} → {p.target.name}</div><div className="row"><span>Share of simulations</span><b>{fmtPct(p.value / total)}</b></div></div>;
          return <div className="tt"><div className="h">{p.name}</div><div className="row"><span>Share</span><b>{fmtPct(p.value / total)}</b></div></div>;
        }} />
      </Sankey>
    </ResponsiveContainer>
  );
}

// Heatmap cell color on the sequential ramp.
export function heatColor(t: Theme, v: number, max: number) {
  const ramp = [t.s1, t.s2, t.s3, t.s4, t.s5, t.s6, t.s7];
  const f = Math.max(0, Math.min(1, v / (max || 1)));
  return ramp[Math.min(ramp.length - 1, Math.floor(f * ramp.length))];
}
export function textOn(t: Theme, v: number, max: number) {
  const f = v / (max || 1);
  const dark = document.documentElement.getAttribute('data-theme') === 'dark' || (!document.documentElement.getAttribute('data-theme') && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  return dark ? (f < 0.55 ? '#f1eee9' : '#141414') : f < 0.55 ? '#141414' : '#ffffff';
}

export function ParetoScatter({ points, xLabel, yLabel, fmtX = fmtMoney, fmtY = fmtNum, height = 320 }: { points: { x: number; y: number; label: string; pareto: boolean; z?: number }[]; xLabel: string; yLabel: string; fmtX?: Fmt; fmtY?: Fmt; height?: number }) {
  const t = useTheme();
  return (
    <div className="chart-wrap">
      <Legend items={[{ label: 'On the Pareto frontier', color: t.accent }, { label: 'Dominated option', color: t.s3 }]} />
      <ResponsiveContainer width="100%" height={height}>
        <ScatterChart margin={{ top: 8, right: 16, left: 4, bottom: 18 }}>
          <CartesianGrid stroke={t.grid} />
          <XAxis type="number" dataKey="x" name={xLabel} {...axisProps(t)} tickFormatter={fmtX} label={{ value: xLabel, position: 'insideBottom', offset: -8, fill: t.ink3, fontSize: 11 }} domain={['auto', 'auto']} />
          <YAxis type="number" dataKey="y" name={yLabel} {...axisProps(t)} tickFormatter={fmtY} width={56} label={{ value: yLabel, angle: -90, position: 'insideLeft', fill: t.ink3, fontSize: 11 }} domain={['auto', 'auto']} />
          <ZAxis range={[60, 60]} />
          <Tooltip content={({ active, payload }: any) => active && payload?.length ? <div className="tt"><div className="h">{payload[0].payload.label}</div><div className="row"><span>{xLabel}</span><b>{fmtX(payload[0].payload.x)}</b></div><div className="row"><span>{yLabel}</span><b>{fmtY(payload[0].payload.y)}</b></div></div> : null} />
          <Scatter data={points} isAnimationActive={false}>
            {points.map((p, i) => <Cell key={i} fill={p.pareto ? t.accent : t.s3} stroke={t.panel} strokeWidth={2} />)}
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
}
