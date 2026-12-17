// Cliente HTTP del backend (api/). La sesión del CRM viaja en una cookie httpOnly.

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

/**
 * En desarrollo usa el mismo host que la página (localhost vs 127.0.0.1): si no coinciden,
 * el navegador trata la API como otro sitio y no envía la cookie de sesión.
 */
const resolveApiUrl = () => {
  // Sin PUBLIC_API_URL (producción): la API está en el mismo origen que el front → rutas relativas.
  const raw = import.meta.env.PUBLIC_API_URL;
  if (!raw) return '';
  const url = new URL(raw);
  if (typeof location !== 'undefined' && LOCAL_HOSTS.includes(url.hostname) && LOCAL_HOSTS.includes(location.hostname)) {
    url.hostname = location.hostname;
  }
  return url.origin;
};

export const API_URL = resolveApiUrl();

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public fields: Record<string, string> = {},
    /** Código de error de negocio (ej. NEEDS_ORDER_CODE). */
    public code?: string,
  ) {
    super(message);
  }
}

export async function api<T = any>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, headers, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api${path}`, {
      credentials: 'include',
      ...rest,
      headers: { ...(json !== undefined ? { 'content-type': 'application/json' } : {}), ...headers },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Please try again.');
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error ?? 'Unexpected error', data.details?.fields ?? {}, data.details?.code);
  return data as T;
}

// --- Tipos compartidos ------------------------------------------------------------------------
export type OrderStatus = 'POR_COTIZAR' | 'PENDIENTE_PAGO' | 'PAGADO' | 'EN_PREPARACION' | 'ENVIADO' | 'ENTREGADO' | 'CANCELADO';

/** Lista paginada del API. */
export interface Page {
  total: number;
  page: number;
  pageSize: number;
  pages: number;
}

/** Tarjeta de producto (listas). */
export interface ApiProduct {
  slug: string;
  name: string;
  amount: string;
  form: string | null;
  accent: string;
  priceCents: number | null;
  lot: string | null;
  inStock: boolean;
  imageUrl: string | null;
  coa: { lot: string; purity: string | null } | null;
}

export interface ApiCoa {
  id: string;
  lot: string;
  lab: string | null;
  accession: string | null;
  method: string | null;
  panel: string | null;
  purity: string | null;
  language: string | null;
  receivedAt: string | null;
  issuedAt: string | null;
  results: { assay: string; method: string; result: string }[];
  published: boolean;
  pages: number | null;
  hasFile: boolean;
  pdfUrl: string | null;
  previews: { thumb: string; full: string }[];
  createdAt: string;
}

/** Ficha completa (página de producto). */
export interface ApiProductDetail extends Omit<ApiProduct, 'coa'> {
  sku: string | null;
  description: string | null;
  casNumber: string | null;
  formula: string | null;
  molecularWeight: string | null;
  storage: string | null;
  extraSpecs: { label: string; value: string }[];
  coa: ApiCoa | null;
}

export interface PublicOrder {
  code: string;
  status: OrderStatus;
  statusLabel: string;
  createdAt: string;
  customerFirstName: string;
  shipping: { city: string; department: string; carrier: string | null; trackingNumber: string | null };
  items: { slug: string; name: string; amount: string; quantity: number; unitPriceCents: number | null }[];
  subtotalCents: number | null;
  shippingCents: number;
  totalCents: number | null;
  paidCents: number;
  balanceCents: number | null;
  timeline: { status: OrderStatus | null; statusLabel: string | null; message: string; at: string }[];
  whatsappUrl: string;
}

// --- Utilidades de UI ---------------------------------------------------------------------------
/** Escapa texto para insertarlo en plantillas HTML (todo dato del servidor pasa por aquí). */
export const esc = (value: unknown) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Centavos de USD → "$94.80". */
export const usd = (cents: number | null | undefined, empty = 'To be confirmed') =>
  cents == null ? empty : new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);

/** Dólares escritos en un formulario ("94.80") → centavos (9480). Vacío → null. */
export const toCents = (raw: FormDataEntryValue | null | undefined) => {
  const text = String(raw ?? '').trim();
  return text === '' ? null : Math.round(Number(text) * 100);
};

/** Centavos → valor para un <input type="number"> en dólares ("94.80"). */
export const centsInput = (cents: number | null | undefined) => (cents == null ? '' : (cents / 100).toFixed(2));

/** Fecha "solo día" (YYYY-MM-DD en UTC) → "November 19, 2026". */
export const fmtDay = (iso: string | null | undefined) =>
  iso ? new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(iso)) : '';

export const fmtDate = (iso: string, withTime = true) =>
  new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', ...(withTime ? { timeStyle: 'short' } : {}) }).format(new Date(iso));

/** Etiqueta visible por estado (los códigos internos siguen en español). Igual que statusLabels del API. */
export const statusLabels: Record<OrderStatus, string> = {
  POR_COTIZAR: 'Awaiting quote',
  PENDIENTE_PAGO: 'Awaiting payment',
  PAGADO: 'Paid',
  EN_PREPARACION: 'Processing',
  ENVIADO: 'Shipped',
  ENTREGADO: 'Delivered',
  CANCELADO: 'Cancelled',
};

/** Métodos de pago (enum PaymentMethod del API). */
export const paymentMethods: Record<string, string> = {
  ZELLE: 'Zelle',
  CASH_APP: 'Cash App',
  VENMO: 'Venmo',
  BANK_TRANSFER: 'Bank transfer',
  CASH: 'Cash',
  OTHER: 'Other',
};

/** Clases Tailwind por estado (badge). */
export const statusTone: Record<OrderStatus, string> = {
  POR_COTIZAR: 'bg-amber-50 text-amber-800 ring-amber-200',
  PENDIENTE_PAGO: 'bg-orange-50 text-orange-800 ring-orange-200',
  PAGADO: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  EN_PREPARACION: 'bg-sky-50 text-sky-800 ring-sky-200',
  ENVIADO: 'bg-indigo-50 text-indigo-800 ring-indigo-200',
  ENTREGADO: 'bg-slate-100 text-slate-700 ring-slate-200',
  CANCELADO: 'bg-red-50 text-red-700 ring-red-200',
};

export const statusBadge = (status: OrderStatus, label: string) =>
  `<span class="inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${statusTone[status]}">${esc(label)}</span>`;
