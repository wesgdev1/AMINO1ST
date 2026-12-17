import type { ImageMetadata } from 'astro';
import tesamorelinBox from '../assets/products/tesamorelin.png';
import retatrutideBox from '../assets/products/retatrutide.png';
import ghkCuBox from '../assets/products/ghk-cu.png';
import nadBox from '../assets/products/nad.png';
import tesamorelinVial from '../assets/vials/float/tesamorelin.png';
import retatrutideVial from '../assets/vials/float/retatrutide.png';
import ghkCuVial from '../assets/vials/float/ghk-cu.png';
import nadVial from '../assets/vials/float/nad.png';

/**
 * Imágenes DECORATIVAS del home (cajas y viales optimizados en build).
 * El catálogo real (precios, fichas, COA) vive en la base de datos y se edita en el CRM.
 */
export interface ShowcaseItem {
  slug: string;
  name: string;
  amount: string;
  image: ImageMetadata;
  vial: ImageMetadata;
}

export const showcase: ShowcaseItem[] = [
  { slug: 'tesamorelin', name: 'Tesamorelin', amount: '10 mg', image: tesamorelinBox, vial: tesamorelinVial },
  { slug: 'retatrutide', name: 'Retatrutide', amount: '10 mg', image: retatrutideBox, vial: retatrutideVial },
  { slug: 'ghk-cu', name: 'GHK-Cu', amount: '50 mg', image: ghkCuBox, vial: ghkCuVial },
  { slug: 'nad', name: 'NAD+', amount: '500 mg', image: nadBox, vial: nadVial },
];

export const showcaseBySlug = (slug: string) => showcase.find((p) => p.slug === slug)!;
