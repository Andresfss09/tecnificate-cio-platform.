import { useMemo, useState } from 'react';
import { RiskHeatmap } from '../components/charts';
import { Empty, Metric, Panel, Segmented, Skeleton, Tag } from '../components/ui';
import { useResource } from '../lib/api';
import { avg, num, pct } from '../lib/format';
import type { Risk } from '../lib/types';

export function RiskView() {
  const { data: risks, error } = useResource<Risk[]>('/api/risks');
  const [layer, setLayer] = useState<'residual' | 'inherent'>('residual');

  const stats = useMemo(() => {
    const list = risks ?? [];
    const avgInh = avg(list.map((r) => r.probability * r.impact));
    const avgRes = avg(list.map((r) => r.res_probability * r.res_impact));
    const reduction = avgInh > 0 ? ((avgInh - avgRes) / avgInh) * 100 : 0;
    const mitigated = list.filter((r) => r.status === 'Mitigado').length;
    return { avgInh, avgRes, reduction, mitigated, total: list.length };
  }, [risks]);

  const cells = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const r of risks ?? []) {
      const p = layer === 'residual' ? r.res_probability : r.probability;
      const i = layer === 'residual' ? r.res_impact : r.impact;
      const key = `${p}-${i}`;
      (map[key] ??= []).push(r.code);
    }
    return map;
  }, [risks, layer]);

  return (
    <>
      <div className="g4">
        <Metric label="Riesgos IA catalogados" value={risks ? `${stats.total}` : '—'} sub="Mapeo completo NIST AI RMF 1.0" />
        <Metric label="Exposición inherente media" value={risks ? num(stats.avgInh, 1) : '—'} sub="Escala P × I sobre 25 puntos" />
        <Metric label="Exposición residual media" value={risks ? num(stats.avgRes, 1) : '—'} sub="Después de controles técnicos y legales" />
        <Metric label="Reducción neta del riesgo" value={risks ? pct(stats.reduction, 0) : '—'} sub={risks ? `${stats.mitigated} mitigados formalmente` : undefined} />
      </div>

      <div className="split-2-1">
        <Panel
          title="Registro de riesgos NIST AI RMF y seguridad de modelos"
          meta="Funciones GOVERN, MAP, MEASURE y MANAGE aplicadas a SIA-01, SIA-02 y SIA-03"
          flush
        >
          {error ? (
            <Empty>{error}</Empty>
          ) : !risks ? (
            <Skeleton rows={4} />
          ) : (
            <div className="table-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Riesgo</th>
                    <th>Función NIST</th>
                    <th className="num">Inherente</th>
                    <th className="num">Residual</th>
                    <th>Control vigente</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {risks.map((r) => {
                    const inh = r.probability * r.impact;
                    const res = r.res_probability * r.res_impact;
                    return (
                      <tr key={r.code}>
                        <td>
                          <div className="cell-main">
                            <span className="mono">{r.code}</span> · {r.title}
                          </div>
                          <div className="cell-sub">
                            {r.system_code} · Responsable: {r.owner}
                          </div>
                        </td>
                        <td>
                          <Tag tone="neutral">{r.nist_function}</Tag>
                        </td>
                        <td className="num">
                          <Tag tone={inh >= 15 ? 'bad' : 'warn'}>{inh}</Tag>
                        </td>
                        <td className="num">
                          <Tag tone={res >= 15 ? 'bad' : res >= 8 ? 'warn' : 'ok'}>{res}</Tag>
                        </td>
                        <td>
                          <span className="cell-sub">{r.control}</span>
                        </td>
                        <td>
                          <Tag tone={r.status === 'Mitigado' ? 'ok' : 'warn'}>{r.status}</Tag>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <Panel
          title="Mapa de calor de exposición"
          meta={layer === 'residual' ? 'Posición residual tras controles' : 'Posición inherente sin controles'}
          actions={
            <Segmented
              value={layer}
              onChange={setLayer}
              options={[
                { value: 'residual', label: 'Residual' },
                { value: 'inherent', label: 'Inherente' },
              ]}
            />
          }
        >
          {!risks ? <Skeleton rows={5} /> : <RiskHeatmap cells={cells} />}
        </Panel>
      </div>
    </>
  );
}
