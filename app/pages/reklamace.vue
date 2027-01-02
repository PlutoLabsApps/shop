<script setup lang="ts">
import type { CreateClaimResponse } from '../../shared/types/api'

const { locale } = useLocale()
const route = useRoute()
const configuredEmail = useRuntimeConfig().public.seller.email?.trim()
const sellerEmail = configuredEmail || 'info@plutolabs.app'

type FieldId = 'claim-order-number' | 'claim-email' | 'claim-description'

const initialOrderNumber = typeof route.query.orderNumber === 'string' ? route.query.orderNumber.toUpperCase() : ''
const form = reactive({
  orderNumber: /^PL-\d{4}-\d{6}$/.test(initialOrderNumber) ? initialOrderNumber : '',
  description: '',
  email: '',
})
const errors = ref<Partial<Record<FieldId, string>>>({})
const submitError = ref('')
const submitted = ref(false)
const submitting = ref(false)

const copy = computed(() => locale.value === 'cs' ? {
  metaTitle: 'Reklamace a vrácení zboží | Sololit',
  metaDescription: 'Uplatněte reklamaci zboží Sololit přímo online.',
  title: 'Reklamace a vrácení zboží',
  orderNumber: 'Číslo objednávky',
  description: 'Popis vady',
  email: 'Váš e-mail',
  submit: 'Odeslat reklamaci',
  submitting: 'Odesílání…',
  note: 'Reklamace se po odeslání zaeviduje do našeho systému. Fotografie vady nám případně můžete poslat e-mailem.',
  submittedText: 'Reklamace je zaevidovaná. Děkujeme, ozveme se vám na zadaný e-mail.',
  errorSummary: 'Zkontrolujte zvýrazněná pole.',
  errorOrder: 'Zadejte číslo ve tvaru PL-2026-123456.',
  errorEmail: 'Zadejte platný e-mail.',
  errorDescription: 'Popište vadu alespoň v 10 znacích.',
  errorSubmit: 'Reklamaci se nepodařilo zaevidovat. Zkuste to prosím za chvíli, nebo nám napište na e-mail níže.',
  errorRateLimited: 'Příliš mnoho odeslání za krátkou dobu. Zkuste to prosím později.',
  directText: 'Dotazy nebo fotografie vady pošlete na',
} : {
  metaTitle: 'Returns & warranty claims | Sololit',
  metaDescription: 'Submit a warranty claim for your Sololit order online.',
  title: 'Returns & warranty claims',
  orderNumber: 'Order number',
  description: 'Defect description',
  email: 'Your email',
  submit: 'Submit claim',
  submitting: 'Submitting…',
  note: 'Your claim is recorded in our system when you submit it. You can email us photos of the defect separately.',
  submittedText: 'Your claim has been recorded. Thank you — we will contact you at the email address provided.',
  errorSummary: 'Please review the highlighted fields.',
  errorOrder: 'Enter a number in the format PL-2026-123456.',
  errorEmail: 'Enter a valid email address.',
  errorDescription: 'Please describe the defect in at least 10 characters.',
  errorSubmit: 'We could not record your claim. Please try again shortly or email us at the address below.',
  errorRateLimited: 'Too many submissions in a short time. Please try again later.',
  directText: 'Send questions or photos of the defect to',
})

useHead(() => ({
  title: copy.value.metaTitle,
  meta: [{ name: 'description', content: copy.value.metaDescription }],
}))

const summaryErrors = computed<Array<{ fieldId?: string, message: string }>>(() => [
  ...Object.entries(errors.value).map(([fieldId, message]) => ({
    fieldId,
    message: message || '',
  })),
  ...(submitError.value ? [{ message: submitError.value }] : []),
])

function clearFieldError(fieldId: FieldId): void {
  submitError.value = ''
  if (!errors.value[fieldId]) return
  const next = { ...errors.value }
  delete next[fieldId]
  errors.value = next
}

async function focusErrorSummary(): Promise<void> {
  await nextTick()
  document.querySelector<HTMLElement>('.claims-form-wrap .error-summary')?.focus({ preventScroll: false })
}

