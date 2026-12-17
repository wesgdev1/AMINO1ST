// Llamadas al API desde páginas renderadas en el servidor (SSR / server islands).
// Producción: Express define API_INTERNAL_URL (mismo proceso, http://127.0.0.1:PORT).
// Desarrollo: astro dev usa PUBLIC_API_URL (http://localhost:4000).

const base = () => (process.env.API_INTERNAL_URL || import.meta.env.PUBLIC_API_URL || 'http://127.0.0.1:4000').replace(/\/$/, '');

export class ServerApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function serverApi<T>(path: string): Promise<T> {
  const res = await fetch(`${base()}/api${path}`, { headers: { accept: 'application/json' } });
  if (!res.ok) throw new ServerApiError(res.status, `API ${res.status} ${path}`);
  return (await res.json()) as T;
}
