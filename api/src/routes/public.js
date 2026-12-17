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

export const publicRouter = Router();

const limiter = (limit, minutes) =>
  rateLimit({
    windowMs: minutes * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Demasiadas solicitudes, intenta de nuevo en unos minutos' },
  });

const publicProduct = (p) => ({
  slug: p.slug,
  name: p.name,
  amount: p.amount,
  form: p.form,
  accent: p.accent,
  priceCop: p.priceCop,
  lot: p.lot,
  inStock: p.stock == null ? true : p.stock > 0,
  imageUrl: p.imageUrl,
});

publicRouter.get('/products', async (_req, res) => {
  const products = await prisma.product.findMany({ where: { active: true }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] });
  res.json({ products: products.map(publicProduct) });
});

// --- Crear pedido (antes del pago) --------------------------------------------------------
const text = (max, min = 1) => z.string().trim().min(min, 'Campo obligatorio').max(max, `Máximo ${max} caracteres`);

const createOrderSchema = z.object({
  customer: z.object({
    fullName: text(120, 3),
    phone: z
      .string()
      .trim()
      .refine((v) => normalizePhone(v).length >= 10 && normalizePhone(v).length <= 15, 'Teléfono inválido'),
    email: z.union([z.literal(''), z.email('Correo inválido').max(160)]).optional(),
    documentId: text(30).optional().or(z.literal('')),
    institution: text(160).optional().or(z.literal('')),
    city: text(80, 2),
    department: text(80, 2),
    address: text(240, 5),
  }),
  items: z
    .array(z.object({ slug: z.string().trim().min(1).max(60), quantity: z.number().int().min(1).max(100) }))
    .min(1, 'Agrega al menos un producto')
    .max(30),
  notes: z.string().trim().max(1000).optional(),
  acceptTerms: z.literal(true, { error: 'Debes aceptar el uso exclusivo en investigación' }),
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
  if (!matches) throw new HttpError(404, 'No encontramos un pedido con ese código y dato de contacto');
  res.json({ order: publicOrderView(order) });
});

// --- Certificados de análisis (PDF en Cloudinary) ---------------------------------------------
// Redirige a una URL firmada de 10 min. ?descargar=1 fuerza la descarga; sin él se abre en el navegador.
const COA_NAME = /^[a-z0-9-]+-lote-[0-9]+-[A-Z0-9]+$/;

publicRouter.get('/coa/:name', limiter(120, 15), (req, res) => {
  if (!COA_NAME.test(req.params.name)) throw new HttpError(404, 'Certificado no encontrado');
  const url = signedPdfUrl(`${config.cloudinary.folder}/coa/${req.params.name}`, { attachment: req.query.descargar === '1' });
  res.set('Cache-Control', 'no-store').redirect(302, url);
});
