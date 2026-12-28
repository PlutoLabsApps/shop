<script setup lang="ts">
import { customerMessages } from './customerCopy'
import { mergePrefillFields } from '../../utils/googlePrefill'

const props = defineProps<{ errors: Record<string, string> }>()
const emit = defineEmits<{ next: [] }>()
const { locale } = useLocale()
const { form, clearFieldError } = useCheckout()
const {
  isSignedIn,
  googleLoading,
  loginWithGoogle,
  refreshShippingDetails,
  profileToShippingFields,
} = useGoogleAuth()
const copy = computed(() => customerMessages[locale.value])
const prefillStatus = ref<'done' | 'error' | null>(null)
const previousPrefill = ref<Record<string, string>>({})

function describedBy(fieldId: string, hintId?: string): string | undefined {
  const ids = [hintId, props.errors[fieldId] ? `${fieldId}-error` : undefined].filter(Boolean)
  return ids.length ? ids.join(' ') : undefined
}

function clearEventError(event: Event): void {
  const target = event.target as HTMLInputElement | HTMLSelectElement | null
  if (target?.id) clearFieldError(target.id)
}

function splitStreet(value: string): { street: string, houseNumber: string } {
  const match = value.trim().match(/^(.*?)\s+(\d+[A-Za-z]?(?:\/\d+)?)$/)
  return match?.[1] && match[2]
    ? { street: match[1], houseNumber: match[2] }
    : { street: value.trim(), houseNumber: '' }
}

function countryCode(value: string | undefined): string | undefined {
  const normalized = value?.trim().toLowerCase()
  if (!normalized) return undefined
  if (['cz', 'cze', 'czechia', 'czech republic', 'česko', 'česká republika'].includes(normalized)) return 'CZ'
  if (['sk', 'svk', 'slovakia', 'slovensko', 'slovak republic'].includes(normalized)) return 'SK'
  return undefined
}

async function prefillFromGoogle(): Promise<void> {
  prefillStatus.value = null
  if (isSignedIn.value) await refreshShippingDetails(true)
  else await loginWithGoogle()
  const google = profileToShippingFields()
  if (!Object.keys(google).length) {
    prefillStatus.value = 'error'
    return
  }

  const address = splitStreet(google.addressLine1 || '')
  const current = {
    email: form.value.email,
    phone: form.value.phone,
    firstName: form.value.firstName,
    lastName: form.value.lastName,
    street: form.value.billingAddress.street,
    houseNumber: form.value.billingAddress.houseNumber,
    addressLine2: form.value.billingAddress.addressLine2 || '',
    city: form.value.billingAddress.city,
    postalCode: form.value.billingAddress.postalCode,
    countryCode: form.value.billingAddress.countryCode,
  }
  const incoming: Record<string, string> = {
    email: google.email || '',
    phone: google.phone || '',
    firstName: google.firstName || '',
    lastName: google.lastName || '',
    street: address.street,
    houseNumber: address.houseNumber,
    addressLine2: google.addressLine2 || '',
    city: google.city || '',
    postalCode: google.postalCode || '',
    countryCode: countryCode(google.country) || '',
  }
  const merged = mergePrefillFields(current, previousPrefill.value, incoming)
  previousPrefill.value = { ...previousPrefill.value, ...Object.fromEntries(Object.entries(incoming).filter(([, value]) => value)) }
  form.value = {
    ...form.value,
    email: merged.email,
    phone: merged.phone,
    firstName: merged.firstName,
    lastName: merged.lastName,
    billingAddress: {
      ...form.value.billingAddress,
      street: merged.street,
      houseNumber: merged.houseNumber,
      addressLine2: merged.addressLine2,
      city: merged.city,
      postalCode: merged.postalCode,
      countryCode: merged.countryCode === 'SK' ? 'SK' : 'CZ',
    },
  }
  prefillStatus.value = 'done'
}
</script>

