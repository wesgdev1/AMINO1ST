// Carrito del pedido en localStorage. Solo guarda slug + cantidad: los precios
// siempre los calcula el servidor al crear el pedido.

export interface CartLine {
  slug: string;
  quantity: number;
}

const KEY = 'a1_cart';
const ORDERS_KEY = 'a1_orders';
export const CART_EVENT = 'a1:cart';

export const getCart = (): CartLine[] => {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(raw) ? raw.filter((l) => typeof l?.slug === 'string' && l.quantity > 0) : [];
  } catch {
    return [];
  }
};

const save = (cart: CartLine[]) => {
  localStorage.setItem(KEY, JSON.stringify(cart));
  window.dispatchEvent(new CustomEvent(CART_EVENT, { detail: cart }));
};

export const addToCart = (slug: string, quantity = 1) => {
  const cart = getCart();
  const line = cart.find((l) => l.slug === slug);
  if (line) line.quantity = Math.min(line.quantity + quantity, 100);
  else cart.push({ slug, quantity });
  save(cart);
};

export const setQuantity = (slug: string, quantity: number) =>
  save(
    getCart()
      .map((l) => (l.slug === slug ? { ...l, quantity: Math.min(Math.max(quantity, 0), 100) } : l))
      .filter((l) => l.quantity > 0),
  );

export const clearCart = () => save([]);

export const cartCount = () => getCart().reduce((n, l) => n + l.quantity, 0);

/** Pedidos creados en este navegador (para facilitar la consulta). */
export const rememberOrder = (code: string, phone: string) => {
  const list = recentOrders().filter((o) => o.code !== code);
  list.unshift({ code, phone, at: new Date().toISOString() });
  localStorage.setItem(ORDERS_KEY, JSON.stringify(list.slice(0, 10)));
};

export const recentOrders = (): { code: string; phone: string; at: string }[] => {
  try {
    return JSON.parse(localStorage.getItem(ORDERS_KEY) ?? '[]');
  } catch {
    return [];
  }
};
