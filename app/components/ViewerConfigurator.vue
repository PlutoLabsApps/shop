<script setup>
const { alcantaraColour, buyBusy, startBuy } = useShop()

const price = computed(() => priceForColour(alcantaraColour.value))
const buyLabel = computed(() =>
  `Buy ${ALCANTARA_COLOURS[alcantaraColour.value].label} Alcantara sticker for ${formatCzk(price.value.current)}`,
)

const mobileExpanded = ref(false)
const viewerRoot = ref(null)
const controlCard = ref(null)
const sheetToggle = ref(null)
let cardResizeObserver = null

function updateSheetClearance() {
  const root = viewerRoot.value
  const card = controlCard.value
  if (!root || !card) return
  if (!mobileExpanded.value && sheetToggle.value?.offsetParent !== null) {
    root.style.setProperty('--sheet-bar-height', `${Math.ceil(card.offsetHeight)}px`)
  }
}

watch(mobileExpanded, () => nextTick(updateSheetClearance))

let colourHandler = null
let busyObserver = null

onMounted(async () => {
  colourHandler = (event) => {
    const colour = event.detail
    if (ALCANTARA_COLOURS[colour]) alcantaraColour.value = colour
  }
  window.addEventListener('alcantara-colour-change', colourHandler)
  window.addEventListener('resize', updateSheetClearance)
  if (typeof ResizeObserver !== 'undefined' && controlCard.value) {
    cardResizeObserver = new ResizeObserver(updateSheetClearance)
    cardResizeObserver.observe(controlCard.value)
  }
  updateSheetClearance()

  await import('~/viewer/scene.js')

  const stats = window.__viewer?.getStats?.()
  if (stats?.alcantaraColor && ALCANTARA_COLOURS[stats.alcantaraColor]) {
    alcantaraColour.value = stats.alcantaraColor
  }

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
  window.removeEventListener('resize', updateSheetClearance)
  busyObserver?.disconnect()
  cardResizeObserver?.disconnect()
})
</script>

