import bcrypt from 'bcryptjs';
import { q, one } from './db.js';
import { config } from './config.js';
import { appendAudit } from './store.js';

const USERS = [
  ['cio@tecnificate.com.co', 'Gerencia General', 'cio'],
  ['cto@tecnificate.com.co', 'Líder de Arquitectura', 'cto'],
  ['auditor@tecnificate.com.co', 'Auditoría Interna', 'auditor'],
];

const SYSTEMS = [
  {
    code: 'SIA-01',
    name: 'Chatbot de atención al cliente',
    product: 'CRM Open Source · Mesa de ayuda',
    purpose:
      'Responder consultas de primer nivel sobre ERP Apolo, Apolo Académico y Hosting, y escalar los casos complejos a un agente.',
    risk_class: 'Riesgo limitado',
    eu_article: 'Art. 50 · Transparencia',
    version: '1.4.2',
    stack: 'Proveedor SaaS por suscripción · n8n · CRM',
    lifecycle_stage: 'Operación y monitoreo',
    lifecycle_index: 5,
    oversight: 'Escalamiento obligatorio a agente humano',
    owner: 'Coordinación de soporte',
    base_status: 'operativo',
  },
  {
    code: 'SIA-02',
    name: 'Predictor de riesgo académico',
    product: 'Apolo Académico v2.1 SaaS',
    purpose: 'Alertar a coordinadores sobre estudiantes con riesgo de reprobación o deserción.',
    risk_class: 'Alto riesgo',
    eu_article: 'Art. 6 · Anexo III (educación)',
    version: '0.9.0',
    stack: 'Python · XGBoost · SHAP',
    lifecycle_stage: 'Verificación y validación',
    lifecycle_index: 3,
    oversight: 'Revisión docente obligatoria',
    owner: 'Ingeniería de datos',
    base_status: 'piloto',
  },
  {
    code: 'SIA-03',
    name: 'Asistentes de código y pruebas',
    product: 'ERP Modular Apolo · Apolo II Mobile',
    purpose: 'Apoyar la refactorización y la generación de pruebas unitarias con revisión por pares.',
    risk_class: 'Riesgo mínimo',
    eu_article: 'Sin obligaciones específicas',
    version: '2.1.0',
    stack: 'LLM de código · GitHub Actions · análisis estático',
    lifecycle_stage: 'Despliegue',
    lifecycle_index: 4,
    oversight: 'Revisión por pares en pull request',
    owner: 'Líder de arquitectura',
    base_status: 'operativo',
  },
  {
    code: 'SIA-04',
    name: 'Buscador semántico de documentación',
    product: 'AulaCloud & Wiki · GitBook',
    purpose: 'Responder consultas internas del equipo citando el documento fuente.',
    risk_class: 'Riesgo mínimo',
    eu_article: 'Uso interno',
    version: '1.1.0',
    stack: 'Embeddings · índice vectorial',
    lifecycle_stage: 'Operación y monitoreo',
    lifecycle_index: 5,
    oversight: 'Cita obligatoria de la fuente',
    owner: 'Documentación',
    base_status: 'operativo',
  },
];

const MATURITY = [
  ['eis', 'Gobierno corporativo de TI', 'Autoevaluación EIS · ISO/IEC 38500:2024', 38.71, 56.45, 80.65],
  ['bsc', 'Estrategia de TI', 'Balanced Scorecard de TI', 38.25, 58.5, 82.5],
  ['aige', 'Gobernanza de IA', 'AI Governance Evaluator (OCDE · USC)', 27.31, 52.0, 82.71],
  ['readia', 'Preparación TI hacia IA', 'Readia · Diagnóstico TI → IA', 34.0, 55.0, 82.0],
  ['oxford', 'IA confiable', 'Oxford Insights · Trustworthy AI', 33.09, 54.8, 81.21],
  ['iso42001', 'Sistema de gestión de IA', 'ISO/IEC 42001:2023 · Cláusulas 4 a 10', 29.1, 48.0, 86.0],
];

