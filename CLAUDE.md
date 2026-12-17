# CLAUDE.md

Tienda + CRM para un distribuidor colombiano de compuestos de investigación (péptidos). Marca original: **AMINOONE**.
El usuario escribe en español: responder en español.

## Si este repo es una COPIA de AMINOONE
Este proyecto se copió de AMINOONE (repo `wesgdev1/aminoone`) para otra marca y otro dominio. Antes de desplegar, cambiar:

| Qué | Dónde |
|---|---|
| Nombre, textos, WhatsApp, `officialDistributor`, cookie de verificación | `web/src/config/site.ts`, `web/src/data/content.ts`, componentes en `web/src/components/` (buscar con `git grep -i aminoone`) |
| Logo e imágenes | `web/src/components/brand/Logo.astro`, `web/src/assets/`, `web/imagenes/`, `web/viales/` |
| Catálogo, specs, COA, SKUs (`AO-…`) | `web/src/data/catalog.ts` y `api/prisma/seed.js` (deben coincidir) + `api/scripts/set-prices.js` |
| COA en PDF | `web/coa/*.pdf` → `npm run coa:upload` en `api/` |
| Prefijo del código de pedido `AO-` | `api/src/lib/format.js` (generar + normalizar) y placeholders en `web/src/pages/seguimiento.astro`, `web/src/pages/cuenta/ingresar.astro` |
| Prefijo de cookies / localStorage `ao_` | `api/src/config.js`, `api/src/middleware/auth.js`, `web/src/lib/cart.ts`, `web/src/config/site.ts` |
| Dominio por defecto | `web/astro.config.mjs`, `Dockerfile` (ARG SITE_URL), `.env.example` (DOMAIN), `web/public/robots.txt` |
| Admin inicial | `ADMIN_EMAIL` en `.env.example`, `api/.env.example`, `render.yaml` |
| Cloudinary | `CLOUDINARY_FOLDER` propio (no mezclar con `aminoone`); re-subir imágenes con `npm run images:upload` |
| Secretos | `JWT_SECRET`, `ADMIN_PASSWORD`, `POSTGRES_PASSWORD` NUEVOS; nunca reutilizar los de AMINOONE |
| Render | Borrar `render.yaml` si no se usa; si se usa, renombrar servicio y BD |

Luego de terminar los cambios, borrar esta sección o marcarla como hecha.

## Estructura
- `web/` — front Astro 7 (build estático), Tailwind v4, scripts de cliente en TS vanilla. `npm run dev` (puerto 4321), `npm run build` (incluye `astro check`).
- `api/` — Express 5 (ESM) + Prisma 6.19 (fijado en 6.x) + PostgreSQL + Cloudinary. `npm run dev` (puerto 4000). Credenciales en `api/.env` (gitignored; plantilla `api/.env.example`).
- Producción = **un solo servicio/origen**: Express sirve la API en `/api/*` y el front compilado (`web/dist`). Por eso `PUBLIC_API_URL` va vacío en producción y las cookies funcionan sin CORS.
- En desarrollo `web/.env` tiene `PUBLIC_API_URL=http://localhost:4000`; `web/src/lib/api.ts` iguala localhost/127.0.0.1 con el host de la página (si no, la cookie no viaja).

## Backend (api/)
- `src/app.js` helmet (CSP propia), CORS con credenciales, rutas: `/api/health`, `/api` (público), `/api/auth` (staff), `/api/account` (clientes), `/api/admin` (CRM). Sirve `web/dist` si existe.
- Dos sesiones JWT en cookies httpOnly separadas, distinguidas por claim `typ`: `ao_session` (staff, 12 h) y `ao_customer` (cliente, 30 d). `secure` en producción → el login exige HTTPS.
- Prisma con `omit` global de `passwordHash` (`src/db.js`); para leerlo usar `omit: { passwordHash: false }`.
- Validación con zod (`src/middleware/validate.js`), errores con `HttpError`.
- Express 5: errores async se capturan solos (no hace falta try/catch).
- Migraciones: carpetas con timestamp **UTC** (se aplican por orden de nombre). Crear con `prisma migrate dev`; producción usa `prisma migrate deploy`.
- `prisma/seed.js` es idempotente: crea admin (desde env) y productos solo si no existen; no sobrescribe precios ni contraseñas.
- Cloudinary: imágenes de productos públicas; comprobantes de pago `authenticated` + URL firmada. La cuenta bloquea entrega pública de PDF → los COA se sirven por `/api/coa/:name` (redirect a descarga firmada); vistas previas con transformación `pg_N`.

## Reglas de negocio
- El pedido se crea ANTES del pago; genera código `AO-XXXXXX` (alfabeto sin caracteres ambiguos) para seguimiento en `/seguimiento` (código + celular o email).
- Pago por WhatsApp (número en `WHATSAPP_NUMBER` y `web/src/config/site.ts`). Precios siempre desde la BD, nunca del cliente.
- Estados: POR_COTIZAR → PENDIENTE_PAGO → PAGADO → EN_PREPARACION → ENVIADO → ENTREGADO (o CANCELADO); `recalcOrder` avanza automático al cotizar/registrar pagos.
- Cuentas de cliente: para vincular pedidos de invitado a una cuenta nueva se exige uno de sus códigos de pedido (`NEEDS_ORDER_CODE`).
- Precios: USD de referencia × TRM + 20 % (`npm run prices:set -- <TRM> 0.20` en `api/`).

## Contenido (obligatorio)
- Solo uso en investigación: mantener los avisos, **sin afirmaciones terapéuticas** ni de uso humano.
- Publicar solo lo que dicen los COA reales; no afirmar ISO 17025 ni ensayos no verificados.
- `officialDistributor` en `false` hasta tener autorización escrita del fabricante.
- Puerta de edad 18+ en `/verificacion` (cookie de verificación).

## Despliegue
- **Render**: `render.yaml` (Blueprint, runtime node, plan free, BD propia). Build raíz `npm run build` (front + api + migraciones + seed), start `npm start`.
- **VPS Docker** (Hostinger KVM 1): `Dockerfile` + `docker-compose.yml` → `caddy` (HTTPS) + `app` + `db` (Postgres sin puerto público, volumen `pgdata`). Variables en `.env` raíz del servidor (plantilla `.env.example`). Migraciones y seed corren al arrancar el contenedor. Pasos en `README.md`.
  - Actualizar: `git pull && docker compose up -d --build`. Respaldo: `sh deploy/backup.sh`.
  - **Nunca** `docker compose down -v` ni `prune --volumes`: borra la BD.
  - Varios proyectos en el mismo VPS: solo un contenedor puede usar 80/443. Pendiente: mover Caddy a un proxy compartido (`/opt/proxy`, red docker `proxy`), quitar `caddy` de cada compose y agregar 2 GB de swap.

## Convenciones
- Escapar con `esc()` todo dato del servidor insertado en HTML (`web/src/lib/api.ts`).
- Clases de formulario/botones globales en `web/src/styles/global.css` (`.field`, `.btn`, `.panel`…): no reutilizar esos nombres para otra cosa.
- Para revisar el front usar `npm run dev`, no `astro preview` (sirve un `dist` viejo).
- No subir `.env`; no exponer secretos en commits ni en respuestas.
