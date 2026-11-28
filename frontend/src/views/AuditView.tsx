import { useMemo, useState } from 'react';
import { Empty, Metric, Panel, Tag } from '../components/ui';
import { download, request } from '../lib/api';
import { dateTime } from '../lib/format';
import type { Actions, ConsoleData } from '../lib/types';

interface VerifyResult {
  valid: boolean;
  entries: number;
  head?: string;
  brokenAt?: number;
}

export function AuditView({ data, actions }: { data: ConsoleData; actions: Actions }) {
  const [query, setQuery] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verification, setVerification] = useState<VerifyResult | null>(null);
  const [exporting, setExporting] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return data.audit;
    return data.audit.filter(
      (a) =>
        a.actor.toLowerCase().includes(q) ||
        a.scope.toLowerCase().includes(q) ||
        a.action.toLowerCase().includes(q) ||
        a.detail.toLowerCase().includes(q) ||
        a.hash.toLowerCase().includes(q),
    );
  }, [data.audit, query]);

  async function verifyChain() {
    setVerifying(true);
    try {
      const res = await request<VerifyResult>('/api/audit/verify');
      setVerification(res);
      actions.notify(
        res.valid
          ? `Integridad verificada: ${res.entries} registros encadenados sin alteraciones.`
          : `Ruptura de cadena detectada en el registro #${res.brokenAt}.`,
        res.valid ? 'ok' : 'bad',
      );
    } catch (err) {
      actions.notify(err instanceof Error ? err.message : 'No fue posible verificar la bitácora.', 'bad');
    } finally {
      setVerifying(false);
    }
  }

  async function exportCsv() {
    setExporting(true);
    try {
      await download('/api/audit/export', 'bitacora_gobierno_tecnificate.csv');
      actions.notify('Archivo CSV exportado correctamente.', 'ok');
    } catch (err) {
      actions.notify(err instanceof Error ? err.message : 'No fue posible exportar la bitácora.', 'bad');
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <div className="g3">
        <Metric
          label="Eventos en bitácora cargada"
          value={`${data.audit.length}`}
          sub="Actualización automática en tiempo real por SSE"
        />
        <Metric
          label="Integridad criptográfica SHA-256"
          value={verification ? (verification.valid ? 'Cadena íntegra' : 'Alteración detectada') : 'Sin verificar aún'}
          sub={
            verification
              ? `${verification.entries} registros · Cabeza ${verification.head?.slice(0, 12) ?? '—'}`
              : 'Ejecute la verificación para validar prev_hash → hash'
          }
        />
        <Metric
          label="Último registro"
          value={data.audit[0] ? data.audit[0].scope : '—'}
          sub={data.audit[0] ? `${data.audit[0].actor} · ${dateTime(data.audit[0].ts)}` : undefined}
        />
      </div>

      <Panel
        title="Bitácora inmutable de decisiones, alertas y cambios de operación"
        meta="Cada registro almacena su resumen SHA-256 encadenado al evento anterior para respaldo de auditoría interna y externa"
        flush
        actions={
          <div className="toolbar">
            <input
              type="search"
              className="input"
              style={{ width: 220, height: 29, padding: '4px 9px', fontSize: 12 }}
              placeholder="Filtrar por actor, ámbito o hash…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button className="btn btn-sm" disabled={verifying} onClick={verifyChain}>
              {verifying ? 'Verificando…' : 'Verificar cadena SHA-256'}
            </button>
            <button className="btn btn-primary btn-sm" disabled={exporting} onClick={exportCsv}>
              {exporting ? 'Exportando…' : 'Exportar CSV'}
            </button>
          </div>
        }
      >
        {filtered.length === 0 ? (
          <Empty>No hay eventos que coincidan con el filtro.</Empty>
        ) : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th className="num">ID</th>
                  <th>Fecha y hora</th>
                  <th>Actor</th>
                  <th>Ámbito</th>
                  <th>Acción y detalle</th>
                  <th>Huella SHA-256</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((a) => (
                  <tr key={a.id}>
                    <td className="num mono">{a.id}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{dateTime(a.ts)}</td>
                    <td>{a.actor}</td>
                    <td>
                      <Tag tone={a.scope === 'Continuidad' || a.scope === 'Monitoreo' ? 'warn' : 'neutral'}>{a.scope}</Tag>
                    </td>
                    <td>
                      <div className="cell-main">{a.action}</div>
                      <div className="cell-sub">{a.detail}</div>
                    </td>
                    <td className="mono">
                      <div>{a.hash.slice(0, 14)}</div>
                      <div className="cell-sub" style={{ fontSize: 10.5 }}>
                        ← {a.prev_hash.slice(0, 10)}
                      </div>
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
