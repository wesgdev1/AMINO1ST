import multer from 'multer';
import { HttpError } from '../lib/errors.js';

const IMAGES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/heic', 'image/heif']);

/** Imágenes en memoria (máx. 8 MB) para reenviarlas directo a Cloudinary. */
export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) =>
    IMAGES.has(file.mimetype) ? cb(null, true) : cb(new HttpError(400, 'Unsupported format: use JPG, PNG, WEBP or HEIC')),
});

/** PDF de certificados (máx. 20 MB) + campos de texto del formulario. */
export const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024, files: 1, fieldSize: 200 * 1024 },
  fileFilter: (_req, file, cb) =>
    file.mimetype === 'application/pdf' ? cb(null, true) : cb(new HttpError(400, 'The certificate must be a PDF file')),
});
