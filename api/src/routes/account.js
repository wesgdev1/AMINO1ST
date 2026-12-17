import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { prisma } from '../db.js';
import { HttpError } from '../lib/errors.js';
import { normalizeOrderCode, normalizePhone, statusLabels } from '../lib/format.js';
import { CUSTOMER_COOKIE, customerCookieOptions, requireCustomer, signCustomerSession } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { findOrderByCode, publicOrderView } from '../services/orders.js';

export const accountRouter = Router();

const limiter = (limit, opts = {}) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Demasiados intentos, espera unos minutos' },
    ...opts,
  });

/** Datos del cliente que puede ver él mismo (sin hash, sin etiquetas internas). */
const profile = (c) => ({
  id: c.id,
  fullName: c.fullName,
  phone: c.phone,
  email: c.accountEmail,
  documentId: c.documentId,
  institution: c.institution,
  city: c.city,
  department: c.department,
  address: c.address,
  accountCreatedAt: c.accountCreatedAt,
});

const startSession = (res, customer) => res.cookie(CUSTOMER_COOKIE, signCustomerSession(customer), customerCookieOptions);

const phoneField = z
  .string()
  .trim()
  .transform(normalizePhone)
  .refine((v) => v.length >= 10 && v.length <= 15, 'Celular inválido');
const passwordField = z.string().min(8, 'Mínimo 8 caracteres').max(200);

// --- Registro --------------------------------------------------------------------------------
const registerSchema = z.object({
  fullName: z.string().trim().min(3, 'Escribe tu nombre completo').max(120),
  phone: phoneField,
  email: z.string().trim().toLowerCase().pipe(z.email('Correo inválido').max(160)),
  password: passwordField,
  /** Código de un pedido previo: prueba de que el celular es tuyo si ya compraste como invitado. */
  orderCode: z.string().trim().max(20).optional(),
  acceptTerms: z.literal(true, { error: 'Debes aceptar el aviso legal' }),
});

accountRouter.post('/register', limiter(10), validate({ body: registerSchema }), async (req, res) => {
  const { fullName, phone, email, password, orderCode } = req.body;

  const emailOwner = await prisma.customer.findUnique({ where: { accountEmail: email } });
  if (emailOwner) throw new HttpError(409, 'Ya existe una cuenta con ese correo. Inicia sesión.', { fields: { email: 'Correo ya registrado' } });

  const existing = await prisma.customer.findUnique({
    where: { phone },
    omit: { passwordHash: false },
    include: { orders: { select: { code: true } } },
  });
  if (existing?.passwordHash) {
    throw new HttpError(409, 'Ya existe una cuenta con ese celular. Inicia sesión.', { fields: { phone: 'Celular ya registrado' } });
  }

  // El celular ya tiene pedidos como invitado: para vincularlos se exige el código de uno de ellos.
  // Así nadie puede ver el historial de otra persona solo con conocer su número.
  if (existing?.orders.length) {
    const code = orderCode ? normalizeOrderCode(orderCode) : null;
    if (!code || !existing.orders.some((o) => o.code === code)) {
      throw new HttpError(409, 'Este celular ya tiene pedidos. Escribe el código de uno de ellos para vincularlos a tu cuenta.', {
        code: 'NEEDS_ORDER_CODE',
        fields: { orderCode: orderCode ? 'El código no corresponde a este celular' : 'Escribe el código de un pedido anterior' },
      });
    }
  }

  const account = {
    accountEmail: email,
    passwordHash: await bcrypt.hash(password, 12),
    accountCreatedAt: new Date(),
    lastLoginAt: new Date(),
  };
  const customer = existing
    ? await prisma.customer.update({
        where: { id: existing.id },
        data: { ...account, fullName, email: existing.email ?? email },
      })
    : await prisma.customer.create({ data: { ...account, fullName, phone, email } });

  startSession(res, customer);
  res.status(201).json({ customer: profile(customer) });
});

// --- Ingreso ---------------------------------------------------------------------------------
const loginSchema = z.object({
  identifier: z.string().trim().min(4, 'Escribe tu correo o celular').max(160),
  password: z.string().min(1, 'Escribe tu contraseña').max(200),
});
const DUMMY_HASH = bcrypt.hashSync('dummy-password-aminoone-customer', 10);

accountRouter.post('/login', limiter(10, { skipSuccessfulRequests: true }), validate({ body: loginSchema }), async (req, res) => {
  const id = req.body.identifier.toLowerCase();
  const customer = await prisma.customer.findUnique({
    where: id.includes('@') ? { accountEmail: id } : { phone: normalizePhone(id) },
    omit: { passwordHash: false },
  });
  const ok = await bcrypt.compare(req.body.password, customer?.passwordHash ?? DUMMY_HASH);
  if (!customer?.passwordHash || !ok) throw new HttpError(401, 'Datos de ingreso incorrectos');

  await prisma.customer.update({ where: { id: customer.id }, data: { lastLoginAt: new Date() } });
  startSession(res, customer);
  res.json({ customer: profile(customer) });
});

accountRouter.post('/logout', (_req, res) => {
  res.clearCookie(CUSTOMER_COOKIE, { ...customerCookieOptions, maxAge: undefined });
  res.status(204).end();
});

// --- Perfil ----------------------------------------------------------------------------------
accountRouter.get('/me', requireCustomer, (req, res) => res.json({ customer: profile(req.customer) }));

const optionalText = (max) => z.string().trim().max(max).nullable().optional();
const updateSchema = z.object({
  fullName: z.string().trim().min(3).max(120).optional(),
  documentId: optionalText(30),
  institution: optionalText(160),
  city: optionalText(80),
  department: optionalText(80),
  address: optionalText(240),
});

accountRouter.patch('/me', requireCustomer, validate({ body: updateSchema }), async (req, res) => {
  const data = Object.fromEntries(Object.entries(req.body).map(([k, v]) => [k, v === '' ? null : v]));
  const customer = await prisma.customer.update({ where: { id: req.customer.id }, data });
  res.json({ customer: profile(customer) });
});

const passwordSchema = z.object({ currentPassword: z.string().min(1).max(200), newPassword: passwordField });

accountRouter.post('/password', requireCustomer, limiter(10), validate({ body: passwordSchema }), async (req, res) => {
  if (!(await bcrypt.compare(req.body.currentPassword, req.customer.passwordHash))) {
    throw new HttpError(400, 'La contraseña actual no es correcta', { fields: { currentPassword: 'Incorrecta' } });
  }
  await prisma.customer.update({ where: { id: req.customer.id }, data: { passwordHash: await bcrypt.hash(req.body.newPassword, 12) } });
  res.status(204).end();
});

// --- Mis pedidos -----------------------------------------------------------------------------
accountRouter.get('/orders', requireCustomer, async (req, res) => {
  const orders = await prisma.order.findMany({
    where: { customerId: req.customer.id },
    orderBy: { createdAt: 'desc' },
    include: { items: { select: { productName: true, productAmount: true, quantity: true } } },
  });
  res.json({
    orders: orders.map((o) => ({
      code: o.code,
      status: o.status,
      statusLabel: statusLabels[o.status],
      createdAt: o.createdAt,
      totalCop: o.totalCop,
      paidCop: o.paidCop,
      items: o.items,
      trackingNumber: o.trackingNumber,
    })),
  });
});

accountRouter.get('/orders/:code', requireCustomer, async (req, res) => {
  const order = await findOrderByCode(normalizeOrderCode(req.params.code));
  if (!order || order.customerId !== req.customer.id) throw new HttpError(404, 'Pedido no encontrado en tu cuenta');
  res.json({ order: publicOrderView(order) });
});
