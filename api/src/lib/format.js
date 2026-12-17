import { randomInt } from 'node:crypto';

/** Sin caracteres ambiguos (0/O, 1/I/L) para dictarlo por WhatsApp sin errores. */
const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

/** Prefijo público de los pedidos (AMINO1ST → "A1"). */
export const ORDER_PREFIX = 'A1';

/** Código público de pedido, ej. "A1-7K3M9Q" (31^6 ≈ 887 millones de combinaciones). */
export const generateOrderCode = () => {
  let s = '';
  for (let i = 0; i < 6; i++) s += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return `${ORDER_PREFIX}-${s}`;
};

/**
 * Normaliza lo que escriba el cliente ("a1 7k3m9q", "A17K3M9Q", "7K3M9Q") al formato canónico.
 * El cuerpo nunca contiene "1" (no está en el alfabeto), así que "A1" al inicio siempre es el prefijo.
 */
export const normalizeOrderCode = (raw) => {
  const clean = String(raw ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  const body = clean.startsWith(ORDER_PREFIX) ? clean.slice(ORDER_PREFIX.length) : clean;
  return `${ORDER_PREFIX}-${body}`;
};

/**
 * Teléfono → solo dígitos con indicativo. Un número de EE. UU./Canadá de 10 dígitos
 * recibe el prefijo 1 (ej. "(813) 919-9759" → "18139199759").
 */
export const normalizePhone = (raw) => {
  let digits = String(raw ?? '').replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.length === 10) digits = `1${digits}`;
  return digits;
};

/** Montos en centavos de dólar (enteros) → "$1,234.50". */
export const formatUsd = (cents) =>
  cents == null
    ? 'Price on request'
    : new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);

export const statusLabels = {
  POR_COTIZAR: 'Awaiting quote',
  PENDIENTE_PAGO: 'Awaiting payment',
  PAGADO: 'Paid',
  EN_PREPARACION: 'Processing',
  ENVIADO: 'Shipped',
  ENTREGADO: 'Delivered',
  CANCELADO: 'Cancelled',
};

/** Métodos de pago (enum PaymentMethod) → etiqueta visible. */
export const paymentMethodLabels = {
  ZELLE: 'Zelle',
  CASH_APP: 'Cash App',
  VENMO: 'Venmo',
  BANK_TRANSFER: 'Bank transfer',
  CASH: 'Cash',
  OTHER: 'Other',
};
