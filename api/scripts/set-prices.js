// Fija precios en USD a partir del precio de referencia en USD.
// precio = USD de referencia × (1 + margen), redondeado al dólar. Se guarda en centavos.
// Uso: npm run prices:set -- 0.20
import { prisma } from '../src/db.js';

const USD = { tesamorelin: 79, retatrutide: 119, 'ghk-cu': 49, nad: 89 };
const margin = Number(process.argv[2] ?? 0.2);
if (!Number.isFinite(margin) || margin < 0 || margin > 5) {
  console.error('Uso: npm run prices:set -- [margen]   ej. npm run prices:set -- 0.20');
  process.exit(1);
}

for (const [slug, usd] of Object.entries(USD)) {
  const priceCents = Math.round(usd * (1 + margin)) * 100;
  await prisma.product.update({ where: { slug }, data: { priceCents } });
  console.log(`${slug.padEnd(12)} USD ${String(usd).padStart(4)} → USD ${(priceCents / 100).toFixed(2)}`);
}
await prisma.$disconnect();