async function submitClaim(): Promise<void> {
  if (submitting.value) return
  const nextErrors: Partial<Record<FieldId, string>> = {}
  if (!/^PL-\d{4}-\d{6}$/.test(form.orderNumber.trim().toUpperCase())) nextErrors['claim-order-number'] = copy.value.errorOrder
  if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) nextErrors['claim-email'] = copy.value.errorEmail
  if (form.description.trim().length < 10) nextErrors['claim-description'] = copy.value.errorDescription
  errors.value = nextErrors
  submitError.value = ''
  submitted.value = false
  if (Object.keys(nextErrors).length) {
    await focusErrorSummary()
    return
  }

  submitting.value = true
  try {
    form.orderNumber = form.orderNumber.trim().toUpperCase()
    await $fetch<CreateClaimResponse>('/api/public/claims', {
      method: 'POST',
      body: {
        orderNumber: form.orderNumber,
        email: form.email.trim(),
        description: form.description.trim(),
        locale: locale.value,
      },
    })
    submitted.value = true
    await nextTick()
    document.getElementById('claim-submitted')?.focus({ preventScroll: false })
  } catch (caught) {
    const status = (caught as { status?: number, statusCode?: number })?.status
      || (caught as { statusCode?: number })?.statusCode
    submitError.value = status === 429 ? copy.value.errorRateLimited : copy.value.errorSubmit
    await focusErrorSummary()
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <main id="shop-flow" class="cart-page">
    <div class="shop-page claims-shell">
      <header class="page-header">
        <h1 id="page-heading" class="page-heading" data-page-heading tabindex="-1">{{ copy.title }}</h1>
      </header>

      <div class="claims-form-wrap">
        <p v-if="submitted" id="claim-submitted" class="claims-prepared" role="status" tabindex="-1">{{ copy.submittedText }}</p>
        <ErrorSummary :title="copy.errorSummary" :errors="summaryErrors" />

        <form class="checkout-form claims-form" novalidate @submit.prevent="submitClaim">
          <div class="field">
            <label for="claim-order-number">{{ copy.orderNumber }}</label>
            <input
              id="claim-order-number"
              :value="form.orderNumber"
              name="orderNumber"
              type="text"
              autocomplete="off"
              autocapitalize="characters"
              autocorrect="off"
              spellcheck="false"
              maxlength="14"
              placeholder="PL-2026-123456"
              required
              :aria-invalid="Boolean(errors['claim-order-number'])"
              :aria-describedby="errors['claim-order-number'] ? 'claim-order-number-error' : undefined"
              @input="form.orderNumber = ($event.target as HTMLInputElement).value.toUpperCase(); clearFieldError('claim-order-number')"
            >
            <p v-if="errors['claim-order-number']" id="claim-order-number-error" class="field-error">{{ errors['claim-order-number'] }}</p>
          </div>

          <div class="field">
            <label for="claim-description">{{ copy.description }}</label>
            <textarea
              id="claim-description"
              v-model="form.description"
              name="description"
              rows="5"
              minlength="10"
              maxlength="2000"
              required
              :aria-invalid="Boolean(errors['claim-description'])"
              :aria-describedby="errors['claim-description'] ? 'claim-description-error' : undefined"
              @input="clearFieldError('claim-description')"
            />
            <p v-if="errors['claim-description']" id="claim-description-error" class="field-error">{{ errors['claim-description'] }}</p>
          </div>

          <div class="field">
            <label for="claim-email">{{ copy.email }}</label>
            <input id="claim-email" v-model.trim="form.email" name="email" type="email" autocomplete="email" inputmode="email" autocapitalize="none" spellcheck="false" maxlength="254" required :aria-invalid="Boolean(errors['claim-email'])" :aria-describedby="errors['claim-email'] ? 'claim-email-error' : undefined" @input="clearFieldError('claim-email')">
            <p v-if="errors['claim-email']" id="claim-email-error" class="field-error">{{ errors['claim-email'] }}</p>
          </div>

          <p class="claims-note">{{ copy.note }}</p>
          <button type="submit" class="primary-button" :disabled="submitting">{{ submitting ? copy.submitting : copy.submit }}</button>
        </form>

        <footer class="claims-footer">
          <p>{{ copy.directText }} <a class="inline-link" :href="`mailto:${sellerEmail}`">{{ sellerEmail }}</a></p>
        </footer>
      </div>
    </div>
  </main>
</template>

<style src="../components/checkout/checkoutUi.css"></style>
<style scoped>
.claims-shell{max-width:44rem}
.claims-form{max-width:36rem}
.field textarea{width:100%;min-width:0;padding:.75rem .8125rem;border:1px solid var(--control-border);border-radius:var(--control-radius);background:var(--paper);color:var(--ink);font:inherit;font-size:1rem;line-height:1.55;resize:vertical}
.field textarea:focus{border-color:var(--accent);outline:none;box-shadow:0 0 0 3px oklch(42% .055 65 / .08)}
.field textarea[aria-invalid="true"]{border-color:var(--danger)}
.claims-note{margin:0;color:var(--muted);font-size:.8125rem;line-height:1.6}
.claims-form .primary-button{width:100%;min-height:3rem}
.claims-prepared{margin:0 0 var(--space-4);padding:var(--space-3) var(--space-4);border-left:3px solid var(--success);background:var(--success-surface);font-size:.875rem;line-height:1.6;outline:none}
.claims-footer{margin-top:var(--space-6);padding-top:var(--space-5);border-top:1px solid var(--line);font-size:.8125rem;line-height:1.6;color:var(--muted)}
.claims-footer p{margin:0}
</style>
