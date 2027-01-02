<script setup lang="ts">
import {
  checkoutErrorMessage,
  customerMessages,
  orderStatusMessage,
  paymentStatusMessage,
} from '../components/checkout/customerCopy'

const { locale, localizedPath } = useLocale()
const { isPreview } = usePreview()
const access = useOrderAccess()
const order = access.order
const pending = access.pending
const copy = computed(() => customerMessages[locale.value])
const form = reactive({ orderNumber: '', email: '' })
const errors = ref<Record<string, string>>({})
const requestError = ref<string | null>(null)

useHead(() => ({
  title: copy.value.metaTrackTitle,
  meta: [
    { name: 'description', content: copy.value.trackIntro },
    { name: 'robots', content: 'noindex' },
    { name: 'referrer', content: 'no-referrer' },
  ],
}))

const summaryErrors = computed(() => [
  ...Object.entries(errors.value).map(([fieldId, code]) => ({ fieldId, message: checkoutErrorMessage(locale.value, code) })),
  ...(requestError.value ? [{ message: requestError.value }] : []),
])
const summaryErrorKey = computed(() => JSON.stringify(summaryErrors.value))

function formattedDate(value: string): string {
  return new Intl.DateTimeFormat(locale.value === 'cs' ? 'cs-CZ' : 'en-CZ', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'Europe/Prague',
  }).format(new Date(value))
}

function clearEventError(event: Event): void {
  const target = event.target as HTMLInputElement | null
  if (!target?.id || !errors.value[target.id]) return
  const next = { ...errors.value }
  delete next[target.id]
  errors.value = next
}

async function focusSummary(): Promise<void> {
  await nextTick()
  document.querySelector<HTMLElement>('.recovery-page .error-summary')?.focus({ preventScroll: false })
}

async function submitTracking(): Promise<void> {
  if (pending.value) return
  errors.value = {}
  requestError.value = null
  const orderNumber = form.orderNumber.trim().toUpperCase()
  if (!/^PL-\d{4}-\d{6}$/.test(orderNumber)) errors.value['track-order-number'] = 'orderNumber'
  if (!form.email.trim()) errors.value['track-email'] = 'required'
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errors.value['track-email'] = 'email'
  if (Object.keys(errors.value).length) {
    await focusSummary()
    return
  }
  try {
    await access.track({ orderNumber, email: form.email.trim().toLowerCase() })
    await nextTick()
    document.getElementById('order-status-heading')?.focus({ preventScroll: false })
  } catch (caught) {
    const code = caught instanceof Error ? caught.message : ''
    if (code === 'order_not_found') requestError.value = copy.value.trackNotFound
    else if (code === 'rate_limited') requestError.value = copy.value.errorRateLimited
    else requestError.value = copy.value.loadOrderError
    await focusSummary()
  }
}
</script>

