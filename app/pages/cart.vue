<script setup lang="ts">
import type { CartItemInput, PricedItem } from '../../shared/types/api'

type CatalogVariant = NonNullable<ReturnType<typeof useCatalog>['catalog']['value']>['products'][number]['variants'][number]

const { locale, localizedPath, t } = useLocale()
const cart = useCart()
const { catalog } = useCatalog()
const { isPreview, generatedAt } = usePreview()
const { quote, pending, error, stale, priceChanged, refresh } = useQuote()
const actionError = ref<string | null>(null)
const actionVariantId = ref<string | null>(null)

const catalogVariants = computed(() => catalog.value?.products.flatMap((product) => product.variants) ?? [])
const displayItems = computed(() => cart.items.value.map((item) => ({
  item,
  priced: quote.value?.items.find((candidate) => candidate.variantId === item.variantId),
  variant: catalogVariants.value.find((candidate) => candidate.id === item.variantId),
})))
const hasUnavailableItems = computed(() => displayItems.value.some(({ priced, variant }) => !priced || variant?.available === false))
const errorMessage = computed(() => {
  const code = actionError.value || error.value
  if (!code) return ''
  if (code === 'unknown_variant') return t('errorUnknownVariant')
  if (code === 'variant_unavailable') return t('errorVariantUnavailable')
  if (code === 'quantity_limit' || code === 'total_limit') return t('errorQuantityLimit')
  if (code === 'validation_failed' || code === 'invalid_item') return t('errorValidation')
  return t('errorNetwork')
})
const summaryErrors = computed(() => errorMessage.value ? [{
  message: errorMessage.value,
  ...(actionError.value && actionVariantId.value ? { fieldId: `quantity-${actionVariantId.value}` } : {}),
}] : [])
const quantityDrafts = ref<Record<string, number>>({})
const hasLimitViolation = computed(() => {
  const quantities = displayItems.value.map(({ item }) => quantityDrafts.value[item.variantId] ?? item.quantity)
  return quantities.some((quantity) => !Number.isInteger(quantity) || quantity < 1 || quantity > 10) || quantities.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0) > 20
})
const checkoutDisabled = computed(() => hasLimitViolation.value || isPreview.value || pending.value || hasUnavailableItems.value || Boolean(error.value) || !quote.value)

watch(() => JSON.stringify(cart.items.value), (serialized) => {
  void refresh(JSON.parse(serialized) as CartItemInput[])
}, { immediate: true })
watch(locale, () => void refresh(cart.items.value))
watch(catalog, () => {
  if (isPreview.value && cart.items.value.length) void refresh(cart.items.value)
})

function displayedQuantity(variantId: string): number {
  return quantityDrafts.value[variantId] ?? cart.items.value.find((item) => item.variantId === variantId)?.quantity ?? 1
}

function setQuantity(variantId: string, quantity: number): void {
  const item = cart.items.value.find((candidate) => candidate.variantId === variantId)
  if (!item) return
  const othersTotal = cart.items.value.reduce((sum, candidate) => sum + (candidate.variantId === variantId ? 0 : (quantityDrafts.value[candidate.variantId] ?? candidate.quantity)), 0)
  if (Number.isInteger(quantity) && quantity >= 1 && quantity <= 10 && quantity + othersTotal <= 20) {
    const nextDrafts = { ...quantityDrafts.value }
    delete nextDrafts[variantId]
    quantityDrafts.value = nextDrafts
    const result = cart.setQuantity(variantId, quantity)
    actionError.value = result.ok ? null : result.code || 'invalid_item'
    actionVariantId.value = result.ok ? null : variantId
    return
  }
  quantityDrafts.value = { ...quantityDrafts.value, [variantId]: Number.isFinite(quantity) ? quantity : 0 }
  actionError.value = null
  actionVariantId.value = null
}

const removingRows = new WeakSet<HTMLElement>()

interface DustParticle {
  x: number
  y: number
  size: number
  color: string
  threshold: number
  vx: number
  vy: number
  phase: number
  life: number
}

