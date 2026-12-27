import { CATALOG_LIMITS, PREVIEW_CATALOG } from '../../shared/content/catalogSeed'
import type { CatalogResponse } from '../../shared/types/api'

export function useCatalog() {
  const { locale } = useLocale()
  const { isPreview, snapshot } = usePreview()
  const catalog = useState<CatalogResponse | null>('shop-catalog', () => null)
  const pending = useState('shop-catalog-pending', () => false)
  const error = useState<string | null>('shop-catalog-error', () => null)
  const loadedLocale = useState<string | null>('shop-catalog-locale', () => null)
  let requestGeneration = 0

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
    if (!force && loadedLocale.value === requestedLocale && catalog.value) return
    const generation = ++requestGeneration
    pending.value = true
    error.value = null
    if (isPreview.value) {
      catalog.value = fromPreview()
      loadedLocale.value = requestedLocale
      pending.value = false
      return
    }
    if (!import.meta.client) {
      pending.value = false
      return
    }
    try {
      const response = await $fetch<CatalogResponse>('/api/catalog', { query: { locale: requestedLocale } })
      if (generation !== requestGeneration || requestedLocale !== locale.value) return
      catalog.value = response
      loadedLocale.value = requestedLocale
    } catch {
      if (generation === requestGeneration) error.value = 'catalog_unavailable'
    } finally {
      if (generation === requestGeneration) pending.value = false
    }
  }

  if (isPreview.value) void load()
  else if (import.meta.client) onMounted(() => void load())
  if (import.meta.client) watch(locale, () => void load())

  return { catalog, pending, error, load }
}
