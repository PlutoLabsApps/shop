<script setup lang="ts">
interface GalleryImageFile {
  fileName: string
  baseName: string
  full: string
  thumb: string
  preview: string
}

const { locale } = useLocale()
const galleryFiles = computed<GalleryImageFile[]>(() => {
  const items = useRuntimeConfig().public.galleryImages
  return Array.isArray(items) ? (items as GalleryImageFile[]) : []
})

const altByBaseName: Record<string, { cs: string, en: string }> = {
  'silver-full-macbook-pro-14': { cs: 'Stříbrná samolepka opěrek dlaní na MacBook Pro 14', en: 'Silver palm rest sticker on MacBook Pro 14' },
  'silver-04mm-thin': { cs: 'Hrana samolepky o tloušťce 0,4 mm', en: 'Sticker edge profile 0.4 mm thin' },
  'silver-alcantara-closup': { cs: 'Makro detail sametové textury látky', en: 'Macro detail of velvety fabric texture' },
  'silver-finger-drawing-left': { cs: 'Směrovost sametových vláken na opěrce dlaně', en: 'Directional microfibre nap on left palm rest' },
  'silver-finger-drawing-right': { cs: 'Detail pravé opěrky dlaně', en: 'Right palm rest detail' },
  'silver-hand-light-touch': { cs: 'Ruka na samolepce opěrky dlaně', en: 'Hand resting on palm rest sticker' },
  'silver-left-side': { cs: 'Detail levého rohu opěrky dlaně', en: 'Left palm rest corner detail' },
  'gray-easy-close': { cs: 'Uzavřené víko notebooku s nalepenou samolepkou', en: 'Closed laptop lid with sticker applied' },
  'burgundy-full-zephyrus-g16': { cs: 'Bordó samolepka na notebooku ASUS Zephyrus G16', en: 'Burgundy sticker on ASUS Zephyrus G16 laptop' },
  'burgundy-04mm-thin': { cs: 'Bordó hrana samolepky o tloušťce 0,4 mm', en: 'Burgundy 0.4 mm sticker edge profile' },
  'burgundy-alcantara-closeup': { cs: 'Makro bordó sametové látky', en: 'Burgundy velvety fabric macro' },
  'burgundy-finger-drawing': { cs: 'Detail vláken bordó látky', en: 'Burgundy fabric nap close-up' },
  'burgundy-hand': { cs: 'Psaní s bordó opěrkami dlaní', en: 'Typing with burgundy palm rest stickers' },
}

const copy = computed(() => locale.value === 'cs' ? {
  heading: 'Fotogalerie',
  photoCount: (count: number) => count === 1 ? '1 fotografie' : count < 5 ? `${count} fotografie` : `${count} fotografií`,
  viewPhoto: 'Zvětšit fotografii',
  empty: 'V galerii zatím nejsou žádné fotografie.',
  lightboxLabel: 'Prohlížeč fotografií',
  close: 'Zavřít galerii',
  previous: 'Předchozí fotografie',
  next: 'Další fotografie',
  viewFull: 'Načíst plné rozlišení',
  loadingFull: 'Načítám plné rozlišení…',
  fullLoadError: 'Originál se nepodařilo načíst. Zkuste jej otevřít v nové kartě nebo stáhnout.',
  openOriginal: 'Otevřít v nové kartě',
  downloadOriginal: 'Stáhnout originál',
  zoomHint: 'Kliknutím na fotografii zvětšíte na 100 %',
  fitHint: 'Kliknutím na fotografii přizpůsobíte obrazovce',
} : {
  heading: 'Photo gallery',
  photoCount: (count: number) => count === 1 ? '1 photo' : `${count} photos`,
  viewPhoto: 'Enlarge photo',
  empty: 'There are no photos in the gallery yet.',
  lightboxLabel: 'Photo viewer',
  close: 'Close gallery',
  previous: 'Previous photo',
  next: 'Next photo',
  viewFull: 'Load full resolution',
  loadingFull: 'Loading full resolution…',
  fullLoadError: 'Could not load the original file. Try opening it in a new tab or downloading it.',
  openOriginal: 'Open in new tab',
  downloadOriginal: 'Download original',
  zoomHint: 'Click the photo to zoom to 100%',
  fitHint: 'Click the photo to fit to screen',
})

const allItems = computed(() => galleryFiles.value.map((file) => {
  const alt = altByBaseName[file.baseName]?.[locale.value] ?? file.baseName.replace(/[-_]+/g, ' ')
  return { ...file, alt }
}))

type PhotoItem = (typeof allItems.value)[number]

