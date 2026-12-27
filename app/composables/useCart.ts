import type { CartItemInput } from '../../shared/types/api'

const CART_STORAGE_KEY = 'plutolabs.cart.v1'
const MAX_PER_VARIANT = 10
const MAX_TOTAL = 20
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

type CartResult = { ok: boolean, code?: string }

function validStoredCart(value: unknown): value is { version: 1, items: CartItemInput[] } {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const record = value as Record<string, unknown>
  if (record.version !== 1 || !Array.isArray(record.items) || Object.keys(record).sort().join(',') !== 'items,version') return false
  if (record.items.length > MAX_TOTAL) return false
  return record.items.every((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return false
    const candidate = item as Record<string, unknown>
    return Object.keys(candidate).sort().join(',') === 'quantity,variantId'
      && typeof candidate.variantId === 'string'
      && UUID_PATTERN.test(candidate.variantId)
      && Number.isInteger(candidate.quantity)
      && Number(candidate.quantity) >= 1
      && Number(candidate.quantity) <= MAX_PER_VARIANT
  })
}

export function useCart() {
  const items = useState<CartItemInput[]>('cart-items', () => [])
  const hydrated = useState('cart-hydrated', () => false)
  const storageNotice = useState<string | null>('cart-storage-notice', () => null)
  const itemCount = computed(() => items.value.reduce((total, item) => total + item.quantity, 0))

  function persist(): void {
    if (!hydrated.value) return
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ version: 1, items: items.value }))
    } catch {}
  }

  function resetInvalidStorage(): void {
    items.value = []
    storageNotice.value = 'invalid_storage'
    try {
      localStorage.removeItem(CART_STORAGE_KEY)
    } catch {}
  }

  if (import.meta.client) {
    onMounted(() => {
      let raw: string | null = null
      try {
        raw = localStorage.getItem(CART_STORAGE_KEY)
      } catch {}
      if (raw !== null) {
        try {
          const parsed: unknown = JSON.parse(raw)
          if (!validStoredCart(parsed)) {
            resetInvalidStorage()
          } else {
            const merged = new Map<string, number>()
            for (const item of parsed.items) merged.set(item.variantId, (merged.get(item.variantId) ?? 0) + item.quantity)
            const canonical = Array.from(merged, ([variantId, quantity]) => ({ variantId, quantity }))
            const total = canonical.reduce((sum, item) => sum + item.quantity, 0)
            if (canonical.some((item) => item.quantity > MAX_PER_VARIANT) || total > MAX_TOTAL) resetInvalidStorage()
            else items.value = canonical
          }
        } catch {
          resetInvalidStorage()
        }
      }
      hydrated.value = true
      persist()
    })
    watch(items, persist, { deep: true })
  }

  function totalExcluding(variantId?: string): number {
    return items.value.reduce((total, item) => total + (item.variantId === variantId ? 0 : item.quantity), 0)
  }

  function add(variantId: string, quantity = 1): CartResult {
    if (!UUID_PATTERN.test(variantId) || !Number.isInteger(quantity) || quantity < 1) return { ok: false, code: 'invalid_item' }
    const existing = items.value.find((item) => item.variantId === variantId)
    const nextQuantity = (existing?.quantity ?? 0) + quantity
    if (nextQuantity > MAX_PER_VARIANT) return { ok: false, code: 'quantity_limit' }
    if (totalExcluding(variantId) + nextQuantity > MAX_TOTAL) return { ok: false, code: 'total_limit' }
    if (existing) existing.quantity = nextQuantity
    else items.value.push({ variantId, quantity })
    storageNotice.value = null
    return { ok: true }
  }

  function setQuantity(variantId: string, quantity: number): CartResult {
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_PER_VARIANT) return { ok: false, code: 'quantity_limit' }
    const existing = items.value.find((item) => item.variantId === variantId)
    if (!existing) return { ok: false, code: 'unknown_variant' }
    if (totalExcluding(variantId) + quantity > MAX_TOTAL) return { ok: false, code: 'total_limit' }
    existing.quantity = quantity
    return { ok: true }
  }

  function remove(variantId: string): void {
    items.value = items.value.filter((item) => item.variantId !== variantId)
  }

  function clear(): void {
    items.value = []
  }

  function dismissStorageNotice(): void {
    storageNotice.value = null
  }

  return {
    items: items as Readonly<Ref<CartItemInput[]>>,
    itemCount,
    hydrated,
    storageNotice,
    add,
    setQuantity,
    remove,
    clear,
    dismissStorageNotice,
  }
}
