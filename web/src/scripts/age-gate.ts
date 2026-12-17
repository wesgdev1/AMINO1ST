import { VERIFICATION_COOKIE, VERIFICATION_DAYS } from '../config/site';

type DobResult = { ok: true; date: Date } | { ok: false; error: string };

/** Formatea la entrada como "DD / MM / AAAA" mientras se escribe. */
export function maskDob(value: string): string {
  const d = value.replace(/\D/g, '').slice(0, 8);
  const parts = [d.slice(0, 2), d.slice(2, 4), d.slice(4, 8)].filter(Boolean);
  return parts.join(' / ');
}

export function parseDob(value: string): DobResult {
  const digits = value.replace(/\D/g, '');
  if (digits.length === 0) return { ok: false, error: 'Ingresa tu fecha de nacimiento.' };
  if (digits.length !== 8) return { ok: false, error: 'Usa el formato DD / MM / AAAA.' };

  const day = Number(digits.slice(0, 2));
  const month = Number(digits.slice(2, 4));
  const year = Number(digits.slice(4, 8));
  const date = new Date(year, month - 1, day);
  const valid = date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
  if (!valid || year < 1900) return { ok: false, error: 'La fecha ingresada no es válida.' };
  if (date > new Date()) return { ok: false, error: 'La fecha no puede ser futura.' };
  return { ok: true, date };
}

export function ageOn(dob: Date, today = new Date()): number {
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
  return age;
}

/** Solo admite rutas internas para evitar redirecciones abiertas. */
function safeNext(): string {
  const next = new URLSearchParams(location.search).get('next') ?? '/';
  return next.startsWith('/') && !next.startsWith('//') ? next : '/';
}

function setError(form: HTMLFormElement, field: 'dob' | 'confirm', message: string | null) {
  const wrapper = form.querySelector<HTMLElement>(`[data-field="${field}"]`)!;
  const input = form.querySelector<HTMLInputElement>(`#${field}`)!;
  const error = form.querySelector<HTMLElement>(`#${field}-error`)!;
  wrapper.dataset.invalid = String(Boolean(message));
  input.setAttribute('aria-invalid', String(Boolean(message)));
  error.querySelector('span')!.textContent = message ?? '';
  error.classList.toggle('hidden', !message);
  error.classList.toggle('flex', Boolean(message));
}

export function initAgeGate() {
  const form = document.querySelector<HTMLFormElement>('[data-age-gate]');
  if (!form) return;

  const minAge = Number(form.dataset.minAge ?? 18);
  const dob = form.querySelector<HTMLInputElement>('#dob')!;
  const confirm = form.querySelector<HTMLInputElement>('#confirm')!;

  dob.addEventListener('input', () => {
    const atEnd = dob.selectionStart === dob.value.length;
    dob.value = maskDob(dob.value);
    if (atEnd) dob.setSelectionRange(dob.value.length, dob.value.length);
    if (dob.getAttribute('aria-invalid') === 'true') setError(form, 'dob', null);
  });
  confirm.addEventListener('change', () => confirm.checked && setError(form, 'confirm', null));

  form.addEventListener('submit', (event) => {
    event.preventDefault();

    let dobError: string | null = null;
    const parsed = parseDob(dob.value);
    if (!parsed.ok) dobError = parsed.error;
    else if (ageOn(parsed.date) < minAge) dobError = `Debes tener ${minAge} años o más para ingresar.`;

    const confirmError = confirm.checked ? null : 'Debes confirmar la declaración para continuar.';

    setError(form, 'dob', dobError);
    setError(form, 'confirm', confirmError);

    if (dobError) return dob.focus();
    if (confirmError) return confirm.focus();

    // Se guarda únicamente la confirmación, nunca la fecha de nacimiento.
    const maxAge = VERIFICATION_DAYS * 24 * 60 * 60;
    const secure = location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${VERIFICATION_COOKIE}=1; Max-Age=${maxAge}; Path=/; SameSite=Lax${secure}`;
    location.assign(safeNext());
  });
}
