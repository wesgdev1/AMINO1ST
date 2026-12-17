/**
 * Contenido editorial del HOME.
 * Regla: no publicar afirmaciones terapéuticas, cifras de pureza, acreditaciones
 * ni certificaciones que no estén verificadas documentalmente.
 */

export const navLinks: { label: string; href: string; badge?: string }[] = [
  { label: 'Compuestos', href: '/#catalogo' },
  { label: 'Cómo trabajamos', href: '/#proceso' },
  { label: 'Documentación', href: '/#documentacion' },
  { label: 'Preguntas', href: '/#preguntas' },
  { label: 'Contacto', href: '/#contacto' },
];

export const highlights = [
  { value: '4', label: 'Compuestos AminoFirst en catálogo', tone: 'ice' },
  { value: '2–8 °C', label: 'Condición de almacenamiento indicada en el empaque', tone: 'surface' },
  { value: '18+', label: 'Acceso exclusivo para investigadores verificados', tone: 'navy' },
  { value: 'CO', label: 'Distribución dentro de Colombia', tone: 'blue' },
] as const;

export const process = [
  {
    title: 'Verificación del investigador',
    text: 'El acceso al catálogo requiere confirmar mayoría de edad y uso exclusivo en investigación.',
  },
  {
    title: 'Selección de compuestos',
    text: 'Consulta la ficha de cada compuesto: presentación, forma física y condiciones de almacenamiento.',
  },
  {
    title: 'Solicitud de cotización',
    text: 'Envía tu solicitud con los datos de tu laboratorio o institución y recibe una propuesta formal.',
  },
  {
    title: 'Documentación del lote',
    text: 'Cada pedido se acompaña de la documentación disponible del lote correspondiente.',
  },
  {
    title: 'Empaque y despacho',
    text: 'Empaque protegido según las indicaciones del fabricante para conservar el producto entre 2–8 °C.',
  },
  {
    title: 'Soporte técnico-comercial',
    text: 'Acompañamiento para resolver dudas sobre presentaciones, disponibilidad y documentación.',
  },
];

export const faqs = [
  {
    q: '¿Quién puede comprar en AMINOONE?',
    a: 'Únicamente personas de 18 años o más que declaren ser investigadores calificados o representantes de laboratorios e instituciones, para uso in vitro y de laboratorio.',
  },
  {
    q: '¿Los productos son aptos para consumo humano o veterinario?',
    a: 'No. Los productos AminoFirst se comercializan exclusivamente para investigación científica. No son medicamentos, suplementos ni alimentos, y no deben usarse en personas ni animales.',
  },
  {
    q: '¿Qué relación tiene AMINOONE con AminoFirst?',
    a: 'AMINOONE es una marca comercial independiente que distribuye en Colombia productos de la marca AminoFirst.',
  },
  {
    q: '¿Cómo solicito una cotización para mi laboratorio?',
    a: 'Selecciona los compuestos de interés y envía tu solicitud con los datos de tu laboratorio o institución. Nuestro equipo te responderá con la disponibilidad y una propuesta formal.',
  },
  {
    q: '¿Cómo debo almacenar los productos?',
    a: 'Sigue siempre las indicaciones del empaque. Los compuestos liofilizados de este catálogo indican almacenamiento entre 2 y 8 °C.',
  },
];

/**
 * Panel "Calidad y análisis".
 * Es EDUCATIVO: describe qué reporta un Certificado de Análisis (COA) completo.
 * No afirma que cada lote AminoFirst tenga todos estos ensayos ni acreditaciones (ISO 17025, % de pureza):
 * cambiar `title`/`intro` solo cuando existan COAs que lo respalden.
 */
export const quality = {
  eyebrow: 'Calidad y análisis',
  title: ['Qué revisar', 'en cada lote.'],
  intro:
    'Antes de comprar, solicita el Certificado de Análisis (COA) del lote. Estos son los ensayos que un COA completo de un péptido suele reportar; los resultados reales están en el certificado de cada lote.',
  badge: 'COA de laboratorio independiente publicado en la ficha de cada compuesto',
  assays: [
    { title: 'Contenido declarado', text: 'HPLC. Cantidad real frente a los mg indicados en la etiqueta.' },
    { title: 'Identidad', text: 'Tiempo de retención o espectrometría de masas frente a un estándar de referencia.' },
    { title: 'Pureza cromatográfica', text: 'HPLC. Porcentaje del compuesto principal frente a impurezas.' },
    { title: 'Endotoxinas bacterianas', text: 'Ensayo LAL (USP <85>).' },
    { title: 'Esterilidad', text: 'USP <71>. Ausencia de crecimiento microbiano.' },
    { title: 'Integridad del cierre', text: 'Hermeticidad del vial y del sello (USP <1207>).' },
    { title: 'Solubilidad', text: 'Disolución completa en el diluyente indicado.' },
    { title: 'Solventes residuales', text: 'USP <467>. Solventes del proceso de síntesis.' },
    { title: 'TFA residual', text: 'Ácido trifluoroacético remanente de la purificación.' },
    { title: 'Metales pesados', text: 'ICP-MS (USP <232>/<233>). Arsénico, cadmio, plomo, mercurio.' },
    { title: 'Microbiología', text: 'USP <61> y <62>. Recuento y organismos específicos.' },
    { title: 'Contenido de agua', text: 'Karl Fischer. Humedad residual del liofilizado.' },
  ],
};

/** Sección "Documentación en la etiqueta": solo lo que se ve impreso en el empaque. */
export const labelInfo = {
  eyebrow: 'Información en el empaque',
  title: ['Grado investigación,', 'con la información a la vista.'],
  intro:
    'Cada caja indica el compuesto, la cantidad, la forma física y las condiciones de almacenamiento. El vial lleva su propia etiqueta con código QR de identificación.',
  tiles: [
    { label: 'Almacenamiento', value: 'Entre 2 y 8 °C' },
    { label: 'Forma', value: 'Péptido liofilizado estéril' },
    { label: 'Trazabilidad', value: 'Lote informado en la documentación del pedido' },
    { label: 'Uso', value: 'Exclusivo para investigación' },
  ],
};
