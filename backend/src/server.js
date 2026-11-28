import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { initDb, dbMode, closeDb } from './db.js';
import { seed } from './seed.js';
import * as store from './store.js';
import { sseHandler, broadcast, clientCount } from './realtime.js';
import { login, authenticate, requireRole, verifyToken } from './auth.js';
import { startSimulator, stopSimulator, injectDrift, resetDrift } from './simulator.js';
import { audit, actorOf } from './events.js';

const app = express();
const startedAt = Date.now();
const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

app.disable('x-powered-by');
app.use(cors({ origin: config.corsOrigin.includes('*') ? true : config.corsOrigin }));
app.use(express.json({ limit: '100kb' }));
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Referrer-Policy', 'no-referrer');
  res.set('X-Frame-Options', 'DENY');
  next();
});

/* ---------- Públicas ---------- */
app.get('/api/health', (req, res) =>
  res.json({
    status: 'ok',
    database: dbMode(),
    uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
    realtimeClients: clientCount(),
    tickMs: config.tickMs,
    time: new Date().toISOString(),
  }),
);

app.post(
  '/api/auth/login',
  h(async (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: 'Correo y contraseña son obligatorios' });
    const session = await login(email, password);
    if (!session) return res.status(401).json({ error: 'Credenciales no válidas' });
    await audit(session.user, 'Acceso', 'Inicio de sesión', `Ingreso a la consola con rol ${session.user.role.toUpperCase()}.`);
    res.json(session);
  }),
);

app.get('/api/stream', (req, res) => {
  if (!verifyToken(req.query.token)) return res.status(401).end();
  sseHandler(req, res);
});

/* ---------- Protegidas ---------- */
const api = express.Router();
api.use(authenticate);

api.get('/auth/me', (req, res) => res.json(req.user));

api.get('/systems', h(async (req, res) => res.json(await store.listSystems())));

api.patch(
  '/systems/:code/fallback',
  requireRole('cio', 'cto'),
  h(async (req, res) => {
    const enabled = Boolean(req.body?.enabled);
    const sys = await store.setFallback(req.params.code, enabled);
    if (!sys) return res.status(404).json({ error: 'Sistema no encontrado' });
    broadcast('system', sys);
    await audit(
      req.user,
      'Continuidad',
      enabled ? 'Respaldo activado' : 'Operación restaurada',
      enabled
        ? `${sys.code} pasa a respaldo determinista (ISO/IEC 20000-1). Las consultas se atienden por agentes.`
        : `${sys.code} vuelve a operar con el modelo de IA.`,
    );
    res.json(sys);
  }),
);

api.get(
  '/telemetry',
  h(async (req, res) => {
    const limit = Math.min(240, Math.max(10, Number(req.query.limit) || 60));
    if (req.query.system) return res.json(await store.telemetryFor(String(req.query.system), limit));
    res.json(await store.telemetryAll(limit));
  }),
);

api.get('/kpis', h(async (req, res) => res.json(await store.listKpis())));
api.get('/maturity', h(async (req, res) => res.json(await store.listMaturity())));
api.get('/datasets', h(async (req, res) => res.json(await store.listDatasets())));
api.get('/risks', h(async (req, res) => res.json(await store.listRisks())));
api.get('/fairness', h(async (req, res) => res.json(await store.listFairness())));
api.get('/compliance', h(async (req, res) => res.json(await store.listCompliance())));
api.get('/shap', h(async (req, res) => res.json(await store.listShap(String(req.query.system || 'SIA-01')))));

api.post(
  '/datasets/scan',
  requireRole('cio', 'cto'),
  h(async (req, res) => {
    const rows = await store.scanDatasets();
    await audit(req.user, 'Datos personales', 'Verificación PII', `Se revisaron ${rows.length} conjuntos de datos sin hallazgos de datos personales expuestos.`);
    res.json(rows);
  }),
);

api.get('/decisions', h(async (req, res) => res.json(await store.listDecisions())));

api.post(
  '/decisions',
  requireRole('cio', 'cto'),
  h(async (req, res) => {
    const { system_code, title, rationale, framework, priority } = req.body || {};
    if (!system_code || !title) return res.status(400).json({ error: 'Sistema y título son obligatorios' });
    const decision = await store.createDecision({ system_code, title, rationale, framework, priority });
    broadcast('decision', decision);
    await audit(req.user, 'Decisiones', 'Decisión registrada', `${decision.code} · ${decision.title}`);
    res.status(201).json(decision);
  }),
);

api.post(
  '/decisions/:code/:verb(approve|reject)',
  requireRole('cio', 'cto'),
  h(async (req, res) => {
    const approved = req.params.verb === 'approve';
    const decision = await store.decide(req.params.code, approved ? 'aprobada' : 'rechazada', actorOf(req.user), req.body?.note);
    if (!decision) return res.status(409).json({ error: 'La decisión no existe o ya fue resuelta' });
    if (approved && decision.action === 'recalibrate') resetDrift(decision.system_code);
    broadcast('decision', decision);
    await audit(
      req.user,
      'Decisiones',
      approved ? 'Decisión aprobada' : 'Decisión rechazada',
      `${decision.code} · ${decision.title}${decision.note ? ` — Nota: ${decision.note}` : ''}`,
    );
    res.json(decision);
  }),
);

api.post(
  '/simulate/drift',
  requireRole('cio', 'cto'),
  h(async (req, res) => {
    const code = String(req.body?.system || 'SIA-01');
    if (!injectDrift(code)) return res.status(404).json({ error: 'Sistema no encontrado' });
    await audit(req.user, 'Monitoreo', 'Prueba de deriva', `Se inyectó una deriva controlada en ${code} para validar el circuito de alerta.`);
    res.json({ ok: true });
  }),
);

api.get('/audit', h(async (req, res) => res.json(await store.listAudit(Math.min(500, Number(req.query.limit) || 100)))));
api.get('/audit/verify', h(async (req, res) => res.json(await store.verifyAudit())));
api.get(
  '/audit/export',
  h(async (req, res) => {
    const rows = await store.listAudit(5000);
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [['id', 'fecha', 'actor', 'ambito', 'accion', 'detalle', 'hash'].join(',')]
      .concat(rows.map((r) => [r.id, new Date(r.ts).toISOString(), r.actor, r.scope, r.action, r.detail, r.hash].map(esc).join(',')))
      .join('\n');
    res.set('Content-Type', 'text/csv; charset=utf-8');
    res.set('Content-Disposition', 'attachment; filename="bitacora_gobierno_tecnificate.csv"');
    res.send('\ufeff' + csv);
  }),
);

app.use('/api', api);

/* ---------- Interfaz compilada (despliegue en un solo servicio) ---------- */
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../frontend/dist');
if (existsSync(dist)) {
  app.use(express.static(dist, { maxAge: '1h', index: false }));
  app.get(/^\/(?!api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((err, req, res, next) => {
  console.error('[api]', err);
  res.status(500).json({ error: 'Error interno del servidor' });
});

async function main() {
  await initDb();
  const seeded = await seed();
  await startSimulator();
  const server = app.listen(config.port, () => {
    console.log(`API TECNIFICATE en puerto ${config.port} · base de datos: ${dbMode()}${seeded ? ' (datos iniciales cargados)' : ''}`);
  });
  const shutdown = async () => {
    stopSimulator();
    server.close();
    await closeDb();
    process.exit(0);
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((err) => {
  console.error('No fue posible iniciar la API:', err);
  process.exit(1);
});