const activeIndex = ref<number | null>(null)
const activeItem = computed<PhotoItem | null>(() => activeIndex.value === null ? null : (allItems.value[activeIndex.value] ?? null))

const showingFullRes = ref(false)
const loadingFullRes = ref(false)
const fullResError = ref('')
const naturalSize = ref({ width: 6000, height: 4000 })
const zoomedToActual = ref(false)
const failedThumbs = ref<Record<string, boolean>>({})

const lightboxEl = ref<HTMLElement | null>(null)
const closeButtonEl = ref<HTMLButtonElement | null>(null)
let lastTriggerEl: HTMLElement | null = null
let lastOpenedIndex = 0
let historyEntryActive = false
let loadToken = 0
let touchStartX = 0
let touchStartY = 0

function thumbSrc(item: PhotoItem): string {
  return failedThumbs.value[item.fileName] ? item.full : item.thumb
}

function openPhoto(index: number, event: MouseEvent): void {
  lastTriggerEl = event.currentTarget instanceof HTMLElement ? event.currentTarget : null
  lastOpenedIndex = index
  if (activeIndex.value === null) {
    window.history.pushState({ ...(window.history.state || {}), pgGallery: true }, '')
    historyEntryActive = true
  }
  activeIndex.value = index
  void loadFullResolution()
}

function resetLightboxState(): void {
  activeIndex.value = null
  showingFullRes.value = false
  loadingFullRes.value = false
  fullResError.value = ''
  zoomedToActual.value = false
  loadToken += 1
}

function closeLightbox(fromHistory?: unknown): void {
  const poppedByBack = fromHistory === true
  resetLightboxState()
  if (!poppedByBack && historyEntryActive && window.history.state?.pgGallery) {
    historyEntryActive = false
    window.history.back()
  } else if (!poppedByBack) {
    historyEntryActive = false
  }
}

function onPopState(): void {
  const isModalEntry = Boolean((window.history.state as { pgGallery?: boolean } | null)?.pgGallery)
  if (isModalEntry) {
    if (activeIndex.value === null && allItems.value.length) {
      historyEntryActive = true
      activeIndex.value = Math.min(lastOpenedIndex, allItems.value.length - 1)
      void loadFullResolution()
    }
  } else if (activeIndex.value !== null) {
    historyEntryActive = false
    closeLightbox(true)
  }
}

function resetSlideView(): void {
  showingFullRes.value = false
  loadingFullRes.value = false
  fullResError.value = ''
  zoomedToActual.value = false
  loadToken += 1
  preloadAdjacentPreviews()
}

function stepPhoto(delta: number): void {
  if (activeIndex.value === null || !allItems.value.length) return
  const count = allItems.value.length
  activeIndex.value = (activeIndex.value + delta + count) % count
  lastOpenedIndex = activeIndex.value
  resetSlideView()
  void loadFullResolution()
}

async function loadFullResolution(): Promise<void> {
  const item = activeItem.value
  if (!item) return
  const token = ++loadToken
  showingFullRes.value = false
  zoomedToActual.value = false
  loadingFullRes.value = true
  fullResError.value = ''
  try {
    const img = new Image()
    await new Promise<void>((resolvePromise, reject) => {
      img.onload = () => resolvePromise()
      img.onerror = () => reject(new Error('image-load-failed'))
      img.src = item.full
    })
    if ('decode' in img) await img.decode().catch(() => undefined)
    if (token !== loadToken || activeItem.value?.fileName !== item.fileName) return
    naturalSize.value = { width: img.naturalWidth || 6000, height: img.naturalHeight || 4000 }
    showingFullRes.value = true
  } catch {
    if (token === loadToken) fullResError.value = copy.value.fullLoadError
  } finally {
    if (token === loadToken) loadingFullRes.value = false
  }
}

function toggleImageZoom(): void {
  if (showingFullRes.value) zoomedToActual.value = !zoomedToActual.value
}

function preloadAdjacentPreviews(): void {
  if (!import.meta.client) return
  const index = activeIndex.value
  if (index === null) return
  const count = allItems.value.length
  for (const offset of [-1, 1]) {
    const neighbour = allItems.value[(index + offset + count) % count]
    if (neighbour) {
      const img = new Image()
      img.src = neighbour.preview
    }
  }
}

