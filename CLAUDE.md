# CLAUDE.md

Tienda + CRM de compuestos de investigación (péptidos) para EE. UU. Marca: **AMINO1ST** (dominio `amino1st.com`).
Copia de AMINOONE (repo `wesgdev1/aminoone`, Colombia) ya convertida: sitio 100 % en **inglés**, precios en **USD**.
El usuario escribe en español: responder en español. Textos del sitio y mensajes del API al usuario: en inglés.

## Conversión desde AMINOONE (hecha 2026-12-17)
- Marca/logo AMINO1ST, WhatsApp `+1 (813) 919-9759` (`18139199759`), prefijo de pedido `A1-`, cookies/localStorage `a1_`.
- Rutas en inglés: `/verify`, `/legal`, `/products/[slug]`, `/order`, `/track`, `/account`, `/account/login`, `/admin/{orders,order,customers,customer,products,users}`. Query params `?code=`, `?register`.
- Catálogo, specs y COA iniciales iguales a AMINOONE (SKUs `A1-…`), cargados por `prisma/seed.js`.
- Cloudinary: **misma cuenta y misma carpeta** `aminoone` (comparten COA e imágenes). Ojo: cambiar la imagen de un producto desde el CRM sobrescribe también la de AMINOONE.
- Solo VPS (sin Render: `render.yaml` borrado).
- Secretos (`JWT_SECRET`, `ADMIN_PASSWORD`, `POSTGRES_PASSWORD`) deben ser NUEVOS; nunca reutilizar los de AMINOONE.

## Estructura
- `web/` — front Astro 7, Tailwind v4, scripts de cliente en TS vanilla. `npm run dev` (puerto 4321), `npm run build` (incluye `astro check`).
  - Estático por defecto; con `@astrojs/node` (`mode: 'middleware'`) son SSR: `/products` (catálogo con `?q=&page=`), `/products/[slug]` (`prerender = false`) y el server island `FeaturedGrid` del home. Leen el API con `serverApi()` (`web/src/lib/server-api.ts`).
  - Build: `web/dist/client` (estático) + `web/dist/server/entry.mjs` (handler SSR que Express monta; define `API_INTERNAL_URL`).
  - `web/src/data/showcase.ts` = imágenes decorativas del home (no es el catálogo).
- `api/` — Express 5 (ESM) + Prisma 6.19 (fijado en 6.x) + PostgreSQL + Cloudinary. `npm run dev` (puerto 4000). Credenciales en `api/.env` (gitignored; plantilla `api/.env.example`).
- Producción = **un solo servicio/origen**: Express sirve la API en `/api/*` y el front compilado (`web/dist`). Por eso `PUBLIC_API_URL` va vacío en producción y las cookies funcionan sin CORS.
- En desarrollo `web/.env` tiene `PUBLIC_API_URL=http://localhost:4000`; `web/src/lib/api.ts` iguala localhost/127.0.0.1 con el host de la página (si no, la cookie no viaja).

## Backend (api/)
- `src/app.js` helmet (CSP propia), CORS con credenciales, rutas: `/api/health`, `/api` (público), `/api/auth` (staff), `/api/account` (clientes), `/api/admin` (CRM). Sirve `web/dist` si existe.
- Dos sesiones JWT en cookies httpOnly separadas, distinguidas por claim `typ`: `a1_session` (staff, 12 h) y `a1_customer` (cliente, 30 d). `secure` en producción → el login exige HTTPS.
- **Catálogo en la BD**: `Product` (técnicos opcionales: `sku`, `description`, `casNumber`, `formula`, `molecularWeight`, `storage`, `extraSpecs` JSON `[{label,value}]`) y `Coa` (varios por producto; la tienda muestra el publicado más reciente). Validación en `src/services/products.js`. CRM: `/admin/products` (lista) y `/admin/product?id=new|<id>` (editor, imagen, COA con PDF).
- PDF de COA subidos desde el CRM: public_id `<slug>-lot-<lot>-<ts>` (solo esos se borran en Cloudinary; los heredados `-lote-` se comparten con AMINOONE y nunca se borran).
- Paginación: `src/lib/pagination.js` (`pageQuery`/`pageArgs`/`pageMeta` → `{total,page,pageSize,pages}`); en el front `web/src/lib/pager.ts` (listas en el navegador) y `components/ui/Pagination.astro` (SSR).
- `User.passwordChangedAt`: tokens del CRM emitidos antes se rechazan (cambio/reset de contraseña o desactivar cierra sesiones en todos los dispositivos). Un admin asigna contraseña a otros en `/admin/users` ("Set password"); la propia solo con `/auth/password`.
- Prisma con `omit` global de `passwordHash` (`src/db.js`); para leerlo usar `omit: { passwordHash: false }`.
- Validación con zod (`src/middleware/validate.js`), errores con `HttpError`.
- Express 5: errores async se capturan solos (no hace falta try/catch).
- Migraciones: carpetas con timestamp **UTC** (se aplican por orden de nombre). Crear con `prisma migrate dev`; producción usa `prisma migrate deploy`.
- `prisma/seed.js` corre en cada arranque y nunca borra ni sobrescribe: crea el admin (desde env) si no existe y el catálogo inicial SOLO si la tabla `Product` está vacía (después el catálogo es del CRM).
- Cloudinary: imágenes de productos públicas; comprobantes de pago `authenticated` + URL firmada. La cuenta bloquea entrega pública de PDF → los COA se sirven por `/api/coa/:name` (redirect a descarga firmada); vistas previas con transformación `pg_N`.

