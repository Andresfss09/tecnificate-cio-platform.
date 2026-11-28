CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  password_hash TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_systems (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  product TEXT,
  purpose TEXT,
  risk_class TEXT,
  eu_article TEXT,
  version TEXT,
  stack TEXT,
  lifecycle_stage TEXT,
  lifecycle_index INTEGER,
  oversight TEXT,
  owner TEXT,
  base_status TEXT NOT NULL,
  status TEXT NOT NULL,
  fallback BOOLEAN NOT NULL DEFAULT false,
  latency_ms DOUBLE PRECISION,
  accuracy DOUBLE PRECISION,
  drift_psi DOUBLE PRECISION,
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS telemetry (
  id SERIAL PRIMARY KEY,
  system_code TEXT NOT NULL,
  ts TIMESTAMPTZ NOT NULL,
  latency_ms DOUBLE PRECISION,
  accuracy DOUBLE PRECISION,
  drift_psi DOUBLE PRECISION,
  requests INTEGER,
  escalations INTEGER,
  first_response_s DOUBLE PRECISION
);

CREATE INDEX IF NOT EXISTS idx_telemetry_system ON telemetry (system_code, id);

CREATE TABLE IF NOT EXISTS kpis (
  key TEXT PRIMARY KEY,
  label TEXT,
  domain TEXT,
  unit TEXT,
  direction TEXT,
  baseline DOUBLE PRECISION,
  current DOUBLE PRECISION,
  target DOUBLE PRECISION,
  sort INTEGER
);

CREATE TABLE IF NOT EXISTS maturity (
  key TEXT PRIMARY KEY,
  framework TEXT,
  instrument TEXT,
  baseline DOUBLE PRECISION,
  current DOUBLE PRECISION,
  target DOUBLE PRECISION,
  sort INTEGER
);

CREATE TABLE IF NOT EXISTS datasets (
  code TEXT PRIMARY KEY,
  name TEXT,
  source TEXT,
  classification TEXT,
  sensitivity TEXT,
  completeness DOUBLE PRECISION,
  pii_control TEXT,
  custodian TEXT,
  allowed_use TEXT,
  findings INTEGER DEFAULT 0,
  last_scan TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS risks (
  code TEXT PRIMARY KEY,
  system_code TEXT,
  nist_function TEXT,
  title TEXT,
  probability INTEGER,
  impact INTEGER,
  control TEXT,
  res_probability INTEGER,
  res_impact INTEGER,
  owner TEXT,
  status TEXT
);

CREATE TABLE IF NOT EXISTS fairness (
  id SERIAL PRIMARY KEY,
  system_code TEXT,
  metric TEXT,
  group_a TEXT,
  group_b TEXT,
  baseline DOUBLE PRECISION,
  current DOUBLE PRECISION,
  threshold DOUBLE PRECISION
);

CREATE TABLE IF NOT EXISTS compliance (
  id SERIAL PRIMARY KEY,
  framework TEXT,
  requirement TEXT,
  system_code TEXT,
  status TEXT,
  evidence TEXT
);

CREATE TABLE IF NOT EXISTS shap (
  id SERIAL PRIMARY KEY,
  system_code TEXT,
  feature TEXT,
  value DOUBLE PRECISION
);

CREATE TABLE IF NOT EXISTS decisions (
  id SERIAL PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  system_code TEXT,
  title TEXT,
  rationale TEXT,
  framework TEXT,
  priority TEXT,
  action TEXT,
  status TEXT NOT NULL DEFAULT 'pendiente',
  decided_by TEXT,
  decided_at TIMESTAMPTZ,
  note TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_log (
  id SERIAL PRIMARY KEY,
  ts TIMESTAMPTZ NOT NULL,
  actor TEXT,
  scope TEXT,
  action TEXT,
  detail TEXT,
  prev_hash TEXT,
  hash TEXT
);
