import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { badRequest } from '../../lib/errors.js';
import { z } from 'zod';
import { prisma } from '../../db.js';
import { notFound } from '../../lib/errors.js';
import { normalizePhone, statusLabels } from '../../lib/format.js';
import { validate } from '../../middleware/validate.js';
import { pageArgs, pageMeta, pageQuery } from '../../lib/pagination.js';

export const adminCustomersRouter = Router();

const listSchema = z.object({
  q: z.string().trim().max(100).optional(),
  ...pageQuery(25, 100),
});

adminCustomersRouter.get('/', validate({ query: listSchema }), async (req, res) => {
  const { q } = req.query;
  const digits = q?.replace(/\D/g, '');
  const where = q
    ? {
        OR: [
          { fullName: { contains: q, mode: 'insensitive' } },
          { email: { contains: q, mode: 'insensitive' } },
          { institution: { contains: q, mode: 'insensitive' } },
          { city: { contains: q, mode: 'insensitive' } },
          ...(digits ? [{ phone: { contains: digits } }, { documentId: { contains: digits } }] : []),
        ],
      }
    : {};
  const [total, customers] = await prisma.$transaction([
    prisma.customer.count({ where }),
    prisma.customer.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      ...pageArgs(req.query),
      include: {
        _count: { select: { orders: true } },
        orders: { orderBy: { createdAt: 'desc' }, take: 1, select: { code: true, status: true, createdAt: true } },
      },
    }),
  ]);

  // Total comprado (pagos confirmados) por cliente de la página actual.
  const spent = await prisma.order.groupBy({
    by: ['customerId'],
    where: { customerId: { in: customers.map((c) => c.id) } },
    _sum: { paidCents: true },
  });
  const spentBy = Object.fromEntries(spent.map((s) => [s.customerId, s._sum.paidCents ?? 0]));

  res.json({
    ...pageMeta(req.query, total),
    customers: customers.map(({ orders, _count, ...c }) => ({
      ...c,
      hasAccount: Boolean(c.accountEmail),
      ordersCount: _count.orders,
      paidTotalCents: spentBy[c.id] ?? 0,
      lastOrder: orders[0] ? { ...orders[0], statusLabel: statusLabels[orders[0].status] } : null,
    })),
  });
});

adminCustomersRouter.get('/:id', async (req, res) => {
  const customer = await prisma.customer.findUnique({
    where: { id: req.params.id },
    include: {
      orders: { orderBy: { createdAt: 'desc' }, take: 20, include: { _count: { select: { items: true } } } },
      notes: { orderBy: { createdAt: 'desc' }, take: 50, include: { author: { select: { name: true } } } },
      _count: { select: { orders: true, notes: true } },
    },
  });
  if (!customer) throw notFound('Customer');
  const paid = await prisma.order.aggregate({ where: { customerId: customer.id }, _sum: { paidCents: true } });
  res.json({
    customer: {
      ...customer,
      hasAccount: Boolean(customer.accountEmail),
      whatsappUrl: `https://wa.me/${customer.phone}`,
      ordersCount: customer._count.orders,
      notesCount: customer._count.notes,
      paidTotalCents: paid._sum.paidCents ?? 0,
      orders: customer.orders.map((o) => ({ ...o, statusLabel: statusLabels[o.status] })),
    },
  });
});

const updateSchema = z.object({
  fullName: z.string().trim().min(3).max(120).optional(),
  phone: z
    .string()
    .trim()
    .transform(normalizePhone)
    .refine((v) => v.length >= 10 && v.length <= 15, 'Invalid phone number')
    .optional(),
  email: z.union([z.literal(''), z.email().max(160)]).nullable().optional(),
  documentId: z.string().trim().max(30).nullable().optional(),
  institution: z.string().trim().max(160).nullable().optional(),
  city: z.string().trim().max(80).nullable().optional(),
  department: z.string().trim().max(80).nullable().optional(),
  address: z.string().trim().max(240).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(30)).max(20).optional(),
});

adminCustomersRouter.patch('/:id', validate({ body: updateSchema }), async (req, res) => {
  const data = Object.fromEntries(Object.entries(req.body).map(([k, v]) => [k, v === '' ? null : v]));
  const customer = await prisma.customer.update({ where: { id: req.params.id }, data });
  res.json({ customer });
});

const noteSchema = z.object({ body: z.string().trim().min(1).max(2000) });

adminCustomersRouter.post('/:id/notes', validate({ body: noteSchema }), async (req, res) => {
  const note = await prisma.customerNote.create({
    data: { customerId: req.params.id, body: req.body.body, authorId: req.user.id },
    include: { author: { select: { name: true } } },
  });
  res.status(201).json({ note });
});

/** El staff asigna una contraseña temporal cuando el cliente la olvida (se la envía por WhatsApp). */
const resetSchema = z.object({ password: z.string().min(8, 'At least 8 characters').max(200) });

adminCustomersRouter.post('/:id/password', validate({ body: resetSchema }), async (req, res) => {
  const customer = await prisma.customer.findUnique({ where: { id: req.params.id } });
  if (!customer) throw notFound('Customer');
  if (!customer.accountEmail) throw badRequest('This customer does not have an account');
  await prisma.customer.update({ where: { id: customer.id }, data: { passwordHash: await bcrypt.hash(req.body.password, 12) } });
  res.status(204).end();
});
