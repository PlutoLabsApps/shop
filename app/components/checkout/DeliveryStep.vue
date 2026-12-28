<script setup lang="ts">
import type { DeliveryMethod } from '../../../shared/types/api'
import { customerMessages, deliveryMethodMessage } from './customerCopy'
import PacketaPointList from './PacketaPointList.vue'

const props = defineProps<{ errors: Record<string, string> }>()
const emit = defineEmits<{ back: [], next: [] }>()
const { locale } = useLocale()
const { catalog } = useCatalog()
const { form, delivery, clearFieldError, copyHomeToBilling } = useCheckout()
const copy = computed(() => customerMessages[locale.value])
const copied = ref(false)
const methods: DeliveryMethod[] = ['packeta_box', 'packeta_branch', 'packeta_address']

const methodOptions = computed(() => methods.map((method) => {
  const details = catalog.value?.deliveryMethods.find((candidate) => candidate.id === method)
  return {
    method,
    label: deliveryMethodMessage(locale.value, method),
    price: details?.priceByCountry[delivery.value.countryCode],
  }
}))

function describedBy(fieldId: string): string | undefined {
  return props.errors[fieldId] ? `${fieldId}-error` : undefined
}

function clearEventError(event: Event): void {
  const target = event.target as HTMLInputElement | HTMLSelectElement | null
  if (target?.id) clearFieldError(target.id)
}

function setMethod(method: DeliveryMethod): void {
  delivery.value = {
    ...delivery.value,
    method,
    pointId: '',
    address: { ...delivery.value.address, countryCode: delivery.value.countryCode },
  }
  clearFieldError('delivery-point')
  copied.value = false
}

function setCountry(): void {
  delivery.value = {
    ...delivery.value,
    pointId: '',
    address: { ...delivery.value.address, countryCode: delivery.value.countryCode },
  }
  clearFieldError('delivery-point')
  copied.value = false
}

function copyAddress(): void {
  copyHomeToBilling()
  copied.value = true
}
</script>

<template>
  <form class="checkout-form" aria-labelledby="delivery-step-heading" novalidate @submit.prevent="emit('next')" @input="clearEventError" @change="clearEventError">
    <fieldset class="form-section">
      <legend>{{ copy.deliveryMethod }}</legend>
      <div class="delivery-methods">
        <label v-for="option in methodOptions" :key="option.method" class="delivery-method" :for="`delivery-method-${option.method}`">
          <input
            :id="`delivery-method-${option.method}`"
            type="radio"
            name="deliveryMethod"
            :value="option.method"
            :checked="delivery.method === option.method"
            @change="setMethod(option.method)"
          >
          <span>{{ option.label }}</span>
          <strong v-if="option.price">{{ formatMoney(option.price, locale) }}</strong>
        </label>
      </div>
      <div class="field delivery-country-field">
        <label for="delivery-country">{{ copy.deliveryCountry }} <span class="optional">({{ copy.required }})</span></label>
        <select id="delivery-country" v-model="delivery.countryCode" name="deliveryCountry" autocomplete="shipping country" required @change="setCountry">
          <option value="CZ">{{ copy.countryCZ }}</option>
          <option value="SK">{{ copy.countrySK }}</option>
        </select>
      </div>
    </fieldset>

    <section v-if="delivery.method !== 'packeta_address'" class="form-section" aria-labelledby="pickup-points-heading">
      <h3 id="pickup-points-heading">{{ copy.selectPoint }}</h3>
      <div id="delivery-point" tabindex="-1" :aria-describedby="describedBy('delivery-point')">
        <PacketaPointList
          v-model="delivery.pointId"
          :kind="delivery.method === 'packeta_box' ? 'box' : 'branch'"
          :country-code="delivery.countryCode"
          @update:model-value="clearFieldError('delivery-point')"
        />
      </div>
      <p v-if="errors['delivery-point']" id="delivery-point-error" class="field-error">{{ errors['delivery-point'] }}</p>
    </section>

    <fieldset v-else class="form-section">
      <legend>{{ copy.homeAddressLegend }}</legend>
      <div class="field-grid">
        <div class="field">
          <label for="delivery-street">{{ copy.street }} <span class="optional">({{ copy.required }})</span></label>
          <input id="delivery-street" v-model="delivery.address.street" name="deliveryStreet" type="text" autocomplete="shipping address-line1" maxlength="120" enterkeyhint="next" required :aria-invalid="Boolean(errors['delivery-street'])" :aria-describedby="describedBy('delivery-street')">
          <p v-if="errors['delivery-street']" id="delivery-street-error" class="field-error">{{ errors['delivery-street'] }}</p>
        </div>
        <div class="field">
          <label for="delivery-house-number">{{ copy.houseNumber }} <span class="optional">({{ copy.required }})</span></label>
          <input id="delivery-house-number" v-model="delivery.address.houseNumber" name="deliveryHouseNumber" type="text" autocomplete="off" maxlength="24" enterkeyhint="next" required :aria-invalid="Boolean(errors['delivery-house-number'])" :aria-describedby="describedBy('delivery-house-number')">
          <p v-if="errors['delivery-house-number']" id="delivery-house-number-error" class="field-error">{{ errors['delivery-house-number'] }}</p>
        </div>
        <div class="field field-full">
          <label for="delivery-address-line2">{{ copy.addressLine2 }} <span class="optional">({{ copy.optional }})</span></label>
          <input id="delivery-address-line2" v-model="delivery.address.addressLine2" name="deliveryAddressLine2" type="text" autocomplete="shipping address-line2" maxlength="120" enterkeyhint="next" :aria-invalid="Boolean(errors['delivery-address-line2'])" :aria-describedby="describedBy('delivery-address-line2')">
          <p v-if="errors['delivery-address-line2']" id="delivery-address-line2-error" class="field-error">{{ errors['delivery-address-line2'] }}</p>
        </div>
        <div class="field">
          <label for="delivery-city">{{ copy.city }} <span class="optional">({{ copy.required }})</span></label>
          <input id="delivery-city" v-model="delivery.address.city" name="deliveryCity" type="text" autocomplete="shipping address-level2" maxlength="100" enterkeyhint="next" required :aria-invalid="Boolean(errors['delivery-city'])" :aria-describedby="describedBy('delivery-city')">
          <p v-if="errors['delivery-city']" id="delivery-city-error" class="field-error">{{ errors['delivery-city'] }}</p>
        </div>
        <div class="field">
          <label for="delivery-postal-code">{{ copy.postalCode }} <span class="optional">({{ copy.required }})</span></label>
          <input id="delivery-postal-code" v-model="delivery.address.postalCode" name="deliveryPostalCode" type="text" autocomplete="shipping postal-code" inputmode="numeric" maxlength="6" enterkeyhint="next" required :aria-invalid="Boolean(errors['delivery-postal-code'])" :aria-describedby="describedBy('delivery-postal-code')">
          <p v-if="errors['delivery-postal-code']" id="delivery-postal-code-error" class="field-error">{{ errors['delivery-postal-code'] }}</p>
        </div>
      </div>
      <button type="button" class="text-button copy-address-button" @click="copyAddress">{{ copy.copyHomeToBilling }}</button>
      <p v-if="copied" class="text-status status-success" role="status">{{ copy.copiedHomeToBilling }}</p>
    </fieldset>

    <div class="checkout-actions">
      <button type="button" class="secondary-button" enterkeyhint="previous" @click="emit('back')">{{ copy.back }}</button>
      <button type="submit" class="primary-button" enterkeyhint="next">{{ copy.continueReview }}</button>
    </div>
  </form>
</template>
