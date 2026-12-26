<script setup>
import { mergePrefillFields } from '~/utils/googlePrefill'

useHead({ title: 'Shipping details — Sololit' })

const { order, captureOrder } = useShop()
const {
  session,
  googleLoading,
  isSignedIn,
  displayName,
  prefillStatus,
  restoreSession,
  loginWithGoogle,
  logoutGoogle,
  refreshShippingDetails,
  profileToShippingFields,
} = useGoogleAuth()

const formRef = ref(null)
const formStatus = ref('')
const submitted = ref(false)
const previousPrefill = ref({})

const form = reactive({
  email: '',
  phone: '',
  firstName: '',
  lastName: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  postalCode: '',
  country: '',
})

function applyGooglePrefill() {
  const next = profileToShippingFields()
  if (!Object.keys(next).length) return
  Object.assign(form, mergePrefillFields(form, previousPrefill.value, next))
  previousPrefill.value = { ...previousPrefill.value, ...next }
}

const needsGoogleSync = computed(() => Boolean(
  isSignedIn.value && (!form.phone || !form.addressLine1 || !form.city || !form.postalCode || !form.country),
))

onMounted(() => {
  restoreSession()
  if (!order.value) captureOrder()
  applyGooglePrefill()
  void refreshShippingDetails().then(applyGooglePrefill)
  document.getElementById('checkout-title')?.focus({ preventScroll: true })
})

watch(session, () => {
  applyGooglePrefill()
}, { deep: true })

async function updateFromGoogle() {
  await loginWithGoogle()
  applyGooglePrefill()
}

const summaryLines = computed(() => {
  const lines = []
  if (order.value) {
    lines.push(
      ['Product', `Alcantara sticker · ${order.value.colourLabel} for ${order.value.layoutLabel}`],
      ['Price', formatCzk(order.value.price.current) + (order.value.price.onSale ? ` (was ${formatCzk(order.value.price.base)})` : '')],
    )
  }
  lines.push(
    ['Name', `${form.firstName} ${form.lastName}`.trim()],
    ['Email', form.email],
  )
  if (form.phone) lines.push(['Phone', form.phone])
  lines.push(
    ['Address', [form.addressLine1, form.addressLine2].filter(Boolean).join(', ')],
    ['City', `${form.city} ${form.postalCode}`.trim()],
    ['Country', form.country],
  )
  if (isSignedIn.value && session.value?.profile?.email) {
    lines.push(['Google account', session.value.profile.email])
  }
  return lines
})

const orderMailtoHref = computed(() => {
  const bodyLines = [
    'Hello Pluto Labs,',
    '',
    'I would like to order the following Sololit Alcantara panel:',
    ...summaryLines.value.map(([label, value]) => `${label}: ${value}`),
    '',
    'Please send me payment and delivery details.',
  ]
  const subject = order.value
    ? `Order: Sololit ${order.value.colourLabel} for ${order.value.layoutLabel}`
    : 'Sololit order'
  return `mailto:info@plutolabs.app?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyLines.join('\n'))}`
})

function onInvalid() {
  formStatus.value = 'Please complete the highlighted required fields.'
}

function onSubmit() {
  if (!formRef.value?.checkValidity()) {
    formStatus.value = 'Please complete the highlighted required fields.'
    formRef.value?.reportValidity()
    return
  }
  formStatus.value = ''
  submitted.value = true
  nextTick(() => document.getElementById('confirmation-title')?.focus({ preventScroll: true }))
}

function editShipping() {
  submitted.value = false
  nextTick(() => document.getElementById('checkout-title')?.focus({ preventScroll: true }))
}

function signOut() {
  logoutGoogle()
}
</script>

