import crypto from 'node:crypto';
import { q, one } from './db.js';

/* ---------- Usuarios ---------- */
export const userByEmail = (email) => one('SELECT * FROM users WHERE lower(email) = lower($1)', [email]);

/* ---------- Sistemas de IA ---------- */
export const listSystems = () => q('SELECT * FROM ai_systems ORDER BY code');
export const getSystem = (code) => one('SELECT * FROM ai_systems WHERE code = $1', [code]);

export const updateRuntime = (code, m, status) =>
  one(
    `UPDATE ai_systems SET latency_ms = $2, accuracy = $3, drift_psi = $4, status = $5, updated_at = now()
     WHERE code = $1 RETURNING *`,
    [code, m.latency_ms, m.accuracy, m.drift_psi, status],
  );

export async function setFallback(code, enabled) {
  const sys = await getSystem(code);
  if (!sys) return null;
  const status = enabled ? 'fallback' : sys.base_status;
  return one('UPDATE ai_systems SET fallback = $2, status = $3, updated_at = now() WHERE code = $1 RETURNING *', [
    code,
    enabled,
    status,
  ]);
}

/* ---------- Telemetría ---------- */
export const insertTelemetry = (p) =>
  one(
    `INSERT INTO telemetry (system_code, ts, latency_ms, accuracy, drift_psi, requests, escalations, first_response_s)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
    [p.system_code, p.ts, p.latency_ms, p.accuracy, p.drift_psi, p.requests, p.escalations, p.first_response_s],
  );

export async function telemetryFor(code, limit = 60) {
  const rows = await q('SELECT * FROM telemetry WHERE system_code = $1 ORDER BY id DESC LIMIT $2', [code, limit]);
  return rows.reverse();
}

export async function telemetryAll(limit = 60) {
  const systems = await listSystems();
  const out = {};
  for (const s of systems) out[s.code] = await telemetryFor(s.code, limit);
  return out;
}

export async function countTelemetry() {
  const r = await one('SELECT count(*)::int AS n FROM telemetry');
  return r?.n ?? 0;
}

export async function pruneTelemetry(keep) {
  const r = await one('SELECT max(id) AS m FROM telemetry');
  if (r?.m && r.m > keep) await q('DELETE FROM telemetry WHERE id < $1', [r.m - keep]);
}

/* ---------- Catálogos de gobierno ---------- */
export const listKpis = () => q('SELECT * FROM kpis ORDER BY sort');
export const listMaturity = () => q('SELECT * FROM maturity ORDER BY sort');
export const listDatasets = () => q('SELECT * FROM datasets ORDER BY code');
export const listRisks = () => q('SELECT * FROM risks ORDER BY code');
export const listFairness = () => q('SELECT * FROM fairness ORDER BY system_code, id');
export const listCompliance = () => q('SELECT * FROM compliance ORDER BY id');
export const listShap = (code) => q('SELECT * FROM shap WHERE system_code = $1 ORDER BY value DESC', [code]);

export async function scanDatasets() {
  const rows = await listDatasets();
  for (const d of rows) {
    const completeness = Math.min(99.5, Number(d.completeness) + Math.random() * 0.4);
    await q('UPDATE datasets SET completeness = $2, findings = 0, last_scan = now() WHERE code = $1', [
      d.code,
      Math.round(completeness * 10) / 10,
    ]);
  }
  return listDatasets();
}

/* ---------- Decisiones ---------- */
export const listDecisions = () => q('SELECT * FROM decisions ORDER BY id DESC');
export const getDecision = (code) => one('SELECT * FROM decisions WHERE code = $1', [code]);

export const decide = (code, status, actor, note) =>
  one(
    `UPDATE decisions SET status = $2, decided_by = $3, decided_at = now(), note = $4
     WHERE code = $1 AND status = 'pendiente' RETURNING *`,
    [code, status, actor, note || null],
  );

export const pendingAction = (systemCode, action) =>
  one(`SELECT * FROM decisions WHERE system_code = $1 AND action = $2 AND status = 'pendiente'`, [systemCode, action]);

export async function createDecision(d) {
  const r = await one('SELECT count(*)::int AS n FROM decisions');
  const code = `DEC-${String((r?.n ?? 0) + 1).padStart(3, '0')}`;
  return one(
    `INSERT INTO decisions (code, system_code, title, rationale, framework, priority, action)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
    [code, d.system_code, d.title, d.rationale, d.framework, d.priority || 'Media', d.action || null],
  );
}

/* ---------- Bitácora encadenada (SHA-256) ---------- */
let chain = Promise.resolve();

function hashOf(prev, e) {
  return crypto
    .createHash('sha256')
    .update([prev, e.ts, e.actor, e.scope, e.action, e.detail].join('|'))
    .digest('hex');
}

export function appendAudit({ actor, scope, action, detail }) {
  const run = async () => {
    const last = await one('SELECT hash FROM audit_log ORDER BY id DESC LIMIT 1');
    const prev = last?.hash || 'GENESIS';
    const ts = new Date().toISOString();
    const hash = hashOf(prev, { ts, actor, scope, action, detail });
    return one(
      `INSERT INTO audit_log (ts, actor, scope, action, detail, prev_hash, hash)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [ts, actor, scope, action, detail, prev, hash],
    );
  };
  const p = chain.then(run);
  chain = p.catch(() => {});
  return p;
}

export const listAudit = (limit = 100) => q('SELECT * FROM audit_log ORDER BY id DESC LIMIT $1', [limit]);

export async function verifyAudit() {
  const rows = await q('SELECT * FROM audit_log ORDER BY id');
  let prev = 'GENESIS';
  for (const r of rows) {
    const expected = hashOf(prev, {
      ts: new Date(r.ts).toISOString(),
      actor: r.actor,
      scope: r.scope,
      action: r.action,
      detail: r.detail,
    });
    if (r.prev_hash !== prev || r.hash !== expected) {
      return { valid: false, entries: rows.length, brokenAt: r.id };
    }
    prev = r.hash;
  }
  return { valid: true, entries: rows.length, head: prev };
}
