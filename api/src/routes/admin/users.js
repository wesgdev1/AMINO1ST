import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../../db.js';
import { badRequest } from '../../lib/errors.js';
import { requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { pageArgs, pageMeta, pageQuery } from '../../lib/pagination.js';

export const adminUsersRouter = Router();
adminUsersRouter.use(requireRole('ADMIN'));

const publicUser = { id: true, email: true, name: true, role: true, active: true, lastLoginAt: true, createdAt: true };

adminUsersRouter.get('/', validate({ query: z.object(pageQuery(25, 100)) }), async (req, res) => {
  const [total, users] = await prisma.$transaction([
    prisma.user.count(),
    prisma.user.findMany({ select: publicUser, orderBy: { createdAt: 'asc' }, ...pageArgs(req.query) }),
  ]);
  res.json({ users, ...pageMeta(req.query, total) });
});

const createSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  name: z.string().trim().min(2).max(80),
  password: z.string().min(10, 'At least 10 characters').max(200),
  role: z.enum(['ADMIN', 'STAFF']).default('STAFF'),
});

adminUsersRouter.post('/', validate({ body: createSchema }), async (req, res) => {
  const { password, ...data } = req.body;
  const user = await prisma.user.create({
    data: { ...data, passwordHash: await bcrypt.hash(password, 12) },
    select: publicUser,
  });
  res.status(201).json({ user });
});

const updateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  role: z.enum(['ADMIN', 'STAFF']).optional(),
  active: z.boolean().optional(),
  password: z.string().min(10, 'At least 10 characters').max(200).optional(),
});

adminUsersRouter.patch('/:id', validate({ body: updateSchema }), async (req, res) => {
  const self = req.params.id === req.user.id;
  if (self && (req.body.active === false || req.body.role === 'STAFF')) {
    throw badRequest('You cannot deactivate yourself or remove your own admin role');
  }
  // La propia contraseña se cambia en /auth/password (exige la actual).
  if (self && req.body.password) throw badRequest('Use "Change my password" to update your own password');
  const { password, ...data } = req.body;
  const user = await prisma.user.update({
    where: { id: req.params.id },
    data: {
      ...data,
      // Contraseña nueva o cuenta desactivada → se cierran sus sesiones abiertas.
      ...(password ? { passwordHash: await bcrypt.hash(password, 12) } : {}),
      ...(password || data.active === false ? { passwordChangedAt: new Date() } : {}),
    },
    select: publicUser,
  });
  res.json({ user });
});
