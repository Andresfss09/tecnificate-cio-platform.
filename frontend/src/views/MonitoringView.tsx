import { useMemo, useState } from 'react';
import { LineChart } from '../components/charts';
import { Metric, Panel, Segmented, Tag } from '../components/ui';
import { canDecide, clock, num, pct, PSI_ALERT, PSI_WARN, STATUS_LABEL, statusTone } from '../lib/format';
import type { Actions, ConsoleData } from '../lib/types';

type MetricMode = 'accuracy' | 'drift' | 'latency' | 'requests';

export function MonitoringView({ data, actions }: { data: ConsoleData; actions: Actions }) {
  const [sysCode, setSysCode] = useState(data.systems[0]?.code ?? 'SIA-01');
  const [mode, setMode] = useState<MetricMode>('accuracy');
  const [busy, setBusy] = useState(false);

  const sys = data.systems.find((s) => s.code === sysCode) ?? data.systems[0];
  const points = useMemo(() => (sys ? data.telemetry[sys.code] ?? [] : []), [data.telemetry, sys]);
  const recent = useMemo(() => points.slice(-45), [points]);
  const writable = canDecide(data.user.role);

  const labels = useMemo(() => recent.map((p) => clock(p.ts)), [recent]);
  const last = recent[recent.length - 1];

  const chartConfig = useMemo(() => {
    switch (mode) {
      case 'drift':
        return {
          title: 'Índice de estabilidad poblacional (PSI)',
          series: [{ label: 'Deriva PSI', color: '#1f3a5f', values: recent.map((p) => p.drift_psi) }],
          thresholds: [
            { value: PSI_WARN, label: 'Advertencia 0,10', color: '#92400e' },
            { value: PSI_ALERT, label: 'Alerta 0,25', color: '#9b2c2c' },
          ],
          format: (n: number) => num(n, 3),
          yMin: 0,
          yMax: Math.max(0.32, ...recent.map((p) => p.drift_psi ?? 0)),
        };
      case 'latency':
        return {
          title: 'Latencia de respuesta en producción (ms)',
          series: [{ label: 'Latencia (ms)', color: '#1f3a5f', values: recent.map((p) => p.latency_ms) }],
          thresholds: [{ value: 1800, label: 'Límite SLA 1.800 ms', color: '#92400e' }],
          format: (n: number) => `${num(n, 0)} ms`,
          yMin: 0,
          yMax: undefined,
        };
      case 'requests':
        return {
          title: 'Solicitudes procesadas vs escalamientos humanos',
          series: [
            { label: 'Solicitudes', color: '#1f3a5f', values: recent.map((p) => p.requests) },
            { label: 'Escalamientos a agente', color: '#92400e', values: recent.map((p) => p.escalations), dashed: true },
          ],
          thresholds: [],
          format: (n: number) => num(n, 0),
          yMin: 0,
          yMax: undefined,
        };
      default:
        return {
          title: 'Precisión operativa observada (%)',
          series: [{ label: 'Precisión (%)', color: '#1f3a5f', values: recent.map((p) => p.accuracy) }],
          thresholds: [{ value: 85, label: 'Umbral mínimo 85 %', color: '#9b2c2c' }],
          format: (n: number) => `${num(n, 1)} %`,
          yMin: 60,
          yMax: 100,
        };
    }
  }, [mode, recent]);

  async function triggerDrift() {
    if (!sys) return;
    setBusy(true);
    try {
      await actions.simulateDrift(sys.code);
    } finally {
      setBusy(false);
    }
  }

  if (!sys) return null;

  return (
    <>
      <div className="section-intro">
        <div>
          <h2>
            {sys.code} · {sys.name}
          </h2>
          <p>{sys.stack} · Flujo continuo SSE cada 5 s con persistencia en base de datos</p>
        </div>
        <div className="toolbar">
          <Segmented
            value={sys.code}
            onChange={setSysCode}
            options={data.systems.map((s) => ({ value: s.code, label: s.code }))}
          />
          {writable && (
            <>
              <button className="btn btn-sm" disabled={busy || sys.fallback} onClick={triggerDrift}>
                Simular deriva controlada
              </button>
              <button
                className={`btn btn-sm ${sys.fallback ? '' : 'btn-danger'}`}
                onClick={() => actions.setFallback(sys.code, !sys.fallback)}
              >
                {sys.fallback ? 'Restaurar IA' : 'Activar respaldo'}
              </button>
            </>
          )}
        </div>
      </div>

      <div className="g4">
        <Metric label="Estado operativo" value={<Tag tone={statusTone(sys.status)}>{STATUS_LABEL[sys.status]}</Tag>} sub={sys.oversight} />
        <Metric
          label="Precisión actual"
          value={sys.fallback ? 'Respaldo' : pct(sys.accuracy, 1)}
          sub="Referencia MLOps: ≥ 85,0 %"
        />
        <Metric
          label="Índice de deriva (PSI)"
          value={num(sys.drift_psi, 3)}
          sub={(sys.drift_psi ?? 0) > PSI_ALERT ? 'Supera umbral crítico (0,25)' : 'Dentro de banda controlada'}
        />
        <Metric
          label="Latencia / Primer contacto"
          value={`${num(sys.latency_ms, 0)} ms`}
          sub={last?.first_response_s ? `Primera respuesta: ${num(last.first_response_s, 1)} s` : `${last?.requests ?? 0} req/ventana`}
        />
      </div>

      <Panel
        title={chartConfig.title}
        meta={`Ventana deslizante de las últimas ${recent.length} mediciones de telemetría`}
        actions={
          <Segmented
            value={mode}
            onChange={setMode}
            options={[
              { value: 'accuracy', label: 'Precisión' },
              { value: 'drift', label: 'Deriva PSI' },
              { value: 'latency', label: 'Latencia' },
              { value: 'requests', label: 'Tráfico y escalamiento' },
            ]}
          />
        }
      >
        <LineChart
          height={240}
          labels={labels}
          series={chartConfig.series}
          thresholds={chartConfig.thresholds}
          format={chartConfig.format}
          yMin={chartConfig.yMin}
          yMax={chartConfig.yMax}
        />
      </Panel>

      <Panel title="Muestras recientes de telemetría" meta="Últimos 10 intervalos registrados en PostgreSQL" flush>
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Hora</th>
                <th className="num">Solicitudes</th>
                <th className="num">Escalamientos</th>
                <th className="num">Latencia</th>
                <th className="num">Precisión</th>
                <th className="num">Deriva PSI</th>
                <th>Evaluación</th>
              </tr>
            </thead>
            <tbody>
              {points
                .slice(-10)
                .reverse()
                .map((p) => {
                  const psi = p.drift_psi ?? 0;
                  const tone = psi > PSI_ALERT ? 'bad' : psi > PSI_WARN ? 'warn' : 'ok';
                  return (
                    <tr key={`${p.id}-${p.ts}`}>
                      <td className="mono">{clock(p.ts)}</td>
                      <td className="num">{p.requests}</td>
                      <td className="num">{p.escalations}</td>
                      <td className="num">{num(p.latency_ms, 0)} ms</td>
                      <td className="num">{p.accuracy !== null ? pct(p.accuracy, 1) : 'Respaldo'}</td>
                      <td className="num">{num(p.drift_psi, 3)}</td>
                      <td>
                        <Tag tone={tone}>{psi > PSI_ALERT ? 'Alerta deriva' : psi > PSI_WARN ? 'Vigilar' : 'Estable'}</Tag>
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
