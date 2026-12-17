export const site = {
  name: 'AMINOONE',
  /** Marca de los productos distribuidos. */
  productBrand: 'AminoFirst',
  locale: 'es_CO',
  lang: 'es-CO',
  description:
    'AMINOONE distribuye en Colombia péptidos AminoFirst destinados exclusivamente a investigación científica in vitro y de laboratorio.',
  /**
   * Mostrar "Distribuidor oficial de AminoFirst en Colombia" SOLO cuando
   * exista la autorización escrita correspondiente.
   */
  officialDistributor: false,
  /** WhatsApp de ventas y pagos (indicativo + número, sin '+'). Debe coincidir con WHATSAPP_NUMBER del API. */
  whatsappNumber: '573208719438',
  /** Edad mínima para acceder al sitio. */
  minAge: 18,
  /** URL de salida para quienes no cumplan los requisitos. */
  exitUrl: 'https://www.google.com',
} as const;

/** Cookie que recuerda la verificación (no almacena la fecha de nacimiento). */
export const VERIFICATION_COOKIE = 'ao_verified';
export const VERIFICATION_DAYS = 30;
