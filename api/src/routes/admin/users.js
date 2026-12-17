import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../../db.js';
import { badRequest } from '../../lib/errors.js';
import { requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';

export const adminUsersRouter = Router();
adminUsersRouter.use(requireRole('ADMIN'));

const publicUser = { id: true, email: true, name: true, role: true, active: true, lastLoginAt: true, createdAt: true };

adminUsersRouter.get('/', async (_req, res) => {
  res.json({ users: await prisma.user.findMany({ select: publicUser, orderBy: { createdAt: 'asc' } }) });
});

const createSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  name: z.string().trim().min(2).max(80),
  password: z.string().min(10, 'Mínimo 10 caracteres').max(200),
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
  password: z.string().min(10).max(200).optional(),
});

adminUsersRouter.patch('/:id', validate({ body: updateSchema }), async (req, res) => {
  if (req.params.id === req.user.id && (req.body.active === false || req.body.role === 'STAFF')) {
    throw badRequest('No puedes desactivarte ni quitarte el rol de administrador');
  }
  const { password, ...data } = req.body;
  const user = await prisma.user.update({
    where: { id: req.params.id },
    data: { ...data, ...(password ? { passwordHash: await bcrypt.hash(password, 12) } : {}) },
    select: publicUser,
  });
  res.json({ user });
});
