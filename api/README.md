# AMINO1ST API

Express 5 + PostgreSQL (Prisma 6) + Cloudinary. Pedidos con código de seguimiento, pago coordinado por WhatsApp y CRM.

## Arranque

```bash
cp .env.example .env        # completar credenciales
npm install
npm run db:migrate          # crea/actualiza tablas
npm run db:seed             # admin inicial (ADMIN_EMAIL / ADMIN_PASSWORD) + 4 productos (precios en USD)
npm run images:upload       # sube web/src/assets/products/*.png a Cloudinary
npm run dev                 # http://localhost:4000
```

Front: `web/.env` → `PUBLIC_API_URL=http://localhost:4000`. CRM en `http://localhost:4321/admin`.

## Flujo del pedido

1. Cliente crea el pedido en `/order` (sin pagar) → recibe código `A1-XXXXXX`.
2. Si algún producto no tiene precio → `POR_COTIZAR`; si no → `PENDIENTE_PAGO`.
3. Cliente escribe por WhatsApp con el código. En el CRM se asignan precios/envío y se registra el pago (con comprobante privado en Cloudinary).
4. Al cubrir el total pasa solo a `PAGADO`; luego `EN_PREPARACION` → `ENVIADO` (guía) → `ENTREGADO`.
5. Cliente consulta en `/track` con código + celular o correo.

Montos: enteros en **centavos de USD** (`priceCents`, `totalCents`…). El CRM los muestra y edita en dólares.
Precios: `npm run prices:set -- 0.20` (USD de referencia × 1,20, redondeado al dólar).

## Cuentas de cliente

- Se puede comprar como invitado o con cuenta (correo o celular + contraseña). Con sesión, el pedido queda en la cuenta.
- Si el celular ya tiene pedidos de invitado, al registrarse se exige el código de uno de ellos para vincularlos
  (nadie puede ver el historial ajeno solo con conocer el número).
- Olvido de contraseña: el staff asigna una temporal desde la ficha del cliente y la envía por WhatsApp.
- Los hashes de contraseña se omiten por defecto en todas las consultas (`src/db.js`).

## Endpoints

| Método | Ruta | Acceso |
| --- | --- | --- |
| GET | `/api/health` | público |
| GET | `/api/products` | público |
| POST | `/api/orders` | público (rate limit) |
| POST | `/api/orders/track` `{code, contact}` | público (rate limit) |
| POST | `/api/auth/login` · `/logout` · `/password` · GET `/me` | sesión (cookie httpOnly) |
| POST | `/api/account/register` · `/login` · `/logout` · `/password` | cliente (cookie `a1_customer`, 30 días) |
| GET/PATCH | `/api/account/me` · GET `/api/account/orders[/:code]` | cliente |
| GET | `/api/admin/dashboard` | staff |
| GET/PATCH | `/api/admin/orders[/:code]` | staff |
| POST | `/api/admin/orders/:code/status` · `/events` · `/payments` (multipart `receipt`) | staff |
| POST | `/api/admin/orders/:code/payments/:id/void` · GET `.../receipt` (URL firmada 1 h) | staff |
| GET/PATCH | `/api/admin/customers[/:id]` · POST `/:id/notes` · `/:id/password` (temporal) | staff |
| GET | `/api/admin/products` | staff |
| POST/PATCH | `/api/admin/products[/:id]` · POST `/:id/image` (multipart `image`) | admin |
| GET/POST/PATCH | `/api/admin/users` | admin |
