<script setup lang="ts">
import { checkoutErrorMessage, customerMessages } from '../components/checkout/customerCopy'

const { locale } = useLocale()
const { isPreview, generatedAt } = usePreview()
const { recover, recoveryPending } = useOrderAccess()
const copy = computed(() => customerMessages[locale.value])
const form = reactive({ orderNumber: '', email: '' })
const errors = ref<Record<string, string>>({})
const accepted = ref(false)
const requestFailed = ref(false)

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
  ...(requestFailed.value ? [{ message: copy.value.recoveryError }] : []),
])
const summaryErrorKey = computed(() => JSON.stringify(summaryErrors.value))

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

async function submitRecovery(): Promise<void> {
  if (recoveryPending.value) return
  errors.value = {}
  requestFailed.value = false
  if (!/^PL-\d{4}-\d{6}$/.test(form.orderNumber.trim())) errors.value['track-order-number'] = 'orderNumber'
  if (!form.email.trim()) errors.value['track-email'] = 'required'
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errors.value['track-email'] = 'email'
  if (Object.keys(errors.value).length) {
    await focusSummary()
    return
  }
  try {
    await recover({ orderNumber: form.orderNumber.trim(), email: form.email.trim().toLowerCase(), locale: locale.value })
    accepted.value = true
    form.orderNumber = ''
    form.email = ''
    await nextTick()
    document.getElementById('recovery-accepted-heading')?.focus({ preventScroll: false })
  } catch {
    requestFailed.value = true
    await focusSummary()
  }
}

async function anotherRequest(): Promise<void> {
  accepted.value = false
  requestFailed.value = false
  await nextTick()
  document.getElementById('track-order-number')?.focus()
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
        <PreviewNotice :generated-at="generatedAt" />
        <p>{{ copy.previewTrack }}</p>
      </template>

      <section v-else-if="accepted" class="recovery-accepted" aria-labelledby="recovery-accepted-heading">
        <h2 id="recovery-accepted-heading" tabindex="-1">{{ copy.recoveryAcceptedHeading }}</h2>
        <p role="status">{{ copy.recoveryAccepted }}</p>
        <button type="button" class="secondary-button" @click="anotherRequest">{{ copy.recoveryAnother }}</button>
      </section>

      <template v-else>
        <ErrorSummary :key="summaryErrorKey" :title="copy.recoveryFormError" :errors="summaryErrors" />
        <form class="checkout-form recovery-form" aria-labelledby="page-heading" novalidate @submit.prevent="submitRecovery" @input="clearEventError">
          <div class="field">
            <label for="track-order-number">{{ copy.trackOrderNumber }} <span class="optional">({{ copy.required }})</span></label>
            <p id="track-order-number-hint" class="field-hint">{{ copy.trackOrderNumberHint }}</p>
            <input id="track-order-number" v-model="form.orderNumber" name="orderNumber" type="text" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="13" enterkeyhint="next" required :aria-invalid="Boolean(errors['track-order-number'])" :aria-describedby="`track-order-number-hint${errors['track-order-number'] ? ' track-order-number-error' : ''}`">
            <p v-if="errors['track-order-number']" id="track-order-number-error" class="field-error">{{ errors['track-order-number'] }}</p>
          </div>
          <div class="field">
            <label for="track-email">{{ copy.trackEmail }} <span class="optional">({{ copy.required }})</span></label>
            <input id="track-email" v-model="form.email" name="email" type="email" autocomplete="email" inputmode="email" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="254" enterkeyhint="done" required :aria-invalid="Boolean(errors['track-email'])" :aria-describedby="errors['track-email'] ? 'track-email-error' : undefined">
            <p v-if="errors['track-email']" id="track-email-error" class="field-error">{{ errors['track-email'] }}</p>
          </div>
          <button type="submit" class="primary-button" :disabled="recoveryPending">
            {{ recoveryPending ? copy.recoverWorking : copy.recover }}
          </button>
        </form>
      </template>
    </div>
  </main>
</template>

<style src="../components/checkout/checkoutUi.css"></style>
<style scoped>
.recovery-shell{max-width:46rem}
.recovery-form{max-width:36rem}
.recovery-accepted{padding:var(--space-5);border-left:3px solid var(--success);background:var(--success-surface)}
.recovery-accepted h2{margin:0 0 var(--space-3);font-size:1.5rem;font-weight:400}
.recovery-accepted p{line-height:1.7}
</style>
