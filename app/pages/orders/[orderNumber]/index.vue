<script setup lang="ts">
import {
  customerMessages,
  deliveryMethodMessage,
  invoiceArtifactMessage,
  orderStatusMessage,
  paymentStatusMessage,
} from '../../../components/checkout/customerCopy'

const route = useRoute()
const { locale, localizedPath } = useLocale()
const access = useOrderAccess()
const copy = computed(() => customerMessages[locale.value])
const orderNumber = computed(() => String(route.params.orderNumber || ''))
const initializing = ref(true)
const accessFailure = ref<'denied' | 'network' | null>(null)
const loggedOut = ref(false)

useHead(() => ({
  title: access.order.value ? `${access.order.value.orderNumber} | ${copy.value.metaOrderTitle}` : copy.value.metaOrderTitle,
  meta: [
    { name: 'robots', content: 'noindex' },
    { name: 'referrer', content: 'no-referrer' },
  ],
}))

function formattedDate(value: string): string {
  return new Intl.DateTimeFormat(locale.value === 'cs' ? 'cs-CZ' : 'en-CZ', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'Europe/Prague',
  }).format(new Date(value))
}

async function focusHeading(): Promise<void> {
  await nextTick()
  document.getElementById('page-heading')?.focus({ preventScroll: false })
}

async function loadOrder(): Promise<void> {
  accessFailure.value = null
  try {
    await access.load(orderNumber.value)
    await focusHeading()
  } catch (caught) {
    accessFailure.value = caught instanceof Error && caught.message === 'network_error' ? 'network' : 'denied'
    await focusHeading()
  }
}

function removeManagementToken(): void {
  const path = localizedPath(`/orders/${encodeURIComponent(orderNumber.value)}`, locale.value)
  window.history.replaceState(window.history.state, '', path)
}

onMounted(async () => {
  const suppliedToken = route.query.accessToken
  if (typeof suppliedToken === 'string' && suppliedToken) {
    try {
      await access.exchange(orderNumber.value, suppliedToken)
    } catch {}
    finally {
      removeManagementToken()
    }
  } else if (suppliedToken) {
    removeManagementToken()
  }
  await loadOrder()
  initializing.value = false
})

async function logout(): Promise<void> {
  try {
    await access.logout()
    loggedOut.value = true
    accessFailure.value = null
    await focusHeading()
  } catch {
    accessFailure.value = 'network'
    await focusHeading()
  }
}
</script>