const KPIS = [
  ['d1_bugs', 'Defectos críticos por release', 'Calidad de software', 'bugs', 'down', 14, 6, 3],
  ['d6_rework', 'Tiempo en reproceso manual', 'Operación de TI', '%', 'down', 80, 42, 20],
  ['d5_churn', 'Deserción anual de clientes', 'Negocio', '%', 'down', 20, 13, 8],
  ['d4_turnover', 'Sobrecosto por rotación de personal', 'Talento', '%', 'down', 25, 12, 5],
  ['avail', 'Disponibilidad de servicios SaaS y VPS', 'Continuidad · ISO/IEC 20000-1', '%', 'up', 97.8, 99.4, 99.7],
  ['aht', 'Tiempo medio de atención en soporte', 'Atención al cliente', 'min', 'down', 18.5, 2.4, 1.0],
  ['fcr', 'Resolución en primer contacto', 'Atención al cliente', '%', 'up', 41, 68, 80],
  ['peti', 'Ejecución del presupuesto PETI', 'Inversión', 'USD', 'up', 0, 1520, 3300],
];

const DATASETS = [
  ['DS-01', 'Conversaciones y tickets de soporte', 'CRM Open Source', 'Confidencial', 'media', 94.2, 'Anonimización en n8n', 'Coordinación de soporte', 'SIA-01 · sin entrenamiento del proveedor'],
  ['DS-02', 'Historial académico y asistencia', 'Apolo Académico v2.1', 'Sensible · menores de edad', 'alta', 91.5, 'Seudonimización y cifrado AES-256', 'Ingeniería de datos', 'SIA-02 · solo en VPS propio'],
  ['DS-03', 'Repositorio de código y esquemas', 'ERP Modular Apolo', 'Propiedad intelectual', 'media', 97.8, 'Datos sintéticos de prueba', 'Líder de arquitectura', 'SIA-03 · prohibido enviar credenciales'],
  ['DS-04', 'Manuales, actas y políticas', 'AulaCloud & GitBook', 'Uso interno', 'baja', 89.0, 'No aplica', 'Documentación', 'SIA-04 · reindexación trimestral'],
];

const RISKS = [
  ['RSK-01', 'SIA-01', 'GOVERN', 'Uso de las conversaciones por el proveedor para entrenar su modelo', 4, 5, 'Cláusula contractual de no entrenamiento y retención controlada', 1, 4, 'Compras y legal', 'Mitigado'],
  ['RSK-02', 'SIA-01', 'MANAGE', 'Captura de datos personales en el chat (Ley 1581 de 2012)', 4, 5, 'Aviso de privacidad y anonimización previa en n8n', 1, 5, 'Seguridad', 'Mitigado'],
  ['RSK-03', 'SIA-01', 'MAP', 'Respuestas basadas en manuales desactualizados de ERP Apolo', 4, 4, 'Curaduría documental y escalamiento humano', 1, 3, 'Documentación', 'En seguimiento'],
  ['RSK-04', 'SIA-01', 'MEASURE', 'Inyección de instrucciones a través del chat', 3, 4, 'Filtros de entrada, validación de esquema y pruebas adversariales', 1, 3, 'QA y seguridad', 'En seguimiento'],
  ['RSK-05', 'SIA-02', 'MEASURE', 'Sesgo contra sedes rurales por conectividad intermitente', 4, 5, 'Auditoría con Fairlearn y revisión docente', 2, 2, 'Ingeniería de datos', 'En validación'],
  ['RSK-06', 'SIA-03', 'MANAGE', 'Vulnerabilidades en código generado con asistentes', 4, 4, 'Revisión por pares, análisis estático y cobertura mínima del 75 %', 2, 2, 'Arquitectura', 'Mitigado'],
];

