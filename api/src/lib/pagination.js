import { z } from 'zod';

/** Parámetros de paginación comunes (?page=&pageSize=). */
export const pageQuery = (defaultSize = 25, maxSize = 100) => ({
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(maxSize).default(defaultSize),
});

/** Prisma skip/take a partir de page/pageSize. */
export const pageArgs = ({ page, pageSize }) => ({ skip: (page - 1) * pageSize, take: pageSize });

/** Metadatos que acompañan toda lista paginada. */
export const pageMeta = ({ page, pageSize }, total) => ({
  total,
  page,
  pageSize,
  pages: Math.max(1, Math.ceil(total / pageSize)),
});