async function sampleRowPixels(row: HTMLElement): Promise<DustParticle[]> {
  const rect = row.getBoundingClientRect()
  const particles: DustParticle[] = []
  try {
    const cssText = Array.from(document.styleSheets).map((sheet) => {
      try {
        return Array.from(sheet.cssRules).map((rule) => rule.cssText).join('')
      } catch {
        return ''
      }
    }).join('')
    const width = Math.max(1, Math.round(rect.width))
    const height = Math.max(1, Math.round(rect.height))
    const markup = row.outerHTML.replace('<li ', '<li style="margin:0;" ')
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="background:transparent"><style>${cssText}</style><ul class="cart-list" style="margin:0;padding:0">${markup}</ul></div></foreignObject></svg>`
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error('snapshot_failed'))
      img.src = url
    })
    URL.revokeObjectURL(url)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('no_2d_context')
    ctx.drawImage(image, 0, 0, width, height)
    const data = ctx.getImageData(0, 0, width, height).data
    const step = 2
    for (let py = 0; py < height; py += step) {
      for (let px = 0; px < width; px += step) {
        const i = (py * width + px) * 4
        if (data[i + 3] < 70) continue
        if (Math.random() < 0.32) continue
        particles.push({
          x: rect.left + px + Math.random() * 2,
          y: rect.top + py + Math.random() * 2,
          size: 1.4 + Math.random() * 2.1,
          color: `rgb(${data[i]}, ${data[i + 1]}, ${data[i + 2]})`,
          threshold: (px / width) * 0.62 + Math.random() * 0.38,
          vx: 0,
          vy: 0,
          phase: Math.random() * Math.PI * 2,
          life: 0.7 + Math.random() * 0.55,
        })
      }
    }
  } catch {}
  if (!particles.length) {
    const swatch = row.querySelector('.cart-item-swatch')
    const base = swatch ? getComputedStyle(swatch).backgroundColor : 'oklch(65% .01 80)'
    for (let i = 0; i < 900; i += 1) {
      particles.push({
        x: rect.left + Math.random() * rect.width,
        y: rect.top + Math.random() * rect.height,
        size: 1.5 + Math.random() * 2,
        color: i % 3 === 0 ? base : i % 3 === 1 ? '#2d2d2a' : '#a8a69f',
        threshold: Math.random() * 0.38,
        vx: 0,
        vy: 0,
        phase: Math.random() * Math.PI * 2,
        life: 0.8 + Math.random() * 0.5,
      })
    }
  }
  return particles
}

async function remove(variantId: string, event: MouseEvent): Promise<void> {
  actionError.value = null
  actionVariantId.value = null
  const row = event.currentTarget instanceof HTMLElement ? event.currentTarget.closest<HTMLElement>('li.cart-item') : null
  if (!row || import.meta.server || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    cart.remove(variantId)
    return
  }
  if (removingRows.has(row)) return
  removingRows.add(row)

  const particles = await sampleRowPixels(row)
  if (!row.isConnected) {
    cart.remove(variantId)
    return
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const canvas = document.createElement('canvas')
  canvas.className = 'cart-disintegrate-canvas'
  canvas.width = Math.round(window.innerWidth * dpr)
  canvas.height = Math.round(window.innerHeight * dpr)
  canvas.style.width = `${window.innerWidth}px`
  canvas.style.height = `${window.innerHeight}px`
  const ctx = canvas.getContext('2d')!
  ctx.scale(dpr, dpr)
  document.body.appendChild(canvas)

  const rowHeight = row.offsetHeight
  row.style.overflow = 'hidden'
  row.style.willChange = 'opacity, filter, height'

  const sweepMs = 680
  let committed = false
  let startedAt = 0
  let lastTime = 0

  function commitRemove(): void {
    if (committed) return
    committed = true
    cart.remove(variantId)
  }

  function frame(now: number): void {
    if (!startedAt) {
      startedAt = now
      lastTime = now
    }
    const elapsed = now - startedAt
    const dt = Math.min(0.04, Math.max(0.001, (now - lastTime) / 1000))
    lastTime = now

    const progress = Math.min(1, elapsed / sweepMs)
    const eased = progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2
    const edge = eased * 128 - 18
    if (row.isConnected && progress < 1) {
      const mask = `linear-gradient(90deg, transparent ${edge}%, #000 ${edge + 14}%)`
      row.style.webkitMaskImage = mask
      row.style.maskImage = mask
    }

    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
    let anyAlive = false
    for (const p of particles) {
      const activationMs = p.threshold * sweepMs
      const age = (elapsed - activationMs) / 1000
      if (age < 0) continue
      if (age > p.life) continue
      anyAlive = true
      p.vx += 190 * dt
      p.vy += (-24 + Math.cos(p.phase + age * 7) * 45) * dt
      p.vx *= Math.pow(0.45, dt)
      p.vy *= Math.pow(0.65, dt)
      const sway = Math.sin(age * 9 + p.phase) * 14 * dt
      p.x += (p.vx + sway * 8) * dt
      p.y += p.vy * dt
      const ratio = age / p.life
      const alpha = ratio < 0.55 ? 0.92 : 0.92 * (1 - (ratio - 0.55) / 0.45)
      ctx.globalAlpha = Math.max(0, alpha)
      ctx.fillStyle = p.color
      const size = p.size * (1 - ratio * 0.65)
      ctx.fillRect(p.x, p.y, size, size)
    }
    ctx.globalAlpha = 1

    if (progress >= 1 && !row.dataset.collapsing) {
      row.dataset.collapsing = '1'
      row.style.visibility = 'hidden'
      const cs = getComputedStyle(row)
      const collapse = row.animate([
        { height: `${rowHeight}px`, paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom },
        { height: '0px', paddingTop: '0px', paddingBottom: '0px' },
      ], { duration: 220, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' })
      collapse.onfinish = commitRemove
    }

    if (elapsed < 2400 && (anyAlive || progress < 1 || !committed)) {
      requestAnimationFrame(frame)
    } else {
      canvas.remove()
      commitRemove()
    }
  }
  requestAnimationFrame(frame)
  window.setTimeout(commitRemove, 1200)
}

function variantName(priced: PricedItem | undefined, variant: CatalogVariant | undefined): string {
  return priced?.colourLabel || variant?.colourLabel || t('unavailableProduct')
}

function modelName(priced: PricedItem | undefined, variant: CatalogVariant | undefined): string {
  return priced?.modelLabel || variant?.modelLabel || t('unavailable')
}
</script>

<template>
  <main id="shop-flow" class="cart-page">
    <div class="shop-page">
      <header class="page-header">
        <h1 id="page-heading" class="page-heading" data-page-heading tabindex="-1">{{ t('cartHeading') }}</h1>
      </header>

      <PreviewNotice v-if="isPreview" :generated-at="generatedAt" />
      <aside v-if="cart.storageNotice.value" class="status-warning" role="status">
        <span>{{ t('invalidStorage') }}</span>
        <button type="button" class="text-button" @click="cart.dismissStorageNotice">{{ t('dismiss') }}</button>
      </aside>
      <ErrorSummary :title="t('quoteError')" :errors="summaryErrors" />
      <p v-if="priceChanged" class="status-warning" role="status">{{ t('priceChanged') }}</p>
      <p v-if="stale" class="status-warning" role="status">{{ t('quoteStale') }}</p>

      <section v-if="cart.items.value.length" class="cart-layout" :aria-label="t('cartItems')">
        <ul class="cart-list">
          <li v-for="{ item, priced, variant } in displayItems" :key="item.variantId" class="cart-item">
            <span class="cart-item-swatch" :style="{ '--swatch': priced?.swatch || variant?.swatch }" aria-hidden="true" />
            <div class="cart-item-content">
              <div class="cart-item-heading">
                <div>
                  <h2>{{ variantName(priced, variant) }}</h2>
                  <p class="cart-item-detail">{{ modelName(priced, variant) }}</p>
                </div>
                <span v-if="!priced || variant?.available === false" class="status-danger">{{ t('unavailable') }}</span>
              </div>
              <div class="cart-item-actions">
                <QuantityStepper
                  :id="`quantity-${item.variantId}`"
                  :model-value="displayedQuantity(item.variantId)"
                  :label="t('quantity')"
                  :max="99"
                  :disabled="variant?.available === false"
                  @update:model-value="setQuantity(item.variantId, $event)"
                />
                <button type="button" class="remove-button" :aria-label="`${t('remove')}, ${variantName(priced, variant)}`" @click="remove(item.variantId, $event)">
                  {{ t('remove') }}
                </button>
              </div>
              <dl v-if="priced" class="cart-price-list">
                <div><dt>{{ t('unitPrice') }}</dt><dd>{{ formatMoney(priced.unitCurrent, locale) }}</dd></div>
                <div><dt>{{ t('lineTotal') }}</dt><dd>{{ formatMoney(priced.lineTotal, locale) }}</dd></div>
              </dl>
              <p v-else class="status-warning">{{ t('unavailableProduct') }}</p>
            </div>
          </li>
        </ul>

        <aside class="cart-summary">
          <p v-if="hasLimitViolation" class="status-danger" role="status">{{ t('errorQuantityLimit') }}</p>
          <div class="cart-subtotal">
            <span>{{ t('subtotal') }}</span>
            <strong>{{ quote ? formatMoney(quote.subtotal, locale) : t('catalogLoading') }}</strong>
          </div>
          <p class="cart-summary-note">{{ t('deliveryAtCheckout') }}</p>
          <NuxtLink v-if="!checkoutDisabled" class="primary-button" :to="localizedPath('/checkout', locale)">
            {{ t('checkout') }}
          </NuxtLink>
          <button v-else type="button" class="primary-button" disabled>{{ t('checkout') }}</button>
          <p v-if="pending" class="cart-summary-note" role="status">{{ t('catalogLoading') }}</p>
        </aside>
      </section>

      <section v-else class="empty-cart">
        <h2>{{ t('emptyCart') }}</h2>
        <p>{{ t('emptyCartHelp') }}</p>
        <NuxtLink class="primary-button" :to="localizedPath('/', locale)">{{ t('continueShopping') }}</NuxtLink>
      </section>
    </div>
  </main>
</template>
