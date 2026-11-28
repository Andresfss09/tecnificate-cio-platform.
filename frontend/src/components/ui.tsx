import { useEffect, useRef, type ReactNode } from 'react';

export function Panel({
  title,
  meta,
  actions,
  children,
  flush = false,
}: {
  title: string;
  meta?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  flush?: boolean;
}) {
  return (
    <section className="panel">
      <header className="panel-h">
        <div className="panel-title">
          <h3>{title}</h3>
          {meta && <span>{meta}</span>}
        </div>
        {actions && <div className="panel-actions">{actions}</div>}
      </header>
      <div className={flush ? '' : 'panel-b'}>{children}</div>
    </section>
  );
}

export type Tone = 'ok' | 'warn' | 'bad' | 'neutral';

export function Tag({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`tag t-${tone}`}>{children}</span>;
}

export function Metric({
  label,
  value,
  sub,
  children,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="metric">
      <small>{label}</small>
      <strong>{value}</strong>
      {sub && <em>{sub}</em>}
      {children}
    </div>
  );
}

export function LevelBar({ level, max = 5 }: { level: number; max?: number }) {
  return (
    <div className="lvl" aria-label={`Nivel ${level} de ${max}`}>
      {Array.from({ length: max }, (_, i) => (
        <i key={i} className={i < level ? 'f' : ''} />
      ))}
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="seg" role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={o.value === value}
          className={o.value === value ? 'on' : ''}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="skeleton">
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} style={{ width: `${92 - i * 14}%` }} />
      ))}
    </div>
  );
}

export function Modal({
  open,
  title,
  children,
  footer,
  onClose,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  footer: ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    ref.current?.querySelector<HTMLElement>('textarea, input, button')?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} ref={ref} onMouseDown={(e) => e.stopPropagation()}>
        <header className="modal-h">
          <h3>{title}</h3>
          <button className="icon-btn" aria-label="Cerrar" onClick={onClose}>
            <svg viewBox="0 0 24 24">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>
        <div className="modal-b">{children}</div>
        <footer className="modal-f">{footer}</footer>
      </div>
    </div>
  );
}

export function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export function TecnificateLogo({
  size = 'md',
  theme = 'dark',
  subtitle = 'Technology for all',
  showWordmark = true,
}: {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  theme?: 'dark' | 'light';
  subtitle?: string | null;
  showWordmark?: boolean;
}) {
  return (
    <span className={`tf-brand tf-${size} tf-${theme}`}>
      <span className="tf-mascot-wrap">
        <img src="/tecnificate-astronaut.png" alt="TECNIFÍCATE" className="tf-mascot" />
      </span>
      {showWordmark && (
        <span className="tf-text">
          <span className="tf-word">
            <span className="tf-cap">T</span>ECNIFÍCATE
          </span>
          {subtitle && <span className="tf-sub">{subtitle}</span>}
        </span>
      )}
    </span>
  );
}
