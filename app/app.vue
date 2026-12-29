<script setup lang="ts">
const route = useRoute()
const isViewer = computed(() => route.path === '/' || route.path === '/en')
const isAdminRoute = computed(() => route.path === '/admin' || route.path.startsWith('/admin/') || route.path === '/en/admin' || route.path.startsWith('/en/admin/'))
const hasStorefrontChrome = computed(() => !isAdminRoute.value)
const hasVisitedViewer = ref(isViewer.value)
const { restoreSession } = useGoogleAuth()
const { t } = useLocale(true)
const skipTarget = ref('#page-heading')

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
      <section v-if="isViewer" class="product-description" :aria-labelledby="'product-description-heading'">
        <div class="product-description-inner">
          <h2 id="product-description-heading" class="product-description-title">{{ t('productDescriptionHeading') }}</h2>
          <p class="product-description-text">{{ t('productDescriptionPlaceholder') }}</p>
        </div>
      </section>
      <ShopFooter v-if="hasStorefrontChrome" />
    </div>
  </div>
</template>
