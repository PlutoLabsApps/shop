<script setup lang="ts">
const route = useRoute()
const isViewer = computed(() => route.path === '/' || route.path === '/en')
const isAdminRoute = computed(() => route.path === '/admin' || route.path.startsWith('/admin/') || route.path === '/en/admin' || route.path.startsWith('/en/admin/'))
const hasStorefrontChrome = computed(() => !isAdminRoute.value)
const hasVisitedViewer = ref(isViewer.value)
const { restoreSession } = useGoogleAuth()
const { t } = useLocale(true)
const skipTarget = ref('#page-heading')

const drawerOpen = ref(false)
const menuButton = ref<HTMLButtonElement | null>(null)
const sidebarComponent = ref<{ focusClose: () => void } | null>(null)
let desktopQuery: MediaQueryList | null = null

watch(isViewer, (viewing) => {
  if (viewing) hasVisitedViewer.value = true
  if (import.meta.client) {
    document.body.classList.toggle('shop-open', !viewing)
    window.__viewer?.setSuspended?.(!viewing)
    if (viewing) requestAnimationFrame(() => window.dispatchEvent(new Event('resize')))
  }
}, { immediate: true, flush: 'post' })

async function focusPageHeading(preventScroll = true): Promise<void> {
  await nextTick()
  const heading = Array.from(document.querySelectorAll<HTMLElement>('[data-page-heading], main h1'))
    .find((candidate) => candidate.offsetParent !== null)
  if (!heading) return
  if (!heading.id) heading.id = 'page-heading'
  skipTarget.value = `#${heading.id}`
  if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1')
  heading.focus({ preventScroll })
}

function openDrawer(): void {
  if (!hasStorefrontChrome.value || drawerOpen.value) return
  drawerOpen.value = true
  document.body.style.overflow = 'hidden'
  void nextTick(() => sidebarComponent.value?.focusClose())
}

function closeDrawer(restoreFocus = true): void {
  if (!drawerOpen.value) return
  drawerOpen.value = false
  document.body.style.overflow = ''
  if (restoreFocus) void nextTick(() => menuButton.value?.focus({ preventScroll: true }))
}

function onDocumentKeydown(event: KeyboardEvent): void {
  if (!drawerOpen.value) return
  if (event.key === 'Escape') {
    event.preventDefault()
    closeDrawer(true)
    return
  }
  if (event.key === 'Tab') {
    const sidebar = document.getElementById('shop-sidebar')
    if (!sidebar) return
    const focusable = Array.from(sidebar.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex="-1"])'))
      .filter((element) => element.offsetParent !== null)
    if (!focusable.length) return
    const first = focusable[0]!
    const last = focusable[focusable.length - 1]!
    const active = document.activeElement as HTMLElement | null
    if (event.shiftKey && (active === first || !sidebar.contains(active))) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && (active === last || !sidebar.contains(active))) {
      event.preventDefault()
      first.focus()
    }
  }
}

function onDesktopChange(event: MediaQueryListEvent): void {
  if (event.matches) closeDrawer(false)
}

watch(() => route.fullPath, () => {
  closeDrawer(false)
  void focusPageHeading()
}, { flush: 'post' })

watch(hasStorefrontChrome, (hasChrome) => {
  if (!hasChrome) closeDrawer(false)
})

onMounted(() => {
  desktopQuery = window.matchMedia('(min-width: 1024px)')
  desktopQuery.addEventListener('change', onDesktopChange)
  document.addEventListener('keydown', onDocumentKeydown)
  void restoreSession()
  void focusPageHeading()
})

onBeforeUnmount(() => {
  desktopQuery?.removeEventListener('change', onDesktopChange)
  document.removeEventListener('keydown', onDocumentKeydown)
  if (import.meta.client) document.body.style.overflow = ''
})
</script>

<template>
  <div class="shop-shell" :class="{ 'is-viewer': isViewer, 'has-storefront-sidebar': hasStorefrontChrome }">
    <template v-if="hasStorefrontChrome">
      <ShopSidebar
        ref="sidebarComponent"
        :drawer-open="drawerOpen"
        @close="closeDrawer(true)"
        @navigate="closeDrawer(false)"
      />
      <div
        v-if="drawerOpen"
        class="shop-sidebar-backdrop"
        aria-hidden="true"
        @click="closeDrawer(true)"
      />
    </template>

    <div class="shop-shell-main" :inert="drawerOpen ? true : undefined">
      <a class="skip-link" :href="skipTarget" @click.prevent="focusPageHeading(false)">{{ t('skipToContent') }}</a>
      <div v-if="hasStorefrontChrome" class="shop-mobile-bar">
        <button
          ref="menuButton"
          type="button"
          class="shop-menu-button"
          aria-controls="shop-sidebar"
          :aria-expanded="drawerOpen"
          :aria-label="t('menu')"
          @click="openDrawer"
        >
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
            <path d="M4 7h16M4 12h16M4 17h16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
          </svg>
        </button>
      </div>
      <ViewerConfigurator v-if="isViewer || hasVisitedViewer" v-show="isViewer" />
      <NuxtPage />
    </div>
  </div>
</template>