<template>
  <main id="viewer" ref="viewerRoot" aria-label="Interactive MacBook and Alcantara viewer">
    <div id="stage"></div>

    <aside id="control-card" ref="controlCard" aria-label="Product configuration" :data-expanded="mobileExpanded ? 'true' : 'false'">
      <button
        ref="sheetToggle"
        class="sheet-toggle"
        type="button"
        :aria-expanded="mobileExpanded"
        aria-controls="card-options"
        @click="mobileExpanded = !mobileExpanded"
      >
        <span class="sheet-grip" aria-hidden="true" />
        <span class="sheet-toggle-row">
          <span>{{ mobileExpanded ? 'Hide options' : 'Customize' }}</span>
          <svg class="sheet-chevron" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
            <path d="M4 10l4-4 4 4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </span>
      </button>

      <div id="card-options" class="card-options">
        <section class="card-section">
          <label class="card-label" for="layout-select">MacBook Type</label>
          <div class="layout-select-wrap">
            <select id="layout-select" disabled>
              <option value="air-13-m2">MacBook Air 13″ M2</option>
              <option value="air-15-m2">MacBook Air 15″ M2</option>
              <option value="neo-2026">MacBook Neo 2026</option>
              <option value="pro-14-m1-pro">MacBook Pro 14″ M1 Pro</option>
              <option value="pro-16-m1-pro">MacBook Pro 16″ M1 Pro</option>
            </select>
          </div>
        </section>

        <section class="card-section" id="macbook-colour-section" aria-labelledby="macbook-colour-heading">
          <h2 class="card-label" id="macbook-colour-heading">MacBook Color</h2>
          <output class="sr-only" id="macbook-colour-value">Silver</output>
          <div class="colour-options" id="macbook-colour-options" role="radiogroup" aria-label="MacBook enclosure color" aria-busy="false"></div>
          <p class="sr-only" id="macbook-colour-status" role="status" aria-live="polite"></p>
        </section>

        <section class="card-section" aria-labelledby="colour-heading">
          <h2 class="card-label" id="colour-heading">Alcantara Color</h2>
          <output class="sr-only" id="colour-value">Silver</output>
          <div class="colour-options" role="radiogroup" aria-label="Alcantara color">
            <button class="colour-option" type="button" role="radio" aria-checked="true" tabindex="0" data-alcantara-colour="silver" aria-label="Silver Alcantara" title="Silver"><span class="colour-swatch" style="--swatch:#abb0b5" aria-hidden="true"></span></button>
            <button class="colour-option" type="button" role="radio" aria-checked="false" tabindex="-1" data-alcantara-colour="charcoal" aria-label="Charcoal Alcantara" title="Charcoal"><span class="colour-swatch" style="--swatch:#50534f" aria-hidden="true"></span></button>
            <button class="colour-option" type="button" role="radio" aria-checked="false" tabindex="-1" data-alcantara-colour="pearl" aria-label="Pearl Alcantara" title="Pearl"><span class="colour-swatch" style="--swatch:#e1d7c8" aria-hidden="true"></span></button>
            <button class="colour-option" type="button" role="radio" aria-checked="false" tabindex="-1" data-alcantara-colour="sand" aria-label="Sand Alcantara" title="Sand"><span class="colour-swatch" style="--swatch:#e8d1ba" aria-hidden="true"></span></button>
            <button class="colour-option" type="button" role="radio" aria-checked="false" tabindex="-1" data-alcantara-colour="burgundy" aria-label="Burgundy Alcantara" title="Burgundy"><span class="colour-swatch" style="--swatch:#a8425d" aria-hidden="true"></span></button>
          </div>
        </section>
      </div>

      <section class="card-section stage-section">
        <div class="stage-selector" id="stage-selector" role="radiogroup" aria-label="Product state" aria-busy="false">
          <button class="stage-btn" type="button" role="radio" data-stage="applied" aria-checked="true" aria-label="Apply Alcantara to the MacBook" title="Applied to MacBook" tabindex="0" disabled>Applied</button>
          <button class="stage-btn" type="button" role="radio" data-stage="separated" aria-checked="false" aria-label="Separate the board and paper sticker" title="Separated layers" tabindex="-1" disabled>Separated</button>
          <button class="stage-btn" type="button" role="radio" data-stage="assembled" aria-checked="false" aria-label="Assemble the board and paper sticker" title="Assembled panel" tabindex="-1" disabled>Assembled</button>
        </div>
      </section>

      <section class="card-section purchase-section" aria-label="Price and purchase">
        <div class="price-line" aria-live="polite" aria-atomic="true">
          <strong id="current-price">{{ formatCzk(price.current) }}</strong>
          <del id="original-price" v-show="price.onSale">{{ formatCzk(price.base) }}</del>
          <span id="sale-badge" v-show="price.onSale">−50%</span>
        </div>
        <button class="buy-button" id="buy-now" type="button" :disabled="buyBusy" :aria-label="buyLabel" @click="startBuy">Buy now</button>
      </section>
    </aside>

    <div class="internal-controls" hidden aria-hidden="true">
      <span id="view-status"></span>
      <span id="interaction-hint"></span>
      <span id="material-note"></span>
      <output id="layout-dimensions"></output>
      <p id="layout-status"></p>
      <button data-view="home" aria-pressed="true">Home</button>
      <button data-view="front" aria-pressed="false">Front</button>
      <button data-view="back" aria-pressed="false">Back</button>
      <button data-view="edge" aria-pressed="false">Edge</button>
      <button id="fibres">Fibres</button>
      <button id="rotate" aria-pressed="false">Rotate</button>
      <button id="reset">Reset</button>
      <button id="zoom-in">Zoom in</button>
      <button id="zoom-out">Zoom out</button>
      <button id="material-settings" aria-expanded="false" aria-controls="material-panel">Settings</button>
      <div id="material-panel" hidden>
        <button id="close-material">Close</button>
        <input id="depth-enabled" type="checkbox" checked>
        <input id="depth-strength" type="range" min="0" max="400" value="80">
        <output id="depth-value"></output>
        <input id="fibres-visible" type="checkbox" checked>
        <input id="fibre-shadows" type="checkbox" checked>
        <input id="fibre-width" type="range" min="10" max="400" value="400">
        <output id="fibre-width-value"></output>
        <input id="fibre-length" type="range" min="10" max="400" value="40">
        <output id="fibre-length-value"></output>
        <input id="fibre-count" type="range" min="1" max="100" value="50">
        <output id="fibre-count-value"></output>
        <input id="brush-radius" type="range" min="1" max="20" step="0.1" value="7.6">
        <output id="brush-radius-value"></output>
        <input id="darkening-intensity" type="range" min="0" max="300" value="68">
        <output id="darkening-intensity-value"></output>
        <input id="whitening-intensity" type="range" min="0" max="300" value="76">
        <output id="whitening-intensity-value"></output>
        <button id="reset-material">Reset material</button>
      </div>
    </div>

    <div id="loading" role="status" aria-live="polite">
      <div class="loading-copy"><p class="loading-title" id="loading-title"></p><p class="loading-detail" id="loading-detail"></p></div>
      <div class="progress" id="progress" aria-hidden="true"></div>
    </div>
    <p class="sr-only">Drag to orbit and scroll to zoom. Move the pointer over Alcantara to brush its fibres. Choose a MacBook type and independent MacBook and Alcantara colors, then select Applied, Separated, or Assembled.</p>
  </main>
</template>
