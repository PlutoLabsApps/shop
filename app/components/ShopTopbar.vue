<script setup lang="ts">
const { locale, localizedPath, setLocale, t } = useLocale()
const { itemCount } = useCart()
const { isSignedIn, loginWithGoogle, logoutGoogle, googleLoading } = useGoogleAuth()

const nextLocale = computed(() => locale.value === 'en' ? 'cs' : 'en')
</script>

<template>
  <header class="shop-topbar">
    <NuxtLink :to="localizedPath('/', locale)" class="shop-topbar-brand">
      <span class="shop-topbar-brand-text">SHOP.PLUTOLABS</span>
      <img src="/logo-solid-black.svg" alt="SHOP.PLUTOLABS" class="shop-topbar-icon">
    </NuxtLink>

    <nav class="shop-topbar-actions" :aria-label="t('primaryNavigation')">
      <NuxtLink :to="localizedPath('/cart', locale)" class="shop-topbar-action shop-topbar-cart" :aria-label="t('cart')">
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
          <path d="M3 4h2l2.2 11.2a1.5 1.5 0 0 0 1.47 1.2h8.9a1.5 1.5 0 0 0 1.46-1.16L20.5 7H6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
          <circle cx="9.5" cy="20" r="1.25" fill="currentColor" />
          <circle cx="17.5" cy="20" r="1.25" fill="currentColor" />
        </svg>
        <span class="shop-topbar-cart-count" :aria-label="t('cartQuantity')">{{ itemCount }}</span>
      </NuxtLink>

      <button
        type="button"
        class="shop-topbar-action"
        :aria-label="t('account')"
        :title="isSignedIn ? t('signOut') : t('account')"
        :disabled="googleLoading"
        @click="isSignedIn ? logoutGoogle() : loginWithGoogle()"
      >
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
          <circle cx="12" cy="8" r="3.75" fill="none" stroke="currentColor" stroke-width="1.7" />
          <path d="M4.5 20c.8-3.6 3.8-5.5 7.5-5.5s6.7 1.9 7.5 5.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
        </svg>
      </button>

      <button
        type="button"
        class="shop-topbar-action shop-topbar-locale"
        :aria-label="t('localeSwitcher')"
        :lang="nextLocale"
        @click="setLocale(nextLocale)"
      >
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
          <circle cx="12" cy="12" r="8.75" fill="none" stroke="currentColor" stroke-width="1.7" />
          <path d="M3.25 12h17.5M12 3.25c2.4 2.4 3.6 5.35 3.6 8.75s-1.2 6.35-3.6 8.75c-2.4-2.4-3.6-5.35-3.6-8.75S9.6 5.65 12 3.25Z" fill="none" stroke="currentColor" stroke-width="1.5" />
        </svg>
        <span>{{ locale === 'en' ? 'EN' : 'CZ' }}</span>
      </button>
    </nav>
  </header>
</template>
