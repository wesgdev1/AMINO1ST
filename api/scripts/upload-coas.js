// Sube los Certificados de Análisis (web/coa/*.pdf) a Cloudinary e imprime las URLs
// (PDF para descarga + JPG por página para vista previa). Uso: npm run coa:upload
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { v2 as cloudinary } from 'cloudinary';
import { cloudinaryEnabled, uploadImage } from '../src/lib/cloudinary.js';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../web/coa');
if (!cloudinaryEnabled) {
  console.error('Cloudinary no está configurado (revisa CLOUDINARY_* en .env)');
  process.exit(1);
}

const out = {};
for (const file of readdirSync(dir).filter((f) => f.endsWith('.pdf'))) {
  const publicId = path.basename(file, '.pdf');
  const r = await uploadImage(path.join(dir, file), { subfolder: 'coa', publicId, overwrite: true });
  const page = (n, width) =>
    cloudinary.url(r.public_id, {
      secure: true,
      version: r.version,
      urlAnalytics: false,
      transformation: [{ page: n, width, crop: 'limit', quality: 'auto', fetch_format: 'auto' }],
    });
  out[publicId] = {
    pdfUrl: r.secure_url,
    pages: r.pages,
    previews: Array.from({ length: r.pages ?? 1 }, (_, i) => page(i + 1, 1200)),
    thumb: page(1, 480),
  };
  console.error(`✔ ${file} → ${r.public_id} (${r.pages} pág.)`);
}
console.log(JSON.stringify(out, null, 2));
