<script setup lang="ts">
import { CheckoutSubmissionError } from '../composables/useCheckout'
import { checkoutErrorMessage, customerMessages } from '../components/checkout/customerCopy'
import ContactBillingStep from '../components/checkout/ContactBillingStep.vue'
import DeliveryStep from '../components/checkout/DeliveryStep.vue'
import ReviewStep from '../components/checkout/ReviewStep.vue'

type CheckoutStep = 'contact' | 'delivery' | 'review'

const { locale, localizedPath } = useLocale()
const { isPreview, generatedAt } = usePreview()
const cart = useCart()
const checkout = useCheckout()
const step = useState<CheckoutStep>('checkout-current-step', () => 'contact')
const copy = computed(() => customerMessages[locale.value])

useHead(() => ({
  title: copy.value.metaCheckoutTitle,
  meta: [{ name: 'description', content: copy.value.checkoutIntro }],
}))

const summaryErrors = computed(() => {
  const errors = Object.entries(checkout.fieldErrors.value).map(([fieldId, code]) => ({
    fieldId,
    message: checkoutErrorMessage(locale.value, code),
  }))
  const globalCodes = [checkout.quoteError.value, checkout.submitError.value]
    .filter((code): code is string => Boolean(code))
    .filter((code, index, values) => values.indexOf(code) === index)
    .filter((code) => code !== 'validation_failed' || !errors.length)
  return [
    ...errors,
    ...globalCodes.map((code) => ({ message: checkoutErrorMessage(locale.value, code) })),
  ]
})

const localizedFieldErrors = computed<Record<string, string>>(() => Object.fromEntries(
  Object.entries(checkout.fieldErrors.value).map(([fieldId, code]) => [fieldId, checkoutErrorMessage(locale.value, code)]),
))
const summaryErrorKey = computed(() => JSON.stringify(summaryErrors.value))

async function focusSummary(): Promise<void> {
  await nextTick()
  document.querySelector<HTMLElement>('.checkout-shell .error-summary')?.focus({ preventScroll: false })
}

async function focusStep(): Promise<void> {
  await nextTick()
  document.getElementById(`${step.value}-step-heading`)?.focus({ preventScroll: false })
}

function contactNext(): void {
  if (!checkout.validateContact()) {
    void focusSummary()
    return
  }
  step.value = 'delivery'
  void focusStep()
}

async function deliveryNext(): Promise<void> {
  if (!checkout.validateDelivery()) {
    await focusSummary()
    return
  }
  step.value = 'review'
  await focusStep()
  await checkout.refreshQuote(checkout.deliveryInput())
  if (checkout.quoteError.value === 'delivery_unavailable') {
    checkout.fieldErrors.value = { 'delivery-point': 'delivery_unavailable' }
    step.value = 'delivery'
  }
  if (checkout.quoteError.value) await focusSummary()
}

function goBack(target: CheckoutStep): void {
  checkout.clearErrors()
  step.value = target
  void focusStep()
}

function managementPath(manageUrl: string): string {
  const target = new URL(manageUrl, window.location.origin)
  return `${target.pathname}${target.search}`
}

async function reviewSubmit(): Promise<void> {
  if (!checkout.validateTerms()) {
    await focusSummary()
    return
  }
  try {
    const response = await checkout.submit()
    const target = managementPath(response.manageUrl)
    checkout.resetAfterPurchase()
    step.value = 'contact'
    window.location.assign(target)
  } catch (caught) {
    if (caught instanceof CheckoutSubmissionError && caught.code === 'legal_version_mismatch') {
      checkout.form.value = { ...checkout.form.value, termsAccepted: false }
    }
    if (caught instanceof CheckoutSubmissionError && caught.code === 'delivery_unavailable') {
      checkout.fieldErrors.value = { ...checkout.fieldErrors.value, 'delivery-point': 'delivery_unavailable' }
    }
    const firstField = Object.keys(checkout.fieldErrors.value)[0]
    if (firstField === 'delivery-point' || firstField?.startsWith('delivery-')) step.value = 'delivery'
    else if (firstField && firstField !== 'checkout-terms') step.value = 'contact'
    await focusSummary()
  }
}

onMounted(() => {
  checkout.restore()
  if (isPreview.value || !cart.items.value.length) return
  if (step.value === 'review') void checkout.refreshQuote(checkout.deliveryInput())
  else void checkout.refreshQuote()
})

watch(() => cart.hydrated.value, (ready) => {
  if (!ready || isPreview.value || !cart.items.value.length || checkout.quote.value) return
  void checkout.refreshQuote(step.value === 'review' ? checkout.deliveryInput() : undefined)
})
</script>

<template>
  <main id="shop-flow" class="cart-page">
    <div class="shop-page checkout-shell">
      <header class="page-header">
        <h1 id="page-heading" class="page-heading" data-page-heading tabindex="-1">{{ copy.checkoutHeading }}</h1>
      </header>

      <template v-if="isPreview">
        <PreviewNotice :generated-at="generatedAt" />
        <p>{{ copy.previewCheckout }}</p>
        <NuxtLink class="secondary-button" :to="localizedPath('/cart', locale)">{{ copy.backCart }}</NuxtLink>
      </template>

      <div v-else-if="!cart.hydrated.value" class="points-progress">
        <progress :aria-label="copy.quoteUpdating" />
        <p>{{ copy.quoteUpdating }}</p>
      </div>

      <section v-else-if="!cart.items.value.length" class="empty-cart">
        <h2>{{ copy.emptyCheckout }}</h2>
        <p>{{ copy.emptyCheckoutHelp }}</p>
        <NuxtLink class="primary-button" :to="localizedPath('/cart', locale)">{{ copy.backCart }}</NuxtLink>
      </section>

      <template v-else>
        <nav :aria-label="copy.stepsLabel">
          <ol class="checkout-steps">
            <li :aria-current="step === 'contact' ? 'step' : undefined">1. {{ copy.contactStep }}</li>
            <li :aria-current="step === 'delivery' ? 'step' : undefined">2. {{ copy.deliveryStep }}</li>
            <li :aria-current="step === 'review' ? 'step' : undefined">3. {{ copy.reviewStep }}</li>
          </ol>
        </nav>

        <ErrorSummary :key="summaryErrorKey" :title="copy.errorSummary" :errors="summaryErrors" />

        <section class="checkout-panel">
          <template v-if="step === 'contact'">
            <h2 id="contact-step-heading" tabindex="-1">{{ copy.contactHeading }}</h2>
            <ContactBillingStep :errors="localizedFieldErrors" @next="contactNext" />
          </template>
          <template v-else-if="step === 'delivery'">
            <h2 id="delivery-step-heading" tabindex="-1">{{ copy.deliveryHeading }}</h2>
            <DeliveryStep :errors="localizedFieldErrors" @back="goBack('contact')" @next="deliveryNext" />
          </template>
          <template v-else>
            <h2 id="review-step-heading" tabindex="-1">{{ copy.reviewHeading }}</h2>
            <ReviewStep :errors="localizedFieldErrors" @back="goBack('delivery')" @submit="reviewSubmit" />
          </template>
        </section>
      </template>
    </div>
  </main>
</template>

<style src="../components/checkout/checkoutUi.css"></style>
