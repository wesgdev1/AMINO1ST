import { z } from 'zod';
import { pdfPageUrl } from '../lib/cloudinary.js';

// --- Validación (todo lo técnico es opcional) ---------------------------------------------------
const optText = (max) =>
  z
    .string()
    .trim()
    .max(max, `Maximum ${max} characters`)
    .nullable()
    .optional()
    .transform((v) => (v === '' ? null : v));

const specRow = z.object({ label: z.string().trim().min(1).max(60), value: z.string().trim().min(1).max(200) });

export const productSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, 'At least 2 characters')
    .max(80)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Lowercase letters, numbers and hyphens only'),
  name: z.string().trim().min(2, 'At least 2 characters').max(80),
  amount: z.string().trim().min(1, 'Required field').max(30),
  form: optText(80),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'HEX color, e.g. #345fe0').optional(),
  priceCents: z.number().int().min(0).max(10_000_000).nullable().optional(),
  lot: optText(60),
  stock: z.number().int().min(0).max(1_000_000).nullable().optional(),
  active: z.boolean().optional(),
  sortOrder: z.number().int().min(-100_000).max(100_000).optional(),
  sku: optText(40),
  description: optText(2000),
  casNumber: optText(40),
  formula: optText(120),
  molecularWeight: optText(40),
  storage: optText(200),
  extraSpecs: z.array(specRow).max(30).optional(),
});

const optDate = z
  .union([z.literal(''), z.iso.date('Use the format YYYY-MM-DD')])
  .nullable()
  .optional()
  // undefined se conserva (PATCH parcial no borra fechas); '' o null → sin fecha.
  .transform((v) => (v === undefined ? undefined : v ? new Date(`${v}T00:00:00Z`) : null));

const resultRow = z.object({
  assay: z.string().trim().min(1).max(80),
  method: z.string().trim().max(60).default(''),
  result: z.string().trim().min(1).max(120),
});

export const coaSchema = z.object({
  lot: z.string().trim().min(1, 'Required field').max(60),
  lab: optText(120),
  accession: optText(60),
  method: optText(60),
  panel: optText(120),
  purity: optText(40),
  language: optText(10),
  receivedAt: optDate,
  issuedAt: optDate,
  results: z.array(resultRow).max(40).default([]),
  published: z.boolean().default(true),
});

// --- Vistas -------------------------------------------------------------------------------------
/** COA para la tienda: vistas previas por página y PDF vía API (URL firmada). */
export const coaView = (c) => ({
  id: c.id,
  lot: c.lot,
  lab: c.lab,
  accession: c.accession,
  method: c.method,
  panel: c.panel,
  purity: c.purity,
  language: c.language,
  receivedAt: c.receivedAt,
  issuedAt: c.issuedAt,
  results: Array.isArray(c.results) ? c.results : [],
  published: c.published,
  pages: c.pages,
  hasFile: Boolean(c.filePublicId),
  pdfUrl: c.filePublicId ? `/api/coas/${c.id}/pdf` : null,
  previews: c.filePublicId
    ? Array.from({ length: c.pages ?? 1 }, (_, i) => ({
        thumb: pdfPageUrl(c.filePublicId, c.fileVersion, i + 1, 800),
        full: pdfPageUrl(c.filePublicId, c.fileVersion, i + 1, 1600),
      }))
    : [],
  createdAt: c.createdAt,
});

/** COA vigente: el publicado más reciente (por fecha de emisión, luego de creación). */
export const latestCoa = (coas = []) =>
  coas
    .filter((c) => c.published)
    .sort((a, b) => (b.issuedAt?.getTime() ?? 0) - (a.issuedAt?.getTime() ?? 0) || b.createdAt - a.createdAt)[0] ?? null;

/** Tarjeta de catálogo (listas). */
export const publicProductCard = (p) => {
  const coa = latestCoa(p.coas);
  return {
    slug: p.slug,
    name: p.name,
    amount: p.amount,
    form: p.form,
    accent: p.accent,
    priceCents: p.priceCents,
    lot: p.lot,
    inStock: p.stock == null ? true : p.stock > 0,
    imageUrl: p.imageUrl,
    coa: coa ? { lot: coa.lot, purity: coa.purity } : null,
  };
};

/** Ficha completa (página de producto). */
export const publicProductDetail = (p) => {
  const coa = latestCoa(p.coas);
  return {
    ...publicProductCard(p),
    sku: p.sku,
    description: p.description,
    casNumber: p.casNumber,
    formula: p.formula,
    molecularWeight: p.molecularWeight,
    storage: p.storage,
    extraSpecs: Array.isArray(p.extraSpecs) ? p.extraSpecs : [],
    coa: coa ? coaView(coa) : null,
  };
};
