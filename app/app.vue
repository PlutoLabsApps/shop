<script setup lang="ts">
const route = useRoute()
const isViewer = computed(() => route.path === '/' || route.path === '/en')
const hasVisitedViewer = ref(isViewer.value)
const { restoreSession } = useGoogleAuth()
const { showLanguageSuggestion, setLocale, dismissLanguageSuggestion, t } = useLocale(true)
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

watch(() => route.fullPath, () => focusPageHeading(), { flush: 'post' })

onMounted(() => {
  void restoreSession()
  void focusPageHeading()
})
</script>

<template>
  <div class="shop-shell" :class="{ 'is-viewer': isViewer }">
    <a class="skip-link" :href="skipTarget" @click.prevent="focusPageHeading(false)">{{ t('skipToContent') }}</a>
    <ShopHeader />
    <aside v-if="showLanguageSuggestion" class="language-suggestion" lang="en">
      <span>{{ t('languageSuggestion') }}</span>
      <button type="button" @click="setLocale('en')">{{ t('useEnglish') }}</button>
      <button type="button" lang="cs" @click="dismissLanguageSuggestion">{{ t('dismissSuggestion') }}</button>
    </aside>
    <ViewerConfigurator v-if="isViewer || hasVisitedViewer" v-show="isViewer" />
    <NuxtPage />
    <ShopFooter />
  </div>
</template>
