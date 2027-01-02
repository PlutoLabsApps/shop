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
const selectedColourLabel = computed(() =>
  selectedVariant.value?.colourLabel
  || viewerMessages[locale.value]?.colours?.[alcantaraColour.value]
  || alcantaraColour.value,
)
const colourBackdropStyle = computed(() => ({
  '--swatch': selectedVariant.value?.swatch || '#b8bcc0',
}))
const backdropEl = ref<HTMLElement | null>(null)
const backdropTextEl = ref<HTMLElement | null>(null)
let backdropObserver: ResizeObserver | null = null
let backdropFitFrame = 0

function fitBackdropText(): void {
  const container = backdropEl.value
  const text = backdropTextEl.value
  if (!container || !text || !import.meta.client) return
  text.style.fontSize = '100px'
  const styles = getComputedStyle(container)
  const available = container.clientWidth - Number.parseFloat(styles.paddingLeft) - Number.parseFloat(styles.paddingRight)
  const width = text.getBoundingClientRect().width
  if (width <= 0 || available <= 0) return
  text.style.fontSize = `${Math.min(380, Math.max(20, (available / width) * 100)).toFixed(1)}px`
}

function scheduleBackdropFit(): void {
  if (backdropFitFrame) cancelAnimationFrame(backdropFitFrame)
  backdropFitFrame = requestAnimationFrame(() => {
    backdropFitFrame = 0
    fitBackdropText()
  })
}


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
const controlCard = ref<HTMLElement | null>(null)
const stageEl = ref<HTMLElement | null>(null)
const showSlowLoadReload = ref(false)
const stageExpanded = ref(false)
let cardAnimFrame = 0
let parallaxFrame = 0
let wheelAccumulator = 0
let wheelResetTimer: ReturnType<typeof setTimeout> | undefined
let touchGesture: { x: number, y: number, eligible: boolean, triggered: boolean } | null = null
let slowLoadTimer: ReturnType<typeof setTimeout> | undefined
let loadingObserver: MutationObserver | null = null
let busyObserver: MutationObserver | null = null
let colourHandler: ((event: Event) => void) | null = null
let motionQuery: MediaQueryList | null = null
let motionHandler: ((event: MediaQueryListEvent) => void) | null = null
let mobileLayoutQuery: MediaQueryList | null = null
let mobileLayoutHandler: ((event: MediaQueryListEvent) => void) | null = null

function reloadPage(): void {
  window.location.reload()
}

function chooseFloatingColour(colourId: string): void {
  selectColour(colourId)
  if (window.__viewer?.setAlcantaraColour) window.__viewer.setAlcantaraColour(colourId)
}

function onFloatingColourKeydown(event: KeyboardEvent): void {
  const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End']
  if (!keys.includes(event.key)) return
  const group = event.currentTarget instanceof HTMLElement ? event.currentTarget : null
  const buttons = group ? Array.from(group.querySelectorAll<HTMLButtonElement>('button[data-alcantara-colour]:not(:disabled)')) : []
  const current = buttons.indexOf(document.activeElement as HTMLButtonElement)
  if (!buttons.length || current < 0) return
  event.preventDefault()
  let next = current
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (current + 1) % buttons.length
  if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (current - 1 + buttons.length) % buttons.length
  if (event.key === 'Home') next = 0
  if (event.key === 'End') next = buttons.length - 1
  buttons[next]?.focus()
  const colour = buttons[next]?.dataset.alcantaraColour
  if (colour) chooseFloatingColour(colour)
}

function viewerFillsViewport(): boolean {
  const root = viewerRoot.value
  if (!root || !viewerActive.value) return false
  const rect = root.getBoundingClientRect()
  return rect.top >= -2 && rect.top <= 2 && rect.bottom >= window.innerHeight - 2
}

function resetWheelAccumulator(): void {
  wheelAccumulator = 0
  clearTimeout(wheelResetTimer)
}

function isMobileLayout(): boolean {
  return mobileLayoutQuery?.matches ?? window.matchMedia('(max-width: 760px)').matches
}

