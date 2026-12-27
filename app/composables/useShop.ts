import type { Money } from '../../shared/types/api'

interface LegacyOrder {
  layoutKey: string
  layoutLabel: string
  colour: string
  colourLabel: string
  price: { base: number, current: number, onSale: boolean }
}

const DEFAULT_VARIANT_ID = '0c6a8c58-1b63-45de-bf65-c8a6822b1101'

export function formatCzk(value: number | Money): string {
  const money: Money = typeof value === 'number'
    ? { amountMinor: Math.round(value * 100), currency: 'CZK' }
    : value
  return formatMoney(money, 'cs')
}

export function useShop() {
  const { locale, localizedPath, t } = useLocale()
  const { catalog } = useCatalog()
  const cart = useCart()
  const selectedVariantId = useState('shop-selected-variant', () => DEFAULT_VARIANT_ID)
  const selectedModelId = useState('shop-selected-model', () => 'air-13-m2')
  const alcantaraColour = useState('shop-alcantara-colour', () => 'silver')
  const buyBusy = useState('shop-buy-busy', () => false)
  const purchaseBusy = useState('shop-purchase-busy', () => false)
  const announcement = useState('shop-announcement', () => '')
  const purchaseError = useState<string | null>('shop-purchase-error', () => null)
  const order = useState<LegacyOrder | null>('shop-order', () => null)
  const variants = computed(() => catalog.value?.products.flatMap((product) => product.variants) ?? [])
  const selectedVariant = computed(() => variants.value.find((variant) => variant.id === selectedVariantId.value))

  watch(catalog, () => {
    const current = selectedVariant.value
    if (current) {
      selectedModelId.value = current.modelId
      alcantaraColour.value = current.colourId
      return
    }
    const fallback = variants.value.find((variant) => variant.modelId === selectedModelId.value && variant.available)
      || variants.value.find((variant) => variant.available)
    if (fallback) {
      selectedVariantId.value = fallback.id
      selectedModelId.value = fallback.modelId
      alcantaraColour.value = fallback.colourId
    }
  }, { immediate: true })

  function selectColour(colourId: string): boolean {
    const variant = variants.value.find((candidate) => candidate.modelId === selectedModelId.value && candidate.colourId === colourId && candidate.available)
    if (!variant) return false
    selectedVariantId.value = variant.id
    alcantaraColour.value = variant.colourId
    purchaseError.value = null
    return true
  }

  function selectModel(modelId: string): boolean {
    const variant = variants.value.find((candidate) => candidate.modelId === modelId && candidate.colourId === alcantaraColour.value && candidate.available)
      || variants.value.find((candidate) => candidate.modelId === modelId && candidate.available)
    if (!variant) return false
    selectedModelId.value = modelId
    selectedVariantId.value = variant.id
    alcantaraColour.value = variant.colourId
    purchaseError.value = null
    return true
  }

  function captureOrder(): LegacyOrder | null {
    const variant = selectedVariant.value
    if (!variant) return null
    const nextOrder: LegacyOrder = {
      layoutKey: variant.modelId,
      layoutLabel: variant.modelLabel,
      colour: variant.colourId,
      colourLabel: variant.colourLabel,
      price: {
        base: variant.unitList.amountMinor / 100,
        current: variant.unitCurrent.amountMinor / 100,
        onSale: variant.unitList.amountMinor !== variant.unitCurrent.amountMinor,
      },
    }
    order.value = nextOrder
    return nextOrder
  }

  async function addToCart(): Promise<boolean> {
    const variant = selectedVariant.value
    announcement.value = ''
    purchaseError.value = null
    if (!variant?.available) {
      purchaseError.value = 'selection_unavailable'
      return false
    }
    purchaseBusy.value = true
    const result = cart.add(variant.id)
    purchaseBusy.value = false
    if (!result.ok) {
      purchaseError.value = result.code || 'invalid_item'
      return false
    }
    captureOrder()
    announcement.value = t('addedToCart')
    return true
  }

  async function startBuy(): Promise<void> {
    if (await addToCart()) await navigateTo(localizedPath('/cart', locale.value))
  }

  return {
    alcantaraColour,
    buyBusy,
    purchaseBusy,
    announcement,
    purchaseError,
    order,
    selectedVariantId,
    selectedModelId,
    selectedVariant,
    variants,
    selectColour,
    selectModel,
    captureOrder,
    addToCart,
    startBuy,
  }
}
