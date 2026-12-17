// Paginación en listas renderadas en el navegador (CRM y cuenta de cliente).
import type { Page } from './api';

/** Números visibles: 1 … 4 5 [6] 7 8 … 20 */
const pageNumbers = (page: number, pages: number) => {
  const out: (number | null)[] = [];
  for (let n = 1; n <= pages; n++) {
    if (n === 1 || n === pages || Math.abs(n - page) <= 2) out.push(n);
    else if (out[out.length - 1] !== null) out.push(null);
  }
  return out;
};

const btn = 'inline-grid h-9 min-w-9 place-items-center rounded-full px-3 text-sm font-semibold';

/**
 * Pinta el paginador en `el` y llama a `go(page)` al hacer clic.
 * `noun` es el texto del contador, p. ej. ['order', 'orders'].
 */
export const renderPager = (el: HTMLElement, meta: Page, go: (page: number) => void, noun: [string, string] = ['item', 'items']) => {
  const { total, page, pages } = meta;
  const from = total === 0 ? 0 : (page - 1) * meta.pageSize + 1;
  const to = Math.min(page * meta.pageSize, total);
  const nums = pageNumbers(page, pages)
    .map((n) =>
      n === null
        ? `<span class="${btn} text-muted">…</span>`
        : n === page
          ? `<span aria-current="page" class="${btn} bg-brand-black text-white">${n}</span>`
          : `<button type="button" data-page="${n}" class="${btn} hover:bg-ice">${n}</button>`,
    )
    .join('');

  el.innerHTML = `
    <div class="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
      <p>${total ? `${from}–${to} of ${total}` : '0'} ${total === 1 ? noun[0] : noun[1]}</p>
      ${
        pages > 1
          ? `<nav aria-label="Pagination" class="flex flex-wrap items-center gap-1">
              <button type="button" data-page="${page - 1}" class="${btn} border border-line hover:bg-ice disabled:opacity-40" ${page <= 1 ? 'disabled' : ''}>←<span class="sr-only"> Previous</span></button>
              ${nums}
              <button type="button" data-page="${page + 1}" class="${btn} border border-line hover:bg-ice disabled:opacity-40" ${page >= pages ? 'disabled' : ''}>→<span class="sr-only"> Next</span></button>
            </nav>`
          : ''
      }
    </div>`;

  el.onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-page]');
    if (!b || b.disabled) return;
    go(Number(b.dataset.page));
  };
};

/** Página actual desde la URL (?page=). */
export const pageFromUrl = () => Math.max(1, Number.parseInt(new URLSearchParams(location.search).get('page') ?? '1', 10) || 1);
