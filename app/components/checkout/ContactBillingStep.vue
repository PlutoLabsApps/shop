<script setup lang="ts">
import { CHECKOUT_ACCOUNT_MODE_STORAGE_KEY, type CheckoutAccountMode } from '../../composables/useCheckout'
import { customerMessages } from './customerCopy'
import { mergePrefillFields } from '../../utils/googlePrefill'

const props = defineProps<{ errors: Record<string, string> }>()
const emit = defineEmits<{ next: [] }>()
const { locale } = useLocale()
const { form, clearFieldError } = useCheckout()
const {
  isSignedIn,
  googleLoading,
  session,
  loginWithGoogle,
  logoutGoogle,
  restoreSession,
  refreshShippingDetails,
  profileToShippingFields,
} = useGoogleAuth()
const copy = computed(() => customerMessages[locale.value])
const accountMode = useState<CheckoutAccountMode | null>('checkout-account-mode', () => null)
const choiceOpen = ref(true)
const googleFailed = ref(false)
const prefillStatus = ref<'done' | 'error' | null>(null)
const previousPrefill = ref<Record<string, string>>({})
const choiceHeading = ref<HTMLElement | null>(null)

function persistMode(mode: CheckoutAccountMode | null): void {
  if (!import.meta.client) return
  try {
    if (mode) sessionStorage.setItem(CHECKOUT_ACCOUNT_MODE_STORAGE_KEY, mode)
    else sessionStorage.removeItem(CHECKOUT_ACCOUNT_MODE_STORAGE_KEY)
  } catch {}
}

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

function applyGooglePrefill(): void {
  prefillStatus.value = null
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

async function focusFormStart(): Promise<void> {
  await nextTick()
  document.getElementById('checkout-email')?.focus({ preventScroll: true })
}

async function runGoogleSignIn(): Promise<void> {
  if (googleLoading.value) return
  prefillStatus.value = null
  googleFailed.value = false
  let ok = isSignedIn.value
  if (isSignedIn.value) {
    await refreshShippingDetails(true)
    applyGooglePrefill()
    ok = prefillStatus.value === 'done'
  } else {
    const result = await loginWithGoogle()
    ok = Boolean(result)
    if (ok) applyGooglePrefill()
    else ok = false
  }

  if (!ok || prefillStatus.value !== 'done') {
    googleFailed.value = true
    choiceOpen.value = true
    await nextTick()
    choiceHeading.value?.focus({ preventScroll: true })
    return
  }

  accountMode.value = 'google'
  persistMode('google')
  choiceOpen.value = false
  await focusFormStart()
}

function chooseGuest(): void {
  googleFailed.value = false
  prefillStatus.value = null
  accountMode.value = 'guest'
  persistMode('guest')
  choiceOpen.value = false
  void focusFormStart()
}

function closeChoice(): void {
  if (!accountMode.value) return
  choiceOpen.value = false
  googleFailed.value = false
  void focusFormStart()
}

function signOutGoogle(): void {
  logoutGoogle()
  prefillStatus.value = null
}

watch(isSignedIn, (signed) => {
  if (!signed) prefillStatus.value = null
})

onMounted(() => {
  restoreSession()
  try {
    const raw = sessionStorage.getItem(CHECKOUT_ACCOUNT_MODE_STORAGE_KEY)
    if (raw === 'google' || raw === 'guest') {
      accountMode.value = raw
      choiceOpen.value = false
    }
  } catch {}
})
</script>

<template>
  <div class="contact-step">
    <section v-if="choiceOpen" class="account-choice" aria-labelledby="account-choice-heading">
      <h3 id="account-choice-heading" ref="choiceHeading" class="sr-only" tabindex="-1">{{ copy.choiceHeading }}</h3>

      <div class="account-login-options">
        <button type="button" class="google-signin-button" :disabled="googleLoading" @click="runGoogleSignIn">
          <svg class="google-g-icon" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
          </svg>
          <span>{{ googleLoading ? copy.googlePrefillWorking : copy.googleSignInCard }}</span>
        </button>

        <div class="login-divider" aria-hidden="true"><span>{{ copy.orLabel }}</span></div>

        <button type="button" class="guest-continue-button" :disabled="googleLoading" @click="chooseGuest">
          {{ copy.guestChoiceCard }}
        </button>
      </div>


      <div v-if="googleFailed" class="account-choice-error" role="alert">
        <p>{{ copy.googleSignInFailed }}</p>
        <div class="account-choice-error-actions">
          <button type="button" class="secondary-button" :disabled="googleLoading" @click="runGoogleSignIn">{{ copy.retryGoogle }}</button>
          <button type="button" class="secondary-button" @click="chooseGuest">{{ copy.continueAsGuest }}</button>
        </div>
      </div>

      <div v-if="accountMode" class="account-choice-back">
        <button type="button" class="text-button" @click="closeChoice">{{ copy.back }}</button>
      </div>
    </section>

    <template v-else>
      <section v-if="accountMode !== 'guest'" class="checkout-account-bar" :aria-label="copy.accountModeLabel">
        <div class="checkout-account-summary">
          <strong class="account-name">
            {{ accountMode === 'google' ? (isSignedIn ? (session?.profile?.name || session?.profile?.email || copy.googleModeLabel) : copy.googleModeLabel) : copy.guestModeLabel }}
          </strong>
          <p v-if="accountMode === 'google' && isSignedIn && session?.profile?.email" class="account-email">{{ session.profile.email }}</p>
          <p v-if="accountMode === 'google' && isSignedIn" class="field-hint">{{ copy.googlePrefillDone }}</p>
          <p v-else-if="accountMode === 'guest'" class="field-hint">{{ copy.guestModeHint }}</p>
          <p v-else class="field-hint">{{ copy.googleSignedOutNotice }}</p>
        </div>
        <div class="checkout-account-actions">
          <button v-if="accountMode === 'google' && isSignedIn" type="button" class="text-button" :disabled="googleLoading" @click="runGoogleSignIn">
            {{ googleLoading ? copy.googlePrefillWorking : copy.googlePrefill }}
          </button>
          <button v-if="accountMode === 'google' && isSignedIn" type="button" class="text-button" @click="signOutGoogle">{{ copy.googleSignOut }}</button>
        </div>
      </section>

      <div v-if="accountMode === 'google' && !isSignedIn" class="status-warning google-status-notice" role="status">
        <p>{{ copy.googleSessionMissing }}</p>
        <div class="google-status-actions">
          <button type="button" class="secondary-button" :disabled="googleLoading" @click="runGoogleSignIn">
            {{ googleLoading ? copy.googlePrefillWorking : copy.googleReSignIn }}
          </button>
          <button type="button" class="secondary-button" @click="chooseGuest">{{ copy.continueAsGuest }}</button>
        </div>
      </div>

      <p v-if="prefillStatus === 'error'" class="text-status status-danger" role="alert">{{ copy.googlePrefillError }}</p>

      <form class="checkout-form" aria-labelledby="contact-step-heading" novalidate @submit.prevent="emit('next')" @input="clearEventError" @change="clearEventError">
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
  </div>
</template>
