import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { prisma } from '../db.js';
import { HttpError } from '../lib/errors.js';

// Dos tipos de sesión con cookies distintas: personal del CRM ("staff") y clientes ("customer").
// El claim "typ" impide usar un token de cliente en el CRM y viceversa.

const baseCookie = { httpOnly: true, sameSite: 'lax', secure: config.isProd, path: '/' };

export const sessionCookieOptions = { ...baseCookie, maxAge: 12 * 60 * 60 * 1000 };
export const customerCookieOptions = { ...baseCookie, maxAge: 30 * 24 * 60 * 60 * 1000 };
export const CUSTOMER_COOKIE = 'a1_customer';

export const signSession = (user) =>
  jwt.sign({ sub: user.id, role: user.role, typ: 'staff' }, config.jwt.secret, { expiresIn: config.jwt.expiresIn });

export const signCustomerSession = (customer) =>
  jwt.sign({ sub: customer.id, typ: 'customer' }, config.jwt.secret, { expiresIn: '30d' });

const verify = (token, typ) => {
  try {
    const payload = jwt.verify(token, config.jwt.secret);
    return payload.typ === typ ? payload : null;
  } catch {
    return null;
  }
};

/** Exige sesión del CRM (cookie httpOnly o cabecera Authorization: Bearer). */
export const requireAuth = async (req, _res, next) => {
  const header = req.get('authorization');
  const token = req.cookies?.[config.jwt.cookieName] ?? (header?.startsWith('Bearer ') ? header.slice(7) : null);
  if (!token) throw new HttpError(401, 'Please sign in to continue');

  const payload = verify(token, 'staff');
  if (!payload) throw new HttpError(401, 'Your session expired, please sign in again');

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, email: true, name: true, role: true, active: true, passwordChangedAt: true },
  });
  if (!user?.active) throw new HttpError(401, 'User is inactive or does not exist');
  // Token emitido antes del último cambio de contraseña → sesión cerrada en todos los dispositivos.
  // (iat va en segundos; se resta 1 s para no invalidar el token que se emite junto al cambio.)
  const { passwordChangedAt, ...rest } = user;
  if (passwordChangedAt && payload.iat * 1000 < passwordChangedAt.getTime() - 1000) {
    throw new HttpError(401, 'Your password was changed, please sign in again');
  }
  req.user = rest;
  next();
};

export const requireRole =
  (...roles) =>
  (req, _res, next) => {
    if (!roles.includes(req.user?.role)) throw new HttpError(403, 'You do not have permission for this action');
    next();
  };

/** Carga req.customer si hay sesión de cliente válida; no falla si no la hay. */
export const optionalCustomer = async (req, _res, next) => {
  const token = req.cookies?.[CUSTOMER_COOKIE];
  const payload = token && verify(token, 'customer');
  if (payload) {
    const customer = await prisma.customer.findUnique({ where: { id: payload.sub }, omit: { passwordHash: false } });
    if (customer?.passwordHash) req.customer = customer;
  }
  next();
};

/** Exige sesión de cliente. */
export const requireCustomer = async (req, res, next) => {
  await optionalCustomer(req, res, () => {});
  if (!req.customer) throw new HttpError(401, 'Please sign in to your account');
  next();
};
