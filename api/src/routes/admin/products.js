import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../db.js';
import { badRequest, notFound } from '../../lib/errors.js';
import { deleteImage, optimizedUrl, uploadImage } from '../../lib/cloudinary.js';
import { requireRole } from '../../middleware/auth.js';
import { imageUpload } from '../../middleware/upload.js';
import { validate } from '../../middleware/validate.js';

export const adminProductsRouter = Router();

adminProductsRouter.get('/', async (_req, res) => {
  const products = await prisma.product.findMany({ orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] });
  res.json({ products });
});

const productSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Solo minúsculas, números y guiones'),
  name: z.string().trim().min(2).max(80),
  amount: z.string().trim().min(1).max(30),
  form: z.string().trim().min(2).max(80),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Color HEX, ej. #345fe0').optional(),
  priceCop: z.number().int().min(0).max(100_000_000).nullable().optional(),
  lot: z.string().trim().max(60).nullable().optional(),
  stock: z.number().int().min(0).max(1_000_000).nullable().optional(),
  active: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

adminProductsRouter.post('/', requireRole('ADMIN'), validate({ body: productSchema }), async (req, res) => {
  const product = await prisma.product.create({ data: req.body });
  res.status(201).json({ product });
});

adminProductsRouter.patch('/:id', requireRole('ADMIN'), validate({ body: productSchema.partial() }), async (req, res) => {
  const product = await prisma.product.update({ where: { id: req.params.id }, data: req.body });
  res.json({ product });
});

/** Sube / reemplaza la imagen del producto en Cloudinary (campo multipart "image"). */
adminProductsRouter.post('/:id/image', requireRole('ADMIN'), imageUpload.single('image'), async (req, res) => {
  if (!req.file) throw badRequest('Adjunta una imagen en el campo "image"');
  const product = await prisma.product.findUnique({ where: { id: req.params.id } });
  if (!product) throw notFound('Producto');

  const result = await uploadImage(req.file.buffer, { subfolder: 'products', publicId: product.slug, overwrite: true });
  if (product.imagePublicId && product.imagePublicId !== result.public_id) await deleteImage(product.imagePublicId);

  const updated = await prisma.product.update({
    where: { id: product.id },
    data: { imagePublicId: result.public_id, imageUrl: optimizedUrl(result.public_id, result.version) },
  });
  res.json({ product: updated });
});
