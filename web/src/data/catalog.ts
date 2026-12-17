import type { ImageMetadata } from 'astro';
import tesamorelinBox from '../assets/products/tesamorelin.png';
import retatrutideBox from '../assets/products/retatrutide.png';
import ghkCuBox from '../assets/products/ghk-cu.png';
import nadBox from '../assets/products/nad.png';
import tesamorelinVial from '../assets/vials/float/tesamorelin.png';
import retatrutideVial from '../assets/vials/float/retatrutide.png';
import ghkCuVial from '../assets/vials/float/ghk-cu.png';
import nadVial from '../assets/vials/float/nad.png';
import { API_URL } from '../lib/api';

/**
 * Certificado de Análisis real del lote (PDF original en web/coa/, subido a Cloudinary con
 * `npm run coa:upload` en api/). Solo se publica lo que el certificado reporta.
 */
export interface Coa {
  lab: string;
  accession: string;
  lot: string;
  receivedAt: string;
  issuedAt: string;
  method: string;
  panel: string;
  /** Filas tal como aparecen en el certificado. */
  results: { assay: string; method: string; result: string }[];
  purity: string;
  /** public_id en Cloudinary (sin carpeta) y versión de la subida. */
  file: string;
  version: number;
  pages: number;
  language: 'ES' | 'EN';
}

export interface Product {
  slug: string;
  name: string;
  amount: string;
  form: string;
  /** Color de acento de la etiqueta AminoFirst (solo decorativo). */
  accent: string;
  image: ImageMetadata;
  vial: ImageMetadata;
  /**
   * Precio en COP (referencia; el precio vigente lo entrega el API y se edita en el CRM).
   * USD de referencia × TRM 3.507,07 (14-dic-2026) + 20 %. `null` = "Precio a consultar".
   */
  priceCop: number | null;
  /** Código de lote real. `null` hasta disponer del certificado del lote. */
  lot: string | null;
  sku: string;
  /** Descripción técnica neutra: sin afirmaciones terapéuticas. */
  description: string;
  specs: { cas: string; formula: string; molecularWeight: string; storage: string };
  coa: Coa | null;
}

const ACS = 'ACS Peptide Testing Labs';
const STORAGE = 'Entre 2 y 8 °C, protegido de la luz y la humedad';

const lcmsResults = (analyte: string, purity: string, appearance: string) => [
  { assay: 'Identidad (masa)', method: 'LC-MS', result: `Confirmada: ${analyte}` },
  { assay: 'Pureza cromatográfica', method: 'HPLC-UV', result: purity },
  { assay: 'Apariencia', method: 'Visual', result: appearance },
];

