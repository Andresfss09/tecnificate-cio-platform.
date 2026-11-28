import { useMemo, useState } from 'react';
import { BarTrack } from '../components/charts';
import { LevelBar, Metric, Panel, Segmented, Tag } from '../components/ui';
import { kpiValue, levelOf, LEVELS, maturityIndex, pct, progress } from '../lib/format';
import type { ConsoleData } from '../lib/types';

export function ItGovView({ data }: { data: ConsoleData }) {
  const [kpiScope, setKpiScope] = useState<'todos' | 'operacion' | 'negocio'>('todos');
  const mat = useMemo(() => maturityIndex(data.maturity), [data.maturity]);

  const peti = data.kpis.find((k) => k.key === 'peti');
  const bugs = data.kpis.find((k) => k.key === 'd1_bugs');
  const rework = data.kpis.find((k) => k.key === 'd6_rework');

  const filteredKpis = useMemo(() => {
    if (kpiScope === 'todos') return data.kpis;
    if (kpiScope === 'operacion') {
      return data.kpis.filter((k) => k.key.startsWith('d1') || k.key.startsWith('d6') || k.key === 'avail' || k.key === 'aht' || k.key === 'fcr');
    }
    return data.kpis.filter((k) => k.key === 'd5_churn' || k.key === 'd4_turnover' || k.key === 'peti');
  }, [data.kpis, kpiScope]);

  return (
    <>
      <div className="g4">
        <Metric
          label="Índice promedio de madurez"
          value={pct(mat.current, 1)}
          sub={`Nivel ${levelOf(mat.current)} (${LEVELS[levelOf(mat.current) - 1]})`}
        />
        <Metric
          label="Ejecución presupuesto PETI"
          value={peti ? kpiValue(peti, peti.current) : 'USD 1.520'}
          sub={peti ? `Techo aprobado ${kpiValue(peti, peti.target)} · B/C 1,29x` : undefined}
        />
        <Metric
          label="Defectos por release (D1)"
          value={bugs ? `${bugs.current} defectos` : '6'}
          sub={bugs ? `Línea base ${bugs.baseline} · Meta ${bugs.target}` : undefined}
        />
        <Metric
          label="Reproceso manual en ingeniería (D6)"
          value={rework ? pct(rework.current, 0) : '42,0 %'}
          sub={rework ? `Reducción desde ${pct(rework.baseline, 0)} · Meta ${pct(rework.target, 0)}` : undefined}
        />
      </div>

      <Panel
        title="Instrumentos de evaluación de madurez TI, Datos e IA"
        meta="Consolidado de diagnósticos EIS, BSC, AI Governance Evaluator, Readia, Oxford Insights e ISO/IEC 42001"
        flush
      >
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Dominio e instrumento</th>
                <th className="num">Línea base</th>
                <th className="num">Actual</th>
                <th className="num">Meta</th>
                <th style={{ width: 170 }}>Cierre de brecha</th>
                <th>Nivel vigente</th>
              </tr>
            </thead>
            <tbody>
              {data.maturity.map((m) => {
                const lvl = levelOf(m.current);
                const adv = progress(m.baseline, m.current, m.target);
                return (
                  <tr key={m.key}>
                    <td>
                      <div className="cell-main">{m.framework}</div>
                      <div className="cell-sub">{m.instrument}</div>
                    </td>
                    <td className="num">{pct(m.baseline, 1)}</td>
                    <td className="num">
                      <strong>{pct(m.current, 1)}</strong>
                    </td>
                    <td className="num">{pct(m.target, 1)}</td>
                    <td>
                      <BarTrack value={adv} tone="ok" />
                      <div className="cell-sub">{Math.round(adv)} % hacia la meta</div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <LevelBar level={lvl} />
                        <span className="cell-sub">{LEVELS[lvl - 1]}</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel
        title="Tablero de indicadores clave de desempeño (KPIs)"
        meta="Seguimiento a los dolores D1, D4, D5, D6, continuidad ISO/IEC 20000-1 y retorno del PETI"
        flush
        actions={
          <Segmented
            value={kpiScope}
            onChange={setKpiScope}
            options={[
              { value: 'todos', label: 'Todos (8)' },
              { value: 'operacion', label: 'Ingeniería y soporte' },
              { value: 'negocio', label: 'Negocio e inversión' },
            ]}
          />
        }
      >
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Indicador</th>
                <th>Dominio</th>
                <th className="num">Línea base</th>
                <th className="num">Actual</th>
                <th className="num">Meta</th>
                <th style={{ width: 170 }}>Progreso</th>
                <th>Tendencia</th>
              </tr>
            </thead>
            <tbody>
              {filteredKpis.map((k) => {
                const adv = progress(k.baseline, k.current, k.target);
                const onTarget = k.direction === 'up' ? k.current >= k.target : k.current <= k.target;
                return (
                  <tr key={k.key}>
                    <td>
                      <div className="cell-main">{k.label}</div>
                    </td>
                    <td>
                      <span className="cell-sub">{k.domain}</span>
                    </td>
                    <td className="num">{kpiValue(k, k.baseline)}</td>
                    <td className="num">
                      <strong>{kpiValue(k, k.current)}</strong>
                    </td>
                    <td className="num">{kpiValue(k, k.target)}</td>
                    <td>
                      <BarTrack value={adv} />
                    </td>
                    <td>
                      <Tag tone={onTarget ? 'ok' : adv >= 45 ? 'neutral' : 'warn'}>
                        {onTarget ? 'En meta' : k.direction === 'down' ? 'Reduciendo' : 'En avance'}
                      </Tag>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}
