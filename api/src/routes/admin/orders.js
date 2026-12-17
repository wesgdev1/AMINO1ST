import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../db.js';
import { badRequest, notFound } from '../../lib/errors.js';
import { formatUsd, normalizeOrderCode, paymentMethodLabels, statusLabels } from '../../lib/format.js';
import { signedPrivateUrl, uploadImage } from '../../lib/cloudinary.js';
import { imageUpload } from '../../middleware/upload.js';
import { pageArgs, pageMeta, pageQuery } from '../../lib/pagination.js';
import { validate } from '../../middleware/validate.js';
import { changeStatus, findOrderByCode, recalcOrder, STATUS_FLOW, whatsappUrl } from '../../services/orders.js';

export const adminOrdersRouter = Router();

const STATUSES = Object.keys(STATUS_FLOW);

const loadOrder = async (rawCode) => {
  const order = await findOrderByCode(normalizeOrderCode(rawCode));
  if (!order) throw notFound('Order');
  return order;
};

/** Vista completa para el CRM. */
const adminOrderView = (order) => ({
  ...order,
  statusLabel: statusLabels[order.status],
  nextStatuses: STATUS_FLOW[order.status].map((s) => ({ value: s, label: statusLabels[s] })),
  balanceCents: order.totalCents == null ? null : Math.max(order.totalCents - order.paidCents, 0),
  whatsappUrl: whatsappUrl(order),
  customerWhatsappUrl: `https://wa.me/${order.shipPhone}`,
  payments: order.payments.map(({ receiptPublicId, receiptFormat, ...p }) => ({
    ...p,
    hasReceipt: Boolean(receiptPublicId),
  })),
});

// --- Listado ----------------------------------------------------------------------------------
const listSchema = z.object({
  status: z.enum(STATUSES).optional(),
  q: z.string().trim().max(100).optional(),
  customerId: z.string().trim().max(40).optional(),
  ...pageQuery(25, 100),
});