function clearCardInlineStyle(card: HTMLElement): void {
  card.style.height = ''
  card.style.paddingTop = ''
  card.style.paddingBottom = ''
  card.style.borderTopWidth = ''
  card.style.opacity = ''
  card.style.visibility = ''
  card.style.pointerEvents = ''
  card.style.overflow = ''
}

function setStageExpanded(expanded: boolean, animate = true): void {
  if (expanded && !isMobileLayout()) return
  if (stageExpanded.value === expanded) return
  resetWheelAccumulator()
  touchGesture = null
  if (expanded) window.scrollTo(0, 0)
  if (cardAnimFrame) {
    cancelAnimationFrame(cardAnimFrame)
    cardAnimFrame = 0
  }

  const card = controlCard.value
  if (!card || !isMobileLayout() || !animate || motionQuery?.matches || !viewerActive.value) {
    if (card) {
      clearCardInlineStyle(card)
      card.inert = expanded
      if (expanded) {
        card.style.height = '0px'
        card.style.overflow = 'hidden'
        card.style.visibility = 'hidden'
      }
    }
    stageExpanded.value = expanded
    void nextTick(() => window.__viewer?.refit?.())
    return
  }

  const cs = getComputedStyle(card)
  const fromH = card.getBoundingClientRect().height
  const fromPadT = parseFloat(cs.paddingTop) || 0
  const fromPadB = parseFloat(cs.paddingBottom) || 0
  const fromBorderT = parseFloat(cs.borderTopWidth) || 0
  const fromOpacity = parseFloat(cs.opacity) || 0

  let toH = 0
  let toPadT = 0
  let toPadB = 0
  let toBorderT = 0
  if (!expanded) {
    const savedHeight = card.style.height
    const savedPadT = card.style.paddingTop
    const savedPadB = card.style.paddingBottom
    const savedBorderT = card.style.borderTopWidth
    clearCardInlineStyle(card)
    const targetCs = getComputedStyle(card)
    toH = card.offsetHeight
    toPadT = parseFloat(targetCs.paddingTop) || 0
    toPadB = parseFloat(targetCs.paddingBottom) || 0
    toBorderT = parseFloat(targetCs.borderTopWidth) || 0
    card.style.height = savedHeight
    card.style.paddingTop = savedPadT
    card.style.paddingBottom = savedPadB
    card.style.borderTopWidth = savedBorderT
  }

  stageExpanded.value = expanded
  card.inert = expanded
  card.style.visibility = 'visible'
  card.style.overflow = 'hidden'
  card.style.pointerEvents = 'none'

  const applyFrame = (progress: number) => {
    card.style.height = `${fromH + (toH - fromH) * progress}px`
    card.style.paddingTop = `${fromPadT + (toPadT - fromPadT) * progress}px`
    card.style.paddingBottom = `${fromPadB + (toPadB - fromPadB) * progress}px`
    card.style.borderTopWidth = `${fromBorderT + (toBorderT - fromBorderT) * progress}px`
    card.style.opacity = `${fromOpacity + ((expanded ? 0 : 1) - fromOpacity) * progress}`
  }
  applyFrame(0)
  window.__viewer?.refit?.()

  const startTime = performance.now()
  const duration = 440
  const step = (now: number) => {
    const raw = Math.min((now - startTime) / duration, 1)
    const eased = 1 - Math.pow(1 - raw, 4)
    applyFrame(eased)
    window.__viewer?.refit?.()
    if (raw < 1) {
      cardAnimFrame = requestAnimationFrame(step)
    } else {
      cardAnimFrame = 0
      if (expanded) {
        card.style.height = '0px'
        card.style.paddingTop = '0px'
        card.style.paddingBottom = '0px'
        card.style.borderTopWidth = '0px'
        card.style.opacity = '0'
        card.style.visibility = 'hidden'
      } else {
        clearCardInlineStyle(card)
      }
      card.style.pointerEvents = ''
    }
  }
  cardAnimFrame = requestAnimationFrame(step)
}