<template>
  <main id="shop-flow" class="cart-page customer-order-page">
    <div class="shop-page customer-order-shell">
      <header class="page-header">
        <h1 id="page-heading" class="page-heading" data-page-heading tabindex="-1">
          {{ access.order.value ? copy.orderReceived : copy.orderTracking }}
        </h1>
        <p class="page-intro">{{ access.order.value ? copy.orderConfirmationIntro : copy.managementExpiry }}</p>
      </header>

      <div v-if="initializing" class="order-progress">
        <progress :aria-label="copy.orderTracking" />
        <p>{{ copy.orderTracking }}</p>
      </div>

      <section v-else-if="loggedOut" class="order-access-message" aria-labelledby="logged-out-heading">
        <h2 id="logged-out-heading">{{ copy.orderTracking }}</h2>
        <p role="status">{{ copy.loggedOut }}</p>
        <NuxtLink class="primary-button" :to="localizedPath('/track', locale)">{{ copy.recoveryLink }}</NuxtLink>
      </section>

      <section v-else-if="accessFailure === 'denied'" class="order-access-message" aria-labelledby="access-denied-heading">
        <h2 id="access-denied-heading">{{ copy.accessDenied }}</h2>
        <p>{{ copy.accessDeniedHelp }}</p>
        <NuxtLink class="primary-button" :to="localizedPath('/track', locale)">{{ copy.recoveryLink }}</NuxtLink>
      </section>

      <section v-else-if="accessFailure === 'network'" class="order-access-message" aria-labelledby="order-load-error-heading">
        <h2 id="order-load-error-heading">{{ copy.orderTracking }}</h2>
        <p class="status-danger" role="alert">{{ copy.loadOrderError }}</p>
        <button type="button" class="secondary-button" @click="loadOrder">{{ copy.retry }}</button>
      </section>

      <template v-else-if="access.order.value">
        <section class="order-status-panel" aria-labelledby="order-status-heading">
          <div class="order-number-row">
            <div>
              <h2 id="order-status-heading">{{ copy.orderNumber }} {{ access.order.value.orderNumber }}</h2>
              <p>{{ copy.createdAt }}: {{ formattedDate(access.order.value.createdAt) }}</p>
            </div>
            <strong class="payment-badge" :class="{ 'payment-pending': access.order.value.paymentStatus === 'pending' }">
              {{ paymentStatusMessage(locale, access.order.value.paymentStatus) }}
            </strong>
          </div>
          <dl class="order-state-list">
            <div><dt>{{ copy.orderStatus }}</dt><dd>{{ orderStatusMessage(locale, access.order.value.status) }}</dd></div>
            <div><dt>{{ copy.paymentStatus }}</dt><dd>{{ paymentStatusMessage(locale, access.order.value.paymentStatus) }}</dd></div>
          </dl>
        </section>

        <section v-if="access.order.value.paymentStatus === 'pending' && access.order.value.paymentInstructions" class="payment-instructions" aria-labelledby="payment-instructions-heading">
          <h2 id="payment-instructions-heading">{{ copy.paymentInstructions }}</h2>
          <p>{{ access.order.value.paymentInstructions }}</p>
        </section>

        <section class="order-section" aria-labelledby="ordered-items-heading">
          <h2 id="ordered-items-heading">{{ copy.orderItemsSnapshot }}</h2>
          <ul class="customer-order-items">
            <li v-for="item in access.order.value.items" :key="item.variantId">
              <div class="customer-order-item-heading">
                <div>
                  <h3>{{ item.colourLabel }}</h3>
                  <p>{{ item.name }}, {{ item.modelLabel }}</p>
                </div>
                <strong>{{ formatMoney(item.lineTotal, locale) }}</strong>
              </div>
              <dl>
                <div><dt>{{ copy.quantity }}</dt><dd>{{ item.quantity }}</dd></div>
                <div><dt>{{ copy.unitPrice }}</dt><dd>{{ formatMoney(item.unitCurrent, locale) }}</dd></div>
              </dl>
            </li>
          </ul>
          <dl class="customer-order-totals">
            <div><dt>{{ copy.subtotal }}</dt><dd>{{ formatMoney(access.order.value.totals.subtotal, locale) }}</dd></div>
            <div><dt>{{ copy.shipping }}</dt><dd>{{ formatMoney(access.order.value.totals.shipping, locale) }}</dd></div>
            <div><dt>{{ copy.vat }}</dt><dd>{{ formatMoney(access.order.value.totals.vat, locale) }}</dd></div>
            <div class="customer-grand-total"><dt>{{ copy.total }}</dt><dd>{{ formatMoney(access.order.value.totals.total, locale) }}</dd></div>
          </dl>
          <p class="order-tax-note">
            {{ access.order.value.totals.vatPayer ? copy.vatIncluded.replace('{rate}', String(access.order.value.totals.vatRateBps / 100)) : copy.vatNotCharged }}
          </p>
        </section>

        <section class="order-section" aria-labelledby="customer-delivery-heading">
          <h2 id="customer-delivery-heading">{{ copy.deliverySnapshot }}</h2>
          <p><strong>{{ deliveryMethodMessage(locale, access.order.value.delivery.method) }}</strong></p>
          <p>{{ access.order.value.delivery.destinationLabel }}</p>
          <template v-if="access.order.value.delivery.point">
            <p>{{ access.order.value.delivery.point.name }}</p>
            <p>{{ access.order.value.delivery.point.street }}, {{ access.order.value.delivery.point.postalCode }} {{ access.order.value.delivery.point.city }}</p>
          </template>
          <template v-if="access.order.value.delivery.address">
            <p>{{ access.order.value.delivery.address.street }} {{ access.order.value.delivery.address.houseNumber }}</p>
            <p v-if="access.order.value.delivery.address.addressLine2">{{ access.order.value.delivery.address.addressLine2 }}</p>
            <p>{{ access.order.value.delivery.address.postalCode }} {{ access.order.value.delivery.address.city }}, {{ access.order.value.delivery.address.countryCode }}</p>
          </template>
        </section>

        <section v-if="access.order.value.invoice" class="order-section invoice-panel" aria-labelledby="customer-invoice-heading">
          <h2 id="customer-invoice-heading">{{ copy.invoiceHeading }}</h2>
          <p>{{ copy.invoiceNumber }}: <strong>{{ access.order.value.invoice.number }}</strong></p>
          <p>{{ copy.invoiceIssued }}: {{ formattedDate(access.order.value.invoice.issuedAt) }}</p>
          <p v-if="invoiceArtifactMessage(locale, access.order.value.invoice.artifactStatus)" class="status-warning">
            {{ invoiceArtifactMessage(locale, access.order.value.invoice.artifactStatus) }}
          </p>
          <div class="invoice-actions">
            <a class="secondary-button" :href="access.order.value.invoice.htmlUrl">{{ copy.invoiceHtml }}</a>
            <a v-if="access.order.value.invoice.pdfUrl" class="secondary-button" :href="access.order.value.invoice.pdfUrl" download>{{ copy.invoicePdf }}</a>
          </div>
        </section>

        <section class="order-section" aria-labelledby="order-timeline-heading">
          <h2 id="order-timeline-heading">{{ copy.timelineHeading }}</h2>
          <OrderTimeline :events="access.order.value.timeline" />
        </section>

        <section class="order-access-actions" :aria-label="copy.orderTracking">
          <p>{{ copy.managementExpiry }}</p>
          <div>
            <NuxtLink class="secondary-button" :to="localizedPath('/track', locale)">{{ copy.recoveryLink }}</NuxtLink>
            <button type="button" class="text-button" :disabled="access.logoutPending.value" @click="logout">
              {{ access.logoutPending.value ? copy.logoutWorking : copy.logout }}
            </button>
          </div>
        </section>
      </template>
    </div>
  </main>