export const products: Product[] = [
  {
    slug: 'tesamorelin',
    name: 'Tesamorelin',
    amount: '10 mg',
    form: 'Péptido liofilizado estéril',
    accent: '#1f6fe5',
    image: tesamorelinBox,
    vial: tesamorelinVial,
    priceCop: 332000,
    lot: '001',
    sku: 'AO-TSM-10',
    description:
      'Análogo sintético de la hormona liberadora de hormona de crecimiento (GHRH), suministrado como polvo liofilizado para investigación de receptores in vitro.',
    specs: { cas: '218949-48-5', formula: 'C221H366N72O67S', molecularWeight: '5135,9 g/mol', storage: STORAGE },
    coa: {
      lab: ACS,
      accession: 'AAIB784',
      lot: '001',
      receivedAt: '2026-11-17',
      issuedAt: '2026-11-19',
      method: 'LC-MS-UV',
      panel: 'Identidad por masa + pureza',
      results: lcmsResults('Tesamorelin', '99,34 %', 'Polvo blanco'),
      purity: '99,34 %',
      file: 'tesamorelin-lote-001-AAIB784',
      version: 1797284552,
      pages: 2,
      language: 'EN',
    },
  },
  {
    slug: 'retatrutide',
    name: 'Retatrutide',
    amount: '10 mg',
    form: 'Péptido liofilizado estéril',
    accent: '#f26b1d',
    image: retatrutideBox,
    vial: retatrutideVial,
    priceCop: 501000,
    lot: '001',
    sku: 'AO-RTT-10',
    description:
      'Péptido sintético estudiado como agonista triple de los receptores GIP, GLP-1 y glucagón, suministrado como polvo liofilizado para investigación de receptores en laboratorio.',
    specs: { cas: '2381089-83-2', formula: 'C221H342N46O68', molecularWeight: '4731,3 g/mol', storage: STORAGE },
    coa: {
      lab: ACS,
      accession: 'AAIB785',
      lot: '001',
      receivedAt: '2026-11-17',
      issuedAt: '2026-11-19',
      method: 'LC-MS-UV',
      panel: 'Identidad por masa + pureza',
      results: lcmsResults('Retatrutide', '> 99,95 %', 'Polvo blanco'),
      purity: '> 99,95 %',
      file: 'retatrutide-lote-001-AAIB785',
      version: 1797284546,
      pages: 2,
      language: 'ES',
    },
  },
  {
    slug: 'ghk-cu',
    name: 'GHK-Cu',
    amount: '50 mg',
    form: 'Péptido liofilizado estéril',
    accent: '#22a845',
    image: ghkCuBox,
    vial: ghkCuVial,
    priceCop: 206000,
    lot: '001',
    sku: 'AO-GHK-50',
    description:
      'Complejo de cobre del tripéptido glicil-L-histidil-L-lisina, suministrado como polvo liofilizado para cultivo celular y ensayos bioquímicos.',
    specs: { cas: '89030-95-5', formula: 'C14H22CuN6O4', molecularWeight: '401,9 g/mol', storage: STORAGE },
    coa: {
      lab: ACS,
      accession: 'AAIB786',
      lot: '001',
      receivedAt: '2026-11-17',
      issuedAt: '2026-11-20',
      method: 'LC-MS-UV',
      panel: 'Identidad por masa + pureza',
      results: lcmsResults('GHK-Cu', '> 99,95 %', 'Polvo morado'),
      purity: '> 99,95 %',
      file: 'ghk-cu-lote-001-AAIB786',
      version: 1797284540,
      pages: 2,
      language: 'EN',
    },
  },
  {
    slug: 'nad',
    name: 'NAD+',
    amount: '500 mg',
    form: 'Compuesto liofilizado',
    accent: '#7b2fd0',
    image: nadBox,
    vial: nadVial,
    priceCop: 375000,
    lot: null,
    sku: 'AO-NAD-500',
    description:
      'Dinucleótido de nicotinamida y adenina, coenzima redox suministrada como polvo liofilizado para ensayos enzimáticos y metabólicos in vitro.',
    specs: { cas: '53-84-9', formula: 'C21H27N7O14P2', molecularWeight: '663,4 g/mol', storage: STORAGE },
    coa: null,
  },
];

export const formatCop = (value: number) =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(value);

export const productBySlug = (slug: string) => products.find((p) => p.slug === slug)!;

// --- Certificados en Cloudinary -----------------------------------------------------------------
const CLD = 'https://res.cloudinary.com/wakb90yh/image/upload';
const COA_FOLDER = 'aminoone/coa';

/** Página del PDF renderizada como imagen (vista previa). */
export const coaPageUrl = (coa: Coa, page: number, width = 1200) =>
  `${CLD}/c_limit,f_auto,pg_${page},q_auto,w_${width}/v${coa.version}/${COA_FOLDER}/${coa.file}`;

/** PDF original vía API (URL firmada de Cloudinary). */
export const coaPdfUrl = (coa: Coa, download = false) => `${API_URL}/api/coa/${coa.file}${download ? '?descargar=1' : ''}`;

export const formatDate = (iso: string) =>
  new Intl.DateTimeFormat('es-CO', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(iso));