function onViewerWheel(event: WheelEvent): void {
  if (!viewerActive.value || !isMobileLayout()) {
    resetWheelAccumulator()
    return
  }
  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1
  const delta = event.deltaY * unit

  if (stageExpanded.value) {
    event.preventDefault()
    resetWheelAccumulator()
    return
  }

  if (delta >= 0 || !viewerFillsViewport()) {
    resetWheelAccumulator()
    return
  }
  const card = document.getElementById('control-card')
  if (card && event.target instanceof Node && card.contains(event.target) && card.scrollTop > 0) return

  event.preventDefault()
  wheelAccumulator += delta
  clearTimeout(wheelResetTimer)
  wheelResetTimer = setTimeout(resetWheelAccumulator, 250)
  if (wheelAccumulator <= -24) setStageExpanded(true)
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  return target instanceof Element && Boolean(target.closest('button, a, select, input, textarea, summary, label, [role="radio"]'))
}

function onViewerTouchStart(event: TouchEvent): void {
  if (!viewerActive.value || !isMobileLayout()) {
    touchGesture = null
    return
  }
  const touch = event.touches[0]
  if (!touch) return
  if (stageExpanded.value) {
    touchGesture = null
    return
  }
  const multiTouch = event.touches.length >= 2
  const onStage = event.target instanceof Element && Boolean(event.target.closest('#stage'))
  touchGesture = {
    x: touch.clientX,
    y: touch.clientY,
    eligible: viewerFillsViewport() && !isInteractiveTarget(event.target) && (multiTouch || !onStage),
    triggered: false,
  }
}

function onViewerTouchMove(event: TouchEvent): void {
  const gesture = touchGesture
  if (!gesture || !gesture.eligible || gesture.triggered) return
  const touch = event.touches[0]
  if (!touch) return
  const dx = touch.clientX - gesture.x
  const dy = touch.clientY - gesture.y

  if (!event.cancelable) {
    gesture.eligible = false
    return
  }

  if (Math.abs(dx) > Math.abs(dy) || dy < 0) {
    gesture.eligible = false
    return
  }
  event.preventDefault()
  if (dy >= 60) {
    gesture.triggered = true
    setStageExpanded(true)
  }
}

function onViewerTouchCancel(): void {
  touchGesture = null
}

function onWindowKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && stageExpanded.value) setStageExpanded(false)
}

function updateStageParallax(): void {
  parallaxFrame = 0
  const el = stageEl.value
  if (!el) return
  const reduced = motionQuery?.matches ?? window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const offset = !viewerActive.value || reduced || !isMobileLayout() ? 0 : Math.max(0, window.scrollY) * 0.5
  el.style.transform = offset > 0 ? `translate3d(0, ${offset.toFixed(2)}px, 0)` : ''
}

function scheduleStageParallax(): void {
  if (!parallaxFrame) parallaxFrame = requestAnimationFrame(updateStageParallax)
}

function onWindowScroll(): void {
  if (stageExpanded.value && viewerActive.value && window.scrollY > 4) setStageExpanded(false)
  scheduleStageParallax()
}

watch(viewerActive, (active) => {
  if (!active && stageExpanded.value) setStageExpanded(false, false)
  scheduleStageParallax()
})

function localizeScene(): void {
  window.__viewer?.setLocale?.(viewerMessages[locale.value])
  window.__viewer?.setReducedMotion?.(motionQuery?.matches ?? false)
}

watch(locale, async () => {
  await nextTick()
  localizeScene()
})

watch(selectedColourLabel, () => nextTick(scheduleBackdropFit))
watch(stageExpanded, () => nextTick(scheduleBackdropFit))

