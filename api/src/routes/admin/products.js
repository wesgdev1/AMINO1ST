import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../db.js';
import { badRequest, notFound } from '../../lib/errors.js';
import { deleteImage, optimizedUrl, signedPdfUrl, uploadImage } from '../../lib/cloudinary.js';
import { pageArgs, pageMeta, pageQuery } from '../../lib/pagination.js';
import { requireRole } from '../../middleware/auth.js';
import { imageUpload, pdfUpload } from '../../middleware/upload.js';
import { validate } from '../../middleware/validate.js';
import { coaSchema, coaView, productSchema } from '../../services/products.js';

export const adminProductsRouter = Router();
const adminOnly = requireRole('ADMIN');

// --- Listado (paginado) ---------------------------------------------------------------------------
const listSchema = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.enum(['active', 'inactive']).optional(),
  ...pageQuery(20, 100),
});

adminProductsRouter.get('/', validate({ query: listSchema }), async (req, res) => {
  const { q, status } = req.query;
  const where = {
    ...(status ? { active: status === 'active' } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { slug: { contains: q.toLowerCase() } },
            { sku: { contains: q, mode: 'insensitive' } },
            { casNumber: { contains: q, mode: 'insensitive' } },
          ],
        }
      : {}),
  };
  const [total, products] = await prisma.$transaction([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: { _count: { select: { coas: true, orderItems: true } } },
      ...pageArgs(req.query),
    }),
  ]);
  res.json({ products, ...pageMeta(req.query, total) });
});

// --- Ficha ----------------------------------------------------------------------------------------
const loadProduct = async (id) => {
  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      coas: { orderBy: [{ issuedAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }] },
      _count: { select: { orderItems: true } },
    },
  });
  if (!product) throw notFound('Product');
  // En el CRM el PDF se abre por una ruta propia (también los COA no publicados).
  const coas = product.coas.map((c) => ({
    ...coaView(c),
    pdfUrl: c.filePublicId ? `/api/admin/products/${product.id}/coas/${c.id}/pdf` : null,
  }));
  return { ...product, coas };
};

adminProductsRouter.get('/:id', async (req, res) => {
  res.json({ product: await loadProduct(req.params.id) });
});

adminProductsRouter.post('/', adminOnly, validate({ body: productSchema }), async (req, res) => {
  const { id } = await prisma.product.create({ data: req.body });
  res.status(201).json({ product: await loadProduct(id) });
});

adminProductsRouter.patch('/:id', adminOnly, validate({ body: productSchema.partial() }), async (req, res) => {
  await prisma.product.update({ where: { id: req.params.id }, data: req.body });
  res.json({ product: await loadProduct(req.params.id) });
});

/** Borrado definitivo solo si nunca se vendió; si tiene pedidos, se desactiva (active=false). */
adminProductsRouter.delete('/:id', adminOnly, async (req, res) => {
  const product = await loadProduct(req.params.id);
  if (product._count.orderItems > 0) {
    throw badRequest('This product appears in orders: deactivate it instead of deleting it');
  }
  const coas = await prisma.coa.findMany({ where: { productId: product.id } });
  await prisma.product.delete({ where: { id: product.id } });
  // PDFs subidos desde este CRM. La imagen y los COA heredados se conservan (compartidos con AMINOONE).
  await Promise.allSettled(coas.filter((c) => ownFile(c.filePublicId)).map((c) => deleteImage(c.filePublicId)));
  res.status(204).end();
});

/** Sube / reemplaza la imagen del producto en Cloudinary (campo multipart "image"). */
adminProductsRouter.post('/:id/image', adminOnly, imageUpload.single('image'), async (req, res) => {
  if (!req.file) throw badRequest('Attach an image in the "image" field');
  const product = await prisma.product.findUnique({ where: { id: req.params.id } });
  if (!product) throw notFound('Product');

  const result = await uploadImage(req.file.buffer, { subfolder: 'products', publicId: product.slug, overwrite: true });
  if (product.imagePublicId && product.imagePublicId !== result.public_id) await deleteImage(product.imagePublicId);

  await prisma.product.update({
    where: { id: product.id },
    data: { imagePublicId: result.public_id, imageUrl: optimizedUrl(result.public_id, result.version) },
  });
  res.json({ product: await loadProduct(product.id) });
});

