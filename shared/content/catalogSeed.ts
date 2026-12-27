export const CATALOG_LIMITS = { maxQuantityPerVariant: 10, maxTotalItems: 20 } as const

export const CATALOG_MODEL_IDS = [
  'air-13-m2',
  'air-15-m2',
  'neo-2026',
  'pro-14-m1-pro',
  'pro-16-m1-pro',
] as const

export const CATALOG_PRODUCT = {
  id: '0c6a8c58-1b63-45de-bf65-c8a6822b1001',
  slug: 'alcantara-macbook-sticker',
  translations: {
    cs: {
      name: 'Alcantara samolepka pro MacBook',
      description: 'Samolepicí kryt z Alcantary pro MacBook Air 13 M2.',
    },
    en: {
      name: 'Alcantara MacBook sticker',
      description: 'An Alcantara adhesive cover for MacBook Air 13 M2.',
    },
  },
} as const

export const CATALOG_VARIANTS = [
  { id: '0c6a8c58-1b63-45de-bf65-c8a6822b1101', colourId: 'silver', swatch: '#abb0b5', listPriceMinor: 59900, currentPriceMinor: 29950, labels: { cs: 'Stříbrná', en: 'Silver' } },
  { id: '0c6a8c58-1b63-45de-bf65-c8a6822b1102', colourId: 'charcoal', swatch: '#50534f', listPriceMinor: 59900, currentPriceMinor: 29950, labels: { cs: 'Antracitová', en: 'Charcoal' } },
  { id: '0c6a8c58-1b63-45de-bf65-c8a6822b1103', colourId: 'pearl', swatch: '#e1d7c8', listPriceMinor: 59900, currentPriceMinor: 29950, labels: { cs: 'Perleťová', en: 'Pearl' } },
  { id: '0c6a8c58-1b63-45de-bf65-c8a6822b1104', colourId: 'sand', swatch: '#e8d1ba', listPriceMinor: 59900, currentPriceMinor: 59900, labels: { cs: 'Písková', en: 'Sand' } },
  { id: '0c6a8c58-1b63-45de-bf65-c8a6822b1105', colourId: 'burgundy', swatch: '#a8425d', listPriceMinor: 59900, currentPriceMinor: 29950, labels: { cs: 'Vínová', en: 'Burgundy' } },
] as const

export const DEFAULT_VARIANT_WEIGHT_GRAMS = 100

export const PREVIEW_CATALOG = {
  product: CATALOG_PRODUCT,
  modelId: 'air-13-m2',
  modelLabel: { cs: 'MacBook Air 13 M2', en: 'MacBook Air 13 M2' },
  unavailableModelIds: CATALOG_MODEL_IDS.filter((id) => id !== 'air-13-m2'),
  variants: CATALOG_VARIANTS,
  limits: CATALOG_LIMITS,
} as const
