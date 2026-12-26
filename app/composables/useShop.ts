export interface OrderPrice {
  base: number
  current: number
  onSale: boolean
}

export interface ShopOrder {
  layoutKey: string
  layoutLabel: string
  colour: string
  colourLabel: string
  price: OrderPrice
}

const BASE_PRICE_CZK = 599

export const ALCANTARA_COLOURS: Record<string, { label: string, swatch: string }> = {
  silver: { label: 'Silver', swatch: '#abb0b5' },
  charcoal: { label: 'Charcoal', swatch: '#50534f' },
  pearl: { label: 'Pearl', swatch: '#e1d7c8' },
  sand: { label: 'Sand', swatch: '#e8d1ba' },
  burgundy: { label: 'Burgundy', swatch: '#a8425d' },
}

export function formatCzk(value: number): string {
  return new Intl.NumberFormat('cs-CZ', {
    style: 'currency',
    currency: 'CZK',
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value)
}

export function priceForColour(colour: string): OrderPrice {
  const onSale = colour !== 'sand'
  return {
    base: BASE_PRICE_CZK,
    current: onSale ? BASE_PRICE_CZK * 0.5 : BASE_PRICE_CZK,
    onSale,
  }
}

export function useShop() {
  const alcantaraColour = useState<string>('shop-alcantara-colour', () => 'silver')
  const buyBusy = useState<boolean>('shop-buy-busy', () => false)
  const order = useState<ShopOrder | null>('shop-order', () => null)

  function captureOrder(): ShopOrder {
    const stats = window.__viewer?.getStats?.() ?? {}
    const colourKey = ALCANTARA_COLOURS[stats.alcantaraColor] ? stats.alcantaraColor : alcantaraColour.value
    if (ALCANTARA_COLOURS[stats.alcantaraColor]) {
      alcantaraColour.value = stats.alcantaraColor
    }
    const layoutSelect = document.getElementById('layout-select') as HTMLSelectElement | null
    const layoutKey = stats.layout || layoutSelect?.value || 'air-13-m2'
    const layoutLabel = stats.layoutLabel
      || layoutSelect?.selectedOptions?.[0]?.textContent
      || 'MacBook Air 13″ M2'
    const nextOrder: ShopOrder = {
      layoutKey,
      layoutLabel,
      colour: colourKey,
      colourLabel: ALCANTARA_COLOURS[colourKey].label,
      price: priceForColour(colourKey),
    }
    order.value = nextOrder
    return nextOrder
  }

  async function startBuy() {
    captureOrder()
    await navigateTo('/login')
  }

  return {
    alcantaraColour,
    buyBusy,
    order,
    captureOrder,
    startBuy,
  }
}
