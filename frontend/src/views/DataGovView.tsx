import { useMemo, useState } from 'react';
import { BarTrack } from '../components/charts';
import { Empty, Metric, Panel, Skeleton, Tag } from '../components/ui';
import { post, useResource } from '../lib/api';
import { avg, canDecide, pct, relative } from '../lib/format';
import type { Actions, ConsoleData, Dataset } from '../lib/types';

export function DataGovView({ data, actions }: { data: ConsoleData; actions: Actions }) {
  const { data: datasets, error, setData } = useResource<Dataset[]>('/api/datasets');
  const [scanning, setScanning] = useState(false);
  const writable = canDecide(data.user.role);

  const stats = useMemo(() => {
    const list = datasets ?? [];
    return {
      total: list.length,
      avgComp: avg(list.map((d) => d.completeness)),
      highSens: list.filter((d) => d.sensitivity === 'alta').length,
      findings: list.reduce((a, d) => a + d.findings, 0),
    };
  }, [datasets]);

  async function runScan() {
    setScanning(true);
    try {
      const updated = await post<Dataset[]>('/api/datasets/scan');
      setData(updated);
      actions.notify(`Escaneo PII completado sobre ${updated.length} conjuntos de datos sin hallazgos expuestos.`, 'ok');
    } catch (err) {
      actions.notify(err instanceof Error ? err.message : 'Error al ejecutar el escaneo PII.', 'bad');
    } finally {
      setScanning(false);
    }
  }

  return (
    <>
      <div className="g4">
        <Metric label="Conjuntos bajo catálogo" value={datasets ? `${stats.total}` : '—'} sub="Fuentes ERP, CRM, Apolo Académico y Wiki" />
        <Metric label="Completitud media de datos" value={datasets ? pct(stats.avgComp, 1) : '—'} sub="Umbral mínimo de calidad: 88,0 %" />
        <Metric label="Fuentes de alta sensibilidad" value={datasets ? `${stats.highSens}` : '—'} sub="Datos de menores de edad (Ley 1581)" />
        <Metric
          label="Hallazgos PII sin control"
          value={datasets ? `${stats.findings}` : '—'}
          sub="Validación automática de anonimización"
        />
      </div>

      <Panel
        title="Catálogo y gobierno de datos procesados por modelos de IA"
        meta="Cumplimiento de la Ley 1581 de 2012, linaje de fuentes y restricciones de entrenamiento"
        flush
        actions={
          writable && (
            <button className="btn btn-primary btn-sm" disabled={scanning || !datasets} onClick={runScan}>
              {scanning ? 'Verificando PII…' : 'Ejecutar verificación PII'}
            </button>
          )
        }
      >
        {error ? (
          <Empty>{error}</Empty>
        ) : !datasets ? (
          <Skeleton rows={4} />
        ) : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Conjunto de datos</th>
                  <th>Clasificación</th>
                  <th>Sensibilidad</th>
                  <th style={{ width: 150 }}>Completitud</th>
                  <th>Control técnico PII</th>
                  <th>Uso autorizado</th>
                  <th>Última revisión</th>
                </tr>
              </thead>
              <tbody>
                {datasets.map((d) => (
                  <tr key={d.code}>
                    <td>
                      <div className="cell-main">
                        <span className="mono">{d.code}</span> · {d.name}
                      </div>
                      <div className="cell-sub">
                        Origen: {d.source} · Custodio: {d.custodian}
                      </div>
                    </td>
                    <td>{d.classification}</td>
                    <td>
                      <Tag tone={d.sensitivity === 'alta' ? 'bad' : d.sensitivity === 'media' ? 'warn' : 'ok'}>
                        {d.sensitivity.charAt(0).toUpperCase() + d.sensitivity.slice(1)}
                      </Tag>
                    </td>
                    <td>
                      <BarTrack value={d.completeness} tone={d.completeness >= 90 ? 'ok' : undefined} />
                      <div className="cell-sub">{pct(d.completeness, 1)}</div>
                    </td>
                    <td>{d.pii_control}</td>
                    <td>
                      <span className="cell-sub">{d.allowed_use}</span>
                    </td>
                    <td>
                      <span className="cell-sub">{relative(d.last_scan)}</span>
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
