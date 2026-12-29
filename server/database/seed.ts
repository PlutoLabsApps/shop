import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  CATALOG_MODEL_IDS,
  CATALOG_PRODUCT,
  CATALOG_VARIANTS,
  DEFAULT_VARIANT_WEIGHT_GRAMS,
} from '../../shared/content/catalogSeed'
import { closeDatabase, getDatabase, transaction } from './client'
import { productTranslations, products, variantTranslations, variants } from './schema'

function stableUuid(value: string): string {
  const hash = createHash('sha256').update(value).digest('hex').slice(0, 32).split('')
  hash[12] = '5'
  hash[16] = ((Number.parseInt(hash[16], 16) & 0x3) | 0x8).toString(16)
  const hex = hash.join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

const MODEL_LABELS: Record<string, string> = {
  'air-13-m2': 'Macbook Air 13',
  'air-15-m2': 'Macbook Air 15',
  'neo-2026': 'Macbook Neo',
  'pro-14-m1-pro': 'Macbook Pro 14',
  'pro-16-m1-pro': 'Macbook Pro 16',
}

export function seedDatabase(): void {
  const configuredWeight = Number(process.env.PACKETA_DEFAULT_WEIGHT_GRAMS || DEFAULT_VARIANT_WEIGHT_GRAMS)
  if (!Number.isSafeInteger(configuredWeight) || configuredWeight <= 0) {
    throw new Error('Invalid configuration: PACKETA_DEFAULT_WEIGHT_GRAMS')
  }
  const now = Date.now()
  transaction((tx) => {
    tx.insert(products).values({
      id: CATALOG_PRODUCT.id,
      slug: CATALOG_PRODUCT.slug,
      active: true,
      createdAt: now,
      updatedAt: now,
    }).onConflictDoUpdate({
      target: products.id,
      set: { slug: CATALOG_PRODUCT.slug, active: true, updatedAt: now },
    }).run()

    for (const locale of ['cs', 'en'] as const) {
      const translation = CATALOG_PRODUCT.translations[locale]
      tx.insert(productTranslations).values({
        productId: CATALOG_PRODUCT.id,
        locale,
        ...translation,
      }).onConflictDoUpdate({
        target: [productTranslations.productId, productTranslations.locale],
        set: translation,
      }).run()
    }

    let sortOrder = 0
    for (const modelId of CATALOG_MODEL_IDS) {
      for (const colour of CATALOG_VARIANTS) {
        const id = modelId === 'air-13-m2' ? colour.id : stableUuid(`${modelId}:${colour.colourId}`)
        const available = true
        const currentPriceMinor = Math.floor(colour.currentPriceMinor / 100) * 100
        tx.insert(variants).values({
          id,
          productId: CATALOG_PRODUCT.id,
          modelId,
          colourId: colour.colourId,
          swatch: colour.swatch,
          available,
          listPriceMinor: colour.listPriceMinor,
          currentPriceMinor,
          currency: 'CZK',
          weightGrams: configuredWeight,
          maxQuantity: 10,
          sortOrder,
          createdAt: now,
          updatedAt: now,
        }).onConflictDoUpdate({
          target: variants.id,
          set: {
            available,
            listPriceMinor: colour.listPriceMinor,
            currentPriceMinor,
            weightGrams: configuredWeight,
            maxQuantity: 10,
            sortOrder,
            updatedAt: now,
          },
        }).run()

        for (const locale of ['cs', 'en'] as const) {
          const values = {
            modelLabel: MODEL_LABELS[modelId],
            colourLabel: colour.labels[locale],
          }
          tx.insert(variantTranslations).values({ variantId: id, locale, ...values }).onConflictDoUpdate({
            target: [variantTranslations.variantId, variantTranslations.locale],
            set: values,
          }).run()
        }
        sortOrder += 1
      }
    }
  })

  const count = getDatabase().$client.prepare('SELECT COUNT(*) AS count FROM variants').get() as { count: number }
  console.log(`Seeded 1 product and ${count.count} variants`)
}

const entry = process.argv[1] ? resolve(process.argv[1]) : ''
if (entry === fileURLToPath(import.meta.url)) {
  try {
    seedDatabase()
  } finally {
    closeDatabase()
  }
}
