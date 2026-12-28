<script setup lang="ts">
defineProps<{ drawerOpen: boolean }>()
const emit = defineEmits<{ close: [], navigate: [] }>()

function onNavClick(event: MouseEvent): void {
  if ((event.target as Element | null)?.closest('a')) emit('navigate')
}

const { locale, localizedPath, t } = useLocale()
const { itemCount } = useCart()
const closeButton = ref<HTMLButtonElement | null>(null)

defineExpose({
  focusClose: () => closeButton.value?.focus({ preventScroll: true }),
})
</script>

<template>
  <aside
    id="shop-sidebar"
    class="shop-sidebar"
    :class="{ 'is-drawer-open': drawerOpen }"
    :role="drawerOpen ? 'dialog' : undefined"
    :aria-modal="drawerOpen ? 'true' : undefined"
    :aria-label="drawerOpen ? t('menuNavigation') : undefined"
  >
    <div class="shop-sidebar-inner">
      <div class="shop-sidebar-header">
        <NuxtLink :to="localizedPath('/', locale)" class="shop-brand shop-sidebar-brand" :aria-label="t('brand')">
          {{ t('brand') }}
        </NuxtLink>
        <button
          ref="closeButton"
          type="button"
          class="sidebar-close-button"
          :aria-label="t('closeMenu')"
          @click="emit('close')"
        >
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
            <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
          </svg>
        </button>
      </div>

      <nav class="shop-sidebar-nav" :aria-label="t('primaryNavigation')">
        <ul class="sidebar-link-list" @click="onNavClick">
          <li>
            <NuxtLink :to="localizedPath('/', locale)" class="sidebar-link">
              <span>{{ t('configurator') }}</span>
            </NuxtLink>
          </li>
          <li>
            <NuxtLink :to="localizedPath('/cart', locale)" class="sidebar-link sidebar-cart-link">
              <span>{{ t('cart') }}</span>
              <span class="cart-badge" :aria-label="t('cartQuantity')">{{ itemCount }}</span>
            </NuxtLink>
          </li>
          <li>
            <NuxtLink :to="localizedPath('/track', locale)" class="sidebar-link">
              <span>{{ t('trackOrder') }}</span>
            </NuxtLink>
          </li>
        </ul>
      </nav>

      <div class="shop-sidebar-locale">
        <LocaleSwitcher />
      </div>

      <nav class="shop-sidebar-legal" :aria-label="t('legalNavigation')">
        <ul class="sidebar-link-list" @click="onNavClick">
          <li>
            <NuxtLink :to="localizedPath('/terms', locale)" class="sidebar-link sidebar-legal-link">
              {{ t('terms') }}
            </NuxtLink>
          </li>
          <li>
            <NuxtLink :to="localizedPath('/privacy-policy', locale)" class="sidebar-link sidebar-legal-link">
              {{ t('privacy') }}
            </NuxtLink>
          </li>
        </ul>
      </nav>
    </div>
  </aside>
</template>