## Reglas de negocio
- El pedido se crea ANTES del pago; genera código `A1-XXXXXX` (alfabeto sin caracteres ambiguos, sin `1`) para seguimiento en `/track` (código + celular o email).
- Pago por WhatsApp (número en `WHATSAPP_NUMBER` y `web/src/config/site.ts`). Precios siempre desde la BD, nunca del cliente.
- Estados (códigos internos en español, etiquetas en inglés en `statusLabels` de `api/src/lib/format.js` y `web/src/lib/api.ts`): POR_COTIZAR → PENDIENTE_PAGO → PAGADO → EN_PREPARACION → ENVIADO → ENTREGADO (o CANCELADO); `recalcOrder` avanza automático al cotizar/registrar pagos.
- Cuentas de cliente: para vincular pedidos de invitado a una cuenta nueva se exige uno de sus códigos de pedido (`NEEDS_ORDER_CODE`).
- Montos: enteros en **centavos de USD** (`priceCents`, `totalCents`…); el CRM muestra/edita dólares (`toCents`/`centsInput` en `web/src/lib/api.ts`).
- Precios: USD de referencia × 1,20 redondeado al dólar (`npm run prices:set -- 0.20` en `api/`).
- Métodos de pago: ZELLE, CASH_APP, VENMO, BANK_TRANSFER, CASH, OTHER.
- Teléfonos: solo dígitos con indicativo; 10 dígitos → se antepone `1` (EE. UU.).

## Contenido (obligatorio)
- Solo uso en investigación: mantener los avisos, **sin afirmaciones terapéuticas** ni de uso humano.
- Publicar solo lo que dicen los COA reales; no afirmar ISO 17025 ni ensayos no verificados.
- `officialDistributor` en `false` hasta tener autorización escrita del fabricante.
- Puerta de edad 18+ en `/verify` (fecha MM/DD/YYYY, cookie `a1_verified`).

## Despliegue
- **VPS Docker** (Hostinger KVM 1): `Dockerfile` + `docker-compose.yml` → `caddy` (HTTPS) + `app` + `db` (Postgres sin puerto público, volumen `pgdata`). Variables en `.env` raíz del servidor (plantilla `.env.example`). Migraciones y seed corren al arrancar el contenedor. Pasos en `README.md`.
  - Actualizar: `git pull && docker compose up -d --build`. Respaldo: `sh deploy/backup.sh`.
  - Contraseña perdida del CRM: `docker compose exec app node scripts/reset-password.js <email>` (local: `npm run admin:password -- <email>`). No hay endpoint público de recuperación (a propósito).
  - **Nunca** `docker compose down -v` ni `prune --volumes`: borra la BD.
  - Varios proyectos en el mismo VPS: solo un contenedor puede usar 80/443. Pendiente: mover Caddy a un proxy compartido (`/opt/proxy`, red docker `proxy`), quitar `caddy` de cada compose y agregar 2 GB de swap.

## Convenciones
- Escapar con `esc()` todo dato del servidor insertado en HTML (`web/src/lib/api.ts`).
- Clases de formulario/botones globales en `web/src/styles/global.css` (`.field`, `.btn`, `.panel`…): no reutilizar esos nombres para otra cosa.
- Para revisar el front usar `npm run dev`, no `astro preview` (sirve un `dist` viejo).
- No subir `.env`; no exponer secretos en commits ni en respuestas.