onMounted(async () => {
  colourHandler = (event: Event) => {
    const colour = (event as CustomEvent<string>).detail
    selectColour(colour)
  }
  window.addEventListener('alcantara-colour-change', colourHandler)
  motionQuery = matchMedia('(prefers-reduced-motion: reduce)')
  motionHandler = (event) => {
    window.__viewer?.setReducedMotion?.(event.matches)
    scheduleStageParallax()
  }
  motionQuery.addEventListener('change', motionHandler)
  mobileLayoutQuery = matchMedia('(max-width: 760px)')
  mobileLayoutHandler = (event) => {
    if (!event.matches && stageExpanded.value) setStageExpanded(false, false)
    scheduleStageParallax()
  }
  mobileLayoutQuery.addEventListener('change', mobileLayoutHandler)

  const root = viewerRoot.value
  root?.addEventListener('wheel', onViewerWheel, { passive: false })
  root?.addEventListener('touchstart', onViewerTouchStart, { passive: true })
  root?.addEventListener('touchmove', onViewerTouchMove, { passive: false })
  root?.addEventListener('touchcancel', onViewerTouchCancel, { passive: true })
  window.addEventListener('keydown', onWindowKeydown)
  window.addEventListener('scroll', onWindowScroll, { passive: true })
  updateStageParallax()
  scheduleBackdropFit()
  document.fonts?.ready.then(scheduleBackdropFit)
  if (backdropEl.value) {
    backdropObserver = new ResizeObserver(scheduleBackdropFit)
    backdropObserver.observe(backdropEl.value)
  }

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
  clearTimeout(wheelResetTimer)
  loadingObserver?.disconnect()
  busyObserver?.disconnect()
  if (motionQuery && motionHandler) motionQuery.removeEventListener('change', motionHandler)
  if (mobileLayoutQuery && mobileLayoutHandler) mobileLayoutQuery.removeEventListener('change', mobileLayoutHandler)
  if (cardAnimFrame) cancelAnimationFrame(cardAnimFrame)
  if (parallaxFrame) cancelAnimationFrame(parallaxFrame)
  if (stageEl.value) stageEl.value.style.transform = ''
  const root = viewerRoot.value
  root?.removeEventListener('wheel', onViewerWheel)
  root?.removeEventListener('touchstart', onViewerTouchStart)
  root?.removeEventListener('touchmove', onViewerTouchMove)
  root?.removeEventListener('touchcancel', onViewerTouchCancel)
  window.removeEventListener('keydown', onWindowKeydown)
  backdropObserver?.disconnect()
  backdropObserver = null
  if (backdropFitFrame) cancelAnimationFrame(backdropFitFrame)
  window.removeEventListener('scroll', onWindowScroll)
})
</script>

<template>
  <main id="viewer" ref="viewerRoot" :class="{ 'is-stage-expanded': stageExpanded }" :aria-label="t('viewerLabel')">
    <h1 v-if="viewerActive" id="viewer-page-heading" class="sr-only" data-page-heading tabindex="-1">{{ t('homeHeading') }}</h1>
    <div ref="backdropEl" class="viewer-colour-backdrop" aria-hidden="true" :style="colourBackdropStyle"><span ref="backdropTextEl">{{ selectedColourLabel }}</span></div>
    <div id="stage" ref="stageEl" />

    <aside id="control-card" ref="controlCard" :aria-label="t('configurationLabel')">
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

    <div class="viewer-full-colour-bar" role="group" :aria-label="t('alcantaraColour')">
      <span class="card-label">{{ t('alcantaraColour') }}</span>
      <div class="colour-options" role="radiogroup" :aria-label="t('alcantaraColour')" @keydown="onFloatingColourKeydown">
        <button
          v-for="variant in colourVariants"
          :key="variant.id"
          class="colour-option"
          type="button"
          role="radio"
          :aria-checked="selectedVariantId === variant.id"
          :tabindex="stageExpanded ? (selectedVariantId === variant.id ? 0 : -1) : -1"
          :data-alcantara-colour="variant.colourId"
          :aria-label="variant.colourLabel"
          :title="variant.colourLabel"
          :disabled="!variant.available || catalogPending"
          @click="chooseFloatingColour(variant.colourId)"
        >
          <span class="colour-swatch" :style="{ '--swatch': variant.swatch }" aria-hidden="true" />
        </button>
      </div>
    </div>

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

    <button
      id="toggle-stage-height"
      class="viewer-full-toggle"
      type="button"
      :aria-label="t('viewerExitFullHeight')"
      :title="t('viewerExitFullHeight')"
      :tabindex="stageExpanded ? 0 : -1"
      @click="setStageExpanded(false)"
    >
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
        <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    </button>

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
