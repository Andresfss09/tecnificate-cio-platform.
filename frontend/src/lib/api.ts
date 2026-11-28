import { useEffect, useRef, useState } from 'react';
import type { Session } from './types';

export const API_URL = ((import.meta.env.VITE_API_URL as string | undefined) ?? '').replace(/\/$/, '');
const STORAGE_KEY = 'tecnificate.session';

export function getSession(): Session | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

export function saveSession(session: Session) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

export function clearSession() {
  localStorage.removeItem(STORAGE_KEY);
}

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const session = getSession();
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (session) headers.set('Authorization', `Bearer ${session.token}`);

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, headers });
  } catch {
    throw new ApiError('No hay conexión con el servidor. Si el servicio estaba inactivo, puede tardar unos segundos en responder.', 0);
  }

  if (res.status === 401 && session) {
    window.dispatchEvent(new Event('auth:expired'));
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(body?.error ?? `Error ${res.status}`, res.status);
  }
  return res.json() as Promise<T>;
}

export const post = <T,>(path: string, body?: unknown) =>
  request<T>(path, { method: 'POST', body: JSON.stringify(body ?? {}) });

export const patch = <T,>(path: string, body?: unknown) =>
  request<T>(path, { method: 'PATCH', body: JSON.stringify(body ?? {}) });

export async function download(path: string, filename: string) {
  const session = getSession();
  const res = await fetch(`${API_URL}${path}`, {
    headers: session ? { Authorization: `Bearer ${session.token}` } : {},
  });
  if (!res.ok) throw new ApiError('No fue posible generar el archivo', res.status);
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function useResource<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!path) return;
    let alive = true;
    request<T>(path)
      .then((r) => {
        if (alive) {
          setData(r);
          setError(null);
        }
      })
      .catch((e: Error) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [path, nonce]);

  return { data, error, reload: () => setNonce((n) => n + 1), setData };
}

export type StreamStatus = 'connecting' | 'live' | 'reconnecting';
type Handlers = Record<string, (payload: never) => void>;

export function useLiveStream(token: string, handlers: Handlers) {
  const [status, setStatus] = useState<StreamStatus>('connecting');
  const [lastEvent, setLastEvent] = useState<Date | null>(null);
  const ref = useRef(handlers);
  ref.current = handlers;

  useEffect(() => {
    const es = new EventSource(`${API_URL}/api/stream?token=${encodeURIComponent(token)}`);
    const names = ['telemetry', 'decision', 'audit', 'system', 'alert'];
    es.onopen = () => setStatus('live');
    es.onerror = () => setStatus('reconnecting');
    const listeners = names.map((name) => {
      const fn = (ev: MessageEvent<string>) => {
        setStatus('live');
        setLastEvent(new Date());
        const handler = ref.current[name];
        if (handler) handler(JSON.parse(ev.data) as never);
      };
      es.addEventListener(name, fn as EventListener);
      return [name, fn] as const;
    });
    return () => {
      listeners.forEach(([name, fn]) => es.removeEventListener(name, fn as EventListener));
      es.close();
    };
  }, [token]);

  return { status, lastEvent };
}
