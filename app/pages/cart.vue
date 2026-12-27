<script setup lang="ts">
import type { CartItemInput, PricedItem } from '../../shared/types/api'

type CatalogVariant = NonNullable<ReturnType<typeof useCatalog>['catalog']['value']>['products'][number]['variants'][number]

const { locale, localizedPath, t } = useLocale()
const cart = useCart()
const { catalog } = useCatalog()
const { isPreview, generatedAt } = usePreview()
const { quote, pending, error, stale, priceChanged, refresh } = useQuote()
const actionError = ref<string | null>(null)
const actionVariantId = ref<string | null>(null)

const catalogVariants = computed(() => catalog.value?.products.flatMap((product) => product.variants) ?? [])
const displayItems = computed(() => cart.items.value.map((item) => ({
  item,
  priced: quote.value?.items.find((candidate) => candidate.variantId === item.variantId),
  variant: catalogVariants.value.find((candidate) => candidate.id === item.variantId),
})))
const hasUnavailableItems = computed(() => displayItems.value.some(({ priced, variant }) => !priced || variant?.available === false))
const errorMessage = computed(() => {
  const code = actionError.value || error.value
  if (!code) return ''
  if (code === 'unknown_variant') return t('errorUnknownVariant')
  if (code === 'variant_unavailable') return t('errorVariantUnavailable')
  if (code === 'quantity_limit' || code === 'total_limit') return t('errorQuantityLimit')
  if (code === 'validation_failed' || code === 'invalid_item') return t('errorValidation')
  return t('errorNetwork')
})
const summaryErrors = computed(() => errorMessage.value ? [{
  message: errorMessage.value,
  ...(actionError.value && actionVariantId.value ? { fieldId: `quantity-${actionVariantId.value}` } : {}),
}] : [])
const checkoutDisabled = computed(() => isPreview.value || pending.value || hasUnavailableItems.value || Boolean(error.value) || !quote.value)

watch(() => JSON.stringify(cart.items.value), (serialized) => {
  void refresh(JSON.parse(serialized) as CartItemInput[])
}, { immediate: true })
watch(locale, () => void refresh(cart.items.value))
watch(catalog, () => {
  if (isPreview.value && cart.items.value.length) void refresh(cart.items.value)
})

function setQuantity(variantId: string, quantity: number): void {
  const result = cart.setQuantity(variantId, quantity)
  actionError.value = result.ok ? null : result.code || 'invalid_item'
  actionVariantId.value = result.ok ? null : variantId
}

function remove(variantId: string): void {
  cart.remove(variantId)
  actionError.value = null
  actionVariantId.value = null
}

function variantName(priced: PricedItem | undefined, variant: CatalogVariant | undefined): string {
  return priced?.colourLabel || variant?.colourLabel || t('unavailableProduct')
}

function modelName(priced: PricedItem | undefined, variant: CatalogVariant | undefined): string {
  return priced?.modelLabel || variant?.modelLabel || t('unavailable')
}
</script>

<template>
  <main id="shop-flow" class="cart-page">
    <div class="shop-page">
      <header class="page-header">
        <h1 id="page-heading" class="page-heading" data-page-heading tabindex="-1">{{ t('cartHeading') }}</h1>
        <p class="page-intro">{{ t('cartIntro') }}</p>
      </header>

      <PreviewNotice v-if="isPreview" :generated-at="generatedAt" />
      <aside v-if="cart.storageNotice.value" class="status-warning" role="status">
        <span>{{ t('invalidStorage') }}</span>
        <button type="button" class="text-button" @click="cart.dismissStorageNotice">{{ t('dismiss') }}</button>
      </aside>
      <ErrorSummary :title="t('quoteError')" :errors="summaryErrors" />
      <p v-if="priceChanged" class="status-warning" role="status">{{ t('priceChanged') }}</p>
      <p v-if="stale" class="status-warning" role="status">{{ t('quoteStale') }}</p>

      <section v-if="cart.items.value.length" class="cart-layout" :aria-label="t('cartItems')">
        <ul class="cart-list">
          <li v-for="{ item, priced, variant } in displayItems" :key="item.variantId" class="cart-item">
            <span class="cart-item-swatch" :style="{ '--swatch': priced?.swatch || variant?.swatch }" aria-hidden="true" />
            <div class="cart-item-content">
              <div class="cart-item-heading">
                <div>
                  <h2>{{ variantName(priced, variant) }}</h2>
                  <p class="cart-item-detail">{{ modelName(priced, variant) }}</p>
                </div>
                <span v-if="!priced || variant?.available === false" class="status-danger">{{ t('unavailable') }}</span>
              </div>
              <div class="cart-item-actions">
                <QuantityStepper
                  :id="`quantity-${item.variantId}`"
                  :model-value="item.quantity"
                  :label="t('quantity')"
                  :max="variant?.maxQuantity || 10"
                  :disabled="variant?.available === false"
                  @update:model-value="setQuantity(item.variantId, $event)"
                />
                <button type="button" class="remove-button" :aria-label="`${t('remove')}, ${variantName(priced, variant)}`" @click="remove(item.variantId)">
                  {{ t('remove') }}
                </button>
              </div>
              <dl v-if="priced" class="cart-price-list">
                <div><dt>{{ t('unitPrice') }}</dt><dd>{{ formatMoney(priced.unitCurrent, locale) }}</dd></div>
                <div><dt>{{ t('lineTotal') }}</dt><dd>{{ formatMoney(priced.lineTotal, locale) }}</dd></div>
              </dl>
              <p v-else class="status-warning">{{ t('unavailableProduct') }}</p>
            </div>
          </li>
        </ul>

        <aside class="cart-summary">
          <h2>{{ t('subtotal') }}</h2>
          <div class="cart-subtotal">
            <span>{{ t('subtotal') }}</span>
            <strong>{{ quote ? formatMoney(quote.subtotal, locale) : t('catalogLoading') }}</strong>
          </div>
          <p class="cart-summary-note">{{ t('deliveryAtCheckout') }}</p>
          <NuxtLink v-if="!checkoutDisabled" class="primary-button" :to="localizedPath('/checkout', locale)">
            {{ t('checkout') }}
          </NuxtLink>
          <button v-else type="button" class="primary-button" disabled>{{ t('checkout') }}</button>
          <p v-if="pending" class="cart-summary-note" role="status">{{ t('catalogLoading') }}</p>
        </aside>
      </section>

      <section v-else class="empty-cart">
        <h2>{{ t('emptyCart') }}</h2>
        <p>{{ t('emptyCartHelp') }}</p>
        <NuxtLink class="primary-button" :to="localizedPath('/', locale)">{{ t('continueShopping') }}</NuxtLink>
      </section>
    </div>
  </main>
</template>