const FAIRNESS = [
  ['SIA-01', 'Paridad en resolución en primer contacto', 'Sedes rurales', 'Pymes urbanas', 13.5, 2.9],
  ['SIA-01', 'Diferencia en precisión de intenciones (TPR)', 'Sedes rurales', 'Pymes urbanas', 11.8, 2.5],
  ['SIA-01', 'Diferencia en escalamiento fallido (FNR)', 'Sedes rurales', 'Pymes urbanas', 10.6, 2.2],
  ['SIA-02', 'Paridad demográfica de alertas', 'Sedes rurales', 'Sedes urbanas', 14.8, 3.1],
  ['SIA-02', 'Igualdad de oportunidades (TPR)', 'Sedes rurales', 'Sedes urbanas', 12.4, 2.8],
  ['SIA-02', 'Diferencia en falsos negativos (FNR)', 'Sedes rurales', 'Sedes urbanas', 11.2, 2.4],
];

const COMPLIANCE = [
  ['EU AI Act · Art. 50', 'Aviso de interacción con IA desde el primer mensaje', 'SIA-01', 'Cumple', 'Saludo inicial y acceso permanente a un agente'],
  ['EU AI Act · Art. 6 y Anexo III', 'Gestión de riesgos, datos y supervisión para alto riesgo', 'SIA-02', 'En progreso', 'Evaluación de impacto en revisión'],
  ['Ley 1581 de 2012', 'Autorización, finalidad y anonimización de datos personales', 'Todos', 'Cumple', 'Política de tratamiento y filtro en n8n'],
  ['CONPES 4144', 'Ética, equidad territorial y adopción en mipymes', 'Todos', 'Cumple', 'Política de IA y métricas de equidad'],
  ['ISO/IEC 42001:2023', 'Sistema de gestión de IA (cláusulas 4 a 10)', 'Todos', 'En progreso', '48 % de conformidad · meta 86 %'],
  ['ISO/IEC 23894', 'Gestión de riesgos de IA', 'Todos', 'En progreso', 'Registro de riesgos y plan de tratamiento'],
  ['ISO/IEC 27001 · OWASP LLM', 'Control de acceso y defensa contra inyección de instrucciones', 'SIA-01', 'En progreso', 'Pruebas adversariales trimestrales'],
  ['ISO/IEC 20000-1', 'Gestión de incidentes y continuidad del servicio', 'Todos', 'Cumple', 'Procedimiento de respaldo determinista'],
];

const SHAP = [
  ['SIA-01', 'Coincidencia semántica con la base de conocimiento', 0.41],
  ['SIA-01', 'Módulo de origen del ticket', 0.24],
  ['SIA-01', 'Escalamientos previos del cliente', 0.16],
  ['SIA-01', 'Urgencia detectada en el mensaje', 0.12],
  ['SIA-01', 'Horario de ingreso de la consulta', 0.07],
  ['SIA-02', 'Variación de asistencia en 30 días', 0.36],
  ['SIA-02', 'Promedio en asignaturas núcleo', 0.29],
  ['SIA-02', 'Ajuste por conectividad de la sede', 0.15],
  ['SIA-02', 'Entregas incumplidas en plataforma', 0.12],
  ['SIA-02', 'Alertas previas de orientación', 0.08],
];

const DECISIONS = [
  ['SIA-01', 'Escalar automáticamente al agente tras dos respuestas de baja confianza', 'Reduce la frustración del cliente y protege la retención (deserción actual 13 %).', 'ITIL v4 · Gestión de incidentes', 'Alta', 'aprobada', 'Gerencia General (CIO)'],
  ['SIA-01', 'Activar el aviso de privacidad en el canal del chatbot', 'Obligación de la Ley 1581 de 2012 y del Art. 50 del EU AI Act.', 'Ley 1581 · EU AI Act Art. 50', 'Alta', 'aprobada', 'Gerencia General (CIO)'],
  ['SIA-02', 'Aprobar la evaluación de impacto algorítmico antes del piloto en sedes rurales', 'Requisito para sistemas de alto riesgo y tratamiento de datos de menores.', 'EU AI Act Art. 6 · Ley 1581', 'Alta', 'pendiente', null],
  ['SIA-03', 'Bloquear la integración a producción si el análisis estático o la cobertura fallan', 'Ataca los defectos por release (6 actuales, meta 3).', 'ITIL v4 · Habilitación de cambios', 'Media', 'pendiente', null],
  ['SIA-01', 'Renovar con el proveedor la cláusula de no entrenamiento con datos de clientes', 'Control contractual del SGIA sobre terceros.', 'ISO/IEC 42001 · Cláusula 8', 'Alta', 'pendiente', null],
  ['SIA-04', 'Programar la reindexación trimestral tras el release de ERP Apolo 4.2', 'Evita respuestas internas basadas en documentación obsoleta.', 'ISO/IEC 5338 · Operación', 'Baja', 'pendiente', null],
];

