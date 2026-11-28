export type Role = 'cio' | 'cto' | 'auditor';

export interface User {
  id: number;
  email: string;
  name: string;
  role: Role;
}

export interface Session {
  token: string;
  user: User;
}

export type SystemStatus = 'operativo' | 'piloto' | 'alerta' | 'fallback';

export interface AISystem {
  code: string;
  name: string;
  product: string;
  purpose: string;
  risk_class: string;
  eu_article: string;
  version: string;
  stack: string;
  lifecycle_stage: string;
  lifecycle_index: number;
  oversight: string;
  owner: string;
  base_status: SystemStatus;
  status: SystemStatus;
  fallback: boolean;
  latency_ms: number | null;
  accuracy: number | null;
  drift_psi: number | null;
  updated_at: string;
}

export interface TelemetryPoint {
  id: number;
  system_code: string;
  ts: string;
  latency_ms: number | null;
  accuracy: number | null;
  drift_psi: number | null;
  requests: number;
  escalations: number;
  first_response_s: number | null;
}

export interface Kpi {
  key: string;
  label: string;
  domain: string;
  unit: string;
  direction: 'up' | 'down';
  baseline: number;
  current: number;
  target: number;
}

export interface Maturity {
  key: string;
  framework: string;
  instrument: string;
  baseline: number;
  current: number;
  target: number;
}

export interface Dataset {
  code: string;
  name: string;
  source: string;
  classification: string;
  sensitivity: 'alta' | 'media' | 'baja';
  completeness: number;
  pii_control: string;
  custodian: string;
  allowed_use: string;
  findings: number;
  last_scan: string;
}

export interface Risk {
  code: string;
  system_code: string;
  nist_function: string;
  title: string;
  probability: number;
  impact: number;
  control: string;
  res_probability: number;
  res_impact: number;
  owner: string;
  status: string;
}

export interface FairnessMetric {
  id: number;
  system_code: string;
  metric: string;
  group_a: string;
  group_b: string;
  baseline: number;
  current: number;
  threshold: number;
}

export interface ComplianceItem {
  id: number;
  framework: string;
  requirement: string;
  system_code: string;
  status: string;
  evidence: string;
}

export interface ShapValue {
  id: number;
  system_code: string;
  feature: string;
  value: number;
}

export interface Decision {
  id: number;
  code: string;
  system_code: string;
  title: string;
  rationale: string;
  framework: string;
  priority: 'Alta' | 'Media' | 'Baja';
  action: string | null;
  status: 'pendiente' | 'aprobada' | 'rechazada';
  decided_by: string | null;
  decided_at: string | null;
  note: string | null;
  created_at: string;
}

export interface AuditEntry {
  id: number;
  ts: string;
  actor: string;
  scope: string;
  action: string;
  detail: string;
  prev_hash: string;
  hash: string;
}

export interface Health {
  status: string;
  database: 'postgres' | 'memory';
  uptimeSeconds: number;
  realtimeClients: number;
  tickMs: number;
  time: string;
}

export interface TelemetryEvent {
  ts: string;
  systems: AISystem[];
  points: TelemetryPoint[];
}

export interface ConsoleData {
  user: User;
  systems: AISystem[];
  telemetry: Record<string, TelemetryPoint[]>;
  decisions: Decision[];
  audit: AuditEntry[];
  maturity: Maturity[];
  kpis: Kpi[];
  fairness: FairnessMetric[];
}

export interface Actions {
  decide: (code: string, verb: 'approve' | 'reject', note: string) => Promise<void>;
  setFallback: (code: string, enabled: boolean) => Promise<void>;
  simulateDrift: (code: string) => Promise<void>;
  notify: (message: string, tone?: 'ok' | 'warn' | 'bad') => void;
  go: (view: ViewKey) => void;
}

export type ViewKey =
  | 'overview'
  | 'it'
  | 'data'
  | 'models'
  | 'monitoring'
  | 'fairness'
  | 'risk'
  | 'audit'
  | 'architecture';
