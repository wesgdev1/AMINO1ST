import { api, ApiError, esc } from './api';

export interface Account {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  documentId: string | null;
  institution: string | null;
  city: string | null;
  department: string | null;
  address: string | null;
  accountCreatedAt: string;
}

let current: Promise<Account | null> | null = null;

/** Cliente con sesión iniciada, o null (no redirige). */
export const getAccount = () =>
  (current ??= api<{ customer: Account }>('/account/me')
    .then((r) => r.customer)
    .catch((e: ApiError) => {
      if (e.status === 401) return null;
      throw e;
    }));

/** Exige sesión; si no hay, lleva a /cuenta/ingresar y vuelve aquí después. */
export const requireAccount = async () => {
  const account = await getAccount();
  if (!account) {
    location.replace(`/cuenta/ingresar?next=${encodeURIComponent(location.pathname + location.search)}`);
    throw new Error('redirect');
  }
  return account;
};

export const logoutAccount = async () => {
  await api('/account/logout', { method: 'POST' }).catch(() => {});
  location.href = '/';
};

/** Marca campos con error (aria-invalid + mensaje) dentro de un formulario. */
export const showFieldErrors = (form: HTMLFormElement, fields: Record<string, string>) => {
  form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
  form.querySelectorAll('[data-field-msg]').forEach((el) => el.remove());
  for (const [name, msg] of Object.entries(fields)) {
    const input = form.elements.namedItem(name.replace(/^customer\./, '')) as HTMLElement | null;
    if (!input || !('setAttribute' in input)) continue;
    input.setAttribute('aria-invalid', 'true');
    input.insertAdjacentHTML('afterend', `<p class="field-error" data-field-msg>${esc(msg)}</p>`);
  }
  form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
};
