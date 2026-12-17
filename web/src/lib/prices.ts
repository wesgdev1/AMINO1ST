// Precios vigentes desde el API (los edita el CRM). El HTML estático trae un precio de
// referencia y este módulo lo reemplaza al cargar la página.
import { api, cop, type ApiProduct } from './api';

let cache: Promise<Record<string, ApiProduct>> | null = null;

export const liveProducts = () =>
  (cache ??= api<{ products: ApiProduct[] }>('/products').then((r) => Object.fromEntries(r.products.map((p) => [p.slug, p]))));

/** Actualiza todo elemento con data-price-for="<slug>". */
export const hydratePrices = () =>
  liveProducts()
    .then((bySlug) => {
      document.querySelectorAll<HTMLElement>('[data-price-for]').forEach((el) => {
        const p = bySlug[el.dataset.priceFor!];
        if (p) el.textContent = cop(p.priceCop, 'Precio a consultar');
      });
    })
    .catch(() => {
      /* sin API: queda el precio de referencia */
    });
