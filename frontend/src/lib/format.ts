import type { Kpi, Maturity, Role, SystemStatus } from './types';

const formatters = new Map<number, Intl.NumberFormat>();
function nf(digits: number) {
  let f = formatters.get(digits);
  if (!f) {
    f = new Intl.NumberFormat('es-CO', { minimumFractionDigits: digits, maximumFractionDigits: digits });
    formatters.set(digits, f);
  }
  return f;
}

export const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
export const num = (v: number | null | undefined, digits = 1) => (isNum(v) ? nf(digits).format(v) : '—');
export const pct = (v: number | null | undefined, digits = 1) => (isNum(v) ? `${num(v, digits)} %` : '—');
export const avg = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0);

export const clock = (iso: string | Date) =>
  new Date(iso).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });

export const dateTime = (iso: string | Date) =>
  new Date(iso).toLocaleString('es-CO', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });

export const relative = (iso: string | Date) => {
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'hace un momento';
  if (s < 3600) return `hace ${Math.round(s / 60)} min`;
  if (s < 86400) return `hace ${Math.round(s / 3600)} h`;
  return dateTime(iso);
};

export const LEVELS = ['Inicial', 'Básico', 'Intermedio', 'Avanzado', 'Óptimo'] as const;
export const levelOf = (p: number) => (p <= 20 ? 1 : p <= 40 ? 2 : p <= 60 ? 3 : p <= 80 ? 4 : 5);

export function progress(baseline: number, current: number, target: number) {
  if (target === baseline) return 100;
  return Math.max(0, Math.min(100, ((current - baseline) / (target - baseline)) * 100));
}

export function maturityIndex(rows: Maturity[]) {
  return {
    baseline: avg(rows.map((r) => r.baseline)),
    current: avg(rows.map((r) => r.current)),
    target: avg(rows.map((r) => r.target)),
  };
}

export function kpiValue(k: Pick<Kpi, 'unit'>, v: number) {
  switch (k.unit) {
    case '%':
      return pct(v, 1);
    case 'bugs':
      return `${num(v, 0)} por release`;
    case 'min':
      return `${num(v, 1)} min`;
    case 'USD':
      return `USD ${num(v, 0)}`;
    default:
      return num(v, 1);
  }
}

export const ROLE_LABEL: Record<Role, string> = { cio: 'CIO', cto: 'CTO', auditor: 'Auditor' };
export const canDecide = (role: Role) => role === 'cio' || role === 'cto';

export const STATUS_LABEL: Record<SystemStatus, string> = {
  operativo: 'Operativo',
  piloto: 'Piloto',
  alerta: 'Alerta de deriva',
  fallback: 'Respaldo activo',
};

export const statusTone = (s: SystemStatus) => (s === 'operativo' ? 'ok' : s === 'piloto' ? 'neutral' : s === 'alerta' ? 'bad' : 'warn');

export const LIFECYCLE = [
  'Concepción',
  'Datos',
  'Desarrollo',
  'Verificación y validación',
  'Despliegue',
  'Operación y monitoreo',
  'Retiro',
];

export const PSI_WARN = 0.1;
export const PSI_ALERT = 0.25;
