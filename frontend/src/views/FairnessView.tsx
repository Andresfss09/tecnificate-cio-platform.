import { useMemo, useState } from 'react';
import { BarTrack } from '../components/charts';
import { Empty, Metric, Panel, Segmented, Skeleton, Tag } from '../components/ui';
import { useResource } from '../lib/api';
import { avg, pct } from '../lib/format';
import type { ComplianceItem, ConsoleData } from '../lib/types';

export function FairnessView({ data }: { data: ConsoleData }) {
  const { data: compliance, error } = useResource<ComplianceItem[]>('/api/compliance');
  const [compFilter, setCompFilter] = useState<'todos' | 'Cumple' | 'En progreso'>('todos');

  const fairnessStats = useMemo(() => {
    const rows = data.fairness;
    const baseAvg = avg(rows.map((r) => r.baseline));
    const curAvg = avg(rows.map((r) => r.current));
    const underThreshold = rows.filter((r) => r.current <= r.threshold).length;
    return { baseAvg, curAvg, underThreshold, total: rows.length };
  }, [data.fairness]);

  const filteredCompliance = useMemo(() => {
    const list = compliance ?? [];
    if (compFilter === 'todos') return list;
    return list.filter((c) => c.status === compFilter);
  }, [compliance, compFilter]);

  const compliantCount = useMemo(
    () => (compliance ?? []).filter((c) => c.status === 'Cumple').length,
    [compliance],
  );

  return (
    <>
      <div className="g4">
        <Metric
          label="Brecha promedio inicial"
          value={pct(fairnessStats.baseAvg, 1)}
          sub="Línea base sin mitigación territorial"
        />
        <Metric
          label="Brecha promedio vigente"
          value={pct(fairnessStats.curAvg, 1)}
          sub="Reducción observada con Fairlearn y ajuste territorial"
        />
        <Metric
          label="Métricas dentro de umbral"
          value={`${fairnessStats.underThreshold} / ${fairnessStats.total}`}
          sub="Máximo tolerable ≤ 5,0 % entre sedes rurales y urbanas"
        />
        <Metric
          label="Controles normativos cumplidos"
          value={compliance ? `${compliantCount} / ${compliance.length}` : '—'}
          sub="EU AI Act · Ley 1581 · CONPES 4144 · ISO/IEC 42001"
        />
      </div>

      <Panel
        title="Evaluación de equidad territorial y no discriminación (Fairlearn)"
        meta="Comparativa entre sedes educativas/clientes rurales vs urbanos (marca vertical en umbral 5 %)"
        flush
      >
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Sistema</th>
                <th>Métrica de equidad</th>
                <th>Grupos comparados</th>
                <th className="num">Base</th>
                <th className="num">Actual</th>
                <th style={{ width: 180 }}>Comparación vs umbral (5 %)</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {data.fairness.map((f) => {
                const ok = f.current <= f.threshold;
                return (
                  <tr key={f.id}>
                    <td>
                      <Tag tone="neutral">{f.system_code}</Tag>
                    </td>
                    <td>
                      <div className="cell-main">{f.metric}</div>
                    </td>
                    <td>
                      <div>{f.group_a}</div>
                      <div className="cell-sub">vs {f.group_b}</div>
                    </td>
                    <td className="num">{pct(f.baseline, 1)}</td>
                    <td className="num">
                      <strong>{pct(f.current, 1)}</strong>
                    </td>
                    <td>
                      <BarTrack value={f.current} max={18} marker={f.threshold} tone={ok ? 'ok' : 'bad'} />
                    </td>
                    <td>
                      <Tag tone={ok ? 'ok' : 'bad'}>{ok ? 'Dentro de umbral' : 'Excede umbral'}</Tag>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel
        title="Matriz de cumplimiento normativo y estándares internacionales"
        meta="Trazabilidad regulatoria exigida por el SGIA de TECNIFICATE S.A.S."
        flush
        actions={
          <Segmented
            value={compFilter}
            onChange={setCompFilter}
            options={[
              { value: 'todos', label: 'Todos' },
              { value: 'Cumple', label: 'Cumple' },
              { value: 'En progreso', label: 'En progreso' },
            ]}
          />
        }
      >
        {error ? (
          <Empty>{error}</Empty>
        ) : !compliance ? (
          <Skeleton rows={4} />
        ) : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Marco o norma</th>
                  <th>Requisito clave</th>
                  <th>Alcance</th>
                  <th>Evidencia verificable</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {filteredCompliance.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div className="cell-main">{c.framework}</div>
                    </td>
                    <td>{c.requirement}</td>
                    <td>
                      <Tag tone="neutral">{c.system_code}</Tag>
                    </td>
                    <td>
                      <span className="cell-sub">{c.evidence}</span>
                    </td>
                    <td>
                      <Tag tone={c.status === 'Cumple' ? 'ok' : 'warn'}>{c.status}</Tag>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}
