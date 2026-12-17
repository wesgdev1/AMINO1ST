/**
 * Contenido editorial del HOME (en inglés).
 * Regla: no publicar afirmaciones terapéuticas, cifras de pureza, acreditaciones
 * ni certificaciones que no estén verificadas documentalmente.
 */

export const navLinks: { label: string; href: string; badge?: string }[] = [
  { label: 'Compounds', href: '/products' },
  { label: 'How we work', href: '/#process' },
  { label: 'Documentation', href: '/#documentation' },
  { label: 'FAQ', href: '/#faq' },
  { label: 'Contact', href: '/#contact' },
];

export const highlights = [
  { value: '4', label: 'AminoFirst compounds in the catalog', tone: 'ice' },
  { value: '2–8 °C', label: 'Storage condition stated on the packaging', tone: 'surface' },
  { value: '18+', label: 'Access restricted to verified researchers', tone: 'navy' },
  { value: 'US', label: 'Shipping within the United States', tone: 'blue' },
] as const;

export const process = [
  {
    title: 'Researcher verification',
    text: 'Catalog access requires confirming you are of legal age and that use is strictly for research.',
  },
  {
    title: 'Compound selection',
    text: 'Review each compound’s data sheet: presentation, physical form and storage conditions.',
  },
  {
    title: 'Quote request',
    text: 'Send your request with your lab or institution details and receive a formal quote.',
  },
  {
    title: 'Lot documentation',
    text: 'Every order comes with the available documentation for the corresponding lot.',
  },
  {
    title: 'Packing and shipping',
    text: 'Protective packaging following the manufacturer’s instructions to keep the product at 2–8 °C.',
  },
  {
    title: 'Technical and sales support',
    text: 'Guidance on presentations, availability and documentation whenever you need it.',
  },
];

export const faqs = [
  {
    q: 'Who can purchase from AMINO1ST?',
    a: 'Only individuals aged 18 or older who state they are qualified researchers or representatives of laboratories and institutions, for in vitro and laboratory use.',
  },
  {
    q: 'Are the products suitable for human or veterinary use?',
    a: 'No. AminoFirst products are sold exclusively for scientific research. They are not drugs, supplements or food, and must not be used in humans or animals.',
  },
  {
    q: 'Which products does AMINO1ST supply?',
    a: 'AMINO1ST supplies AminoFirst-branded research compounds within the United States.',
  },
  {
    q: 'How do I request a quote for my lab?',
    a: 'Select the compounds you need and submit your request with your lab or institution details. Our team will reply with availability and a formal quote.',
  },
  {
    q: 'How should I store the products?',
    a: 'Always follow the instructions on the packaging. The lyophilized compounds in this catalog specify storage between 2 and 8 °C.',
  },
];

/**
 * Panel "Quality & testing".
 * Es EDUCATIVO: describe qué reporta un Certificado de Análisis (COA) completo.
 * No afirma que cada lote AminoFirst tenga todos estos ensayos ni acreditaciones (ISO 17025, % de pureza):
 * cambiar `title`/`intro` solo cuando existan COAs que lo respalden.
 */
export const quality = {
  eyebrow: 'Quality & testing',
  title: ['What to check', 'in every lot.'],
  intro:
    'Before you buy, request the lot’s Certificate of Analysis (COA). These are the assays a complete peptide COA typically reports; the actual results are on each lot’s certificate.',
  badge: 'Independent lab COA published on each compound’s page',
  assays: [
    { title: 'Declared content', text: 'HPLC. Actual quantity versus the mg stated on the label.' },
    { title: 'Identity', text: 'Retention time or mass spectrometry against a reference standard.' },
    { title: 'Chromatographic purity', text: 'HPLC. Percentage of the main compound versus impurities.' },
    { title: 'Bacterial endotoxins', text: 'LAL assay (USP <85>).' },
    { title: 'Sterility', text: 'USP <71>. Absence of microbial growth.' },
    { title: 'Container closure integrity', text: 'Vial and seal tightness (USP <1207>).' },
    { title: 'Solubility', text: 'Complete dissolution in the stated diluent.' },
    { title: 'Residual solvents', text: 'USP <467>. Solvents from the synthesis process.' },
    { title: 'Residual TFA', text: 'Trifluoroacetic acid remaining from purification.' },
    { title: 'Heavy metals', text: 'ICP-MS (USP <232>/<233>). Arsenic, cadmium, lead, mercury.' },
    { title: 'Microbiology', text: 'USP <61> and <62>. Counts and specified organisms.' },
    { title: 'Water content', text: 'Karl Fischer. Residual moisture of the lyophilizate.' },
  ],
};

/** Sección "On the packaging": solo lo que se ve impreso en el empaque. */
export const labelInfo = {
  eyebrow: 'On the packaging',
  title: ['Research grade,', 'with the information in plain sight.'],
  intro:
    'Each box states the compound, quantity, physical form and storage conditions. The vial carries its own label with an identification QR code.',
  tiles: [
    { label: 'Storage', value: 'Between 2 and 8 °C' },
    { label: 'Form', value: 'Sterile lyophilized peptide' },
    { label: 'Traceability', value: 'Lot stated in the order documentation' },
    { label: 'Use', value: 'For research use only' },
  ],
};