function getFocusableElements(): HTMLElement[] {
  if (!lightboxEl.value) return []
  return Array.from(lightboxEl.value.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'))
    .filter((el) => el.offsetParent !== null)
}

function onKeydown(event: KeyboardEvent): void {
  if (activeIndex.value === null) return
  if (event.key === 'Escape') {
    event.preventDefault()
    closeLightbox()
  } else if (event.key === 'ArrowRight') {
    event.preventDefault()
    stepPhoto(1)
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault()
    stepPhoto(-1)
  } else if (event.key === 'Tab') {
    const focusable = getFocusableElements()
    if (!focusable.length) return
    const first = focusable[0]!
    const last = focusable[focusable.length - 1]!
    const current = document.activeElement as HTMLElement | null
    if (event.shiftKey && (current === first || !lightboxEl.value?.contains(current))) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && current === last) {
      event.preventDefault()
      first.focus()
    }
  }
}

function onTouchStart(event: TouchEvent): void {
  const touch = event.changedTouches[0]
  if (!touch) return
  touchStartX = touch.clientX
  touchStartY = touch.clientY
}

function onTouchEnd(event: TouchEvent): void {
  if (showingFullRes.value && zoomedToActual.value) return
  const touch = event.changedTouches[0]
  if (!touch) return
  const deltaX = touch.clientX - touchStartX
  const deltaY = touch.clientY - touchStartY
  if (Math.abs(deltaX) > 48 && Math.abs(deltaX) > Math.abs(deltaY) * 1.4) {
    stepPhoto(deltaX < 0 ? 1 : -1)
  }
}

watch(activeIndex, (index, previous) => {
  if (typeof window === 'undefined') return
  if (index !== null && previous === null) {
    document.documentElement.classList.add('pg-lightbox-open')
    window.addEventListener('keydown', onKeydown)
    void nextTick(() => {
      closeButtonEl.value?.focus({ preventScroll: true })
      preloadAdjacentPreviews()
    })
  } else if (index === null && previous !== null) {
    document.documentElement.classList.remove('pg-lightbox-open')
    window.removeEventListener('keydown', onKeydown)
    void nextTick(() => lastTriggerEl?.focus({ preventScroll: true }))
  }
})

onMounted(() => {
  window.addEventListener('popstate', onPopState)
})

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') {
    document.documentElement.classList.remove('pg-lightbox-open')
    window.removeEventListener('keydown', onKeydown)
    window.removeEventListener('popstate', onPopState)
  }
})
</script>

<template>
  <div id="gallery" class="pg-root">
    <div class="pg-header">
      <h3 class="pg-heading">{{ copy.heading }}</h3>
      <span v-if="allItems.length" class="pg-total">{{ copy.photoCount(allItems.length) }}</span>
    </div>

    <p v-if="!allItems.length" class="pg-empty">{{ copy.empty }}</p>

    <div v-else class="pg-grid">
      <div v-for="(item, index) in allItems" :key="item.fileName" class="pg-card">
        <button type="button" class="pg-card-hit" :aria-label="`${copy.viewPhoto}: ${item.alt}`" @click="openPhoto(index, $event)">
          <img
            :src="thumbSrc(item)"
            :alt="item.alt"
            width="960"
            height="640"
            loading="lazy"
            decoding="async"
            class="pg-card-img"
            @error="failedThumbs[item.fileName] = true"
          >
          <span class="pg-card-overlay" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5" />
            </svg>
          </span>
        </button>
      </div>
    </div>

    <Teleport to="body">
      <Transition name="pg-modal">
        <div
          v-if="activeItem"
          ref="lightboxEl"
          class="pg-lightbox"
          role="dialog"
          aria-modal="true"
          :aria-label="copy.lightboxLabel"
          @click.self="closeLightbox"
        >
          <div class="pg-lightbox-panel" @touchstart.passive="onTouchStart" @touchend.passive="onTouchEnd">
            <header class="pg-lightbox-bar">
              <div class="pg-lightbox-meta">
                <span class="pg-lightbox-counter">{{ (activeIndex ?? 0) + 1 }} / {{ allItems.length }}</span>
                <span v-if="showingFullRes" class="pg-lightbox-res">{{ naturalSize.width }} × {{ naturalSize.height }}</span>
              </div>
              <button ref="closeButtonEl" type="button" class="pg-icon-button pg-close" :aria-label="copy.close" :title="copy.close" @click="closeLightbox">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </header>

            <div class="pg-stage" :class="{ 'pg-stage-zoomed': showingFullRes && zoomedToActual }" @click.self="closeLightbox">
              <button
                v-if="allItems.length > 1"
                type="button"
                class="pg-icon-button pg-nav pg-prev"
                :aria-label="copy.previous"
                :title="copy.previous"
                @click="stepPhoto(-1)"
              >
                <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>
              </button>

              <div class="pg-image-frame" :class="{ 'pg-image-frame-zoomed': showingFullRes && zoomedToActual }">
                <img
                  :key="activeItem.fileName"
                  :src="showingFullRes ? activeItem.full : activeItem.preview"
                  :alt="activeItem.alt"
                  :style="showingFullRes && zoomedToActual ? { width: `${naturalSize.width}px`, maxWidth: 'none', maxHeight: 'none' } : undefined"
                  class="pg-stage-img"
                  :class="{ 'pg-stage-img-zoomable': showingFullRes }"
                  :title="showingFullRes ? (zoomedToActual ? copy.fitHint : copy.zoomHint) : undefined"
                  draggable="false"
                  @click="toggleImageZoom"
                >
              </div>

              <button
                v-if="allItems.length > 1"
                type="button"
                class="pg-icon-button pg-nav pg-next"
                :aria-label="copy.next"
                :title="copy.next"
                @click="stepPhoto(1)"
              >
                <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
              </button>

              <div v-if="loadingFullRes" class="pg-loading-pill" role="status" aria-live="polite">
                <span class="button-spinner pg-spinner" aria-hidden="true" />
                <span>{{ copy.loadingFull }}</span>
              </div>
            </div>

            <footer class="pg-lightbox-footer">
              <div class="pg-lightbox-actions">
                <p v-if="fullResError" class="pg-full-error" role="alert">
                  {{ fullResError }}
                  <button type="button" class="pg-action pg-action-secondary pg-retry" @click="loadFullResolution">{{ copy.viewFull }}</button>
                </p>

                <a :href="activeItem.full" target="_blank" rel="noopener" class="pg-action pg-action-secondary">
                  <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" />
                  </svg>
                  <span>{{ copy.openOriginal }}</span>
                </a>

                <a :href="activeItem.full" :download="activeItem.fileName" class="pg-action pg-action-download">
                  <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M12 3v12m0 0 4-4m-4 4-4-4M5 20h14" />
                  </svg>
                  <span>{{ copy.downloadOriginal }}</span>
                </a>
              </div>
            </footer>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
