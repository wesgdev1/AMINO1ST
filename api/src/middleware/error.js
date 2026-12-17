import multer from 'multer';
import { Prisma } from '@prisma/client';
import { HttpError } from '../lib/errors.js';

export const notFoundHandler = (req, _res, next) => next(new HttpError(404, `Route not found: ${req.method} ${req.path}`));

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, ...(err.details ? { details: err.details } : {}) });
  }
  if (err instanceof multer.MulterError) {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? 'The file is too large' : 'Invalid file';
    return res.status(400).json({ error: msg });
  }
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      // Campo duplicado (ej. slug o SKU de producto): se devuelve como error del formulario.
      const target = [].concat(err.meta?.target ?? []);
      const fields = Object.fromEntries(target.map((f) => [f, 'This value is already in use']));
      return res
        .status(409)
        .json({ error: 'A record with that unique value already exists', ...(target.length ? { details: { fields } } : {}) });
    }
    if (err.code === 'P2025') return res.status(404).json({ error: 'Record not found' });
  }
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
};
