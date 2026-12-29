<script setup lang="ts">
import { viewerMessages } from '~/i18n'

const route = useRoute()
const { locale, t } = useLocale()
const viewerActive = computed(() => route.path === '/' || route.path === '/en')
const { catalog, pending: catalogPending, error: catalogError, load: loadCatalog } = useCatalog()
const {
  alcantaraColour,
  buyBusy,
  purchaseBusy,
  announcement,
  purchaseError,
  selectedVariantId,
  selectedModelId,
  selectedVariant,
  variants,
  selectColour,
  selectModel,
  addToCart,
  startBuy,
} = useShop()

const modelOptions = computed(() => [
  { id: 'air-13-m2', label: t('modelAir13') },
  { id: 'air-15-m2', label: t('modelAir15') },
  { id: 'neo-2026', label: t('modelNeo') },
  { id: 'pro-14-m1-pro', label: t('modelPro14') },
  { id: 'pro-16-m1-pro', label: t('modelPro16') },
].map((model) => ({
  ...model,
  available: variants.value.some((variant) => variant.modelId === model.id && variant.available),
})))
const colourVariants = computed(() => variants.value.filter((variant) => variant.modelId === selectedModelId.value))
const product = computed(() => catalog.value?.products[0])

async function onAddToCart(): Promise<void> {
  if (!await addToCart()) return
  playAddToCartAnimation()
}

function playAddToCartAnimation(): void {
  if (!import.meta.client) return
  const source = document.getElementById('add-to-cart')
  const target = document.querySelector<HTMLElement>('.shop-topbar-cart')
  const targetIcon = target?.querySelector('svg') ?? target
  const countBadge = target?.querySelector<HTMLElement>('.shop-topbar-cart-count')
  if (!source || !target || !targetIcon) return

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduced) {
    countBadge?.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 260 })
    return
  }

  const from = source.getBoundingClientRect()
  const to = target.getBoundingClientRect()
  const sx = from.left + from.width / 2
  const sy = from.top + from.height / 2
  const tx = to.left + to.width / 2
  const ty = to.top + to.height / 2
  const cx = (sx + tx) / 2
  const cy = Math.min(sy, ty) - Math.min(220, Math.max(80, Math.abs(sx - tx) * 0.28))

  const flyer = document.createElement('div')
  flyer.className = 'fly-to-cart-badge'
  flyer.style.backgroundColor = selectedVariant.value?.swatch || 'var(--ink)'
  flyer.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M3 4h2l2.2 11.2a1.5 1.5 0 0 0 1.47 1.2h8.9a1.5 1.5 0 0 0 1.46-1.16L20.5 7H6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="9.5" cy="20" r="1.4" fill="currentColor"/><circle cx="17.5" cy="20" r="1.4" fill="currentColor"/></svg>'
  flyer.style.left = `${sx}px`
  flyer.style.top = `${sy}px`
  document.body.appendChild(flyer)

  const points = Array.from({ length: 7 }, (_, i) => {
    const t = i / 6
    const x = (1 - t) * (1 - t) * sx + 2 * (1 - t) * t * cx + t * t * tx
    const y = (1 - t) * (1 - t) * sy + 2 * (1 - t) * t * cy + t * t * ty
    const scale = 1 + Math.sin(t * Math.PI) * 0.35 - t * 0.45
    return { transform: `translate(${x - sx}px, ${y - sy}px) translate(-50%, -50%) scale(${scale}) rotate(${t * 360}deg)` }
  })

  const flight = flyer.animate(points, { duration: 720, easing: 'cubic-bezier(.25,.6,.3,1)', fill: 'forwards' })
  flight.onfinish = () => {
    flyer.remove()
    targetIcon.animate([
      { transform: 'scale(1) rotate(0deg)' },
      { transform: 'scale(1.32) rotate(-16deg)', offset: 0.35 },
      { transform: 'scale(.92) rotate(6deg)', offset: 0.68 },
      { transform: 'scale(1) rotate(0deg)' },
    ], { duration: 420, easing: 'cubic-bezier(.2,.8,.3,1)' })
    countBadge?.animate([
      { transform: 'scale(1)' },
      { transform: 'scale(1.55)', offset: 0.4 },
      { transform: 'scale(1)' },
    ], { duration: 420, easing: 'cubic-bezier(.2,.8,.3,1)' })
  }
  source.animate([
    { transform: 'scale(1)' },
    { transform: 'scale(.88)', offset: 0.3 },
    { transform: 'scale(1)' },
  ], { duration: 240, easing: 'ease-out' })
}
const discountPercent = computed(() => {
  const variant = selectedVariant.value
  if (!variant || variant.unitList.amountMinor <= 0) return 0
  return Math.max(0, Math.round((1 - variant.unitCurrent.amountMinor / variant.unitList.amountMinor) * 100))
})
const controlsDisabled = computed(() => buyBusy.value || purchaseBusy.value || catalogPending.value || !selectedVariant.value?.available)
const purchaseErrorMessage = computed(() => {
  if (!purchaseError.value) return ''
  if (purchaseError.value === 'selection_unavailable') return t('selectionUnavailable')
  if (purchaseError.value === 'quantity_limit' || purchaseError.value === 'total_limit') return t('errorQuantityLimit')
  return t('errorValidation')
})

