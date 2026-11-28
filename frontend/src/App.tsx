import { useCallback, useEffect, useMemo, useState } from 'react';
import { Icon, Skeleton, TecnificateLogo } from './components/ui';
import {
  clearSession,
  getSession,
  patch,
  post,
  request,
  saveSession,
  useLiveStream,
} from './lib/api';
import { clock, ROLE_LABEL } from './lib/format';
import type {
  Actions,
  AISystem,
  AuditEntry,
  ConsoleData,
  Decision,
  FairnessMetric,
  Health,
  Kpi,
  Maturity,
  Session,
  TelemetryEvent,
  TelemetryPoint,
  ViewKey,
} from './lib/types';
import { ArchitectureView } from './views/ArchitectureView';
import { AuditView } from './views/AuditView';
import { DataGovView } from './views/DataGovView';
import { FairnessView } from './views/FairnessView';
import { ItGovView } from './views/ItGovView';
import { ModelsView } from './views/ModelsView';
import { MonitoringView } from './views/MonitoringView';
import { OverviewView } from './views/OverviewView';
import { RiskView } from './views/RiskView';

interface NavItem {
  key: ViewKey;
  label: string;
  icon: string;
}

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: 'Gobierno estratégico',
    items: [
      {
        key: 'overview',
        label: 'Resumen ejecutivo',
        icon: 'M3 13h8V3H3v10zm10 8h8V11h-8v10zM3 21h8v-6H3v6zm10-18v6h8V3h-8z',
      },
      {
        key: 'it',
        label: 'Gobierno de TI y PETI',
        icon: 'M4 19h16M7 16V9m5 7V5m5 11v-5',
      },
      {
        key: 'architecture',
        label: 'Arquitectura de gobierno',
        icon: 'M12 3l9 4.5-9 4.5-9-4.5L12 3zm0 9l9 4.5-9 4.5-9-4.5 9-4.5z',
      },
    ],
  },
  {
    label: 'Datos y sistemas de IA',
    items: [
      {
        key: 'data',
        label: 'Gobierno de datos',
        icon: 'M4 6c0 1.7 3.6 3 8 3s8-1.3 8-3-3.6-3-8-3-8 1.3-8 3zm0 6c0 1.7 3.6 3 8 3s8-1.3 8-3M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6',
      },
      {
        key: 'models',
        label: 'Inventario de modelos',
        icon: 'M9 3h6v4H9V3zM4 17h6v4H4v-4zm10 0h6v4h-6v-4zM12 7v5m0 0H7v5m5-5h5v5',
      },
      {
        key: 'monitoring',
        label: 'Monitoreo y deriva',
        icon: 'M3 12h4l3-7 4 14 3-7h4',
      },
    ],
  },
  {
    label: 'Ética, riesgo y control',
    items: [
      {
        key: 'fairness',
        label: 'Equidad y cumplimiento',
        icon: 'M12 3v18M5 8h14M6 8l-2 5h4l-2-5zm12 0l-2 5h4l-2-5z',
      },
      {
        key: 'risk',
        label: 'Riesgos NIST y seguridad',
        icon: 'M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3z',
      },
      {
        key: 'audit',
        label: 'Bitácora inmutable',
        icon: 'M7 3h10l3 3v15H4V3h3zm2 7h6m-6 4h6m-6 4h4',
      },
    ],
  },
];

const DEMO_USERS = [
  {
    role: 'CIO',
    label: 'Gerencia General',
    scope: 'Decisión y control',
    email: 'cio@tecnificate.com.co',
  },
  {
    role: 'CTO',
    label: 'Arquitectura TI',
    scope: 'Decisión y MLOps',
    email: 'cto@tecnificate.com.co',
  },
  {
    role: 'AUDITOR',
    label: 'Auditoría Interna',
    scope: 'Lectura y SHA-256',
    email: 'auditor@tecnificate.com.co',
  },
];

interface Toast {
  id: number;
  message: string;
  tone: 'ok' | 'warn' | 'bad';
}