<template>
  <form class="checkout-form" aria-labelledby="contact-step-heading" novalidate @submit.prevent="emit('next')" @input="clearEventError" @change="clearEventError">
    <section class="google-prefill" :aria-label="copy.googlePrefill">
      <button type="button" class="secondary-button" :disabled="googleLoading" @click="prefillFromGoogle">
        {{ googleLoading ? copy.googlePrefillWorking : copy.googlePrefill }}
      </button>
      <p class="field-hint">{{ copy.googlePrefillNote }}</p>
      <p v-if="prefillStatus" class="text-status" :class="prefillStatus === 'error' ? 'status-danger' : 'status-success'" role="status">
        {{ prefillStatus === 'done' ? copy.googlePrefillDone : copy.googlePrefillError }}
      </p>
    </section>

    <fieldset class="form-section">
      <legend>{{ copy.contactLegend }}</legend>
      <div class="field-grid">
        <div class="field field-full">
          <label for="checkout-email">{{ copy.email }} <span class="optional">({{ copy.required }})</span></label>
          <input id="checkout-email" v-model="form.email" name="email" type="email" autocomplete="email" inputmode="email" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="254" enterkeyhint="next" required :aria-invalid="Boolean(errors['checkout-email'])" :aria-describedby="describedBy('checkout-email')">
          <p v-if="errors['checkout-email']" id="checkout-email-error" class="field-error">{{ errors['checkout-email'] }}</p>
        </div>
        <div class="field field-full">
          <label for="checkout-phone">{{ copy.phone }} <span class="optional">({{ copy.required }})</span></label>
          <p id="checkout-phone-hint" class="field-hint">{{ copy.phoneHint }}</p>
          <input id="checkout-phone" v-model="form.phone" name="phone" type="tel" autocomplete="tel" inputmode="tel" maxlength="32" enterkeyhint="next" required :aria-invalid="Boolean(errors['checkout-phone'])" :aria-describedby="describedBy('checkout-phone', 'checkout-phone-hint')">
          <p v-if="errors['checkout-phone']" id="checkout-phone-error" class="field-error">{{ errors['checkout-phone'] }}</p>
        </div>
        <div class="field">
          <label for="checkout-first-name">{{ copy.firstName }} <span class="optional">({{ copy.required }})</span></label>
          <input id="checkout-first-name" v-model="form.firstName" name="firstName" type="text" autocomplete="given-name" maxlength="80" enterkeyhint="next" required :aria-invalid="Boolean(errors['checkout-first-name'])" :aria-describedby="describedBy('checkout-first-name')">
          <p v-if="errors['checkout-first-name']" id="checkout-first-name-error" class="field-error">{{ errors['checkout-first-name'] }}</p>
        </div>
        <div class="field">
          <label for="checkout-last-name">{{ copy.lastName }} <span class="optional">({{ copy.required }})</span></label>
          <input id="checkout-last-name" v-model="form.lastName" name="lastName" type="text" autocomplete="family-name" maxlength="80" enterkeyhint="next" required :aria-invalid="Boolean(errors['checkout-last-name'])" :aria-describedby="describedBy('checkout-last-name')">
          <p v-if="errors['checkout-last-name']" id="checkout-last-name-error" class="field-error">{{ errors['checkout-last-name'] }}</p>
        </div>
        <div class="field field-full">
          <label for="checkout-company-name">{{ copy.companyName }} <span class="optional">({{ copy.optional }})</span></label>
          <input id="checkout-company-name" v-model="form.companyName" name="companyName" type="text" autocomplete="organization" maxlength="160" enterkeyhint="next" :aria-invalid="Boolean(errors['checkout-company-name'])" :aria-describedby="describedBy('checkout-company-name')">
          <p v-if="errors['checkout-company-name']" id="checkout-company-name-error" class="field-error">{{ errors['checkout-company-name'] }}</p>
        </div>
        <div class="field">
          <label for="checkout-company-id">{{ copy.companyId }} <span class="optional">({{ copy.optional }})</span></label>
          <input id="checkout-company-id" v-model="form.companyId" name="companyId" type="text" autocomplete="off" maxlength="32" enterkeyhint="next" :aria-invalid="Boolean(errors['checkout-company-id'])" :aria-describedby="describedBy('checkout-company-id')">
          <p v-if="errors['checkout-company-id']" id="checkout-company-id-error" class="field-error">{{ errors['checkout-company-id'] }}</p>
        </div>
        <div class="field">
          <label for="checkout-vat-id">{{ copy.vatId }} <span class="optional">({{ copy.optional }})</span></label>
          <input id="checkout-vat-id" v-model="form.vatId" name="vatId" type="text" autocomplete="off" maxlength="32" enterkeyhint="next" :aria-invalid="Boolean(errors['checkout-vat-id'])" :aria-describedby="describedBy('checkout-vat-id')">
          <p v-if="errors['checkout-vat-id']" id="checkout-vat-id-error" class="field-error">{{ errors['checkout-vat-id'] }}</p>
        </div>
      </div>
    </fieldset>

    <fieldset class="form-section">
      <legend>{{ copy.billingLegend }}</legend>
      <div class="field-grid">
        <div class="field">
          <label for="billing-street">{{ copy.street }} <span class="optional">({{ copy.required }})</span></label>
          <input id="billing-street" v-model="form.billingAddress.street" name="billingStreet" type="text" autocomplete="billing address-line1" maxlength="120" enterkeyhint="next" required :aria-invalid="Boolean(errors['billing-street'])" :aria-describedby="describedBy('billing-street')">
          <p v-if="errors['billing-street']" id="billing-street-error" class="field-error">{{ errors['billing-street'] }}</p>
        </div>
        <div class="field">
          <label for="billing-house-number">{{ copy.houseNumber }} <span class="optional">({{ copy.required }})</span></label>
          <input id="billing-house-number" v-model="form.billingAddress.houseNumber" name="billingHouseNumber" type="text" autocomplete="off" maxlength="24" enterkeyhint="next" required :aria-invalid="Boolean(errors['billing-house-number'])" :aria-describedby="describedBy('billing-house-number')">
          <p v-if="errors['billing-house-number']" id="billing-house-number-error" class="field-error">{{ errors['billing-house-number'] }}</p>
        </div>
        <div class="field field-full">
          <label for="billing-address-line2">{{ copy.addressLine2 }} <span class="optional">({{ copy.optional }})</span></label>
          <input id="billing-address-line2" v-model="form.billingAddress.addressLine2" name="billingAddressLine2" type="text" autocomplete="billing address-line2" maxlength="120" enterkeyhint="next" :aria-invalid="Boolean(errors['billing-address-line2'])" :aria-describedby="describedBy('billing-address-line2')">
          <p v-if="errors['billing-address-line2']" id="billing-address-line2-error" class="field-error">{{ errors['billing-address-line2'] }}</p>
        </div>
        <div class="field">
          <label for="billing-city">{{ copy.city }} <span class="optional">({{ copy.required }})</span></label>
          <input id="billing-city" v-model="form.billingAddress.city" name="billingCity" type="text" autocomplete="billing address-level2" maxlength="100" enterkeyhint="next" required :aria-invalid="Boolean(errors['billing-city'])" :aria-describedby="describedBy('billing-city')">
          <p v-if="errors['billing-city']" id="billing-city-error" class="field-error">{{ errors['billing-city'] }}</p>
        </div>
        <div class="field">
          <label for="billing-postal-code">{{ copy.postalCode }} <span class="optional">({{ copy.required }})</span></label>
          <input id="billing-postal-code" v-model="form.billingAddress.postalCode" name="billingPostalCode" type="text" autocomplete="billing postal-code" inputmode="numeric" maxlength="6" enterkeyhint="next" required :aria-invalid="Boolean(errors['billing-postal-code'])" :aria-describedby="describedBy('billing-postal-code')">
          <p v-if="errors['billing-postal-code']" id="billing-postal-code-error" class="field-error">{{ errors['billing-postal-code'] }}</p>
        </div>
        <div class="field field-full">
          <label for="billing-country">{{ copy.country }} <span class="optional">({{ copy.required }})</span></label>
          <select id="billing-country" v-model="form.billingAddress.countryCode" name="billingCountry" autocomplete="billing country" required :aria-invalid="Boolean(errors['billing-country'])" :aria-describedby="describedBy('billing-country')">
            <option value="CZ">{{ copy.countryCZ }}</option>
            <option value="SK">{{ copy.countrySK }}</option>
          </select>
          <p v-if="errors['billing-country']" id="billing-country-error" class="field-error">{{ errors['billing-country'] }}</p>
        </div>
      </div>
    </fieldset>

    <div class="checkout-actions checkout-actions-end">
      <button type="submit" class="primary-button" enterkeyhint="next">{{ copy.continueDelivery }}</button>
    </div>
  </form>
</template>