const viewerRoot = ref<HTMLElement | null>(null)
const showSlowLoadReload = ref(false)
let slowLoadTimer: ReturnType<typeof setTimeout> | undefined
let loadingObserver: MutationObserver | null = null
let busyObserver: MutationObserver | null = null
let colourHandler: ((event: Event) => void) | null = null
let motionQuery: MediaQueryList | null = null
let motionHandler: ((event: MediaQueryListEvent) => void) | null = null

function reloadPage(): void {
  window.location.reload()
}

function localizeScene(): void {
  window.__viewer?.setLocale?.(viewerMessages[locale.value])
  window.__viewer?.setReducedMotion?.(motionQuery?.matches ?? false)
}

watch(locale, async () => {
  await nextTick()
  localizeScene()
})

onMounted(async () => {
  colourHandler = (event: Event) => {
    const colour = (event as CustomEvent<string>).detail
    selectColour(colour)
  }
  window.addEventListener('alcantara-colour-change', colourHandler)
  motionQuery = matchMedia('(prefers-reduced-motion: reduce)')
  motionHandler = (event) => window.__viewer?.setReducedMotion?.(event.matches)
  motionQuery.addEventListener('change', motionHandler)

  const loadingScreen = document.getElementById('loading')
  if (loadingScreen && !loadingScreen.classList.contains('done') && !loadingScreen.classList.contains('failed')) {
    slowLoadTimer = setTimeout(() => {
      if (!loadingScreen.classList.contains('done') && !loadingScreen.classList.contains('failed')) {
        showSlowLoadReload.value = true
      }
    }, 10000)
    loadingObserver = new MutationObserver(() => {
      if (loadingScreen.classList.contains('done') || loadingScreen.classList.contains('failed')) {
        clearTimeout(slowLoadTimer)
        showSlowLoadReload.value = false
      }
    })
    loadingObserver.observe(loadingScreen, { attributes: true, attributeFilter: ['class'] })
  }

  await import('~/viewer/scene.js')
  localizeScene()
  const stats = window.__viewer?.getStats?.()
  if (stats?.alcantaraColor) selectColour(stats.alcantaraColor)

  const stageSelector = document.getElementById('stage-selector')
  if (stageSelector) {
    busyObserver = new MutationObserver(() => {
      buyBusy.value = stageSelector.getAttribute('aria-busy') === 'true'
    })
    busyObserver.observe(stageSelector, { attributes: true, attributeFilter: ['aria-busy'] })
    buyBusy.value = stageSelector.getAttribute('aria-busy') === 'true'
  }
})

onBeforeUnmount(() => {
  if (colourHandler) window.removeEventListener('alcantara-colour-change', colourHandler)
  clearTimeout(slowLoadTimer)
  loadingObserver?.disconnect()
  busyObserver?.disconnect()
  if (motionQuery && motionHandler) motionQuery.removeEventListener('change', motionHandler)
})
</script>

