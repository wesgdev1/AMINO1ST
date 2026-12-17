import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { prisma } from '../db.js';
import { HttpError } from '../lib/errors.js';
import { normalizeOrderCode, normalizePhone } from '../lib/format.js';
import { optionalCustomer } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createOrder, findOrderByCode, publicOrderView } from '../services/orders.js';
import { config } from '../config.js';
import { signedPdfUrl } from '../lib/cloudinary.js';
import { pageArgs, pageMeta, pageQuery } from '../lib/pagination.js';
import { publicProductCard, publicProductDetail } from '../services/products.js';

export const publicRouter = Router();

const limiter = (limit, minutes) =>
  rateLimit({
    windowMs: minutes * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many requests, please try again in a few minutes' },
  });

// --- Catálogo ----------------------------------------------------------------------------------
// Solo COA publicados (el vigente se elige en services/products.js).
const withCoas = { coas: { where: { published: true }, orderBy: [{ issuedAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }], take: 1 } };

const productsQuery = z.object({
  q: z.string().trim().max(100).optional(),
  /** Lista de slugs separada por comas (carrito, precios en vivo). Ignora la paginación. */
  slugs: z.string().trim().max(2000).optional(),
  ...pageQuery(24, 100),
});

publicRouter.get('/products', validate({ query: productsQuery }), async (req, res) => {
  const { q, slugs } = req.query;
  const where = {
    active: true,
    ...(slugs ? { slug: { in: slugs.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 100) } } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { slug: { contains: q.toLowerCase() } },
            { casNumber: { contains: q, mode: 'insensitive' } },
            { sku: { contains: q, mode: 'insensitive' } },
          ],
        }
      : {}),
  };
  const paging = slugs ? { page: 1, pageSize: 100 } : req.query;
  const [total, products] = await prisma.$transaction([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: withCoas,
      ...pageArgs(paging),
    }),
  ]);
  res.json({ products: products.map(publicProductCard), ...pageMeta(paging, total) });
});

publicRouter.get('/products/:slug', async (req, res) => {
  const product = await prisma.product.findFirst({ where: { slug: req.params.slug, active: true }, include: withCoas });
  if (!product) throw new HttpError(404, 'Product not found');
  res.json({ product: publicProductDetail(product) });
});

// --- Crear pedido (antes del pago) --------------------------------------------------------
const text = (max, min = 1) => z.string().trim().min(min, 'Required field').max(max, `Maximum ${max} characters`);

const createOrderSchema = z.object({
  customer: z.object({
    fullName: text(120, 3),
    phone: z
      .string()
      .trim()
      .refine((v) => normalizePhone(v).length >= 10 && normalizePhone(v).length <= 15, 'Invalid phone number'),
    email: z.union([z.literal(''), z.email('Invalid email').max(160)]).optional(),
    documentId: text(30).optional().or(z.literal('')),
    institution: text(160).optional().or(z.literal('')),
    city: text(80, 2),
    department: text(80, 2),
    address: text(240, 5),
  }),
  items: z
    .array(z.object({ slug: z.string().trim().min(1).max(60), quantity: z.number().int().min(1).max(100) }))
    .min(1, 'Add at least one product')
    .max(30),
  notes: z.string().trim().max(1000).optional(),
  acceptTerms: z.literal(true, { error: 'You must accept the research-use-only terms' }),
});

publicRouter.post('/orders', limiter(10, 15), optionalCustomer, validate({ body: createOrderSchema }), async (req, res) => {
  const order = await createOrder(req.body, req.customer ?? null);
  res.status(201).json({ order: publicOrderView(order) });
});

// --- Consultar pedido -----------------------------------------------------------------------
// Exige código + teléfono o correo del pedido para no exponer datos solo con el código.
const trackSchema = z.object({
  code: z.string().trim().min(6).max(20),
  contact: z.string().trim().min(4).max(160),
});

publicRouter.post('/orders/track', limiter(30, 15), validate({ body: trackSchema }), async (req, res) => {
  const order = await findOrderByCode(normalizeOrderCode(req.body.code));
  const contact = req.body.contact.toLowerCase();
  const phone = normalizePhone(contact);
  const matches =
    order &&
    (contact.includes('@')
      ? order.customer.email?.toLowerCase() === contact || order.customer.accountEmail === contact
      : phone.length >= 10 && (order.shipPhone === phone || order.customer.phone === phone));
  if (!matches) throw new HttpError(404, 'We could not find an order with that code and contact detail');
  res.json({ order: publicOrderView(order) });
});

// --- Certificados de análisis (PDF en Cloudinary) ---------------------------------------------
// Redirige a una URL firmada de 10 min. ?download=1 fuerza la descarga; sin él se abre en el navegador.
const COA_NAME = /^[a-z0-9-]+-lote-[0-9]+-[A-Z0-9]+$/;

publicRouter.get('/coa/:name', limiter(120, 15), (req, res) => {
  if (!COA_NAME.test(req.params.name)) throw new HttpError(404, 'Certificate not found');
  const url = signedPdfUrl(`${config.cloudinary.folder}/coa/${req.params.name}`, { attachment: req.query.download === '1' });
  res.set('Cache-Control', 'no-store').redirect(302, url);
});

/** PDF de un COA publicado (por id). */
publicRouter.get('/coas/:id/pdf', limiter(120, 15), async (req, res) => {
  const coa = await prisma.coa.findFirst({ where: { id: req.params.id, published: true, product: { active: true } } });
  if (!coa?.filePublicId) throw new HttpError(404, 'Certificate not found');
  res.set('Cache-Control', 'no-store').redirect(302, signedPdfUrl(coa.filePublicId, { attachment: req.query.download === '1' }));
});
