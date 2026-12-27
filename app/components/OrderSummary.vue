<script setup lang="ts">
withDefaults(defineProps<{ heading?: string }>(), { heading: '' })
const { locale, t } = useLocale()
const { selectedVariant } = useShop()
</script>

<template>
  <div class="order-summary" :aria-label="heading || t('orderSummaryHeading')">
    <h2 class="summary-heading">{{ heading || t('orderSummaryHeading') }}</h2>
    <template v-if="selectedVariant">
      <div class="summary-product">
        <span class="summary-swatch" :style="{ '--swatch': selectedVariant.swatch }" aria-hidden="true" />
        <div>
          <p class="summary-name">{{ selectedVariant.colourLabel }}</p>
          <p class="summary-detail">{{ selectedVariant.modelLabel }}</p>
        </div>
      </div>
      <div class="summary-price-row">
        <span class="summary-price-label">{{ t('productPrice') }}</span>
        <div>
          <strong class="summary-price">{{ formatMoney(selectedVariant.unitCurrent, locale) }}</strong>
          <span v-if="selectedVariant.unitList.amountMinor !== selectedVariant.unitCurrent.amountMinor" class="summary-sale">
            <del>{{ formatMoney(selectedVariant.unitList, locale) }}</del>
          </span>
        </div>
      </div>
    </template>
    <p v-else class="summary-detail">{{ t('catalogLoading') }}</p>
  </div>
</template>
