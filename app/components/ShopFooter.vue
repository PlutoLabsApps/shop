<script setup lang="ts">
const { locale, localizedPath, t } = useLocale()
</script>

<template>
  <footer class="shop-footer">
    <span>{{ t('brand') }}</span>
    <nav :aria-label="t('legalNavigation')">
      <NuxtLink :to="localizedPath('/terms', locale)">{{ t('terms') }}</NuxtLink>
      <NuxtLink :to="localizedPath('/privacy-policy', locale)">{{ t('privacy') }}</NuxtLink>
    </nav>
  </footer>
</template>
