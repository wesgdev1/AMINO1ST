import { Router } from 'express';
import { prisma } from '../../db.js';
import { statusLabels } from '../../lib/format.js';
import { requireAuth } from '../../middleware/auth.js';
import { adminCustomersRouter } from './customers.js';
import { adminOrdersRouter } from './orders.js';
import { adminProductsRouter } from './products.js';
import { adminUsersRouter } from './users.js';

export const adminRouter = Router();
adminRouter.use(requireAuth);

adminRouter.get('/dashboard', async (_req, res) => {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [byStatus, customers, paid30, recent] = await prisma.$transaction([
    prisma.order.groupBy({ by: ['status'], _count: { _all: true }, orderBy: { status: 'asc' } }),
    prisma.customer.count(),
    prisma.payment.aggregate({ where: { status: 'CONFIRMADO', createdAt: { gte: since } }, _sum: { amountCents: true } }),
    prisma.order.findMany({ orderBy: { createdAt: 'desc' }, take: 8, select: { code: true, status: true, shipName: true, totalCents: true, createdAt: true } }),
  ]);
  const counts = Object.fromEntries(Object.keys(statusLabels).map((s) => [s, 0]));
  for (const row of byStatus) counts[row.status] = row._count._all;

  res.json({
    counts,
    statusLabels,
    customers,
    paidLast30DaysCents: paid30._sum.amountCents ?? 0,
    recentOrders: recent.map((o) => ({ ...o, statusLabel: statusLabels[o.status] })),
  });
});

adminRouter.use('/orders', adminOrdersRouter);
adminRouter.use('/customers', adminCustomersRouter);
adminRouter.use('/products', adminProductsRouter);
adminRouter.use('/users', adminUsersRouter);
