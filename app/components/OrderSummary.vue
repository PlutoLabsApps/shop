<script setup>
import { ALCANTARA_COLOURS } from '~/composables/useShop'

defineProps({
  heading: { type: String, default: 'Your selection' },
})

const { order } = useShop()
</script>

<template>
  <div class="order-summary" :aria-label="heading">
    <h2 class="summary-heading">{{ heading }}</h2>
    <div class="summary-product" v-if="order">
      <span
        class="summary-swatch"
        :style="{ '--swatch': ALCANTARA_COLOURS[order.colour]?.swatch || '#abb0b5' }"
        aria-hidden="true"
      />
      <div>
        <p class="summary-name">Alcantara sticker · {{ order.colourLabel }}</p>
        <p class="summary-detail">For {{ order.layoutLabel }}</p>
      </div>
    </div>
    <div class="summary-price-row" v-if="order">
      <span class="summary-price-label">Product price</span>
      <div>
        <strong class="summary-price">{{ formatCzk(order.price.current) }}</strong>
        <span class="summary-sale" v-show="order.price.onSale">
          <del>{{ formatCzk(order.price.base) }}</del> · −50%
        </span>
      </div>
    </div>
  </div>
</template>
