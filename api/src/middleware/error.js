import multer from 'multer';
import { Prisma } from '@prisma/client';
import { HttpError } from '../lib/errors.js';

export const notFoundHandler = (req, _res, next) => next(new HttpError(404, `Ruta no encontrada: ${req.method} ${req.path}`));

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, ...(err.details ? { details: err.details } : {}) });
  }
  if (err instanceof multer.MulterError) {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? 'La imagen supera 8 MB' : 'Archivo no válido';
    return res.status(400).json({ error: msg });
  }
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON inválido' });
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') return res.status(409).json({ error: 'Ya existe un registro con ese valor único' });
    if (err.code === 'P2025') return res.status(404).json({ error: 'Registro no encontrado' });
  }
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor' });
};
