import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { config } from './config.js';
import { prisma } from './db.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { publicRouter } from './routes/public.js';
import { authRouter } from './routes/auth.js';
import { accountRouter } from './routes/account.js';
import { adminRouter } from './routes/admin/index.js';

export const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        // Astro incrusta scripts pequeños (verificación de edad, JSON-LD).
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:', 'https://res.cloudinary.com'],
        fontSrc: ["'self'", 'data:'],
        connectSrc: ["'self'", ...config.corsOrigins],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        formAction: ["'self'"],
        baseUri: ["'self'"],
      },
    },
  }),
);
app.use(
  cors({
    origin: (origin, cb) => cb(null, !origin || config.corsOrigins.includes(origin)),
    credentials: true,
  }),
);
app.use(express.json({ limit: '200kb' }));
app.use(cookieParser());

app.get('/api/health', async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ ok: true, time: new Date().toISOString() });
});

app.use('/api', publicRouter);
app.use('/api/auth', authRouter);
app.use('/api/account', accountRouter);
app.use('/api/admin', adminRouter);
app.use('/api', notFoundHandler);

// --- Front (Astro compilado) ------------------------------------------------------------------
// En producción el mismo servicio sirve web/dist: front y API comparten origen, así las cookies
// de sesión funcionan sin dominio propio (p. ej. en *.onrender.com).
const staticDir = config.staticDir;
if (existsSync(staticDir)) {
  app.use(
    express.static(staticDir, {
      redirect: false,
      setHeaders: (res, file) => {
        if (file.includes(`${path.sep}_astro${path.sep}`)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      },
    }),
  );
  // Rutas "limpias" de páginas pre-renderadas (/legal → /legal/index.html).
  app.get(/.*/, (req, res, next) => {
    const file = path.join(staticDir, path.normalize(req.path).replace(/^([/\\])+/, ''), 'index.html');
    if (!file.startsWith(staticDir) || !existsSync(file)) return next();
    res.sendFile(file);
  });
  // Páginas renderadas en el servidor (catálogo y fichas de producto). Consultan este mismo API por HTTP local.
  if (existsSync(config.ssrEntry)) {
    process.env.API_INTERNAL_URL ??= `http://127.0.0.1:${config.port}`;
    const { handler } = await import(pathToFileURL(config.ssrEntry).href);
    app.use(handler);
  }
  app.use((req, res, next) => {
    if (req.method !== 'GET') return next();
    const notFound = path.join(staticDir, '404.html');
    if (existsSync(notFound)) return res.status(404).sendFile(notFound);
    res.status(404).type('text').send('Page not found');
  });
}

app.use(notFoundHandler);
app.use(errorHandler);
