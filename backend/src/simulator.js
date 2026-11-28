import { config } from './config.js';
import * as store from './store.js';
import { broadcast } from './realtime.js';
import { audit } from './events.js';

/*
 * Fuente de telemetría operativa. En producción estos valores llegarían desde los
 * webhooks de n8n, el CRM y los pipelines de CI; aquí se generan con un proceso
 * de reversión a la media para reproducir el comportamiento real de los servicios.
 */
const BASE = {
  'SIA-01': { lat: 1150, acc: 93.4, psi: 0.05, req: [20, 45], esc: 0.08, fr: 3.8 },
  'SIA-02': { lat: 420, acc: 89.2, psi: 0.06, req: [3, 10], esc: 0, fr: null },
  'SIA-03': { lat: 820, acc: 95.0, psi: 0.03, req: [6, 16], esc: 0, fr: null },
  'SIA-04': { lat: 610, acc: 91.8, psi: 0.04, req: [8, 22], esc: 0, fr: null },
};

export const PSI_WARN = 0.1;
export const PSI_ALERT = 0.25;

const state = {};
const alerted = {};
let timer = null;
let running = false;
let ticks = 0;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;
const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const gauss = () => {
  const u = 1 - Math.random();
  const v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

function step(code, fallback) {
  const b = BASE[code];
  if (!b) return null;
  const s = (state[code] ??= { lat: b.lat, acc: b.acc, psi: b.psi });

  s.lat = clamp(s.lat + 0.25 * (b.lat - s.lat) + gauss() * b.lat * 0.06, b.lat * 0.5, b.lat * 3);
  s.acc = clamp(s.acc + 0.2 * (b.acc - s.acc) + gauss() * 0.35, 70, 99.5);
  s.psi = clamp(s.psi + 0.12 * (b.psi - s.psi) + gauss() * 0.008, 0.005, 0.6);

  const requests = randInt(...b.req);
  const effectiveAcc = clamp(s.acc - Math.max(0, s.psi - PSI_WARN) * 22, 60, 99.5);

  if (fallback) {
    return {
      latency_ms: round(b.lat * 0.18, 0),
      accuracy: null,
      drift_psi: round(s.psi, 3),
      requests,
      escalations: code === 'SIA-01' ? requests : 0,
      first_response_s: code === 'SIA-01' ? round(120 + Math.random() * 60, 1) : null,
    };
  }

  return {
    latency_ms: round(s.lat, 0),
    accuracy: round(effectiveAcc, 1),
    drift_psi: round(s.psi, 3),
    requests,
    escalations: code === 'SIA-01' ? Math.round(requests * (b.esc + Math.max(0, 93 - effectiveAcc) * 0.012)) : 0,
    first_response_s: code === 'SIA-01' ? round(clamp(b.fr * (s.lat / b.lat) + gauss() * 0.25, 1.5, 15), 2) : null,
  };
}

function statusOf(sys, m) {
  if (sys.fallback) return 'fallback';
  if (m.drift_psi > PSI_ALERT) return 'alerta';
  return sys.base_status;
}

async function raiseDriftAlert(sys, psi) {
  const existing = await store.pendingAction(sys.code, 'recalibrate');
  if (!existing) {
    const decision = await store.createDecision({
      system_code: sys.code,
      title: `Recalibrar ${sys.name.toLowerCase()} por deriva de datos (PSI ${psi.toFixed(2)})`,
      rationale: `El índice de estabilidad poblacional superó el umbral de ${PSI_ALERT}. La precisión del modelo se está degradando.`,
      framework: 'NIST AI RMF · MEASURE / ISO/IEC 5338',
      priority: 'Alta',
      action: 'recalibrate',
    });
    broadcast('decision', decision);
  }
  await audit(null, 'Monitoreo', 'Alerta de deriva', `${sys.code}: PSI ${psi.toFixed(3)} supera el umbral de ${PSI_ALERT}.`);
  broadcast('alert', { system_code: sys.code, kind: 'drift', psi });
}

export async function tick() {
  if (running) return;
  running = true;
  try {
    const systems = await store.listSystems();
    const ts = new Date().toISOString();
    const points = [];
    const updated = [];

    for (const sys of systems) {
      const m = step(sys.code, sys.fallback);
      if (!m) continue;
      const point = await store.insertTelemetry({ system_code: sys.code, ts, ...m });
      const row = await store.updateRuntime(sys.code, m, statusOf(sys, m));
      points.push(point);
      updated.push(row);

      if (!sys.fallback && m.drift_psi > PSI_ALERT && !alerted[sys.code]) {
        alerted[sys.code] = true;
        await raiseDriftAlert(sys, m.drift_psi);
      } else if (m.drift_psi < 0.15) {
        alerted[sys.code] = false;
      }
    }

    broadcast('telemetry', { ts, systems: updated, points });
    ticks += 1;
    if (ticks % 30 === 0) await store.pruneTelemetry(config.telemetryRetention);
  } catch (err) {
    console.error('[simulador]', err.message);
  } finally {
    running = false;
  }
}

async function backfill(points = 60) {
  if ((await store.countTelemetry()) > 0) return;
  const systems = await store.listSystems();
  const now = Date.now();
  for (let i = points; i > 0; i -= 1) {
    const ts = new Date(now - i * config.tickMs).toISOString();
    for (const sys of systems) {
      const m = step(sys.code, false);
      if (m) await store.insertTelemetry({ system_code: sys.code, ts, ...m });
    }
  }
}

export async function startSimulator() {
  await backfill();
  await tick();
  timer = setInterval(tick, config.tickMs);
}

export function stopSimulator() {
  if (timer) clearInterval(timer);
}

export function injectDrift(code) {
  const b = BASE[code];
  if (!b) return false;
  state[code] ??= { lat: b.lat, acc: b.acc, psi: b.psi };
  state[code].psi = 0.32;
  return true;
}

export function resetDrift(code) {
  const b = BASE[code];
  if (!b || !state[code]) return;
  state[code].psi = b.psi;
  state[code].acc = b.acc;
}
