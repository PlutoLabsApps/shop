<script setup lang="ts">
useHead({ htmlAttrs: { lang: 'en' }, meta: [{ name: 'robots', content: 'noindex,nofollow,noarchive' }] })
await navigateTo('/admin/orders', { replace: true })
</script>

<template>
  <main class="admin-page">
    <h1 id="page-heading" data-page-heading tabindex="-1">Opening shop administration</h1>
  </main>
</template>
