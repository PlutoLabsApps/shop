<script setup lang="ts">
const { locale, localizedPath, t } = useLocale()
const { itemCount } = useCart()
</script>

<template>
  <header class="shop-header">
    <NuxtLink :to="localizedPath('/', locale)" class="shop-brand" :aria-label="t('brand')">
      {{ t('brand') }}
    </NuxtLink>
    <nav class="shop-navigation" :aria-label="t('primaryNavigation')">
      <NuxtLink :to="localizedPath('/cart', locale)" class="cart-link">
        <span>{{ t('cart') }}</span>
        <span class="cart-badge" :aria-label="t('cartQuantity')">{{ itemCount }}</span>
      </NuxtLink>
      <LocaleSwitcher />
    </nav>
  </header>
</template>
