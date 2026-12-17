import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { config } from '../config.js';
import { prisma } from '../db.js';
import { HttpError } from '../lib/errors.js';
import { requireAuth, sessionCookieOptions, signSession } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

export const authRouter = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many failed attempts, please wait 15 minutes' },
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Invalid email'),
  password: z.string().min(1, 'Enter your password').max(200),
});

// Hash ficticio para que el tiempo de respuesta no revele si el correo existe.
const DUMMY_HASH = bcrypt.hashSync('dummy-password-amino1st', 10);

authRouter.post('/login', loginLimiter, validate({ body: loginSchema }), async (req, res) => {
  const user = await prisma.user.findUnique({ where: { email: req.body.email }, omit: { passwordHash: false } });
  const ok = await bcrypt.compare(req.body.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok || !user.active) throw new HttpError(401, 'Incorrect email or password');

  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  const token = signSession(user);
  res.cookie(config.jwt.cookieName, token, sessionCookieOptions);
  res.json({ user: { id: user.id, email: user.email, name: user.name, role: user.role } });
});

authRouter.post('/logout', (_req, res) => {
  res.clearCookie(config.jwt.cookieName, { ...sessionCookieOptions, maxAge: undefined });
  res.status(204).end();
});

authRouter.get('/me', requireAuth, (req, res) => {
  const { active: _a, ...user } = req.user;
  res.json({ user });
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(10, 'At least 10 characters').max(200),
});

authRouter.post('/password', requireAuth, validate({ body: passwordSchema }), async (req, res) => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user.id }, omit: { passwordHash: false } });
  if (!(await bcrypt.compare(req.body.currentPassword, user.passwordHash))) throw new HttpError(400, 'Your current password is incorrect');
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await bcrypt.hash(req.body.newPassword, 12), passwordChangedAt: new Date() },
  });
  // Cierra las demás sesiones y mantiene abierta la actual con un token nuevo.
  res.cookie(config.jwt.cookieName, signSession(user), sessionCookieOptions);
  res.status(204).end();
});
