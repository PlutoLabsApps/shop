import { and, eq } from 'drizzle-orm'
import type { CatalogResponse, DeliveryMethod, Locale, Money } from '../../shared/types/api'
import { getDatabase, type DbExecutor } from '../database/client'
import { productTranslations, products, variantTranslations, variants } from '../database/schema'
import { getPricingConfig } from '../utils/config'

const DELIVERY_LABELS: Record<Locale, Record<DeliveryMethod, string>> = {
  cs: { packeta_box: 'Z-Box', packeta_branch: 'Výdejní místo', packeta_address: 'Doručení na adresu' },
  en: { packeta_box: 'Z-Box', packeta_branch: 'Pickup branch', packeta_address: 'Home delivery' },
}

function money(amountMinor: number): Money {
  return { amountMinor, currency: 'CZK' }
}

export function getCatalog(locale: Locale, database: DbExecutor = getDatabase()): CatalogResponse {
  const productRows = database.select({
    product: products,
    translation: productTranslations,
  }).from(products)
    .innerJoin(productTranslations, and(
      eq(productTranslations.productId, products.id),
      eq(productTranslations.locale, locale),
    ))
    .where(eq(products.active, true))
    .all()
  const variantRows = database.select({
    variant: variants,
    translation: variantTranslations,
    productId: products.id,
  }).from(variants)
    .innerJoin(products, eq(variants.productId, products.id))
    .innerJoin(variantTranslations, and(
      eq(variantTranslations.variantId, variants.id),
      eq(variantTranslations.locale, locale),
    ))
    .where(eq(products.active, true))
    .orderBy(variants.sortOrder)
    .all()
  const config = getPricingConfig()
  const deliveryMethods: CatalogResponse['deliveryMethods'] = (['packeta_box', 'packeta_branch', 'packeta_address'] as const).map((method) => ({
    id: method,
    label: DELIVERY_LABELS[locale][method],
    countries: config.countries,
    priceByCountry: Object.fromEntries(config.countries.map((country) => [country, money(config.shippingRates[method][country]!)])),
  }))

  return {
    products: productRows.map(({ product, translation }) => ({
      id: product.id,
      slug: 'alcantara-macbook-sticker',
      name: translation.name,
      description: translation.description,
      variants: variantRows.filter((row) => row.productId === product.id).map(({ variant, translation: variantTranslation }) => ({
        id: variant.id,
        modelId: variant.modelId,
        modelLabel: variantTranslation.modelLabel,
        colourId: variant.colourId,
        colourLabel: variantTranslation.colourLabel,
        swatch: variant.swatch,
        available: variant.available,
        maxQuantity: variant.maxQuantity,
        unitList: money(variant.listPriceMinor),
        unitCurrent: money(variant.currentPriceMinor),
        weightGrams: variant.weightGrams,
      })),
    })),
    deliveryMethods,
    limits: { maxQuantityPerVariant: 10, maxTotalItems: 20 },
  }
}
