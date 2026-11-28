# TECNIFICATE S.A.S. — Consola Estratégica CIO/CTO

Plataforma fullstack de gobierno corporativo de TI, datos e Inteligencia Artificial para la supervisión operativa y toma de decisiones en tiempo real de **Software y Soluciones Informáticas TECNIFICATE S.A.S.** (Girardot, Cundinamarca · NIT `901.345.782-4`).

---

## Arquitectura del sistema

| Capa | Tecnología | Responsabilidad |
| --- | --- | --- |
| Interfaz web | React 18, TypeScript estricto, Vite 5 | Consola ejecutiva de 9 módulos, gráficas híbridas HTML/SVG sin dependencias externas y modo de impresión PDF |
| Tiempo real | Server-Sent Events (`/api/stream`) | Transmisión continua cada 5 s de métricas operativas, alertas de deriva, resoluciones y eventos de auditoría |
| API y lógica | Node.js 20+, Express 4 | Autenticación JWT HS256, control de acceso por rol (RBAC), detección de deriva PSI, respaldo determinista y cadena SHA-256 |
| Persistencia | PostgreSQL (`pg`) / `pg-mem` | 12 tablas relacionales (`backend/src/schema.sql`) con carga inicial idempotente (`backend/src/seed.js`) |

En entornos locales sin `DATABASE_URL`, la API inicializa automáticamente el esquema SQL completo en memoria mediante `pg-mem`, manteniendo paridad de consultas con PostgreSQL en producción.

---

## Módulos de gobierno y marcos integrados

| Módulo | Alcance funcional | Marcos de referencia |
| --- | --- | --- |
| Resumen ejecutivo | Scorecard TI/IA, cola de decisiones por criticidad, telemetría `SIA-01` y últimos registros | ITIL v4 · PETI · ISO/IEC 20000-1 |
| Gobierno de TI y PETI | Consolidado de 6 diagnósticos de madurez y 8 KPIs (`D1`, `D4`, `D5`, `D6`, disponibilidad y ROI) | ISO/IEC 38500:2024 · BSC · Readia · Oxford Insights |
| Arquitectura de gobierno | Modelo de 4 capas: Gobierno adaptativo, Metadatos, Integraciones API y MLOps | Modelo de referencia Anjana Data |
| Gobierno de datos | Catálogo de fuentes (`DS-01`–`DS-04`), sensibilidad de menores y escaneo PII en demanda | Ley 1581 de 2012 · n8n |
| Inventario de modelos | Registro centralizado (`SIA-01`–`SIA-04`), ciclo de vida en 7 fases y pesos SHAP | EU AI Act · ISO/IEC 5338 · SHAP |
| Monitoreo y deriva | Series temporales en vivo, simulación controlada de deriva (`PSI > 0,25`) y conmutación de respaldo | MLOps · ISO/IEC 23894 |
| Equidad y cumplimiento | Brechas territoriales rurales vs urbanas y matriz de evidencias regulatorias | Fairlearn · CONPES 4144 · ISO/IEC 42001:2023 |
| Riesgos NIST y seguridad | Registro inherente vs residual y mapa de calor `5x5` por función NIST | NIST AI RMF 1.0 · OWASP LLM Top 10 |
| Bitácora inmutable | Trazabilidad criptográfica `prev_hash -> hash`, verificación de integridad y exportación CSV | Auditoría interna / externa |

---

## Superficie API principal

- **Públicas:** `GET /api/health`, `POST /api/auth/login`, `GET /api/stream?token=<jwt>`
- **Consulta autenticada (`GET`):** `/api/auth/me`, `/api/systems`, `/api/telemetry`, `/api/kpis`, `/api/maturity`, `/api/datasets`, `/api/risks`, `/api/fairness`, `/api/compliance`, `/api/shap`, `/api/decisions`, `/api/audit`, `/api/audit/verify`, `/api/audit/export`
- **Operación CIO/CTO (`POST` / `PATCH`):** `/api/decisions`, `/api/decisions/:code/approve`, `/api/decisions/:code/reject`, `/api/systems/:code/fallback`, `/api/datasets/scan`, `/api/simulate/drift`

---

## Cuentas precargadas (semilla inicial)

| Rol | Correo | Contraseña | Permisos |
| --- | --- | --- | --- |
| `cio` | `cio@tecnificate.com.co` | `Tecnificate2026*` | Aprobar/rechazar y crear decisiones, respaldo humano, escaneo PII y simulación de deriva |
| `cto` | `cto@tecnificate.com.co` | `Tecnificate2026*` | Mismos permisos operativos y técnicos que el rol `cio` |
| `auditor` | `auditor@tecnificate.com.co` | `Tecnificate2026*` | Lectura completa, verificación criptográfica SHA-256 y exportación CSV |

---

## Ejecución y verificación local

```bash
npm run install:all
npm run typecheck
npm run build
npm start
```

La plataforma queda disponible en `http://localhost:4000`. Para desarrollo con recarga automática en API y frontend:

```bash
npm run dev:api
npm run dev:web
```

---

## Despliegue en producción

### Opción A — Render Blueprint (aplicación unificada + PostgreSQL)

1. Crear un nuevo **Blueprint** en Render apuntando a este repositorio.
2. Render procesará [`render.yaml`](render.yaml) para aprovisionar la instancia PostgreSQL `tecnificate-cio-db`, compilar `frontend/dist` e iniciar `backend/src/server.js`.
3. Verificar disponibilidad mediante `GET /api/health`.

### Opción B — Despliegue separado en Render (API) y Vercel (Frontend)

1. Desplegar el servicio Node + PostgreSQL en Render y definir `CORS_ORIGIN=https://<dominio-vercel>.vercel.app`.
2. Importar el proyecto en Vercel especificando `frontend` como **Root Directory** (configuración SPA incluida en [`frontend/vercel.json`](frontend/vercel.json)).
3. Configurar la variable de entorno `VITE_API_URL=https://<servicio-render>.onrender.com` y ejecutar el despliegue.