// --- Certificados de análisis ----------------------------------------------------------------------
// multipart/form-data: "data" (JSON con los campos del COA) + "file" (PDF, opcional al editar).
const parseCoa = (req, partial = false) => {
  let raw;
  try {
    raw = JSON.parse(req.body?.data ?? '{}');
  } catch {
    throw badRequest('Invalid certificate data');
  }
  const result = (partial ? coaSchema.partial() : coaSchema).safeParse(raw);
  if (!result.success) {
    const fields = {};
    for (const issue of result.error.issues) fields[issue.path.join('.') || 'data'] ??= issue.message;
    throw badRequest('Please check the information you entered', { fields });
  }
  if (!partial) return result.data;
  // Edición parcial: solo los campos enviados (zod aplica defaults aunque falte la clave).
  return Object.fromEntries(Object.entries(result.data).filter(([k]) => k in raw));
};

/** PDF subido desde este CRM (los heredados de AMINOONE usan "-lote-" y se comparten: nunca se borran). */
const ownFile = (publicId) => Boolean(publicId && /\/coa\/[a-z0-9-]+-lot-[a-z0-9-]+$/.test(publicId));

const safeId = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'x';

const uploadCoaPdf = async (product, lot, buffer) => {
  const publicId = `${safeId(product.slug)}-lot-${safeId(lot)}-${Date.now().toString(36)}`;
  const r = await uploadImage(buffer, { subfolder: 'coa', publicId, overwrite: false });
  return { filePublicId: r.public_id, fileVersion: r.version, pages: r.pages ?? 1 };
};

adminProductsRouter.post('/:id/coas', adminOnly, pdfUpload.single('file'), async (req, res) => {
  const product = await prisma.product.findUnique({ where: { id: req.params.id } });
  if (!product) throw notFound('Product');
  const data = parseCoa(req);
  const file = req.file ? await uploadCoaPdf(product, data.lot, req.file.buffer) : {};
  await prisma.coa.create({ data: { ...data, ...file, productId: product.id } });
  res.status(201).json({ product: await loadProduct(product.id) });
});

const loadCoa = async (req) => {
  const coa = await prisma.coa.findFirst({ where: { id: req.params.coaId, productId: req.params.id }, include: { product: true } });
  if (!coa) throw notFound('Certificate');
  return coa;
};

adminProductsRouter.get('/:id/coas/:coaId/pdf', async (req, res) => {
  const coa = await loadCoa(req);
  if (!coa.filePublicId) throw notFound('Certificate file');
  res.set('Cache-Control', 'no-store').redirect(302, signedPdfUrl(coa.filePublicId));
});

adminProductsRouter.patch('/:id/coas/:coaId', adminOnly, pdfUpload.single('file'), async (req, res) => {
  const coa = await loadCoa(req);
  const data = parseCoa(req, true);
  let file = {};
  if (req.file) {
    file = await uploadCoaPdf(coa.product, data.lot ?? coa.lot, req.file.buffer);
    if (ownFile(coa.filePublicId)) await deleteImage(coa.filePublicId).catch(() => {});
  }
  await prisma.coa.update({ where: { id: coa.id }, data: { ...data, ...file } });
  res.json({ product: await loadProduct(coa.productId) });
});

adminProductsRouter.delete('/:id/coas/:coaId', adminOnly, async (req, res) => {
  const coa = await loadCoa(req);
  await prisma.coa.delete({ where: { id: coa.id } });
  if (ownFile(coa.filePublicId)) await deleteImage(coa.filePublicId).catch(() => {});
  res.json({ product: await loadProduct(coa.productId) });
});