<template>
  <main id="shop-flow" class="cart-page recovery-page">
    <div class="shop-page recovery-shell">
      <header class="page-header">
        <h1 id="page-heading" class="page-heading" data-page-heading tabindex="-1">{{ copy.trackHeading }}</h1>
        <p class="page-intro">{{ copy.trackIntro }}</p>
      </header>

      <template v-if="isPreview">
        <p>{{ copy.previewTrack }}</p>
      </template>

      <template v-else>
        <ErrorSummary :key="summaryErrorKey" :title="copy.recoveryFormError" :errors="summaryErrors" />
        <form class="checkout-form recovery-form" aria-labelledby="page-heading" novalidate @submit.prevent="submitTracking" @input="clearEventError">
          <div class="field">
            <label for="track-order-number">{{ copy.trackOrderNumber }} <span class="optional">({{ copy.required }})</span></label>
            <p id="track-order-number-hint" class="field-hint">{{ copy.trackOrderNumberHint }}</p>
            <input id="track-order-number" v-model="form.orderNumber" name="orderNumber" type="text" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="14" enterkeyhint="next" required :aria-invalid="Boolean(errors['track-order-number'])" :aria-describedby="`track-order-number-hint${errors['track-order-number'] ? ' track-order-number-error' : ''}`">
            <p v-if="errors['track-order-number']" id="track-order-number-error" class="field-error">{{ checkoutErrorMessage(locale, errors['track-order-number']) }}</p>
          </div>
          <div class="field">
            <label for="track-email">{{ copy.trackEmail }} <span class="optional">({{ copy.required }})</span></label>
            <input id="track-email" v-model="form.email" name="email" type="email" autocomplete="email" inputmode="email" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="254" enterkeyhint="done" required :aria-invalid="Boolean(errors['track-email'])" :aria-describedby="errors['track-email'] ? 'track-email-error' : undefined">
            <p v-if="errors['track-email']" id="track-email-error" class="field-error">{{ checkoutErrorMessage(locale, errors['track-email']) }}</p>
          </div>
          <button type="submit" class="primary-button" :disabled="pending">
            {{ pending ? copy.trackWorking : copy.trackSubmit }}
          </button>
        </form>

        <template v-if="order">
          <section class="order-status-panel" aria-labelledby="order-status-heading">
            <div class="order-number-row">
              <div>
                <h2 id="order-status-heading" tabindex="-1">{{ copy.orderNumber }} {{ order.orderNumber }}</h2>
                <p>{{ copy.createdAt }}: {{ formattedDate(order.createdAt) }}</p>
              </div>
              <strong class="payment-badge" :class="{ 'payment-pending': order.paymentStatus === 'pending' }">
                {{ paymentStatusMessage(locale, order.paymentStatus) }}
              </strong>
            </div>
            <dl class="order-state-list">
              <div><dt>{{ copy.orderStatus }}</dt><dd>{{ orderStatusMessage(locale, order.status) }}</dd></div>
              <div><dt>{{ copy.paymentStatus }}</dt><dd>{{ paymentStatusMessage(locale, order.paymentStatus) }}</dd></div>
            </dl>
          </section>

          <section v-if="order.paymentStatus === 'pending' && order.paymentInstructions" class="payment-instructions" aria-labelledby="payment-instructions-heading">
            <h2 id="payment-instructions-heading">{{ copy.paymentInstructions }}</h2>
            <p>{{ order.paymentInstructions }}</p>
          </section>

          <section class="order-section" aria-labelledby="order-timeline-heading">
            <h2 id="order-timeline-heading">{{ copy.timelineHeading }}</h2>
            <OrderTimeline :events="order.timeline" />
          </section>

          <p class="order-detail-link">
            <NuxtLink class="primary-button" :to="localizedPath(`/orders/${encodeURIComponent(order.orderNumber)}`, locale)">{{ copy.orderDetailLink }}</NuxtLink>
          </p>
        </template>
      </template>
    </div>
  </main>
</template>

<style src="../components/checkout/checkoutUi.css"></style>
<style scoped>
.recovery-shell{max-width:46rem}
.recovery-form{max-width:36rem;margin-bottom:var(--space-6)}
.order-status-panel{padding:var(--space-5);border:1px solid var(--line);border-radius:var(--control-radius);background:var(--soft)}
.order-number-row{display:flex;justify-content:space-between;align-items:start;gap:var(--space-4)}
.order-number-row h2{margin:0;font-size:1.25rem;font-weight:400}
.order-number-row p{margin:.5rem 0 0;color:var(--muted);font-size:.875rem}
.payment-badge{display:inline-flex;align-items:center;min-height:2rem;padding:.35rem .65rem;border-radius:var(--control-radius);background:var(--success-surface);color:var(--success);font-size:.875rem;white-space:nowrap}
.payment-badge.payment-pending{background:var(--warning-surface);color:var(--warning)}
.order-state-list{margin:var(--space-4) 0 0;font-size:.875rem}
.order-state-list div{display:flex;justify-content:space-between;gap:var(--space-3);margin-top:var(--space-2)}
.order-state-list dt{color:var(--muted)}
.order-state-list dd{margin:0;text-align:right}
.payment-instructions{margin-top:var(--space-5);padding:var(--space-5);border-left:3px solid var(--warning);background:var(--warning-surface)}
.payment-instructions h2{margin:0 0 var(--space-3);font-size:1.25rem;font-weight:400}
.payment-instructions p{margin:0;white-space:pre-line;line-height:1.7}
.order-section{margin-top:var(--space-6);padding-top:var(--space-5);border-top:1px solid var(--line)}
.order-section h2{margin:0 0 var(--space-3);font-size:1.25rem;font-weight:400}
.order-detail-link{margin:var(--space-5) 0 0}
@media(max-width:600px){
  .order-number-row{display:block}
  .payment-badge{margin-top:var(--space-3)}
}
</style>
