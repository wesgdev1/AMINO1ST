import { Prisma } from '@prisma/client';
import { prisma } from '../db.js';
import { config } from '../config.js';
import { badRequest } from '../lib/errors.js';
import { formatUsd, generateOrderCode, normalizePhone, statusLabels } from '../lib/format.js';

/** Transiciones de estado permitidas desde el CRM. */
export const STATUS_FLOW = {
  POR_COTIZAR: ['PENDIENTE_PAGO', 'CANCELADO'],
  PENDIENTE_PAGO: ['PAGADO', 'POR_COTIZAR', 'CANCELADO'],
  PAGADO: ['EN_PREPARACION', 'PENDIENTE_PAGO', 'CANCELADO'],
  EN_PREPARACION: ['ENVIADO', 'PAGADO', 'CANCELADO'],
  ENVIADO: ['ENTREGADO', 'EN_PREPARACION'],
  ENTREGADO: [],
  CANCELADO: ['POR_COTIZAR', 'PENDIENTE_PAGO'],
};

const STATUS_MESSAGES = {
  POR_COTIZAR: 'We are confirming the price of one or more products. We will contact you on WhatsApp.',
  PENDIENTE_PAGO: 'Order ready for payment. Message us on WhatsApp with your order code to receive payment details.',
  PAGADO: 'Payment confirmed. Thank you!',
  EN_PREPARACION: 'Your order is being prepared.',
  ENVIADO: 'Your order has shipped.',
  ENTREGADO: 'Order delivered.',
  CANCELADO: 'The order was cancelled.',
};

export const whatsappUrl = (order) => {
  const lines = [
    `Hi AMINO1ST, I'd like to pay for my order *${order.code}*.`,
    order.totalCents != null ? `Total: ${formatUsd(order.totalCents)}` : 'I look forward to your quote.',
  ];
  const base = config.whatsappNumber ? `https://wa.me/${config.whatsappNumber}` : 'https://wa.me/';
  return `${base}?text=${encodeURIComponent(lines.join('\n'))}`;
};

const orderInclude = {
  items: { orderBy: { productName: 'asc' } },
  events: { orderBy: { createdAt: 'asc' }, include: { author: { select: { name: true } } } },
  payments: { orderBy: { createdAt: 'asc' }, include: { registeredBy: { select: { name: true } } } },
  customer: true,
};

export const findOrderByCode = (code, tx = prisma) => tx.order.findUnique({ where: { code }, include: orderInclude });

/**
 * Crea el pedido. Los precios SIEMPRE se toman de la base de datos, nunca del cliente.
 * @param {{ customer: any, items: { slug: string, quantity: number }[], notes?: string }} input
 */
/** @param {any} [accountCustomer] Cliente con sesión iniciada: el pedido queda en su cuenta. */
export const createOrder = async ({ customer, items, notes }, accountCustomer = null) => {
  // Agrupa productos repetidos.
  const qtyBySlug = new Map();
  for (const it of items) qtyBySlug.set(it.slug, (qtyBySlug.get(it.slug) ?? 0) + it.quantity);

  const products = await prisma.product.findMany({ where: { slug: { in: [...qtyBySlug.keys()] }, active: true } });
  const missing = [...qtyBySlug.keys()].filter((s) => !products.some((p) => p.slug === s));
  if (missing.length) throw badRequest(`Product not available: ${missing.join(', ')}`);

  const lineItems = products.map((p) => ({
    productId: p.id,
    productSlug: p.slug,
    productName: p.name,
    productAmount: p.amount,
    quantity: qtyBySlug.get(p.slug),
    unitPriceCents: p.priceCents,
  }));
  const totals = computeTotals(lineItems, 0);
  const status = totals.totalCents == null ? 'POR_COTIZAR' : 'PENDIENTE_PAGO';
  const phone = normalizePhone(customer.phone);

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await prisma.$transaction(async (tx) => {
        // Cliente identificado por teléfono. Si ya existe, solo se completan datos vacíos
        // (un formulario público no debe poder sobrescribir la ficha de otra persona).
        // Con sesión de cliente, el pedido se asocia a su cuenta aunque envíe a otro celular.
        const existing = accountCustomer
          ? await tx.customer.findUniqueOrThrow({ where: { id: accountCustomer.id } })
          : await tx.customer.findUnique({ where: { phone } });
        const profile = {
          fullName: customer.fullName,
          email: customer.email || null,
          documentId: customer.documentId || null,
          institution: customer.institution || null,
          city: customer.city,
          department: customer.department,
          address: customer.address,
        };
        const dbCustomer = existing
          ? await tx.customer.update({
              where: { id: existing.id },
              data: Object.fromEntries(Object.entries(profile).filter(([k, v]) => v && !existing[k])),
            })
          : await tx.customer.create({ data: { ...profile, phone } });

        const order = await tx.order.create({
          data: {
            code: generateOrderCode(),
            customerId: dbCustomer.id,
            status,
            ...totals,
            shipName: customer.fullName,
            shipPhone: phone,
            shipCity: customer.city,
            shipDepartment: customer.department,
            shipAddress: customer.address,
            customerNotes: notes || null,
            items: { create: lineItems },
            events: {
              create: [
                { status, message: `Order created. ${STATUS_MESSAGES[status]}` },
              ],
            },
          },
        });
        return findOrderByCode(order.code, tx);
      });
    } catch (err) {
      // Colisión del código aleatorio (muy improbable): se reintenta con otro.
      const collision = err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002' && String(err.meta?.target).includes('code');
      if (!collision) throw err;
    }
  }
  throw new Error('Could not generate a unique order code');
};

