import { useState } from 'react';
import { BarTrack } from '../components/charts';
import { Empty, Panel, Skeleton, Tag } from '../components/ui';
import { useResource } from '../lib/api';
import { canDecide, LIFECYCLE, num, pct, STATUS_LABEL, statusTone } from '../lib/format';
import type { Actions, ConsoleData, ShapValue } from '../lib/types';

export function ModelsView({ data, actions }: { data: ConsoleData; actions: Actions }) {
  const [selectedCode, setSelectedCode] = useState(data.systems[0]?.code ?? 'SIA-01');
  const selected = data.systems.find((s) => s.code === selectedCode) ?? data.systems[0];
  const writable = canDecide(data.user.role);

  const shapQuery = selected ? `/api/shap?system=${encodeURIComponent(selected.code)}` : null;
  const { data: shapRows } = useResource<ShapValue[]>(shapQuery);

  return (
    <>
      <Panel
        title="Inventario centralizado de sistemas de IA"
        meta="Seleccione un sistema para inspeccionar su ciclo de vida ISO/IEC 5338, supervisión humana y explicabilidad"
        flush
      >
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Código y sistema</th>
                <th>Producto / Plataforma</th>
                <th>Clasificación EU AI Act</th>
                <th>Etapa del ciclo de vida</th>
                <th>Estado</th>
                <th className="num">Versión</th>
                <th className="num">Precisión</th>
              </tr>
            </thead>
            <tbody>
              {data.systems.map((s) => (
                <tr
                  key={s.code}
                  className={`clickable ${selected?.code === s.code ? 'selected' : ''}`}
                  onClick={() => setSelectedCode(s.code)}
                >
                  <td>
                    <div className="cell-main">
                      <span className="mono">{s.code}</span> · {s.name}
                    </div>
                    <div className="cell-sub">Propietario: {s.owner}</div>
                  </td>
                  <td>
                    <div>{s.product}</div>
                    <div className="cell-sub">{s.stack}</div>
                  </td>
                  <td>
                    <Tag tone={s.risk_class === 'Alto riesgo' ? 'bad' : s.risk_class === 'Riesgo limitado' ? 'warn' : 'ok'}>
                      {s.risk_class}
                    </Tag>
                    <div className="cell-sub">{s.eu_article}</div>
                  </td>
                  <td>{s.lifecycle_stage}</td>
                  <td>
                    <Tag tone={statusTone(s.status)}>{STATUS_LABEL[s.status]}</Tag>
                  </td>
                  <td className="num mono">{s.version}</td>
                  <td className="num">{s.accuracy !== null ? pct(s.accuracy, 1) : 'Respaldo'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      {selected && (
        <div className="split-2-1">
          <Panel
            title={`${selected.code} · ${selected.name}`}
            meta={`${selected.product} · Responsable: ${selected.owner}`}
            actions={
              writable && (
                <button
                  className={`btn btn-sm ${selected.fallback ? '' : 'btn-danger'}`}
                  onClick={() => actions.setFallback(selected.code, !selected.fallback)}
                >
                  {selected.fallback ? 'Restaurar operación IA' : 'Activar respaldo'}
                </button>
              )
            }
          >
            <p style={{ marginTop: 0, marginBottom: 14, color: 'var(--ink-2)' }}>{selected.purpose}</p>

            <div className="g3" style={{ marginBottom: 16 }}>
              <div className="arch-box">
                <small style={{ color: 'var(--muted)', fontSize: 11 }}>Supervisión humana</small>
                <strong>{selected.oversight}</strong>
              </div>
              <div className="arch-box">
                <small style={{ color: 'var(--muted)', fontSize: 11 }}>Marco EU AI Act</small>
                <strong>{selected.eu_article}</strong>
              </div>
              <div className="arch-box">
                <small style={{ color: 'var(--muted)', fontSize: 11 }}>Telemetría vigente</small>
                <strong className="tnum">
                  {num(selected.latency_ms, 0)} ms · PSI {num(selected.drift_psi, 3)}
                </strong>
              </div>
            </div>

            <div style={{ marginBottom: 6, fontSize: 12, fontWeight: 600, color: 'var(--ink-2)' }}>
              Ciclo de vida del sistema de IA (ISO/IEC 5338)
            </div>
            <div className="lifecycle">
              {LIFECYCLE.map((stage, idx) => {
                const state = idx < selected.lifecycle_index ? 'done' : idx === selected.lifecycle_index ? 'current' : '';
                return (
                  <div className={`life-step ${state}`} key={stage}>
                    <small>Fase {idx + 1}</small>
                    {stage}
                  </div>
                );
              })}
            </div>
          </Panel>

          <Panel
            title="Explicabilidad global (SHAP)"
            meta={`Peso relativo de variables en las decisiones de ${selected.code}`}
          >
            {!shapRows ? (
              <Skeleton rows={4} />
            ) : shapRows.length === 0 ? (
              <Empty>
                Este sistema opera con reglas de contexto o embeddings documentales sin matriz SHAP tabular asignada.
              </Empty>
            ) : (
              <div className="shap-list">
                {shapRows.map((row) => (
                  <div className="shap-item" key={row.id}>
                    <div className="shap-head">
                      <span>{row.feature}</span>
                      <strong className="tnum">{pct(row.value * 100, 0)}</strong>
                    </div>
                    <BarTrack value={row.value * 100} max={50} />
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      )}
    </>
  );
}
