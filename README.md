# AMINOONE

- `web/`: front (Astro). Desarrollo: `cd web && npm run dev` → http://localhost:4321
- `api/`: API (Express + Prisma + PostgreSQL + Cloudinary). Desarrollo: `cd api && npm run dev` → http://localhost:4000

## Despliegue en Render (plan gratis, sin dominio propio)

Un **solo Web Service** compila el front y lo sirve junto con la API desde la misma URL
(`https://aminoone.onrender.com`). Al compartir origen, las cookies de sesión (CRM y cuentas de cliente)
funcionan en todos los navegadores sin dominio propio.

1. Sube este repo a GitHub (los `.env` están ignorados: no se suben).
2. Render → **New → Blueprint** → elige el repo. `render.yaml` crea:
   - `aminoone` (Web Service, free): `npm run build` → compila `web/`, instala `api/`, aplica migraciones y crea el admin + productos.
   - `aminoone-db` (PostgreSQL, free).
3. Render pide los valores secretos: `ADMIN_PASSWORD`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`.
4. Al terminar: sitio en la URL del servicio, CRM en `/admin/login`.

No configurar `PUBLIC_API_URL` en Render: sin ella el front llama a la API en su mismo origen.

### Limitaciones del plan gratis
- El servicio se duerme tras 15 min sin tráfico; la primera visita tarda ~1 min en despertar.
- La PostgreSQL gratis de Render vence a los 30 días: antes, pasar a plan pago o migrar la BD
  (por ejemplo a Neon o Supabase, que tienen plan gratis sin vencimiento: solo se cambia `DATABASE_URL`).

## Despliegue en VPS (Hostinger) con Docker

Independiente de Render: mismo repo, base de datos propia dentro del VPS.
`docker-compose.yml` levanta **caddy** (HTTPS automático) → **app** (front + API) → **db** (PostgreSQL, sin puerto público).

1. **DNS** (Hostinger → Dominios → aminoone.tech → DNS): registros `A` de `@` y `www` hacia la IP del VPS. Borra otros `A`/`AAAA`/`CNAME` de `@` y `www`.
2. **Servidor** (una sola vez):
   ```bash
   ssh root@IP_DEL_VPS
   ufw allow 22 && ufw allow 80 && ufw allow 443 && ufw enable
   cd /opt && git clone https://github.com/USUARIO/AMINO-ONE.git && cd AMINO-ONE
   cp .env.example .env
   openssl rand -hex 24   # → POSTGRES_PASSWORD
   openssl rand -hex 48   # → JWT_SECRET
   nano .env              # completar contraseñas y claves de Cloudinary
   docker compose up -d --build
   docker compose logs -f app   # migraciones → seed → "API escuchando"
   ```
3. Abrir `https://aminoone.tech` (el certificado tarda unos segundos la primera vez, cuando el DNS ya propagó).

**Actualizar:** `git pull && docker compose up -d --build`
**Respaldo:** `sh deploy/backup.sh` (diario con cron: `0 3 * * * cd /opt/AMINO-ONE && sh deploy/backup.sh`)
**Restaurar:** `gunzip -c deploy/backups/ARCHIVO.sql.gz | docker compose exec -T db psql -U aminoone -d peptidoscolombia`

> ⚠️ `docker compose down -v` borra el volumen de la base de datos. Para detener sin perder datos: `docker compose down`.
