<script setup lang="ts">
import { customerMessage, customerMessages } from './customerCopy'
import PaymentPlaceholder from './PaymentPlaceholder.vue'

defineProps<{ errors: Record<string, string> }>()
const emit = defineEmits<{ back: [], submit: [] }>()
const { locale, localizedPath } = useLocale()
const {
  form,
  quote,
  quotePending,
  quoteNotices,
  submitting,
  clearFieldError,
} = useCheckout()
const copy = computed(() => customerMessages[locale.value])
const vatTreatment = computed(() => {
  const totals = quote.value?.totals
  if (!totals) return ''
  if (!totals.vatPayer) return copy.value.vatNotCharged
  return customerMessage(locale.value, 'vatIncluded', {
    rate: new Intl.NumberFormat(locale.value === 'cs' ? 'cs-CZ' : 'en-CZ').format(totals.vatRateBps / 100),
  })
})
const notices = computed(() => quoteNotices.value.map((code) => {
  if (code === 'price_changed') return copy.value.priceChanged
  if (code === 'availability_changed') return copy.value.availabilityChanged
  return copy.value.feedStaleWarning
}))
</script>

<template>
  <form class="checkout-form review-form" aria-labelledby="review-step-heading" novalidate @submit.prevent="emit('submit')">
    <div class="review-progress" :hidden="!quotePending">
      <progress :aria-label="copy.quoteUpdating" />
      <p>{{ copy.quoteUpdating }}</p>
    </div>
    <p v-for="notice in notices" :key="notice" class="status-warning" role="status">{{ notice }}</p>

    <section v-if="quote" class="review-section" aria-labelledby="review-items-heading">
      <h3 id="review-items-heading">{{ copy.orderItems }}</h3>
      <ul class="review-items">
        <li v-for="item in quote.items" :key="item.variantId">
          <div class="review-item-heading">
            <div>
              <h4>{{ item.colourLabel }}</h4>
              <p>{{ item.name }}, {{ item.modelLabel }}</p>
            </div>
            <strong>{{ formatMoney(item.lineTotal, locale) }}</strong>
          </div>
          <dl class="review-item-details">
            <div><dt>{{ copy.quantity }}</dt><dd>{{ item.quantity }}</dd></div>
            <div><dt>{{ copy.unitPrice }}</dt><dd>{{ formatMoney(item.unitCurrent, locale) }}</dd></div>
            <div><dt>{{ copy.lineTotal }}</dt><dd>{{ formatMoney(item.lineTotal, locale) }}</dd></div>
          </dl>
        </li>
      </ul>
    </section>

    <section v-if="quote?.delivery" class="review-section" aria-labelledby="review-destination-heading">
      <h3 id="review-destination-heading">{{ copy.destination }}</h3>
      <p><strong>{{ quote.delivery.label }}</strong></p>
      <p>{{ quote.delivery.destinationLabel }}</p>
    </section>

    <dl v-if="quote?.totals" class="review-totals">
      <div><dt>{{ copy.subtotal }}</dt><dd>{{ formatMoney(quote.totals.subtotal, locale) }}</dd></div>
      <div><dt>{{ copy.shipping }}</dt><dd>{{ formatMoney(quote.totals.shipping, locale) }}</dd></div>
      <div><dt>{{ copy.vat }}</dt><dd>{{ formatMoney(quote.totals.vat, locale) }}</dd></div>
      <div class="review-grand-total"><dt>{{ copy.total }}</dt><dd>{{ formatMoney(quote.totals.total, locale) }}</dd></div>
    </dl>
    <p v-if="quote?.totals" class="field-hint">{{ vatTreatment }}</p>

    <PaymentPlaceholder />

    <div class="terms-field">
      <input id="checkout-terms" v-model="form.termsAccepted" name="termsAccepted" type="checkbox" required :aria-invalid="Boolean(errors['checkout-terms'])" :aria-describedby="errors['checkout-terms'] ? 'checkout-terms-error' : 'checkout-terms-description'" @change="clearFieldError('checkout-terms')">
      <label for="checkout-terms">
        <span id="checkout-terms-description">
          {{ copy.termsAcceptPrefix }}
          <NuxtLink :to="localizedPath('/terms', locale)" target="_blank" rel="noopener noreferrer">{{ copy.termsLink }}</NuxtLink>
          {{ copy.termsAcceptAnd }}
          <NuxtLink :to="localizedPath('/privacy-policy', locale)" target="_blank" rel="noopener noreferrer">{{ copy.privacyLink }}</NuxtLink>{{ copy.termsAcceptSuffix }}
        </span>
      </label>
      <p v-if="errors['checkout-terms']" id="checkout-terms-error" class="field-error">{{ errors['checkout-terms'] }}</p>
    </div>

    <div class="checkout-actions">
      <button type="button" class="secondary-button" :disabled="submitting" enterkeyhint="previous" @click="emit('back')">{{ copy.back }}</button>
      <button type="submit" class="primary-button" :disabled="submitting || quotePending || !quote?.totals" enterkeyhint="done">
        {{ submitting ? copy.placingOrder : copy.placeOrder }}
      </button>
    </div>
  </form>
</template>