adminOrdersRouter.get('/', validate({ query: listSchema }), async (req, res) => {
  const { status, q, customerId } = req.query;
  const where = {
    ...(status ? { status } : {}),
    ...(customerId ? { customerId } : {}),
    ...(q
      ? {
          OR: [
            { code: { contains: q, mode: 'insensitive' } },
            { shipName: { contains: q, mode: 'insensitive' } },
            { shipPhone: { contains: q.replace(/\D/g, '') || q } },
            { customer: { email: { contains: q, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };
  const [total, orders] = await prisma.$transaction([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      ...pageArgs(req.query),
      include: { _count: { select: { items: true } }, customer: { select: { id: true, fullName: true } } },
    }),
  ]);
  res.json({
    ...pageMeta(req.query, total),
    orders: orders.map((o) => ({ ...o, statusLabel: statusLabels[o.status] })),
  });
});

adminOrdersRouter.get('/:code', async (req, res) => {
  res.json({ order: adminOrderView(await loadOrder(req.params.code)) });
});

// --- Cambio de estado -------------------------------------------------------------------------
const statusSchema = z.object({
  status: z.enum(STATUSES),
  message: z.string().trim().max(500).optional(),
  isPublic: z.boolean().default(true),
});

adminOrdersRouter.post('/:code/status', validate({ body: statusSchema }), async (req, res) => {
  const order = await loadOrder(req.params.code);
  await prisma.$transaction((tx) =>
    changeStatus(tx, order, req.body.status, { message: req.body.message, isPublic: req.body.isPublic, authorId: req.user.id }),
  );
  res.json({ order: adminOrderView(await loadOrder(order.code)) });
});

// --- Edición: precios, envío, guía, notas internas --------------------------------------------
const updateSchema = z.object({
  shippingCents: z.number().int().min(0).max(1_000_000).optional(),
  carrier: z.string().trim().max(80).nullable().optional(),
  trackingNumber: z.string().trim().max(80).nullable().optional(),
  internalNotes: z.string().trim().max(4000).nullable().optional(),
  items: z
    .array(z.object({ id: z.string(), unitPriceCents: z.number().int().min(0).max(10_000_000).nullable() }))
    .optional(),
});

adminOrdersRouter.patch('/:code', validate({ body: updateSchema }), async (req, res) => {
  const order = await loadOrder(req.params.code);
  const { items, ...fields } = req.body;
  if (['ENTREGADO', 'CANCELADO'].includes(order.status) && (items || fields.shippingCents != null)) {
    throw badRequest('Amounts cannot be changed on a delivered or cancelled order');
  }

  await prisma.$transaction(async (tx) => {
    if (items?.length) {
      for (const item of items) {
        if (!order.items.some((i) => i.id === item.id)) throw badRequest('Product does not belong to this order');
        await tx.orderItem.update({ where: { id: item.id }, data: { unitPriceCents: item.unitPriceCents } });
      }
    }
    await tx.order.update({ where: { id: order.id }, data: fields });
    if (fields.trackingNumber && fields.trackingNumber !== order.trackingNumber) {
      await tx.orderEvent.create({
        data: {
          orderId: order.id,
          message: `Tracking number: ${fields.carrier ?? order.carrier ?? ''} ${fields.trackingNumber}`.replace(/\s+/g, ' ').trim(),
          authorId: req.user.id,
        },
      });
    }
    await recalcOrder(tx, order.id, req.user.id);
  });
  res.json({ order: adminOrderView(await loadOrder(order.code)) });
});

// --- Nota en la línea de tiempo ---------------------------------------------------------------
const noteSchema = z.object({ message: z.string().trim().min(1).max(1000), isPublic: z.boolean().default(false) });

adminOrdersRouter.post('/:code/events', validate({ body: noteSchema }), async (req, res) => {
  const order = await loadOrder(req.params.code);
  await prisma.orderEvent.create({ data: { orderId: order.id, ...req.body, authorId: req.user.id } });
  res.status(201).json({ order: adminOrderView(await loadOrder(order.code)) });
});

// --- Pagos (confirmados manualmente tras recibir el comprobante por WhatsApp) ------------------
// multipart/form-data: amountCents (centavos), method, reference?, note?, receipt? (imagen)
const paymentSchema = z.object({
  amountCents: z.coerce.number().int().min(1, 'Invalid amount').max(10_000_000),
  method: z.enum(Object.keys(paymentMethodLabels)),
  reference: z.string().trim().max(120).optional(),
  note: z.string().trim().max(500).optional(),
});

adminOrdersRouter.post('/:code/payments', imageUpload.single('receipt'), validate({ body: paymentSchema }), async (req, res) => {
  const order = await loadOrder(req.params.code);
  if (order.status === 'CANCELADO') throw badRequest('The order is cancelled');

  let receipt = null;
  if (req.file) {
    receipt = await uploadImage(req.file.buffer, { subfolder: `receipts/${order.code}`, private: true, overwrite: false });
  }

  await prisma.$transaction(async (tx) => {
    await tx.payment.create({
      data: {
        orderId: order.id,
        ...req.body,
        receiptPublicId: receipt?.public_id ?? null,
        receiptFormat: receipt?.format ?? null,
        registeredById: req.user.id,
      },
    });
    await tx.orderEvent.create({
      data: {
        orderId: order.id,
        message: `Payment recorded: ${formatUsd(req.body.amountCents)} (${paymentMethodLabels[req.body.method]}).`,
        isPublic: false,
        authorId: req.user.id,
      },
    });
    await recalcOrder(tx, order.id, req.user.id);
  });
  res.status(201).json({ order: adminOrderView(await loadOrder(order.code)) });
});

adminOrdersRouter.post('/:code/payments/:paymentId/void', async (req, res) => {
  const order = await loadOrder(req.params.code);
  const payment = order.payments.find((p) => p.id === req.params.paymentId);
  if (!payment) throw notFound('Payment');
  if (payment.status === 'ANULADO') throw badRequest('The payment is already voided');
  await prisma.$transaction(async (tx) => {
    await tx.payment.update({ where: { id: payment.id }, data: { status: 'ANULADO' } });
    await tx.orderEvent.create({ data: { orderId: order.id, message: 'Payment voided.', isPublic: false, authorId: req.user.id } });
    await recalcOrder(tx, order.id, req.user.id);
  });
  res.json({ order: adminOrderView(await loadOrder(order.code)) });
});

/** URL firmada (1 h) del comprobante privado. */
adminOrdersRouter.get('/:code/payments/:paymentId/receipt', async (req, res) => {
  const order = await loadOrder(req.params.code);
  const payment = order.payments.find((p) => p.id === req.params.paymentId);
  if (!payment?.receiptPublicId) throw notFound('Receipt');
  res.json({ url: signedPrivateUrl(payment.receiptPublicId, payment.receiptFormat ?? 'jpg') });
});
