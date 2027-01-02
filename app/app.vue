<script setup lang="ts">
const route = useRoute()
const isViewer = computed(() => route.path === '/' || route.path === '/en')
const isAdminRoute = computed(() => route.path === '/admin' || route.path.startsWith('/admin/') || route.path === '/en/admin' || route.path.startsWith('/en/admin/'))
const hasStorefrontChrome = computed(() => !isAdminRoute.value)
const hasVisitedViewer = ref(isViewer.value)
const { restoreSession } = useGoogleAuth()
const { t } = useLocale(true)
const skipTarget = ref('#page-heading')
function animatePageContent(): void {
  if (typeof route.meta.viewTransition === 'object' && route.meta.viewTransition.enabled === false) return
  if ((document as Partial<Document>).startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const page = Array.from(document.querySelectorAll<HTMLElement>('.shop-shell-main > main'))
    .find((element) => getComputedStyle(element).display !== 'none')
  if (page?.id === 'viewer' && !document.getElementById('loading')?.classList.contains('done')) return
  page?.animate([
    { opacity: 0, transform: 'translateY(14px)' },
    { opacity: 1, transform: 'translateY(0)' },
  ], { duration: 420, easing: 'cubic-bezier(.22,1,.36,1)' })
}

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

watch(() => route.fullPath, () => {
  void focusPageHeading()
}, { flush: 'post' })

useNuxtApp().hook('page:finish', animatePageContent)

onMounted(() => {
  void restoreSession()
  void focusPageHeading()
})
</script>

<template>
  <div class="shop-shell" :class="{ 'is-viewer': isViewer, 'has-storefront-topbar': hasStorefrontChrome }">
    <div class="shop-shell-main">
      <a class="skip-link" :href="skipTarget" @click.prevent="focusPageHeading(false)">{{ t('skipToContent') }}</a>
      <ShopTopbar v-if="hasStorefrontChrome" />
      <ViewerConfigurator v-if="isViewer || hasVisitedViewer" v-show="isViewer" />
      <NuxtPage />
      <ProductDescription v-if="isViewer" />
      <ShopFooter v-if="hasStorefrontChrome" />
    </div>
  </div>
</template>