export async function seed() {
  const existing = await one('SELECT count(*)::int AS n FROM users');
  if (existing?.n > 0) return false;

  const hash = bcrypt.hashSync(config.seedPassword, 10);
  for (const [email, name, role] of USERS) {
    await q('INSERT INTO users (email, name, role, password_hash) VALUES ($1, $2, $3, $4)', [email, name, role, hash]);
  }

  for (const s of SYSTEMS) {
    await q(
      `INSERT INTO ai_systems (code, name, product, purpose, risk_class, eu_article, version, stack, lifecycle_stage,
        lifecycle_index, oversight, owner, base_status, status, fallback)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$13,false)`,
      [s.code, s.name, s.product, s.purpose, s.risk_class, s.eu_article, s.version, s.stack, s.lifecycle_stage,
        s.lifecycle_index, s.oversight, s.owner, s.base_status],
    );
  }

  for (const [i, m] of MATURITY.entries()) {
    await q('INSERT INTO maturity (key, framework, instrument, baseline, current, target, sort) VALUES ($1,$2,$3,$4,$5,$6,$7)', [...m, i]);
  }
  for (const [i, k] of KPIS.entries()) {
    await q('INSERT INTO kpis (key, label, domain, unit, direction, baseline, current, target, sort) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)', [...k, i]);
  }
  for (const d of DATASETS) {
    await q(
      `INSERT INTO datasets (code, name, source, classification, sensitivity, completeness, pii_control, custodian, allowed_use, findings, last_scan)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,0,now())`,
      d,
    );
  }
  for (const r of RISKS) {
    await q(
      `INSERT INTO risks (code, system_code, nist_function, title, probability, impact, control, res_probability, res_impact, owner, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      r,
    );
  }
  for (const f of FAIRNESS) {
    await q('INSERT INTO fairness (system_code, metric, group_a, group_b, baseline, current, threshold) VALUES ($1,$2,$3,$4,$5,$6,5)', f);
  }
  for (const c of COMPLIANCE) {
    await q('INSERT INTO compliance (framework, requirement, system_code, status, evidence) VALUES ($1,$2,$3,$4,$5)', c);
  }
  for (const s of SHAP) {
    await q('INSERT INTO shap (system_code, feature, value) VALUES ($1,$2,$3)', s);
  }
  for (const [i, d] of DECISIONS.entries()) {
    const [system, title, rationale, framework, priority, status, decidedBy] = d;
    await q(
      `INSERT INTO decisions (code, system_code, title, rationale, framework, priority, status, decided_by, decided_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [`DEC-${String(i + 1).padStart(3, '0')}`, system, title, rationale, framework, priority, status, decidedBy,
        status === 'aprobada' ? new Date().toISOString() : null],
    );
  }

  const entries = [
    ['Gerencia General (CIO)', 'Gobierno de IA', 'Política publicada', 'Se publicó la política de IA y ciencia de datos para los 10 colaboradores.'],
    ['Sistema', 'Datos personales', 'Verificación PII', 'El filtro de anonimización revisó 1.240 interacciones del CRM sin hallazgos.'],
    ['Ingeniería de datos', 'Equidad', 'Auditoría Fairlearn', 'La disparidad rural–urbana del chatbot bajó a 2,9 % (umbral 5 %).'],
    ['Sistema', 'Plataforma', 'Inicio de servicio', 'Consola CIO/CTO inicializada con datos de referencia de TECNIFICATE S.A.S.'],
  ];
  for (const [actor, scope, action, detail] of entries) await appendAudit({ actor, scope, action, detail });
  return true;
}
