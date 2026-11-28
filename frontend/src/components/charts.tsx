import { useId, useMemo, useRef, useState } from 'react';
import { isNum } from '../lib/format';

export interface Series {
  label: string;
  color: string;
  values: (number | null)[];
  dashed?: boolean;
}

export interface Threshold {
  value: number;
  label: string;
  color?: string;
}

export function LineChart({
  series,
  labels,
  height = 200,
  thresholds = [],
  format = (n) => String(n),
  yMin,
  yMax,
}: {
  series: Series[];
  labels: string[];
  height?: number;
  thresholds?: Threshold[];
  format?: (n: number) => string;
  yMin?: number;
  yMax?: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const plotRef = useRef<HTMLDivElement>(null);
  const gradId = useId().replace(/:/g, '');

  const { lo, hi } = useMemo(() => {
    const values = series.flatMap((s) => s.values.filter(isNum)).concat(thresholds.map((t) => t.value));
    let min = yMin ?? Math.min(...values);
    let max = yMax ?? Math.max(...values);
    if (!isNum(min) || !isNum(max)) return { lo: 0, hi: 1 };
    if (max === min) max = min + 1;
    const pad = (max - min) * 0.12;
    if (yMin === undefined) min -= pad;
    if (yMax === undefined) max += pad;
    return { lo: min, hi: max };
  }, [series, thresholds, yMin, yMax]);

  if (!labels.length) return <div className="chart-empty">Esperando datos de telemetría…</div>;

  const W = 1000;
  const H = 300;
  const n = Math.max(labels.length, 2);
  const xPct = (i: number) => (i / (n - 1)) * 100;
  const yPct = (v: number) => Math.max(0, Math.min(100, (1 - (v - lo) / (hi - lo)) * 100));
  const xSvg = (i: number) => (i / (n - 1)) * W;
  const ySvg = (v: number) => Math.max(2, Math.min(H - 2, (1 - (v - lo) / (hi - lo)) * H));

  const ticks = [0, 1, 2, 3].map((i) => lo + (i * (hi - lo)) / 3);
  const xIndices = useMemo(() => {
    if (labels.length <= 5) return labels.map((_, i) => i);
    const step = Math.max(1, Math.floor((labels.length - 1) / 4));
    const out: number[] = [];
    for (let i = 0; i < labels.length; i += step) out.push(i);
    if (out[out.length - 1] !== labels.length - 1) out.push(labels.length - 1);
    return out;
  }, [labels]);

  const pathOf = (values: (number | null)[]) => {
    let d = '';
    values.forEach((v, i) => {
      if (!isNum(v)) return;
      const prev = values[i - 1];
      d += `${d && isNum(prev) ? 'L' : 'M'}${xSvg(i).toFixed(1)} ${ySvg(v).toFixed(1)} `;
    });
    return d.trim();
  };

  const areaOf = (values: (number | null)[]) => {
    let startIdx = -1;
    let endIdx = -1;
    let d = '';
    values.forEach((v, i) => {
      if (!isNum(v)) return;
      if (startIdx === -1) startIdx = i;
      endIdx = i;
      d += `${d ? 'L' : 'M'}${xSvg(i).toFixed(1)} ${ySvg(v).toFixed(1)} `;
    });
    if (startIdx === -1 || endIdx <= startIdx) return '';
    return `${d} L${xSvg(endIdx).toFixed(1)} ${H} L${xSvg(startIdx).toFixed(1)} ${H} Z`;
  };

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = plotRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const ratio = (e.clientX - rect.left) / rect.width;
    const idx = Math.round(ratio * (n - 1));
    setHover(Math.max(0, Math.min(labels.length - 1, idx)));
  };

  const hoverLeft = hover !== null ? xPct(hover) : 0;
  const tooltipAlign = hoverLeft > 72 ? 'right' : hoverLeft < 28 ? 'left' : 'center';

  let lastPointIdx = -1;
  if (series[0]) {
    for (let i = series[0].values.length - 1; i >= 0; i--) {
      if (isNum(series[0].values[i])) {
        lastPointIdx = i;
        break;
      }
    }
  }

  return (
    <div className="lc">
      <div className="lc-body">
        <div className="lc-yaxis" style={{ height }}>
          {ticks
            .slice()
            .reverse()
            .map((t, idx) => (
              <span key={idx}>{format(t)}</span>
            ))}
        </div>

        <div
          ref={plotRef}
          className="lc-plot"
          style={{ height }}
          onMouseMove={onMove}
          onMouseLeave={() => setHover(null)}
        >
          {ticks.map((t, idx) => (
            <div key={idx} className="lc-grid" style={{ top: `${yPct(t)}%` }} />
          ))}

          {thresholds.map((th) => {
            const top = yPct(th.value);
            if (top < 0 || top > 100) return null;
            return (
              <div
                key={th.label}
                className="lc-thresh"
                style={{ top: `${top}%`, borderColor: th.color ?? '#9b2c2c' }}
              >
                <span style={{ color: th.color ?? '#9b2c2c' }}>{th.label}</span>
              </div>
            );
          })}

          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={series[0]?.color ?? '#1f3a5f'} stopOpacity="0.16" />
                <stop offset="100%" stopColor={series[0]?.color ?? '#1f3a5f'} stopOpacity="0.01" />
              </linearGradient>
            </defs>
            {series[0] && !series[0].dashed && areaOf(series[0].values) && (
              <path d={areaOf(series[0].values)} fill={`url(#${gradId})`} />
            )}
            {series.map((s) => (
              <path
                key={s.label}
                d={pathOf(s.values)}
                fill="none"
                stroke={s.color}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={s.dashed ? '5 4' : undefined}
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>

          {hover === null && lastPointIdx >= 0 && series[0] && (
            <div
              className="lc-dot lc-dot-live"
              style={{
                left: `${xPct(lastPointIdx)}%`,
                top: `${yPct(series[0].values[lastPointIdx] as number)}%`,
                background: series[0].color,
              }}
            />
          )}

          {hover !== null && (
            <>
              <div className="lc-cursor" style={{ left: `${hoverLeft}%` }} />
              {series.map((s) => {
                const v = s.values[hover];
                if (!isNum(v)) return null;
                return (
                  <div
                    key={s.label}
                    className="lc-dot"
                    style={{ left: `${hoverLeft}%`, top: `${yPct(v)}%`, background: s.color }}
                  />
                );
              })}
              <div className={`tooltip tt-${tooltipAlign}`} style={{ left: `${hoverLeft}%` }}>
                <b>{labels[hover]}</b>
                {series.map((s) => (
                  <span key={s.label}>
                    <i style={{ background: s.color }} />
                    {s.label}: {isNum(s.values[hover]) ? format(s.values[hover] as number) : '—'}
                  </span>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="lc-xaxis">
        {xIndices.map((idx) => (
          <span key={idx}>{labels[idx]}</span>
        ))}
      </div>

      {series.length > 1 && (
        <div className="legend">
          {series.map((s) => (
            <span key={s.label}>
              <i style={{ background: s.color }} />
              {s.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function Sparkline({ values, color = '#1f3a5f' }: { values: (number | null)[]; color?: string }) {
  const nums = values.filter(isNum);
  if (nums.length < 2) return <svg className="spark" viewBox="0 0 120 28" />;
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const span = max - min || 1;
  const pts: [number, number][] = [];
  values.forEach((v, i) => {
    if (!isNum(v)) return;
    const x = (i / Math.max(1, values.length - 1)) * 120;
    const y = 25 - ((v - min) / span) * 21;
    pts.push([x, y]);
  });
  const lineD = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const areaD =
    pts.length > 1
      ? `${lineD} L${pts[pts.length - 1][0].toFixed(1)} 28 L${pts[0][0].toFixed(1)} 28 Z`
      : '';
  return (
    <svg className="spark" viewBox="0 0 120 28" preserveAspectRatio="none" aria-hidden="true">
      {areaD && <path d={areaD} fill={color} fillOpacity={0.07} />}
      <path d={lineD} fill="none" stroke={color} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function BarTrack({
  value,
  max = 100,
  marker,
  tone,
}: {
  value: number;
  max?: number;
  marker?: number;
  tone?: 'bad' | 'ok';
}) {
  const w = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="track">
      <div className={`fill ${tone ? `fill-${tone}` : ''}`} style={{ width: `${w}%` }} />
      {marker !== undefined && <div className="mark" style={{ left: `${Math.min(100, (marker / max) * 100)}%` }} />}
    </div>
  );
}

export function RiskHeatmap({ cells }: { cells: Record<string, string[]> }) {
  const rows = [5, 4, 3, 2, 1];
  const cols = [1, 2, 3, 4, 5];
  return (
    <div className="heatmap">
      <div className="hm-ylabel">Probabilidad</div>
      <div className="hm-grid">
        {rows.map((p) => (
          <div className="hm-row" key={p}>
            <span className="hm-axis">{p}</span>
            {cols.map((i) => {
              const score = p * i;
              const tone = score >= 15 ? 'h' : score >= 8 ? 'm' : 'l';
              const codes = cells[`${p}-${i}`] ?? [];
              return (
                <div key={i} className={`hm-cell hm-${tone}`} title={`Probabilidad ${p} × Impacto ${i} = ${score}`}>
                  <span className="hm-score">{score}</span>
                  {codes.length > 0 && <span className="hm-codes">{codes.join(' · ')}</span>}
                </div>
              );
            })}
          </div>
        ))}
        <div className="hm-row hm-xaxis">
          <span className="hm-axis" />
          {cols.map((i) => (
            <span key={i} className="hm-axis">
              {i}
            </span>
          ))}
        </div>
        <div className="hm-xlabel">Impacto</div>
      </div>
    </div>
  );
}
