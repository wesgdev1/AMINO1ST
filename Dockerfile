# AMINO1ST: imagen única (front Astro compilado + API Express) para VPS con Docker.

# ---------- 1) Front (Astro → web/dist/client estático + web/dist/server SSR) ----------
FROM node:24-bookworm-slim AS web
WORKDIR /app/web
COPY web/package.json web/package-lock.json ./
RUN npm ci --include=dev
COPY web/ ./
# Dominio público (sitemap, canonical). Sin PUBLIC_API_URL → la API va en el mismo origen.
ARG SITE_URL=https://amino1st.com
ENV SITE_URL=$SITE_URL
RUN npm run build && npm prune --omit=dev

# ---------- 2) API (dependencias + cliente Prisma) ----------
FROM node:24-bookworm-slim AS api
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app/api
COPY api/package.json api/package-lock.json ./
COPY api/prisma ./prisma
# Incluye devDependencies: el CLI de prisma se usa al arrancar (migrate deploy).
RUN npm ci --include=dev && npx prisma generate
COPY api/ ./

# ---------- 3) Imagen final ----------
FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production PORT=4000
WORKDIR /app
COPY --from=api --chown=node:node /app/api ./api
COPY --from=web --chown=node:node /app/web/dist ./web/dist
# Dependencias de producción del front: el handler SSR (catálogo, fichas) las importa en runtime.
COPY --from=web --chown=node:node /app/web/node_modules ./web/node_modules
COPY --from=web --chown=node:node /app/web/package.json ./web/package.json
USER node
WORKDIR /app/api
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:4000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# La BD solo existe en tiempo de ejecución: migraciones y seed (idempotente) al arrancar.
CMD ["sh", "-c", "npx prisma migrate deploy && node prisma/seed.js && exec node src/server.js"]
