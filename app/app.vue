<script setup>
const route = useRoute()
const isViewer = computed(() => route.path === '/')
const hasVisitedViewer = ref(isViewer.value)
const { restoreSession } = useGoogleAuth()

watch(isViewer, (viewing) => {
  if (viewing) hasVisitedViewer.value = true
  if (import.meta.client) {
    document.body.classList.toggle('shop-open', !viewing)
    window.__viewer?.setSuspended?.(!viewing)
    if (viewing) {
      requestAnimationFrame(() => window.dispatchEvent(new Event('resize')))
    }
  }
}, { immediate: true, flush: 'post' })

onMounted(() => {
  restoreSession()
})
</script>

<template>
  <div>
    <ViewerConfigurator v-if="isViewer || hasVisitedViewer" v-show="isViewer" />
    <NuxtPage />
  </div>
</template>
