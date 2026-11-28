import { useMemo, useState } from 'react';
import { BarTrack, LineChart, Sparkline } from '../components/charts';
import { Empty, Modal, Panel, Segmented, Tag } from '../components/ui';
import { post } from '../lib/api';
import {
  canDecide,
  clock,
  dateTime,
  kpiValue,
  maturityIndex,
  num,
  pct,
  progress,
  relative,
  STATUS_LABEL,
  statusTone,
} from '../lib/format';
import type { Actions, ConsoleData, Decision } from '../lib/types';

type DecisionFilter = 'pendiente' | 'resuelta' | 'todas';

const PRIORITY_RANK: Record<Decision['priority'], number> = {
  Alta: 0,
  Media: 1,
  Baja: 2,
};

export function OverviewView({
  data,
  actions,
  onDecisionCreated,
}: {
  data: ConsoleData;
  actions: Actions;
  onDecisionCreated: (d: Decision) => void;
}) {
  const [filter, setFilter] = useState<DecisionFilter>('pendiente');
  const [selected, setSelected] = useState<{ decision: Decision; verb: 'approve' | 'reject' } | null>(null);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [newSys, setNewSys] = useState(data.systems[0]?.code ?? 'SIA-01');
  const [newTitle, setNewTitle] = useState('');
  const [newRationale, setNewRationale] = useState('');
  const [newFramework, setNewFramework] = useState('ISO/IEC 42001 · NIST AI RMF');
  const [newPriority, setNewPriority] = useState<'Alta' | 'Media' | 'Baja'>('Alta');

  const writable = canDecide(data.user.role);
  const mat = useMemo(() => maturityIndex(data.maturity), [data.maturity]);
  const matGapPct = Math.round(progress(mat.baseline, mat.current, mat.target));
  const matDelta = mat.current - mat.baseline;

  const pending = useMemo(() => data.decisions.filter((d) => d.status === 'pendiente'), [data.decisions]);
  const highPending = useMemo(() => pending.filter((d) => d.priority === 'Alta').length, [pending]);

  const maxFairnessGap = useMemo(
    () => (data.fairness.length ? Math.max(...data.fairness.map((f) => f.current)) : 0),
    [data.fairness],
  );

  const sia01 = data.systems.find((s) => s.code === 'SIA-01') ?? data.systems[0];
  const sia01Points = useMemo(() => (sia01 ? data.telemetry[sia01.code] ?? [] : []), [data.telemetry, sia01]);

  const operativeCount = data.systems.filter((s) => s.status === 'operativo').length;
  const alertsCount = data.systems.filter((s) => s.status === 'alerta' || s.status === 'fallback').length;
  const resolvedCount = data.decisions.length - pending.length;
  const decTotal = Math.max(1, data.decisions.length);
  const lastSia01 = sia01Points[sia01Points.length - 1];
  const keyKpis = data.kpis.slice(0, 4);

  const visibleDecisions = useMemo(() => {
    const base =
      filter === 'pendiente'
        ? data.decisions.filter((d) => d.status === 'pendiente')
        : filter === 'resuelta'
          ? data.decisions.filter((d) => d.status !== 'pendiente')
          : data.decisions;

    return base.slice().sort((a, b) => {
      if (a.status === 'pendiente' && b.status !== 'pendiente') return -1;
      if (a.status !== 'pendiente' && b.status === 'pendiente') return 1;
      const pDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      if (pDiff !== 0) return pDiff;
      return b.id - a.id;
    });
  }, [data.decisions, filter]);

  async function confirmDecision() {
    if (!selected) return;
    setSubmitting(true);
    try {
      await actions.decide(selected.decision.code, selected.verb, note.trim());
      setSelected(null);
      setNote('');
    } finally {
      setSubmitting(false);
    }
  }

  async function submitNewDecision(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setSubmitting(true);
    try {
      const created = await post<Decision>('/api/decisions', {
        system_code: newSys,
        title: newTitle.trim(),
        rationale: newRationale.trim(),
        framework: newFramework.trim(),
        priority: newPriority,
      });
      onDecisionCreated(created);
      actions.notify(`Decisión ${created.code} registrada para comité CIO/CTO.`, 'ok');
      setCreateOpen(false);
      setNewTitle('');
      setNewRationale('');
    } catch (err) {
      actions.notify(err instanceof Error ? err.message : 'No fue posible registrar la decisión.', 'bad');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <section className="score-strip" aria-label="Indicadores globales de gobierno">
        <div className="score-cell">
          <div className="score-top">
            <span className="score-lbl">Madurez TI · Datos · IA</span>
            <span className="score-delta">+{num(matDelta, 1)} pp</span>
          </div>
          <div className="score-mid">
            <span className="score-val">{pct(mat.current, 1)}</span>
          </div>
          <BarTrack value={matGapPct} tone="ok" />
          <div className="score-foot">
            <span>Base {pct(mat.baseline, 1)}</span>
            <span>Meta {pct(mat.target, 1)}</span>
          </div>
        </div>

        <div className="score-cell">
          <div className="score-top">
            <span className="score-lbl">Sistemas en producción</span>
            <span className={`score-delta ${alertsCount > 0 ? 'warn' : ''}`}>
              {alertsCount > 0 ? `${alertsCount} en contingencia` : `${operativeCount}/${data.systems.length} estables`}
            </span>
          </div>
          <div className="score-mid">
            <span className="score-val">{data.systems.length} activos</span>
            <div className="score-spark">
              <Sparkline values={sia01Points.slice(-20).map((p) => p.accuracy)} />
            </div>
          </div>
          <div className="score-foot">
            <span>Foco: {sia01?.code ?? 'SIA-01'}</span>
            <span>{sia01?.accuracy !== null ? `Precisión ${pct(sia01?.accuracy, 1)}` : 'Respaldo'}</span>
          </div>
        </div>

        <div className="score-cell">
          <div className="score-top">
            <span className="score-lbl">Cola de autorizaciones</span>
            <span className={`score-delta ${highPending > 0 ? 'bad' : ''}`}>
              {highPending > 0 ? `${highPending} prioritarias` : 'Al día'}
            </span>
          </div>
          <div className="score-mid">
            <span className="score-val">{pending.length} pendientes</span>
          </div>
          <div className="seg-bar" aria-label={`Resueltas ${resolvedCount} de ${data.decisions.length}`}>
            <i className="sb-done" style={{ width: `${(resolvedCount / decTotal) * 100}%` }} />
            <i className="sb-high" style={{ width: `${(highPending / decTotal) * 100}%` }} />
            <i
              className="sb-rest"
              style={{ width: `${(Math.max(0, pending.length - highPending) / decTotal) * 100}%` }}
            />
          </div>
          <div className="score-foot">
            <span>Comité CIO / CTO</span>
            <span>{resolvedCount} resueltas</span>
          </div>
        </div>

        <div className="score-cell">
          <div className="score-top">
            <span className="score-lbl">Equidad territorial</span>
            <span className={`score-delta ${maxFairnessGap <= 5 ? '' : 'bad'}`}>
              {maxFairnessGap <= 5 ? 'Bajo umbral' : 'Excede 5 %'}
            </span>
          </div>
          <div className="score-mid">
            <span className="score-val">{pct(maxFairnessGap, 1)}</span>
          </div>
          <BarTrack value={maxFairnessGap} max={10} marker={5} tone={maxFairnessGap <= 5 ? 'ok' : 'bad'} />
          <div className="score-foot">
            <span>Brecha máx. observada</span>
            <span>Límite 5,0 %</span>
          </div>
        </div>
      </section>

      <div className="split-2-1">
        <Panel
          title="Decisiones estratégicas pendientes"
          meta={`Ordenadas por criticidad operativa · ${pending.length} abiertas`}
          flush
          actions={
            <div className="toolbar">
              <Segmented
                value={filter}
                onChange={setFilter}
                options={[
                  { value: 'pendiente', label: `Pendientes (${pending.length})` },
                  { value: 'resuelta', label: 'Resueltas' },
                  { value: 'todas', label: 'Todas' },
                ]}
              />
              {writable && (
                <button className="btn btn-primary btn-sm" onClick={() => setCreateOpen(true)}>
                  + Nueva decisión
                </button>
              )}
            </div>
          }
        >
          {visibleDecisions.length === 0 ? (
            <Empty>No hay decisiones registradas en este filtro.</Empty>
          ) : (
            <div className="table-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>ID / Sist.</th>
                    <th>Prioridad</th>
                    <th>Resolución ejecutiva y sustento</th>
                    <th className="num">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleDecisions.map((d) => (
                    <tr key={d.code}>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <div className="cell-main mono">{d.code}</div>
                        <div className="cell-sub mono">{d.system_code}</div>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <span className={`prio-pill prio-pill-${d.priority}`}>
                          <i className={`prio-dot prio-${d.priority}`} />
                          {d.priority}
                        </span>
                      </td>
                      <td>
                        <div className="cell-main">{d.title}</div>
                        <div className="cell-sub">
                          {d.framework} — {d.rationale}
                        </div>
                        {d.status !== 'pendiente' && (
                          <div className="cell-sub" style={{ color: 'var(--ink-2)', marginTop: 4 }}>
                            <strong>{d.status === 'aprobada' ? 'Aprobada' : 'Rechazada'}</strong> ({d.decided_by ?? 'Dirección'}
                            {d.decided_at ? `, ${relative(d.decided_at)}` : ''})
                            {d.note ? `: ${d.note}` : ''}
                          </div>
                        )}
                      </td>
                      <td className="num">
                        {d.status === 'pendiente' ? (
                          writable ? (
                            <div className="dec-action-col">
                              <button
                                className="btn btn-approve btn-sm"
                                onClick={() => setSelected({ decision: d, verb: 'approve' })}
                              >
                                Aprobar
                              </button>
                              <button
                                className="btn btn-ghost btn-sm"
                                onClick={() => setSelected({ decision: d, verb: 'reject' })}
                              >
                                Rechazar
                              </button>
                            </div>
                          ) : (
                            <Tag tone="neutral">Solo lectura</Tag>
                          )
                        ) : (
                          <Tag tone={d.status === 'aprobada' ? 'ok' : 'bad'}>
                            {d.status === 'aprobada' ? 'Aprobada' : 'Rechazada'}
                          </Tag>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <Panel
          title={sia01 ? `${sia01.code} · Telemetría en vivo` : 'Telemetría en vivo'}
          meta={sia01 ? `${sia01.name} · ${sia01.version}` : undefined}
          actions={
            sia01 && (
              <div className="toolbar">
                <Tag tone={statusTone(sia01.status)}>{STATUS_LABEL[sia01.status]}</Tag>
                <button className="btn btn-sm" onClick={() => actions.go('monitoring')}>
                  Detalle
                </button>
              </div>
            )
          }
        >
          {sia01 && (
            <div className="tel-readout">
              <div>
                <small>Precisión</small>
                <strong className="tnum">{sia01.accuracy !== null ? pct(sia01.accuracy, 1) : 'Respaldo'}</strong>
              </div>
              <div>
                <small>Latencia</small>
                <strong className="tnum">{num(sia01.latency_ms, 0)} ms</strong>
              </div>
              <div>
                <small>Deriva PSI</small>
                <strong className="tnum">{num(sia01.drift_psi, 3)}</strong>
              </div>
            </div>
          )}

          <LineChart
            height={176}
            labels={sia01Points.slice(-30).map((p) => clock(p.ts))}
            series={[
              {
                label: 'Precisión (%)',
                color: '#1f3a5f',
                values: sia01Points.slice(-30).map((p) => p.accuracy),
              },
            ]}
            thresholds={[{ value: 85, label: 'Mínimo 85 %', color: '#991b1b' }]}
            format={(n) => `${num(n, 1)} %`}
            yMin={78}
            yMax={100}
          />

          {sia01 && (
            <>
              <div className="tel-sub">
                <div>
                  <small>Tráfico / ventana</small>
                  <span className="tnum">{lastSia01 ? `${lastSia01.requests} req` : '—'}</span>
                </div>
                <div>
                  <small>Escalamientos</small>
                  <span className="tnum">{lastSia01 ? `${lastSia01.escalations}` : '—'}</span>
                </div>
                <div>
                  <small>1.ª respuesta</small>
                  <span className="tnum">
                    {lastSia01?.first_response_s !== null && lastSia01?.first_response_s !== undefined
                      ? `${num(lastSia01.first_response_s, 1)} s`
                      : '—'}
                  </span>
                </div>
              </div>
              <div className="tel-footer">
                <span className="cell-sub">{sia01.oversight}</span>
                {writable && (
                  <div className="toolbar">
                    <button
                      className="btn btn-sm"
                      disabled={sia01.fallback}
                      onClick={() => actions.simulateDrift(sia01.code)}
                    >
                      Probar deriva
                    </button>
                    <button
                      className={`btn btn-sm ${sia01.fallback ? '' : 'btn-danger'}`}
                      onClick={() => actions.setFallback(sia01.code, !sia01.fallback)}
                    >
                      {sia01.fallback ? 'Restaurar chatbot IA' : 'Respaldo humano'}
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </Panel>
      </div>

      <div className="split-3-2">
        <Panel
          title="Inventario operativo de modelos y servicios IA"
          meta="Clasificación EU AI Act, ciclo de vida y telemetría vigente"
          flush
          actions={
            <button className="btn btn-sm" onClick={() => actions.go('models')}>
              Ciclo de vida y SHAP
            </button>
          }
        >
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Sistema</th>
                  <th>Clasificación</th>
                  <th>Estado</th>
                  <th className="num">Precisión</th>
                  <th className="num">PSI</th>
                </tr>
              </thead>
              <tbody>
                {data.systems.map((s) => (
                  <tr key={s.code} className="clickable" onClick={() => actions.go('models')}>
                    <td>
                      <div className="cell-main">
                        <span className="mono">{s.code}</span> · {s.name}
                      </div>
                      <div className="cell-sub">{s.product}</div>
                    </td>
                    <td>
                      <div>{s.risk_class}</div>
                      <div className="cell-sub">{s.eu_article}</div>
                    </td>
                    <td>
                      <Tag tone={statusTone(s.status)}>{STATUS_LABEL[s.status]}</Tag>
                    </td>
                    <td className="num">{s.accuracy !== null ? pct(s.accuracy, 1) : 'Respaldo'}</td>
                    <td className="num">{num(s.drift_psi, 3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel
          title="Indicadores clave del negocio (Dolores D1–D6)"
          meta="Comparativo línea base vs meta estratégica del PETI"
          flush
          actions={
            <button className="btn btn-sm" onClick={() => actions.go('it')}>
              Ver los 8 KPIs
            </button>
          }
        >
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Indicador</th>
                  <th className="num">Base</th>
                  <th className="num">Actual</th>
                  <th className="num">Meta</th>
                </tr>
              </thead>
              <tbody>
                {keyKpis.map((k) => (
                  <tr key={k.key}>
                    <td>
                      <div className="cell-main">{k.label}</div>
                      <div className="cell-sub">{k.domain}</div>
                    </td>
                    <td className="num">{kpiValue(k, k.baseline)}</td>
                    <td className="num">
                      <strong>{kpiValue(k, k.current)}</strong>
                    </td>
                    <td className="num">{kpiValue(k, k.target)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mini-audit">
            <div className="mini-audit-title">
              <span>Últimos eventos SHA-256</span>
              <button className="btn btn-ghost btn-sm" style={{ height: 22 }} onClick={() => actions.go('audit')}>
                Bitácora completa
              </button>
            </div>
            {data.audit.slice(0, 3).map((a) => (
              <div className="mini-audit-item" key={a.id}>
                <span>
                  <strong style={{ fontWeight: 500 }}>{a.action}:</strong> {a.detail}
                </span>
                <span className="mono" style={{ color: 'var(--muted)', flexShrink: 0 }}>
                  {dateTime(a.ts)} · {a.hash.slice(0, 7)}
                </span>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <Modal
        open={selected !== null}
        title={
          selected
            ? `${selected.verb === 'approve' ? 'Aprobar' : 'Rechazar'} resolución ${selected.decision.code}`
            : ''
        }
        onClose={() => !submitting && setSelected(null)}
        footer={
          <>
            <button className="btn" disabled={submitting} onClick={() => setSelected(null)}>
              Cancelar
            </button>
            <button
              className={`btn ${selected?.verb === 'approve' ? 'btn-primary' : 'btn-danger'}`}
              disabled={submitting}
              onClick={confirmDecision}
            >
              {submitting ? 'Guardando…' : selected?.verb === 'approve' ? 'Confirmar aprobación' : 'Confirmar rechazo'}
            </button>
          </>
        }
      >
        {selected && (
          <>
            <p style={{ marginTop: 0, fontWeight: 600 }}>{selected.decision.title}</p>
            <p className="cell-sub" style={{ marginBottom: 12 }}>
              {selected.decision.framework} · {selected.decision.system_code}
            </p>
            <div className="field">
              <label htmlFor="dec-note">Acta / justificación para la bitácora SHA-256</label>
              <textarea
                id="dec-note"
                className="textarea"
                placeholder="Ej. Aprobado tras validar controles en n8n y capacidad de escalamiento."
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          </>
        )}
      </Modal>

      <Modal
        open={createOpen}
        title="Registrar decisión estratégica CIO/CTO"
        onClose={() => !submitting && setCreateOpen(false)}
        footer={
          <>
            <button className="btn" disabled={submitting} onClick={() => setCreateOpen(false)}>
              Cancelar
            </button>
            <button className="btn btn-primary" disabled={submitting || !newTitle.trim()} onClick={submitNewDecision}>
              {submitting ? 'Registrando…' : 'Registrar decisión'}
            </button>
          </>
        }
      >
        <form onSubmit={submitNewDecision}>
          <div className="g2">
            <div className="field">
              <label htmlFor="new-sys">Sistema involucrado</label>
              <select id="new-sys" className="select" value={newSys} onChange={(e) => setNewSys(e.target.value)}>
                {data.systems.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.code} · {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="new-prio">Prioridad</label>
              <select
                id="new-prio"
                className="select"
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as 'Alta' | 'Media' | 'Baja')}
              >
                <option value="Alta">Alta</option>
                <option value="Media">Media</option>
                <option value="Baja">Baja</option>
              </select>
            </div>
          </div>
          <div className="field">
            <label htmlFor="new-title">Título de la resolución</label>
            <input
              id="new-title"
              className="input"
              required
              placeholder="Ej. Habilitar revisión semestral de prompts del chatbot"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="new-framework">Marco normativo de referencia</label>
            <input
              id="new-framework"
              className="input"
              value={newFramework}
              onChange={(e) => setNewFramework(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="new-rationale">Impacto operativo y justificación</label>
            <textarea
              id="new-rationale"
              className="textarea"
              placeholder="Sustento técnico, financiero o normativo para TECNIFICATE S.A.S."
              value={newRationale}
              onChange={(e) => setNewRationale(e.target.value)}
            />
          </div>
        </form>
      </Modal>
    </>
  );
}
