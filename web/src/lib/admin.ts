import { api, ApiError } from './api';

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: 'ADMIN' | 'STAFF';
}

let session: Promise<SessionUser> | null = null;

/** Devuelve el usuario en sesión o redirige al login del CRM. */
export const requireSession = () =>
  (session ??= api<{ user: SessionUser }>('/auth/me')
    .then((r) => r.user)
    .catch((e: ApiError) => {
      if (e.status === 401) {
        location.replace(`/admin/login?next=${encodeURIComponent(location.pathname + location.search)}`);
      }
      throw e;
    }));

export const logout = async () => {
  await api('/auth/logout', { method: 'POST' }).catch(() => {});
  location.href = '/admin/login';
};

export const qs = (name: string) => new URLSearchParams(location.search).get(name);

/** Mensaje flotante breve. */
export const toast = (message: string, tone: 'ok' | 'error' = 'ok') => {
  const el = document.createElement('div');
  el.role = 'status';
  el.className = `fixed bottom-6 left-1/2 z-[100] -translate-x-1/2 rounded-full px-5 py-3 text-sm font-semibold text-white shadow-card ${tone === 'ok' ? 'bg-brand-black' : 'bg-red-600'}`;
  el.textContent = message;
  document.body.append(el);
  setTimeout(() => el.remove(), 3200);
};

export const errorMessage = (e: unknown) => (e instanceof ApiError ? e.message : 'Error inesperado');
