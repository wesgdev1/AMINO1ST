# AMINO1ST

Tienda en inglés (EE. UU., precios en USD) + CRM. Dominio: **amino1st.com**.

- `web/`: front (Astro). Desarrollo: `cd web && npm run dev` → http://localhost:4321
- `api/`: API (Express + Prisma + PostgreSQL + Cloudinary). Desarrollo: `cd api && npm run dev` → http://localhost:4000

## Despliegue en VPS (Hostinger) con Docker

Base de datos propia dentro del VPS.
`docker-compose.yml` levanta **caddy** (HTTPS automático) → **app** (front + API) → **db** (PostgreSQL, sin puerto público).

1. **DNS** (registrador de amino1st.com): registros `A` de `@` y `www` hacia la IP del VPS. Borra otros `A`/`AAAA`/`CNAME` de `@` y `www`.
2. **Servidor** (una sola vez):
   ```bash
   ssh root@IP_DEL_VPS
   ufw allow 22 && ufw allow 80 && ufw allow 443 && ufw enable
   cd /opt && git clone https://github.com/USUARIO/AMINO1ST.git && cd AMINO1ST
   cp .env.example .env
   openssl rand -hex 24   # → POSTGRES_PASSWORD (nueva, no la de AMINOONE)
   openssl rand -hex 48   # → JWT_SECRET (nuevo)
   nano .env              # completar contraseñas y claves de Cloudinary
   docker compose up -d --build
   docker compose logs -f app   # migraciones → seed → "API escuchando"
   ```
3. Abrir `https://amino1st.com` (el certificado tarda unos segundos la primera vez, cuando el DNS ya propagó).

**Actualizar:** `git pull && docker compose up -d --build`
**Respaldo:** `sh deploy/backup.sh` (diario con cron: `0 3 * * * cd /opt/AMINO1ST && sh deploy/backup.sh`)
**Restaurar:** `gunzip -c deploy/backups/ARCHIVO.sql.gz | docker compose exec -T db psql -U amino1st -d amino1st`
**Contraseña perdida del CRM:** `docker compose exec app node scripts/reset-password.js admin@amino1st.com` (pide la nueva oculta; solo cambia ese usuario, no toca nada más de la BD). Local: `npm run admin:password -- <email>` en `api/`. Cambiar `ADMIN_PASSWORD` en `.env` **no** sirve: el seed nunca sobrescribe contraseñas.

> ⚠️ `docker compose down -v` borra el volumen de la base de datos. Para detener sin perder datos: `docker compose down`.

> Si AMINOONE ya corre en el mismo VPS, solo un contenedor puede usar los puertos 80/443: antes de levantar este
> proyecto hay que mover Caddy a un proxy compartido (ver CLAUDE.md → Despliegue).