</template>

<style scoped>
.customer-order-shell{max-width:56rem}
.order-progress{min-height:6rem}
.order-progress progress{display:block;width:100%}
.order-access-message{padding:var(--space-5);border:1px solid var(--line);border-radius:var(--control-radius)}
.order-access-message h2{margin:0 0 var(--space-3);font-size:1.5rem;font-weight:400}
.order-access-message p{line-height:1.7}
.order-status-panel{padding:var(--space-5);border:1px solid var(--line);border-radius:var(--control-radius);background:var(--soft)}
.order-number-row{display:flex;justify-content:space-between;align-items:start;gap:var(--space-4)}
.order-number-row h2{margin:0;font-size:1.25rem;font-weight:400}
.order-number-row p{margin:.5rem 0 0;color:var(--muted);font-size:.875rem}
.payment-badge{display:inline-flex;align-items:center;min-height:2rem;padding:.35rem .65rem;border-radius:var(--control-radius);background:var(--success-surface);color:var(--success);font-size:.875rem;white-space:nowrap}
.payment-badge.payment-pending{background:var(--warning-surface);color:var(--warning)}
.order-state-list{margin:var(--space-4) 0 0;font-size:.875rem}
.order-state-list div,.customer-order-items dl div,.customer-order-totals div{display:flex;justify-content:space-between;gap:var(--space-3);margin-top:var(--space-2)}
.order-state-list dt,.customer-order-items dt,.customer-order-totals dt{color:var(--muted)}
.order-state-list dd,.customer-order-items dd,.customer-order-totals dd{margin:0;text-align:right}
.payment-instructions{margin-top:var(--space-5);padding:var(--space-5);border-left:3px solid var(--warning);background:var(--warning-surface)}
.payment-instructions h2,.order-section h2{margin:0 0 var(--space-3);font-size:1.25rem;font-weight:400}
.payment-instructions p{margin:0;white-space:pre-line;line-height:1.7}
.order-section{margin-top:var(--space-6);padding-top:var(--space-5);border-top:1px solid var(--line)}
.order-section>p{line-height:1.65}
.customer-order-items{display:grid;gap:var(--space-3);margin:0;padding:0;list-style:none}
.customer-order-items>li{padding:var(--space-4);border:1px solid var(--line);border-radius:var(--control-radius)}
.customer-order-item-heading{display:flex;justify-content:space-between;gap:var(--space-4)}
.customer-order-item-heading h3{margin:0;font-size:1rem;font-weight:400}
.customer-order-item-heading p{margin:.25rem 0 0;color:var(--muted);font-size:.875rem}
.customer-order-items dl{margin:var(--space-3) 0 0;font-size:.875rem}
.customer-order-totals{max-width:28rem;margin:var(--space-5) 0 0 auto}
.customer-grand-total{padding-top:var(--space-3);border-top:1px solid var(--ink);font-size:1.125rem}
.customer-grand-total dt{color:var(--ink)}
.order-tax-note{color:var(--muted);font-size:.875rem;text-align:right}
.invoice-actions{display:flex;gap:var(--space-3);flex-wrap:wrap}
.order-access-actions{margin-top:var(--space-6);padding:var(--space-5);background:var(--soft)}
.order-access-actions>p{margin-top:0;line-height:1.7}
.order-access-actions>div{display:flex;align-items:center;justify-content:space-between;gap:var(--space-3);flex-wrap:wrap}
@media(max-width:600px){
  .order-number-row,.customer-order-item-heading{display:block}
  .payment-badge{margin-top:var(--space-3)}
  .customer-order-item-heading>strong{display:block;margin-top:var(--space-2)}
  .order-tax-note{text-align:left}
  .invoice-actions,.order-access-actions>div{align-items:stretch;flex-direction:column}
}
</style>
