<script setup>
const route = useRoute()
const isViewer = computed(() => route.path === '/')
const { restoreSession } = useGoogleAuth()

watch(isViewer, (viewing) => {
  document.body.classList.toggle('shop-open', !viewing)
  window.__viewer?.setSuspended?.(!viewing)
  if (viewing) {
    requestAnimationFrame(() => window.dispatchEvent(new Event('resize')))
  }
}, { immediate: true, flush: 'post' })

onMounted(() => {
  restoreSession()
})
</script>

<template>
  <div>
    <ViewerConfigurator v-show="isViewer" />
    <NuxtPage />
  </div>
</template>
