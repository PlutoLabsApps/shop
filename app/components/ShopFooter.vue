<script setup lang="ts">
const { locale, localizedPath, t } = useLocale()
const year = new Date().getFullYear()
</script>

<template>
  <footer class="shop-footer">
    <div class="shop-footer-brand">
      <span>© {{ year }} Pluto Labs s.r.o.</span>
      <span class="shop-footer-copy">{{ t('footerCredit') }}</span>
    </div>
    <nav class="shop-footer-links" :aria-label="t('legalNavigation')">
      <NuxtLink :to="localizedPath('/', locale)">{{ t('configurator') }}</NuxtLink>
      <NuxtLink :to="localizedPath('/track', locale)">{{ t('trackOrder') }}</NuxtLink>
      <NuxtLink :to="localizedPath('/reklamace', locale)">{{ t('claims') }}</NuxtLink>
      <NuxtLink :to="localizedPath('/terms', locale)">{{ t('terms') }}</NuxtLink>
      <NuxtLink :to="localizedPath('/privacy-policy', locale)">{{ t('privacy') }}</NuxtLink>
    </nav>
  </footer>
</template>
