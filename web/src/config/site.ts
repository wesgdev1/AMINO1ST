export const site = {
  name: 'AMINO1ST',
  /** Marca de los productos distribuidos. */
  productBrand: 'AminoFirst',
  locale: 'en_US',
  lang: 'en-US',
  /** País de despacho (ISO 3166) para datos estructurados. */
  country: 'US',
  description:
    'AMINO1ST supplies AminoFirst research peptides in the United States, intended exclusively for in vitro and laboratory research.',
  /**
   * Mostrar "Distribuidor oficial de AminoFirst" SOLO cuando
   * exista la autorización escrita correspondiente.
   */
  officialDistributor: false,
  /** WhatsApp de ventas y pagos (indicativo + número, sin '+'). Debe coincidir con WHATSAPP_NUMBER del API. */
  whatsappNumber: '18139199759',
  /** Mismo número, formato legible. */
  whatsappDisplay: '+1 (813) 919-9759',
  /** Edad mínima para acceder al sitio. */
  minAge: 18,
  /** URL de salida para quienes no cumplan los requisitos. */
  exitUrl: 'https://www.google.com',
} as const;

/** Cookie que recuerda la verificación (no almacena la fecha de nacimiento). */
export const VERIFICATION_COOKIE = 'a1_verified';
export const VERIFICATION_DAYS = 30;