function initialsOf(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

function LoginScreen({ onSuccess }: { onSuccess: (s: Session) => void }) {
  const [email, setEmail] = useState('cio@tecnificate.com.co');
  const [password, setPassword] = useState('Tecnificate2026*');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [apiHealth, setApiHealth] = useState<Health | null>(null);

  useEffect(() => {
    let alive = true;
    request<Health>('/api/health')
      .then((h) => alive && setApiHealth(h))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const session = await post<Session>('/api/auth/login', { email: email.trim(), password });
      saveSession(session);
      onSuccess(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No fue posible iniciar sesión.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-shell">
      <section className="login-brief" aria-label="Especificación institucional de la plataforma">
        <div className="login-org">
          <TecnificateLogo size="lg" theme="dark" subtitle="Technology for all · NIT 901.345.782-4" />
        </div>

        <div className="login-hero">
          <span className="login-eyebrow">PLATAFORMA SGIA · PORTAFOLIO APOLO &amp; CRM</span>
          <h1>Consola Estratégica CIO / CTO de Gobierno de TI, Datos e IA</h1>
          <p>
            Supervisión operativa en tiempo real sobre 4 sistemas de inteligencia artificial, catálogo de fuentes bajo
            Ley 1581 de 2012, cumplimiento EU AI Act e indicadores de retorno del PETI.
          </p>

          <div className="login-specs">
            <div className="login-spec">
              <strong>Gobierno de TI y PETI</strong>
              <span>ISO/IEC 38500, Balanced Scorecard, Readia y dolores D1–D6.</span>
            </div>
            <div className="login-spec">
              <strong>Gobierno de Datos (PII)</strong>
              <span>Anonimización previa en n8n y protección de datos sensibles.</span>
            </div>
            <div className="login-spec">
              <strong>Monitoreo y Deriva PSI</strong>
              <span>Flujo SSE continuo, alerta umbral 0,25 y respaldo humano inmediato.</span>
            </div>
            <div className="login-spec">
              <strong>Bitácora Criptográfica</strong>
              <span>Registro encadenado SHA-256 con exportación auditable CSV.</span>
            </div>
          </div>
        </div>

        <div className="login-status-bar">
          <div className="login-status-item">
            <span className={`live-dot ${apiHealth ? 'live' : 'reconnecting'}`} />
            <span>
              {apiHealth
                ? `Servicio activo · Base de datos: ${apiHealth.database === 'postgres' ? 'PostgreSQL' : 'Memoria SQL'}`
                : 'Verificando enlace con servidor API…'}
            </span>
          </div>
          <span>ISO/IEC 42001 · NIST AI RMF · CONPES 4144</span>
        </div>
      </section>

      <section className="login-form-col">
        <div className="login-panel">
          <div style={{ marginBottom: 18 }}>
            <TecnificateLogo size="sm" theme="light" subtitle="Consola de Gobierno TI, Datos e IA" />
          </div>
          <header className="login-panel-h">
            <h2>Autenticación institucional</h2>
            <p>Ingresa con un usuario autorizado para habilitar el canal en tiempo real.</p>
          </header>

          {error && <div className="auth-error">{error}</div>}

          <form onSubmit={submit}>
            <div className="field">
              <label htmlFor="login-email">Correo corporativo</label>
              <input
                id="login-email"
                type="email"
                className="input"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="login-pass">Contraseña</label>
              <div className="input-wrap">
                <input
                  id="login-pass"
                  type={showPass ? 'text' : 'password'}
                  className="input"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button type="button" className="input-toggle" onClick={() => setShowPass((v) => !v)}>
                  {showPass ? 'Ocultar' : 'Mostrar'}
                </button>
              </div>
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%', height: 36 }} disabled={loading}>
              {loading ? 'Validando credenciales…' : 'Acceder a la consola'}
            </button>
          </form>

          <div className="role-directory">
            <div className="role-dir-h">
              <span>Perfiles autorizados (RBAC)</span>
              <span className="role-pass-pill">
                Clave: <code className="mono">Tecnificate2026*</code>
              </span>
            </div>
            <div className="role-table">
              {DEMO_USERS.map((u) => {
                const isSelected = email.trim().toLowerCase() === u.email;
                return (
                  <button
                    key={u.email}
                    type="button"
                    className={`role-row ${isSelected ? 'selected' : ''}`}
                    onClick={() => {
                      setEmail(u.email);
                      setPassword('Tecnificate2026*');
                    }}
                  >
                    <span className={`role-radio ${isSelected ? 'on' : ''}`} aria-hidden="true" />
                    <span className="role-code">{u.role}</span>
                    <span className="role-info">
                      <strong>{u.label}</strong>
                      <small>{u.email}</small>
                    </span>
                    <span className="cell-sub">{u.scope}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function ConsoleShell({ session, onLogout }: { session: Session; onLogout: () => void }) {
  const [view, setView] = useState<ViewKey>('overview');
  const [navOpen, setNavOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [health, setHealth] = useState<Health | null>(null);
  const [data, setData] = useState<ConsoleData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const notify = useCallback((message: string, tone: 'ok' | 'warn' | 'bad' = 'ok') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => prev.concat({ id, message, tone }));
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4800);
  }, []);

  useEffect(() => {
    let alive = true;
    Promise.all([
      request<Health>('/api/health').catch(() => null),
      request<AISystem[]>('/api/systems'),
      request<Record<string, TelemetryPoint[]>>('/api/telemetry?limit=60'),
      request<Decision[]>('/api/decisions'),
      request<AuditEntry[]>('/api/audit?limit=120'),
      request<Maturity[]>('/api/maturity'),
      request<Kpi[]>('/api/kpis'),
      request<FairnessMetric[]>('/api/fairness'),
    ])
      .then(([h, systems, telemetry, decisions, audit, maturity, kpis, fairness]) => {
        if (!alive) return;
        setHealth(h);
        setData({ user: session.user, systems, telemetry, decisions, audit, maturity, kpis, fairness });
        setLoadError(null);
      })
      .catch((err: Error) => {
        if (alive) setLoadError(err.message);
      });

    return () => {
      alive = false;
    };
  }, [session.user]);

  const upsertDecision = useCallback((d: Decision) => {
    setData((prev) => {
      if (!prev) return prev;
      const idx = prev.decisions.findIndex((x) => x.code === d.code);
      const next = idx >= 0 ? prev.decisions.map((x) => (x.code === d.code ? d : x)) : [d, ...prev.decisions];
      return { ...prev, decisions: next };
    });
  }, []);

  const streamHandlers = useMemo(
    () => ({
      telemetry: (ev: TelemetryEvent) => {
        setData((prev) => {
          if (!prev) return prev;
          const nextTel = { ...prev.telemetry };
          for (const pt of ev.points) {
            const existing = nextTel[pt.system_code] ?? [];
            nextTel[pt.system_code] = existing.concat(pt).slice(-90);
          }
          return { ...prev, systems: ev.systems, telemetry: nextTel };
        });
      },
      system: (sys: AISystem) => {
        setData((prev) =>
          prev
            ? {
                ...prev,
                systems: prev.systems.map((s) => (s.code === sys.code ? sys : s)),
              }
            : prev,
        );
      },
      decision: (d: Decision) => upsertDecision(d),
      audit: (entry: AuditEntry) => {
        setData((prev) => {
          if (!prev) return prev;
          if (prev.audit.some((a) => a.id === entry.id)) return prev;
          return { ...prev, audit: [entry, ...prev.audit].slice(0, 200) };
        });
      },
      alert: (payload: { system_code: string; psi: number }) => {
        notify(`Alerta de deriva en ${payload.system_code}: PSI ${payload.psi.toFixed(3)} supera el umbral 0,25.`, 'warn');
      },
    }),
    [notify, upsertDecision],
  );

  const { status: streamStatus, lastEvent } = useLiveStream(session.token, streamHandlers as Record<string, (p: never) => void>);

  const actions: Actions = useMemo(
    () => ({
      decide: async (code, verb, note) => {
        const updated = await post<Decision>(`/api/decisions/${encodeURIComponent(code)}/${verb}`, { note });
        upsertDecision(updated);
        notify(
          `Decisión ${updated.code} ${verb === 'approve' ? 'aprobada' : 'rechazada'} y registrada en bitácora.`,
          verb === 'approve' ? 'ok' : 'warn',
        );
      },
      setFallback: async (code, enabled) => {
        const updated = await patch<AISystem>(`/api/systems/${encodeURIComponent(code)}/fallback`, { enabled });
        setData((prev) =>
          prev ? { ...prev, systems: prev.systems.map((s) => (s.code === updated.code ? updated : s)) } : prev,
        );
        notify(
          enabled
            ? `${updated.code} conmutado a respaldo determinista (ISO/IEC 20000-1).`
            : `${updated.code} restaurado a operación con IA.`,
          enabled ? 'warn' : 'ok',
        );
      },
      simulateDrift: async (code) => {
        await post<{ ok: boolean }>('/api/simulate/drift', { system: code });
        notify(`Deriva controlada inyectada en ${code}. El circuito generará alerta en el próximo ciclo.`, 'warn');
      },
      notify,
      go: (target) => {
        setView(target);
        setNavOpen(false);
      },
    }),
    [notify, upsertDecision],
  );

  const pendingCount = useMemo(() => (data ? data.decisions.filter((d) => d.status === 'pendiente').length : 0), [data]);
  const alertCount = useMemo(
    () => (data ? data.systems.filter((s) => s.status === 'alerta').length : 0),
    [data],
  );

  const currentNav = useMemo(
    () => NAV_GROUPS.flatMap((g) => g.items).find((i) => i.key === view) ?? NAV_GROUPS[0].items[0],
    [view],
  );

  return (
    <div className="shell">
      <aside className={`aside ${navOpen ? 'open' : ''}`}>
        <div className="brand">
          <TecnificateLogo size="sm" theme="dark" subtitle="Technology for all" />
        </div>

        <nav className="nav" aria-label="Módulos estratégicos">
          {NAV_GROUPS.map((grp) => (
            <div className="nav-grp" key={grp.label}>
              <div className="nav-grp-label">{grp.label}</div>
              {grp.items.map((item) => {
                const badge =
                  item.key === 'overview' && pendingCount > 0
                    ? { n: pendingCount, alert: false }
                    : item.key === 'monitoring' && alertCount > 0
                      ? { n: alertCount, alert: true }
                      : null;
                return (
                  <button
                    key={item.key}
                    className={`nav-item ${view === item.key ? 'on' : ''}`}
                    onClick={() => actions.go(item.key)}
                  >
                    <span className="nav-left">
                      <Icon d={item.icon} />
                      <span>{item.label}</span>
                    </span>
                    {badge && <span className={`nav-badge ${badge.alert ? 'alert' : ''}`}>{badge.n}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <footer className="aside-foot">
          <strong>Girardot · NIT 901.345.782-4</strong>
          <div className="aside-db">
            <i />
            <span>{health?.database === 'postgres' ? 'PostgreSQL conectado' : 'Motor SQL en memoria'}</span>
          </div>
          <span>ISO/IEC 42001 · CONPES 4144</span>
        </footer>
      </aside>

      <div className="main-col">
        <header className="topbar">
          <div className="top-left">
            <button className="icon-btn menu-toggle" aria-label="Menú" onClick={() => setNavOpen((v) => !v)}>
              <Icon d="M4 7h16M4 12h16M4 17h16" />
            </button>
            <div className="crumb">
              <span className="crumb-org" style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                <TecnificateLogo size="xs" theme="light" showWordmark={false} />
                <span>TECNIFÍCATE · Consola CIO/CTO</span>
              </span>
              <span className="crumb-sep">/</span>
              <h1>{currentNav.label}</h1>
            </div>
          </div>

          <div className="top-right">
            <div className="live-pill" title="Canal SSE de telemetría en tiempo real">
              <span className={`live-dot ${streamStatus}`} />
              <span className="tnum">
                {streamStatus === 'live'
                  ? `SSE ${lastEvent ? clock(lastEvent) : 'activo'}`
                  : streamStatus === 'connecting'
                    ? 'Conectando…'
                    : 'Reconectando…'}
              </span>
            </div>

            <button className="btn btn-sm" onClick={() => window.print()}>
              Exportar PDF
            </button>

            <div className="user-pill">
              <div className="user-avatar" aria-hidden="true">
                {initialsOf(session.user.name)}
              </div>
              <div className="user-meta">
                <strong>{session.user.name}</strong>
                <small>{ROLE_LABEL[session.user.role]}</small>
              </div>
              <button className="btn btn-sm" onClick={onLogout}>
                Salir
              </button>
            </div>
          </div>
        </header>

        <main className="content">
          <div className="print-letterhead">
            <TecnificateLogo size="md" theme="light" subtitle="Software y Soluciones Informáticas · NIT 901.345.782-4" />
            <div style={{ textAlign: 'right' }}>
              <strong style={{ display: 'block', fontSize: 13 }}>{currentNav.label}</strong>
              <small style={{ color: 'var(--muted)' }}>Consola Estratégica CIO/CTO · Girardot, Cundinamarca</small>
            </div>
          </div>
          {loadError ? (
            <div className="panel panel-b">
              <strong>No fue posible cargar la consola:</strong> {loadError}
            </div>
          ) : !data ? (
            <div className="panel">
              <Skeleton rows={6} />
            </div>
          ) : (
            <>
              {view === 'overview' && <OverviewView data={data} actions={actions} onDecisionCreated={upsertDecision} />}
              {view === 'it' && <ItGovView data={data} />}
              {view === 'data' && <DataGovView data={data} actions={actions} />}
              {view === 'models' && <ModelsView data={data} actions={actions} />}
              {view === 'monitoring' && <MonitoringView data={data} actions={actions} />}
              {view === 'fairness' && <FairnessView data={data} />}
              {view === 'risk' && <RiskView />}
              {view === 'audit' && <AuditView data={data} actions={actions} />}
              {view === 'architecture' && <ArchitectureView data={data} actions={actions} />}
            </>
          )}
        </main>
      </div>

      {toasts.length > 0 && (
        <div className="toast-stack" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`toast toast-${t.tone}`}>
              {t.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState<Session | null>(() => getSession());

  useEffect(() => {
    const onExpired = () => {
      clearSession();
      setSession(null);
    };
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, []);

  const logout = () => {
    clearSession();
    setSession(null);
  };

  if (!session) return <LoginScreen onSuccess={setSession} />;
  return <ConsoleShell session={session} onLogout={logout} />;
}
