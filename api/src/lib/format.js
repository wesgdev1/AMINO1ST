import { randomInt } from 'node:crypto';

/** Sin caracteres ambiguos (0/O, 1/I/L) para dictarlo por WhatsApp sin errores. */
const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

/** Código público de pedido, ej. "AO-7K3M9Q" (31^6 ≈ 887 millones de combinaciones). */
export const generateOrderCode = () => {
  let s = '';
  for (let i = 0; i < 6; i++) s += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return `AO-${s}`;
};

/** Normaliza lo que escriba el cliente ("ao 7k3m9q", "AO7K3M9Q") al formato canónico. */
export const normalizeOrderCode = (raw) => {
  const clean = String(raw ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  const body = clean.startsWith('AO') ? clean.slice(2) : clean;
  return `AO-${body}`;
};

/**
 * Teléfono → solo dígitos con indicativo. Un celular colombiano de 10 dígitos
 * (3xx…) recibe el prefijo 57.
 */
export const normalizePhone = (raw) => {
  let digits = String(raw ?? '').replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.length === 10 && digits.startsWith('3')) digits = `57${digits}`;
  return digits;
};

export const formatCop = (value) =>
  value == null
    ? 'Precio a consultar'
    : new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(value);

export const statusLabels = {
  POR_COTIZAR: 'Por cotizar',
  PENDIENTE_PAGO: 'Pendiente de pago',
  PAGADO: 'Pagado',
  EN_PREPARACION: 'En preparación',
  ENVIADO: 'Enviado',
  ENTREGADO: 'Entregado',
  CANCELADO: 'Cancelado',
};
