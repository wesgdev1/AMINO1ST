// Datos iniciales: administrador, catálogo y COA reales de los lotes 001.
// Corre en cada arranque y nunca borra ni sobrescribe: crea el admin si no existe y el catálogo solo si la tabla está vacía.
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Imágenes ya subidas a Cloudinary (npm run images:upload).
// Precios en centavos de USD = USD de referencia × 1,20, redondeado al dólar (ver scripts/set-prices.js).
const folder = process.env.CLOUDINARY_FOLDER ?? 'aminoone';
const cld = (slug) =>
  process.env.CLOUDINARY_CLOUD_NAME
    ? `https://res.cloudinary.com/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload/c_limit,f_auto,q_auto,w_800/${folder}/products/${slug}`
    : null;

const STORAGE = 'Between 2 and 8 °C, protected from light and moisture';
const ACS = 'ACS Peptide Testing Labs';
const lcms = (analyte, purity, appearance) => [
  { assay: 'Identity (mass)', method: 'LC-MS', result: `Confirmed: ${analyte}` },
  { assay: 'Chromatographic purity', method: 'HPLC-UV', result: purity },
  { assay: 'Appearance', method: 'Visual', result: appearance },
];
const coa = (lot, accession, issuedAt, purity, appearance, analyte, file, version, language) => ({
  lot,
  lab: ACS,
  accession,
  method: 'LC-MS-UV',
  panel: 'Mass identity + purity',
  purity,
  language,
  receivedAt: new Date('2026-11-17T00:00:00Z'),
  issuedAt: new Date(`${issuedAt}T00:00:00Z`),
  results: lcms(analyte, purity, appearance),
  filePublicId: `${folder}/coa/${file}`,
  fileVersion: version,
  pages: 2,
});

const products = [
  {
    slug: 'tesamorelin', name: 'Tesamorelin', amount: '10 mg', form: 'Sterile lyophilized peptide', accent: '#1f6fe5',
    sortOrder: 1, priceCents: 9500, lot: '001', sku: 'A1-TSM-10',
    description: 'Synthetic analog of growth hormone-releasing hormone (GHRH), supplied as a lyophilized powder for in vitro receptor research.',
    casNumber: '218949-48-5', formula: 'C221H366N72O67S', molecularWeight: '5,135.9 g/mol', storage: STORAGE,
    coa: coa('001', 'AAIB784', '2026-11-19', '99.34%', 'White powder', 'Tesamorelin', 'tesamorelin-lote-001-AAIB784', 1797284552, 'EN'),
  },
  {
    slug: 'retatrutide', name: 'Retatrutide', amount: '10 mg', form: 'Sterile lyophilized peptide', accent: '#f26b1d',
    sortOrder: 2, priceCents: 14300, lot: '001', sku: 'A1-RTT-10',
    description: 'Synthetic peptide studied as a triple agonist of the GIP, GLP-1 and glucagon receptors, supplied as a lyophilized powder for laboratory receptor research.',
    casNumber: '2381089-83-2', formula: 'C221H342N46O68', molecularWeight: '4,731.3 g/mol', storage: STORAGE,
    coa: coa('001', 'AAIB785', '2026-11-19', '> 99.95%', 'White powder', 'Retatrutide', 'retatrutide-lote-001-AAIB785', 1797284546, 'ES'),
  },
  {
    slug: 'ghk-cu', name: 'GHK-Cu', amount: '50 mg', form: 'Sterile lyophilized peptide', accent: '#22a845',
    sortOrder: 3, priceCents: 5900, lot: '001', sku: 'A1-GHK-50',
    description: 'Copper complex of the tripeptide glycyl-L-histidyl-L-lysine, supplied as a lyophilized powder for cell culture and biochemical assays.',
    casNumber: '89030-95-5', formula: 'C14H22CuN6O4', molecularWeight: '401.9 g/mol', storage: STORAGE,
    coa: coa('001', 'AAIB786', '2026-11-20', '> 99.95%', 'Purple powder', 'GHK-Cu', 'ghk-cu-lote-001-AAIB786', 1797284540, 'EN'),
  },
  {
    slug: 'nad', name: 'NAD+', amount: '500 mg', form: 'Lyophilized compound', accent: '#7b2fd0',
    sortOrder: 4, priceCents: 10700, lot: null, sku: 'A1-NAD-500',
    description: 'Nicotinamide adenine dinucleotide, a redox coenzyme supplied as a lyophilized powder for in vitro enzymatic and metabolic assays.',
    casNumber: '53-84-9', formula: 'C21H27N7O14P2', molecularWeight: '663.4 g/mol', storage: STORAGE,
    coa: null,
  },
];


async function main() {
  const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME = 'Administrator' } = process.env;
  if (ADMIN_EMAIL && ADMIN_PASSWORD) {
    const email = ADMIN_EMAIL.trim().toLowerCase();
    const exists = await prisma.user.findUnique({ where: { email } });
    if (!exists) {
      await prisma.user.create({
        data: { email, name: ADMIN_NAME, role: 'ADMIN', passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 12) },
      });
      console.log(`✔ Administrador creado: ${email}`);
    } else console.log(`• Administrador ya existe: ${email}`);
  }

  // Catálogo inicial: SOLO en la primera instalación (tabla vacía). Después el catálogo es del CRM:
  // productos borrados o campos vaciados allí no reaparecen en los siguientes arranques.
  if ((await prisma.product.count()) > 0) {
    console.log('• Catálogo ya existe: no se modifica');
    return;
  }
  for (const { coa: coaData, ...p } of products) {
    const product = await prisma.product.create({
      data: { ...p, imageUrl: cld(p.slug), imagePublicId: `${folder}/products/${p.slug}` },
    });
    if (coaData) await prisma.coa.create({ data: { ...coaData, productId: product.id } });
  }
  console.log(`✔ Catálogo inicial creado: ${products.length} productos`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