:global(html.pg-lightbox-open),:global(html.pg-lightbox-open body){overflow:hidden!important;scrollbar-gutter:auto}
.pg-root{margin-top:var(--space-4);scroll-margin-top:5rem}
.pg-header{display:flex;align-items:baseline;justify-content:space-between;gap:var(--space-4);flex-wrap:wrap}
.pg-heading{margin:0;font-size:clamp(1.25rem,2.2vw,1.6rem);font-weight:400;letter-spacing:-.015em}
.pg-total{color:var(--muted);font-size:.8125rem;white-space:nowrap}
.pg-empty{margin:var(--space-5) 0;color:var(--muted);font-size:.9rem}
.pg-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--space-5);margin-top:var(--space-5)}
.pg-card{position:relative;min-width:0}
.pg-card-hit{position:relative;display:block;width:100%;min-block-size:0;padding:0;border:0;border-radius:16px;overflow:hidden;background:var(--soft);aspect-ratio:3/2;cursor:zoom-in}
.pg-card-img{display:block;width:100%;height:100%;object-fit:cover;transition:transform .45s cubic-bezier(.22,1,.36,1)}
.pg-card-hit:hover .pg-card-img,.pg-card-hit:focus-visible .pg-card-img{transform:scale(1.035)}
.pg-card-overlay{position:absolute;inset:0;display:flex;align-items:flex-end;justify-content:flex-end;padding:.75rem;background:linear-gradient(180deg,transparent 60%,oklch(15% .01 80 / .35));opacity:0;transition:opacity .2s ease;color:#fff}
.pg-card-overlay svg{box-sizing:content-box;padding:.5rem;border-radius:50%;background:oklch(100% 0 0 / .2);backdrop-filter:blur(6px)}
.pg-card-hit:hover .pg-card-overlay,.pg-card-hit:focus-visible .pg-card-overlay{opacity:1}
.pg-lightbox{position:fixed;inset:0;z-index:3000;display:flex;background:oklch(10% .005 80);color:#fff}
.pg-lightbox-panel{position:relative;width:100%;height:100dvh;max-height:100dvh;overflow:hidden}
.pg-lightbox-bar{position:absolute;top:0;left:0;right:0;z-index:3;display:flex;align-items:center;justify-content:space-between;gap:var(--space-4);padding:1rem 1.25rem;pointer-events:none}
.pg-lightbox-bar>*{pointer-events:auto}
.pg-lightbox-meta{display:flex;align-items:center;gap:.75rem;padding:.4rem .85rem;border:1px solid oklch(100% 0 0 / .14);border-radius:999px;background:oklch(14% .008 80 / .68);backdrop-filter:blur(10px);font-size:.8125rem;color:oklch(100% 0 0 / .9);font-variant-numeric:tabular-nums}
.pg-lightbox-res{font-size:.72rem;color:oklch(100% 0 0 / .65)}
.pg-icon-button{display:inline-flex;align-items:center;justify-content:center;width:2.75rem;min-width:2.75rem;min-block-size:2.75rem;min-height:2.75rem;padding:0;border:1px solid oklch(100% 0 0 / .18);border-radius:999px;background:oklch(14% .008 80 / .68);backdrop-filter:blur(10px);color:#fff;cursor:pointer;transition:background-color .18s ease}
.pg-icon-button:hover{background:oklch(28% .01 80 / .85)}
.pg-icon-button:focus-visible,.pg-action:focus-visible{outline-color:#fff}
.pg-stage{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;overflow:hidden}
.pg-image-frame{display:flex;align-items:center;justify-content:center;width:100%;height:100%;overflow:hidden}
.pg-image-frame-zoomed{align-items:flex-start;justify-content:flex-start;overflow:auto}
.pg-stage-img{display:block;width:100%;height:100%;max-width:100%;max-height:100%;object-fit:contain;border-radius:0;user-select:none}
.pg-stage-img-zoomable{cursor:zoom-in}
.pg-image-frame-zoomed .pg-stage-img-zoomable{cursor:zoom-out}
.pg-nav{position:absolute;top:50%;transform:translateY(-50%);z-index:2}
.pg-prev{left:1rem}
.pg-next{right:1rem}
.pg-loading-pill{position:absolute;bottom:5.5rem;left:50%;transform:translateX(-50%);z-index:3;display:inline-flex;align-items:center;gap:.6rem;padding:.55rem .95rem;border-radius:999px;background:oklch(20% .01 80 / .9);border:1px solid oklch(100% 0 0 / .2);font-size:.8rem;white-space:nowrap}
.pg-spinner{border-color:oklch(100% 0 0 / .3);border-top-color:#fff}
.pg-lightbox-footer{position:absolute;bottom:1rem;left:50%;transform:translateX(-50%);z-index:3;width:max-content;max-width:calc(100vw - 2rem);padding:.5rem;border:1px solid oklch(100% 0 0 / .14);border-radius:calc(var(--control-radius) + .25rem);background:oklch(14% .008 80 / .72);backdrop-filter:blur(12px)}
.pg-lightbox-actions{display:flex;flex-wrap:wrap;justify-content:center;gap:.5rem}
.pg-action{display:inline-flex;align-items:center;justify-content:center;gap:.5rem;min-block-size:2.75rem;min-height:2.75rem;padding:.55rem .95rem;border:1px solid transparent;border-radius:var(--control-radius);font-size:.8125rem;line-height:1.2;text-decoration:none;cursor:pointer;transition:background-color .18s ease,color .18s ease,border-color .18s ease}
.pg-action svg{flex:0 0 auto}
.pg-full-error{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem;flex:1 1 100%;margin:0;padding:0 .25rem .35rem;color:oklch(88% .12 80);font-size:.8rem}
.pg-retry{min-block-size:2rem;min-height:2rem;padding:.3rem .7rem;font-size:.75rem}
.pg-action-secondary{background:transparent;border-color:oklch(100% 0 0 / .24);color:#fff}
.pg-action-secondary:hover{background:oklch(100% 0 0 / .12)}
.pg-action-download{background:var(--paper);color:var(--ink);border-color:var(--paper)}
.pg-action-download:hover{background:oklch(92% 0 0)}

.pg-modal-enter-active,.pg-modal-leave-active{transition:opacity .2s ease}
.pg-modal-enter-from,.pg-modal-leave-to{opacity:0}
@media(max-width:900px){
  .pg-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-4)}
}
@media(max-width:560px){
  .pg-grid{grid-template-columns:minmax(0,1fr)}
  .pg-lightbox-bar{padding:.75rem}
  .pg-prev{left:.5rem}
  .pg-next{right:.5rem}
  .pg-lightbox-footer{bottom:.75rem;max-width:calc(100vw - 1.5rem)}
  .pg-lightbox-actions{width:100%}
  .pg-lightbox-actions .pg-action{flex:1 1 auto}
}
@media(hover:none){
  .pg-card-overlay{opacity:1;background:linear-gradient(180deg,transparent 72%,oklch(15% .01 80 / .28))}
}
@media(prefers-reduced-motion:reduce){
  .pg-card-img,.pg-action,.pg-modal-enter-active,.pg-modal-leave-active{transition:none}
}
</style>
