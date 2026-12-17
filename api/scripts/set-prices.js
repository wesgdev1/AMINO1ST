// Fija precios en COP a partir del precio de referencia en USD.
// precio COP = USD × TRM × (1 + margen), redondeado al millar.
// Uso: npm run prices:set -- 3507.07 0.20
import { prisma } from '../src/db.js';

const USD = { tesamorelin: 79, retatrutide: 119, 'ghk-cu': 49, nad: 89 };
const trm = Number(process.argv[2]);
const margin = Number(process.argv[3] ?? 0.2);
if (!trm) {
  console.error('Uso: npm run prices:set -- <TRM> [margen]   ej. npm run prices:set -- 3507.07 0.20');
  process.exit(1);
}

for (const [slug, usd] of Object.entries(USD)) {
  const priceCop = Math.round((usd * trm * (1 + margin)) / 1000) * 1000;
  await prisma.product.update({ where: { slug }, data: { priceCop } });
  console.log(`${slug.padEnd(12)} USD ${String(usd).padStart(4)} → COP ${priceCop.toLocaleString('es-CO')}`);
}
await prisma.$disconnect();
