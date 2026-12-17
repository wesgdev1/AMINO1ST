// Configuración centralizada a partir de variables de entorno (.env).
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const required = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`Falta la variable de entorno ${name} (revisa api/.env)`);
  return value;
};

export const config = {
  port: Number(process.env.PORT ?? 4000),
  isProd: process.env.NODE_ENV === 'production',
  corsOrigins: [
    ...(process.env.CORS_ORIGINS ?? 'http://localhost:4321').split(','),
    // URL pública que Render asigna al servicio (front y API en el mismo origen).
    process.env.RENDER_EXTERNAL_URL ?? '',
  ]
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean),
  jwt: {
    secret: required('JWT_SECRET'),
    expiresIn: process.env.JWT_EXPIRES_IN ?? '12h',
    cookieName: 'a1_session',
  },
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME ?? '',
    apiKey: process.env.CLOUDINARY_API_KEY ?? '',
    apiSecret: process.env.CLOUDINARY_API_SECRET ?? '',
    // Misma carpeta que AMINOONE (comparten COA e imágenes de producto).
    folder: process.env.CLOUDINARY_FOLDER ?? 'aminoone',
  },
  whatsappNumber: (process.env.WHATSAPP_NUMBER ?? '').replace(/\D/g, ''),
  /** Front compilado (Astro, adaptador node en modo middleware): estáticos en client/, SSR en server/. */
  staticDir: path.resolve(process.env.STATIC_DIR ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '../../web/dist/client')),
  ssrEntry: path.resolve(process.env.SSR_ENTRY ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '../../web/dist/server/entry.mjs')),
};
