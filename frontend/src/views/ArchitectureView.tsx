import { Panel, Tag } from '../components/ui';
import type { Actions, ConsoleData, ViewKey } from '../lib/types';

export function ArchitectureView({ data, actions }: { data: ConsoleData; actions: Actions }) {
  const pendingCount = data.decisions.filter((d) => d.status === 'pendiente').length;

  const jump = (view: ViewKey, label: string) => (
    <button
      className="btn btn-sm"
      style={{ alignSelf: 'flex-start', marginTop: 6 }}
      onClick={() => actions.go(view)}
    >
      {label}
    </button>
  );

  return (
    <>
      <Panel
        title="Modelo de referencia de Gobierno y Gestión de Datos e IA"
        meta="Alineado a la arquitectura de cuatro capas (Gobierno Adaptativo, Metadatos, Integraciones y Gestión MLOps) implantada en TECNIFICATE S.A.S."
      >
        <div className="arch-layers">
          <section className="arch-layer">
            <div className="arch-layer-h">
              <h3>1. Adaptative Data &amp; IA Governance (Capa de gobierno estratégico)</h3>
              <Tag tone="neutral">Comité CIO · CTO · Auditoría</Tag>
            </div>
            <div className="arch-cols">
              <div className="arch-box">
                <strong>Modelo operativo y flujos de decisión</strong>
                <p>Roles RBAC (CIO, CTO, Auditor) con aprobación trazable en {pendingCount} decisiones pendientes.</p>
                <code>POST /api/decisions/:code/approve</code>
                {jump('overview', 'Ir a decisiones')}
              </div>
              <div className="arch-box">
                <strong>Inventario centralizado de sistemas de IA</strong>
                <p>{data.systems.length} sistemas registrados ({data.systems.map((s) => s.code).join(', ')}).</p>
                <code>GET /api/systems</code>
                {jump('models', 'Ver inventario')}
              </div>
              <div className="arch-box">
                <strong>Gestor de evidencias técnicas y normativas</strong>
                <p>Matriz de cumplimiento EU AI Act, Ley 1581, CONPES 4144 e ISO/IEC 42001.</p>
                <code>GET /api/compliance</code>
                {jump('fairness', 'Ver cumplimiento')}
              </div>
              <div className="arch-box">
                <strong>Gobierno de conjuntos de datos</strong>
                <p>Catálogo de fuentes ERP, Apolo Académico, CRM y Wiki con control PII activo.</p>
                <code>POST /api/datasets/scan</code>
                {jump('data', 'Ver datos')}
              </div>
            </div>
          </section>

          <section className="arch-layer">
            <div className="arch-layer-h">
              <h3>2. Metadata Layer API (Capa semántica y trazabilidad)</h3>
              <Tag tone="neutral">PostgreSQL · Esquema relacional</Tag>
            </div>
            <div className="arch-cols">
              <div className="arch-box">
                <strong>Ciclo de vida del modelo (ISO/IEC 5338)</strong>
                <p>Registro de etapas desde concepción y validación hasta operación o respaldo.</p>
                <code>ai_systems · lifecycle_index</code>
              </div>
              <div className="arch-box">
                <strong>Explicabilidad y auditoría</strong>
                <p>Valores de contribución SHAP y bitácora encadenada con SHA-256 ({data.audit.length} eventos).</p>
                <code>GET /api/shap · /api/audit/verify</code>
              </div>
              <div className="arch-box">
                <strong>Riesgos y seguridad de modelos</strong>
                <p>Exposición inherente y residual bajo funciones NIST AI RMF.</p>
                <code>GET /api/risks</code>
              </div>
              <div className="arch-box">
                <strong>Cumplimiento y madurez TI/IA</strong>
                <p>Consolidado de 6 diagnósticos oficiales y 8 KPIs estratégicos del PETI.</p>
                <code>GET /api/maturity · /api/kpis</code>
              </div>
            </div>
          </section>

          <section className="arch-layer">
            <div className="arch-layer-h">
              <h3>3. Integrations Layer API (Capa de conectividad y tiempo real)</h3>
              <Tag tone="ok">SSE Live Stream · REST JSON</Tag>
            </div>
            <div className="arch-cols">
              <div className="arch-box">
                <strong>Gestión de identidades y acceso</strong>
                <p>Autenticación JWT HS256, contraseñas con bcrypt y segregación por rol.</p>
                <code>POST /api/auth/login</code>
              </div>
              <div className="arch-box">
                <strong>Plataformas de datos y flujos n8n</strong>
                <p>Ingesta de tickets CRM, anonimización previa al LLM y control de continuidad.</p>
                <code>PATCH /api/systems/:code/fallback</code>
              </div>
              <div className="arch-box">
                <strong>Telemetría continua en tiempo real</strong>
                <p>Canal Server-Sent Events que empuja precisión, latencia, PSI y alertas automáticas.</p>
                <code>GET /api/stream</code>
                {jump('monitoring', 'Abrir telemetría')}
              </div>
              <div className="arch-box">
                <strong>Repositorio de auditoría exportable</strong>
                <p>Descarga CSV con BOM UTF-8 y verificación criptográfica extremo a extremo.</p>
                <code>GET /api/audit/export</code>
                {jump('audit', 'Abrir bitácora')}
              </div>
            </div>
          </section>

          <section className="arch-layer">
            <div className="arch-layer-h">
              <h3>4. Gestión operativa de la IA (ML Lifecycle · Explicabilidad · Seguridad)</h3>
              <Tag tone="neutral">ISO/IEC 23894 · OWASP LLM · Fairlearn</Tag>
            </div>
            <div className="arch-cols arch-cols-6">
              <div className="arch-box">
                <strong>MLOps y versionado</strong>
                <p>Control de versiones semánticas por modelo (SIA-01 v1.4.2, SIA-02 v0.9.0) y respaldo determinista.</p>
              </div>
              <div className="arch-box">
                <strong>Monitoreo y deriva (PSI)</strong>
                <p>Detección de desviación sobre umbral 0,25 con creación automática de decisión de recalibración.</p>
              </div>
              <div className="arch-box">
                <strong>Explicabilidad (SHAP)</strong>
                <p>Atribución transparente de variables en Chatbot de soporte y Predictor académico.</p>
              </div>
              <div className="arch-box">
                <strong>Auditoría y equidad (Fairness)</strong>
                <p>Control de brecha ≤ 5 % entre sedes rurales y urbanas en Apolo Académico y CRM.</p>
              </div>
              <div className="arch-box">
                <strong>Sesgos y robustez</strong>
                <p>Curaduría documental trimestral sobre ERP Apolo y revisión por pares en asistentes de código.</p>
              </div>
              <div className="arch-box">
                <strong>Seguridad y defensa de prompts</strong>
                <p>Filtros contra inyección de instrucciones, cláusula de no entrenamiento y cifrado AES-256.</p>
              </div>
            </div>
          </section>
        </div>
      </Panel>
    </>
  );
}
