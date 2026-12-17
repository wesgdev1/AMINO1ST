// Sube las imágenes de producto del front (web/src/assets/products/<slug>.png) a Cloudinary
// y guarda la URL en la tabla Product. Uso: npm run images:upload
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { prisma } from '../src/db.js';
import { cloudinaryEnabled, optimizedUrl, uploadImage } from '../src/lib/cloudinary.js';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../web/src/assets/products');

if (!cloudinaryEnabled) {
  console.error('Cloudinary no está configurado (revisa CLOUDINARY_* en .env)');
  process.exit(1);
}

const products = await prisma.product.findMany();
for (const p of products) {
  const file = path.join(dir, `${p.slug}.png`);
  if (!existsSync(file)) {
    console.log(`• ${p.slug}: sin imagen local, se omite`);
    continue;
  }
  const r = await uploadImage(file, { subfolder: 'products', publicId: p.slug, overwrite: true });
  await prisma.product.update({
    where: { id: p.id },
    data: { imagePublicId: r.public_id, imageUrl: optimizedUrl(r.public_id, r.version) },
  });
  console.log(`✔ ${p.slug} → ${r.public_id} (${Math.round(r.bytes / 1024)} KB)`);
}
await prisma.$disconnect();
