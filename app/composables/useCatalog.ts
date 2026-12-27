import { CATALOG_LIMITS, PREVIEW_CATALOG } from '../../shared/content/catalogSeed'
import type { CatalogResponse, Locale } from '../../shared/types/api'

let sharedGeneration = 0
let sharedInFlight: { locale: Locale, promise: Promise<void> } | null = null
let sharedFailedLocale: Locale | null = null

export function useCatalog() {
  const { locale } = useLocale()
  const { isPreview, snapshot } = usePreview()
  const catalog = useState<CatalogResponse | null>('shop-catalog', () => null)
  const pending = useState('shop-catalog-pending', () => false)
  const error = useState<string | null>('shop-catalog-error', () => null)
  const loadedLocale = useState<string | null>('shop-catalog-locale', () => null)

  function fromPreview(): CatalogResponse {
    const source = snapshot.value || PREVIEW_CATALOG
    const product = source.product
    return {
      products: [{
        id: product.id,
        slug: product.slug,
        name: product.translations[locale.value].name,
        description: product.translations[locale.value].description,
        variants: source.variants.map((variant) => ({
          id: variant.id,
          modelId: source.modelId,
          modelLabel: source.modelLabel[locale.value],
          colourId: variant.colourId,
          colourLabel: variant.labels[locale.value],
          swatch: variant.swatch,
          available: true,
          maxQuantity: CATALOG_LIMITS.maxQuantityPerVariant,
          unitList: { amountMinor: variant.listPriceMinor, currency: 'CZK' },
          unitCurrent: { amountMinor: variant.currentPriceMinor, currency: 'CZK' },
          weightGrams: 100,
        })),
      }],
      deliveryMethods: [],
      limits: { ...CATALOG_LIMITS },
    }
  }

  async function load(force = false): Promise<void> {
    const requestedLocale = locale.value
    if (!force && loadedLocale.value === requestedLocale && catalog.value) {
      error.value = null
      pending.value = false
      return
    }
    if (isPreview.value) {
      catalog.value = fromPreview()
      loadedLocale.value = requestedLocale
      error.value = null
      pending.value = false
      return
    }
    if (!import.meta.client) {
      pending.value = false
      return
    }
    if (!force && sharedInFlight?.locale === requestedLocale) {
      pending.value = true
      await sharedInFlight.promise
      if (locale.value === requestedLocale) pending.value = false
      return
    }
    if (!force && sharedFailedLocale === requestedLocale) {
      pending.value = false
      return
    }

    const generation = ++sharedGeneration
    sharedFailedLocale = null
    pending.value = true
    error.value = null
    const promise = (async () => {
      try {
        const response = await $fetch<CatalogResponse>('/api/catalog', { query: { locale: requestedLocale } })
        if (generation !== sharedGeneration) return
        catalog.value = response
        loadedLocale.value = requestedLocale
        sharedFailedLocale = null
        error.value = null
      } catch {
        if (generation === sharedGeneration) {
          sharedFailedLocale = requestedLocale
          error.value = 'catalog_unavailable'
        }
      } finally {
        if (generation === sharedGeneration) pending.value = false
      }
    })()
    sharedInFlight = { locale: requestedLocale, promise }
    try {
      await promise
    } finally {
      if (sharedInFlight?.promise === promise) sharedInFlight = null
    }
  }

  if (isPreview.value) void load()
  else if (import.meta.client) onMounted(() => void load())
  if (import.meta.client) watch(locale, () => void load())

  return { catalog, pending, error, load }
}