<template>
  <main id="shop-flow">
    <header class="shop-topbar">
      <NuxtLink to="/" class="shop-brand" aria-label="Sololit configurator home">Sololit</NuxtLink>
      <NuxtLink to="/" class="back-link">← Back to configurator</NuxtLink>
    </header>

    <section class="shop-page" id="checkout-page" aria-labelledby="checkout-title">
      <div class="checkout-header">
        <div>
          <p class="flow-kicker">{{ isSignedIn ? 'Google account checkout' : 'Guest checkout' }}</p>
          <h1 class="flow-title" id="checkout-title" tabindex="-1">Where should we send it?</h1>
        </div>
        <div class="checkout-account" v-if="isSignedIn && session">
          <img
            v-if="session.profile.picture"
            :src="session.profile.picture"
            alt=""
            class="account-avatar"
            referrerpolicy="no-referrer"
          >
          <span v-else class="account-avatar-fallback" aria-hidden="true">{{ (displayName || 'G').charAt(0).toUpperCase() }}</span>
          <div>
            <p class="account-name">{{ displayName }}</p>
            <p class="account-email">{{ session.profile.email }}</p>
            <button class="text-button" type="button" @click="signOut">Sign out</button>
          </div>
        </div>
        <NuxtLink v-else to="/login" class="back-link">← Sign-in options</NuxtLink>
      </div>

      <div class="checkout-layout">
        <div>
          <form id="shipping-form" ref="formRef" v-show="!submitted" @submit.prevent="onSubmit" @invalid="onInvalid" @input="formStatus = ''">
            <fieldset class="form-section">
              <legend>Contact</legend>
              <div class="field-grid">
                <div class="field field-full">
                  <label for="shipping-email">Email address</label>
                  <input id="shipping-email" v-model="form.email" name="email" type="email" autocomplete="email" inputmode="email" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="next" required>
                </div>
                <div class="field field-full">
                  <label for="shipping-phone">Phone number</label>
                  <input id="shipping-phone" v-model="form.phone" name="phone" type="tel" autocomplete="tel" inputmode="tel" required>
                </div>
              </div>
            </fieldset>

            <fieldset class="form-section">
              <legend>Recipient</legend>
              <div class="field-grid">
                <div class="field">
                  <label for="shipping-first-name">First name</label>
                  <input id="shipping-first-name" v-model="form.firstName" name="firstName" type="text" autocomplete="given-name" required>
                </div>
                <div class="field">
                  <label for="shipping-last-name">Last name</label>
                  <input id="shipping-last-name" v-model="form.lastName" name="lastName" type="text" autocomplete="family-name" required>
                </div>
              </div>
            </fieldset>

            <fieldset class="form-section">
              <legend>Shipping address</legend>
              <div class="field-grid">
                <div class="field field-full">
                  <label for="shipping-address">Street and house number</label>
                  <input id="shipping-address" v-model="form.addressLine1" name="addressLine1" type="text" autocomplete="address-line1" required>
                </div>
                <div class="field field-full">
                  <label for="shipping-address-extra">Apartment, suite, or floor <span class="optional">(optional)</span></label>
                  <input id="shipping-address-extra" v-model="form.addressLine2" name="addressLine2" type="text" autocomplete="address-line2">
                </div>
                <div class="field">
                  <label for="shipping-city">City</label>
                  <input id="shipping-city" v-model="form.city" name="city" type="text" autocomplete="address-level2" required>
                </div>
                <div class="field">
                  <label for="shipping-postal">Postal code</label>
                  <input id="shipping-postal" v-model="form.postalCode" name="postalCode" type="text" autocomplete="postal-code" required>
                </div>
                <div class="field field-full">
                  <label for="shipping-country">Country</label>
                  <input id="shipping-country" v-model="form.country" name="country" type="text" autocomplete="country-name" required>
                </div>
              </div>
            </fieldset>

            <button class="buy-button submit-button" type="submit">Review order</button>
            <p class="form-status" id="form-status" role="status" aria-live="polite">{{ formStatus }}</p>
            <p v-if="prefillStatus" class="form-status" role="status">{{ prefillStatus }}</p>
            <div v-if="needsGoogleSync">
              <button class="text-button" type="button" :disabled="googleLoading" @click="updateFromGoogle">
                {{ googleLoading ? 'Getting details from Google…' : 'Get details from Google' }}
              </button>
            </div>
            <p class="form-note">
              {{ isSignedIn
                ? 'Fields shared by Google are prefilled below. Please review and complete any missing fields — your details stay in this browser.'
                : 'Your details are kept in this browser and are not uploaded to a third-party server.' }}
              <NuxtLink to="/privacy-policy" class="inline-link">Privacy policy</NuxtLink>
            </p>
          </form>

          <div class="confirmation" id="shipping-confirmation" v-show="submitted">
            <div class="confirmation-mark" aria-hidden="true">✓</div>
            <h2 id="confirmation-title" tabindex="-1">Your order details are ready.</h2>
            <p>
              Review the summary below and send your order request directly to Pluto Labs by email.
              No payment has been taken yet — we will reply with payment and delivery confirmation.
            </p>
            <div class="confirmation-summary">
              <dl>
                <template v-for="[label, value] in summaryLines" :key="label">
                  <dt>{{ label }}</dt>
                  <dd>{{ value }}</dd>
                </template>
              </dl>
            </div>
            <div class="confirmation-actions">
              <a class="auth-button guest-button" :href="orderMailtoHref">Send order by email</a>
              <button class="auth-button" id="edit-shipping" type="button" @click="editShipping">Edit details</button>
              <NuxtLink to="/" class="auth-button">Return to configurator</NuxtLink>
            </div>
          </div>
        </div>

        <OrderSummary heading="Order summary" />
      </div>
    </section>
  </main>
</template>
