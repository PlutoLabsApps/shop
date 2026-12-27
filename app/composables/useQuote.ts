import type {
  CartItemInput,
  DeliveryInput,
  Money,
  PricedItem,
  QuoteResponse,
} from '../../shared/types/api'

function samePrices(previous: QuoteResponse | null, next: QuoteResponse): boolean {
  if (!previous) return true
  return next.items.every((item) => {
    const old = previous.items.find((candidate) => candidate.variantId === item.variantId)
    return !old || old.unitCurrent.amountMinor === item.unitCurrent.amountMinor
  })
}

export function useQuote() {
  const { locale } = useLocale()
  const { isPreview, generatedAt } = usePreview()
  const { catalog } = useCatalog()
  const quote = useState<QuoteResponse | null>('cart-quote', () => null)
  const pending = useState('cart-quote-pending', () => false)
  const error = useState<string | null>('cart-quote-error', () => null)
  const stale = useState('cart-quote-stale', () => false)
  const priceChanged = useState('cart-quote-price-changed', () => false)
  let generation = 0

  function localQuote(items: CartItemInput[]): QuoteResponse {
    const variants = catalog.value?.products.flatMap((product) => product.variants) ?? []
    const pricedItems: PricedItem[] = []
    let subtotalMinor = 0
    for (const item of items) {
      const variant = variants.find((candidate) => candidate.id === item.variantId)
      if (!variant) throw new Error('unknown_variant')
      if (!variant.available) throw new Error('variant_unavailable')
      const lineMinor = variant.unitCurrent.amountMinor * item.quantity
      pricedItems.push({
        variantId: variant.id,
        productId: catalog.value!.products[0]!.id,
        modelId: variant.modelId,
        colourId: variant.colourId,
        name: catalog.value!.products[0]!.name,
        modelLabel: variant.modelLabel,
        colourLabel: variant.colourLabel,
        swatch: variant.swatch,
        quantity: item.quantity,
        unitList: variant.unitList,
        unitCurrent: variant.unitCurrent,
        lineTotal: { amountMinor: lineMinor, currency: 'CZK' },
      })
      subtotalMinor += lineMinor
    }
    const subtotal: Money = { amountMinor: subtotalMinor, currency: 'CZK' }
    return {
      quoteId: 'preview',
      expiresAt: generatedAt.value,
      items: pricedItems,
      subtotal,
      delivery: null,
      totals: null,
      warnings: [],
    }
  }

  async function refresh(items: CartItemInput[], delivery?: DeliveryInput): Promise<void> {
    const currentGeneration = ++generation
    if (!items.length) {
      quote.value = null
      error.value = null
      stale.value = false
      priceChanged.value = false
      pending.value = false
      return
    }
    pending.value = true
    error.value = null
    try {
      let next: QuoteResponse
      if (isPreview.value) {
        next = localQuote(items)
      } else {
        if (!import.meta.client) return
        next = await $fetch<QuoteResponse>('/api/cart/quote', {
          method: 'POST',
          body: { locale: locale.value, items, ...(delivery ? { delivery } : {}) },
        })
      }
      if (currentGeneration !== generation) return
      priceChanged.value = !samePrices(quote.value, next)
      quote.value = next
      stale.value = false
    } catch (caught) {
      if (currentGeneration !== generation) return
      const data = (caught as { data?: { error?: { code?: string }, code?: string }, message?: string }).data
      error.value = data?.error?.code || data?.code || (caught instanceof Error && ['unknown_variant', 'variant_unavailable'].includes(caught.message) ? caught.message : 'network_error')
      stale.value = Boolean(quote.value)
    } finally {
      if (currentGeneration === generation) pending.value = false
    }
  }

  return { quote, pending, error, stale, priceChanged, refresh }
}