<template>
  <main id="viewer" ref="viewerRoot" :aria-label="t('viewerLabel')">
    <h1 v-if="viewerActive" id="viewer-page-heading" class="sr-only" data-page-heading tabindex="-1">{{ t('homeHeading') }}</h1>
    <div id="stage" />

    <aside id="control-card" :aria-label="t('configurationLabel')">
      <div v-if="catalogError" class="status-danger" role="alert">
        <span>{{ t('catalogError') }}</span>
        <button type="button" class="text-button" @click="loadCatalog(true)">{{ t('retry') }}</button>
      </div>

      <div id="card-options" class="card-options">
        <section class="card-section model-section">
          <label class="card-label" for="layout-select">{{ t('modelLabel') }}</label>
          <div class="layout-select-wrap">
            <select id="layout-select" v-model="selectedModelId" name="model" @change="selectModel(selectedModelId)">
              <option v-for="model in modelOptions" :key="model.id" :value="model.id" :disabled="!model.available">
                {{ model.label }}<template v-if="!model.available">, {{ t('unavailableModel') }}</template>
              </option>
            </select>
          </div>
        </section>

        <section class="card-section" id="macbook-colour-section" aria-labelledby="macbook-colour-heading">
          <h2 class="card-label" id="macbook-colour-heading">{{ t('macbookColour') }}</h2>
          <div class="colour-options" id="macbook-colour-options" role="radiogroup" :aria-label="t('macbookColour')" aria-busy="false" />
          <p class="sr-only" id="macbook-colour-status" role="status" aria-live="polite" />
        </section>

        <section class="card-section" aria-labelledby="colour-heading">
          <h2 class="card-label" id="colour-heading">{{ t('alcantaraColour') }}</h2>
          <div id="alcantara-colour-options" class="colour-options" role="radiogroup" :aria-label="t('alcantaraColour')">
            <button
              v-for="variant in colourVariants"
              :key="variant.id"
              class="colour-option"
              type="button"
              role="radio"
              :aria-checked="selectedVariantId === variant.id"
              :tabindex="selectedVariantId === variant.id ? 0 : -1"
              :data-alcantara-colour="variant.colourId"
              :aria-label="variant.colourLabel"
              :title="variant.colourLabel"
              :disabled="!variant.available || catalogPending"
              @click="selectColour(variant.colourId)"
            >
              <span class="colour-swatch" :style="{ '--swatch': variant.swatch }" aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>

      <section class="card-section stage-section">
        <h2 class="card-label">{{ t('stageLabel') }}</h2>
        <div class="stage-selector" id="stage-selector" role="radiogroup" :aria-label="t('stageLabel')" aria-busy="false">
          <button class="stage-btn" type="button" role="radio" data-stage="applied" aria-checked="true" :aria-label="t('stageApplied')" :title="t('stageApplied')" tabindex="0" disabled>{{ t('stageApplied') }}</button>
          <button class="stage-btn" type="button" role="radio" data-stage="separated" aria-checked="false" :aria-label="t('stageSeparated')" :title="t('stageSeparated')" tabindex="-1" disabled>{{ t('stageSeparated') }}</button>
          <button class="stage-btn" type="button" role="radio" data-stage="assembled" aria-checked="false" :aria-label="t('stageAssembled')" :title="t('stageAssembled')" tabindex="-1" disabled>{{ t('stageAssembled') }}</button>
        </div>
      </section>

      <details class="viewer-accessibility-controls" hidden>
        <summary>{{ t('viewerControls') }}</summary>
        <p class="viewer-description">{{ product?.description || t('viewerDescription') }}</p>
        <output id="view-status" class="sr-only" role="status" aria-live="polite" />
        <p id="interaction-hint" class="viewer-description">{{ t('viewerHintAssembled') }}</p>
        <p id="material-note" class="viewer-description">{{ t('viewerMaterialStandalone') }}</p>
        <output id="layout-dimensions" class="viewer-description" />
        <p id="layout-status" class="text-status" role="status" aria-live="polite" />
        <div class="viewer-control-group" :aria-label="t('viewerControls')">
          <button data-view="home" type="button" aria-pressed="true">{{ t('viewerHome') }}</button>
          <button data-view="front" type="button" aria-pressed="false">{{ t('viewerFront') }}</button>
          <button data-view="back" type="button" aria-pressed="false">{{ t('viewerBack') }}</button>
          <button data-view="edge" type="button" aria-pressed="false">{{ t('viewerEdge') }}</button>
          <button id="reset" type="button">{{ t('viewerReset') }}</button>
          <button id="rotate" type="button" aria-pressed="false">{{ t('viewerRotate') }}</button>
          <button id="fibres" type="button">{{ t('viewerFibres') }}</button>
          <button id="material-settings" type="button" aria-expanded="false" aria-controls="material-panel">{{ t('viewerSettings') }}</button>
        </div>
        <div id="material-panel" class="material-controls" hidden>
          <button id="close-material" type="button" class="secondary-button">{{ t('viewerCloseSettings') }}</button>
          <label><input id="depth-enabled" type="checkbox" checked> {{ t('viewerDepthEnabled') }}</label>
          <div class="material-field"><label for="depth-strength">{{ t('viewerDepthStrength') }}</label><input id="depth-strength" type="range" min="0" max="400" value="80"><output id="depth-value" for="depth-strength" /></div>
          <label><input id="fibres-visible" type="checkbox" checked> {{ t('viewerFibresVisible') }}</label>
          <label><input id="fibre-shadows" type="checkbox" checked> {{ t('viewerFibreShadows') }}</label>
          <div class="material-field"><label for="fibre-width">{{ t('viewerFibreWidth') }}</label><input id="fibre-width" type="range" min="10" max="400" value="400"><output id="fibre-width-value" for="fibre-width" /></div>
          <div class="material-field"><label for="fibre-length">{{ t('viewerFibreLength') }}</label><input id="fibre-length" type="range" min="10" max="400" value="40"><output id="fibre-length-value" for="fibre-length" /></div>
          <div class="material-field"><label for="fibre-count">{{ t('viewerFibreCount') }}</label><input id="fibre-count" type="range" min="1" max="100" value="50"><output id="fibre-count-value" for="fibre-count" /></div>
          <div class="material-field"><label for="brush-radius">{{ t('viewerBrushRadius') }}</label><input id="brush-radius" type="range" min="1" max="20" step="0.1" value="7.6"><output id="brush-radius-value" for="brush-radius" /></div>
          <div class="material-field"><label for="darkening-intensity">{{ t('viewerDarkening') }}</label><input id="darkening-intensity" type="range" min="0" max="300" value="68"><output id="darkening-intensity-value" for="darkening-intensity" /></div>
          <div class="material-field"><label for="whitening-intensity">{{ t('viewerWhitening') }}</label><input id="whitening-intensity" type="range" min="0" max="300" value="76"><output id="whitening-intensity-value" for="whitening-intensity" /></div>
          <button id="reset-material" type="button" class="secondary-button">{{ t('viewerResetMaterial') }}</button>
        </div>
      </details>

      <section class="card-section purchase-section" :aria-label="t('priceAndPurchase')">
        <div class="price-line" aria-live="polite" aria-atomic="true">
          <strong id="current-price">{{ selectedVariant ? formatMoney(selectedVariant.unitCurrent, locale) : t('catalogLoading') }}</strong>
          <del v-if="selectedVariant && selectedVariant.unitList.amountMinor !== selectedVariant.unitCurrent.amountMinor" id="original-price">
            {{ formatMoney(selectedVariant.unitList, locale) }}
          </del>
          <span v-if="discountPercent > 0" class="sale-discount-badge">-{{ discountPercent }}%</span>
        </div>
        <div class="purchase-actions">
          <button class="buy-button add-button" id="add-to-cart" type="button" :disabled="controlsDisabled" :aria-label="purchaseBusy ? t('addingToCart') : t('addToCart')" :title="t('addToCart')" @click="onAddToCart">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
              <path d="M3 4h2l2.2 11.2a1.5 1.5 0 0 0 1.47 1.2h8.9a1.5 1.5 0 0 0 1.46-1.16L20.5 7H6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
              <circle cx="9.5" cy="20" r="1.25" fill="currentColor" />
              <circle cx="17.5" cy="20" r="1.25" fill="currentColor" />
            </svg>
          </button>
          <button class="buy-button" id="buy-now" type="button" :disabled="controlsDisabled" @click="startBuy">
            {{ t('buyNow') }}
          </button>
        </div>
        <p class="sr-only" role="status" aria-live="polite">{{ announcement }}</p>
        <p v-if="purchaseErrorMessage" class="text-status status-danger" role="alert">{{ purchaseErrorMessage }}</p>
      </section>
    </aside>

    <div class="viewer-zoom-controls" role="group" :aria-label="t('viewerControls')">
      <span class="viewer-zoom-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="18" height="18" focusable="false">
          <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="1.8" />
          <path d="m15.5 15.5 4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        </svg>
      </span>
      <button id="zoom-in" class="viewer-zoom-button" type="button" :aria-label="t('viewerZoomIn')" :title="t('viewerZoomIn')">
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
          <path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        </svg>
      </button>
      <span class="viewer-zoom-divider" aria-hidden="true" />
      <button id="zoom-out" class="viewer-zoom-button" type="button" :aria-label="t('viewerZoomOut')" :title="t('viewerZoomOut')">
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
          <path d="M5 12h14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        </svg>
      </button>
    </div>

    <div id="loading" role="status" aria-live="polite">
      <p class="loading-percentage" id="loading-percentage">0%</p>
      <div class="loading-copy"><p class="loading-title" id="loading-title">{{ t('viewerPreparingProduct') }}</p><p class="loading-detail" id="loading-detail" /></div>
      <div class="loading-progress-wrap">
        <div class="progress" id="progress" aria-hidden="true" />
        <div class="loading-reload-slot">
          <button v-show="showSlowLoadReload" id="loading-reload" type="button" class="text-button" @click="reloadPage">{{ t('viewerReload') }}</button>
        </div>
      </div>
    </div>
  </main>
</template>
