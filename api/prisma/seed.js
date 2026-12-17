// Datos iniciales: administrador y catálogo (mismo contenido que web/src/data/catalog.ts).
// Es idempotente: no sobrescribe precios ni contraseñas ya existentes.
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Imágenes ya subidas a Cloudinary (npm run images:upload); precios = USD ref × TRM 3.507,07 + 20 %.
const cld = (slug) =>
  process.env.CLOUDINARY_CLOUD_NAME
    ? `https://res.cloudinary.com/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload/c_limit,f_auto,q_auto,w_800/${process.env.CLOUDINARY_FOLDER ?? 'aminoone'}/products/${slug}`
    : null;
const product = (slug, name, amount, form, accent, sortOrder, priceCop, lot) => ({
  slug, name, amount, form, accent, sortOrder, priceCop, lot,
  imageUrl: cld(slug),
  imagePublicId: `${process.env.CLOUDINARY_FOLDER ?? 'aminoone'}/products/${slug}`,
});

const products = [
  product('tesamorelin', 'Tesamorelin', '10 mg', 'Péptido liofilizado estéril', '#1f6fe5', 1, 332000, '001'),
  product('retatrutide', 'Retatrutide', '10 mg', 'Péptido liofilizado estéril', '#f26b1d', 2, 501000, '001'),
  product('ghk-cu', 'GHK-Cu', '50 mg', 'Péptido liofilizado estéril', '#22a845', 3, 206000, '001'),
  product('nad', 'NAD+', '500 mg', 'Compuesto liofilizado', '#7b2fd0', 4, 375000, null),
];

async function main() {
  const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME = 'Administrador' } = process.env;
  if (ADMIN_EMAIL && ADMIN_PASSWORD) {
    const email = ADMIN_EMAIL.trim().toLowerCase();
    const exists = await prisma.user.findUnique({ where: { email } });
    if (!exists) {
      await prisma.user.create({
        data: { email, name: ADMIN_NAME, role: 'ADMIN', passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 12) },
      });
      console.log(`✔ Administrador creado: ${email}`);
    } else console.log(`• Administrador ya existe: ${email}`);
  }

  for (const p of products) {
    await prisma.product.upsert({ where: { slug: p.slug }, update: {}, create: p });
  }
  console.log(`✔ ${products.length} productos verificados`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