export const computeTotals = (items, shippingCents, paidCents = 0) => {
  const priced = items.every((i) => i.unitPriceCents != null);
  const subtotalCents = priced ? items.reduce((sum, i) => sum + i.unitPriceCents * i.quantity, 0) : null;
  return {
    subtotalCents,
    shippingCents,
    totalCents: subtotalCents == null ? null : subtotalCents + shippingCents,
    paidCents,
  };
};

/**
 * Recalcula totales y pagos, y avanza el estado automáticamente:
 * POR_COTIZAR → PENDIENTE_PAGO al tener todos los precios; → PAGADO al cubrir el total.
 */
export const recalcOrder = async (tx, orderId, authorId = null) => {
  const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true, payments: true } });
  const paid = order.payments.filter((p) => p.status === 'CONFIRMADO').reduce((s, p) => s + p.amountCents, 0);
  const totals = computeTotals(order.items, order.shippingCents, paid);

  let status = order.status;
  if (status === 'POR_COTIZAR' && totals.totalCents != null) status = 'PENDIENTE_PAGO';
  if (status === 'PENDIENTE_PAGO' && totals.totalCents == null) status = 'POR_COTIZAR';
  if (status === 'PENDIENTE_PAGO' && totals.totalCents != null && totals.totalCents > 0 && paid >= totals.totalCents) status = 'PAGADO';

  await tx.order.update({ where: { id: orderId }, data: { ...totals, status } });
  if (status !== order.status) {
    await tx.orderEvent.create({ data: { orderId, status, message: STATUS_MESSAGES[status], authorId } });
  }
};

export const changeStatus = async (tx, order, next, { message, isPublic = true, authorId }) => {
  if (order.status === next) throw badRequest('The order is already in that status');
  if (!STATUS_FLOW[order.status].includes(next)) {
    throw badRequest(`Cannot change from "${statusLabels[order.status]}" to "${statusLabels[next]}"`);
  }
  if (next === 'PENDIENTE_PAGO' && order.totalCents == null) throw badRequest('Set a price for every product before requesting payment');
  await tx.order.update({ where: { id: order.id }, data: { status: next } });
  await tx.orderEvent.create({
    data: { orderId: order.id, status: next, message: message?.trim() || STATUS_MESSAGES[next], isPublic, authorId },
  });
};

/** Vista pública (consulta por código): sin notas internas ni datos de pagos sensibles. */
export const publicOrderView = (order) => ({
  code: order.code,
  status: order.status,
  statusLabel: statusLabels[order.status],
  createdAt: order.createdAt,
  updatedAt: order.updatedAt,
  customerFirstName: order.shipName.split(/\s+/)[0],
  shipping: { city: order.shipCity, department: order.shipDepartment, carrier: order.carrier, trackingNumber: order.trackingNumber },
  items: order.items.map((i) => ({
    slug: i.productSlug,
    name: i.productName,
    amount: i.productAmount,
    quantity: i.quantity,
    unitPriceCents: i.unitPriceCents,
  })),
  subtotalCents: order.subtotalCents,
  shippingCents: order.shippingCents,
  totalCents: order.totalCents,
  paidCents: order.paidCents,
  balanceCents: order.totalCents == null ? null : Math.max(order.totalCents - order.paidCents, 0),
  timeline: order.events
    .filter((e) => e.isPublic)
    .map((e) => ({ status: e.status, statusLabel: e.status ? statusLabels[e.status] : null, message: e.message, at: e.createdAt })),
  whatsappUrl: whatsappUrl(order),
});
