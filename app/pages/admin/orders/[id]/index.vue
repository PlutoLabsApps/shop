<script setup lang="ts">
import type { AdminOrderDetail, EmailType } from '../../../../../shared/types/api'
import { adminErrorCode } from '../../../../composables/useAdminAuth'

useHead({ title: 'Order detail — Sololit admin', htmlAttrs: { lang: 'en' }, meta: [{ name: 'robots', content: 'noindex,nofollow,noarchive' }] })
const route = useRoute()
const orderId = String(route.params.id)
const { session, requireSession, signOut } = useAdminAuth()
const { getOrder, addNote, resendEmail } = useAdminOrders()
const { isPreview, generatedAt } = usePreview()
const order = ref<AdminOrderDetail | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
const notice = ref('')
const noteBody = ref('')
const notePending = ref(false)
const resendPending = ref<EmailType | null>(null)
const cancellationPending = computed(() => order.value?.status !== 'cancelled' && order.value?.shipment.status === 'error' && order.value?.shipment.safeError === 'reconciliation_required')

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    order.value = await getOrder(orderId)
  } catch (cause) {
    error.value = adminErrorCode(cause)
  } finally {
    loading.value = false
  }
}

function updated(value: AdminOrderDetail): void {
  order.value = value
  error.value = null
}

async function submitNote(): Promise<void> {
  if (!order.value || !noteBody.value.trim()) return
  notePending.value = true
  error.value = null
  try {
    order.value = await addNote(order.value.id, order.value.version, noteBody.value.trim())
    noteBody.value = ''
    notice.value = 'Internal note added. The audit timeline records the author and version.'
  } catch (cause) {
    error.value = adminErrorCode(cause)
    if (adminErrorCode(cause).includes('conflict')) await load()
  } finally {
    notePending.value = false
  }
}

async function resend(type: EmailType): Promise<void> {
  if (!order.value) return
  resendPending.value = type
  error.value = null
  try {
    order.value = await resendEmail(order.value.id, order.value.version, type)
    notice.value = `${type.replaceAll('_', ' ')} was queued as a separate audited manual resend.`
  } catch (cause) {
    error.value = adminErrorCode(cause)
    if (adminErrorCode(cause).includes('conflict')) await load()
  } finally {
    resendPending.value = null
  }
}

function money(amountMinor: number): string {
  return new Intl.NumberFormat('en-CZ', { style: 'currency', currency: 'CZK' }).format(amountMinor / 100)
}
function date(value: string | null): string {
  return value ? new Intl.DateTimeFormat('en-CZ', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Prague' }).format(new Date(value)) : 'Not recorded'
}

onMounted(async () => {
  if (isPreview.value) return
  if (await requireSession()) await load()
})
</script>

<template>
  <main class="admin-page detail-page">
    <header v-if="!isPreview" class="admin-header">
      <NuxtLink to="/admin/orders" class="admin-back">← Order queue</NuxtLink>
      <div class="admin-account"><span>{{ session?.admin.email }}</span><button type="button" class="secondary-button" @click="signOut">Sign out</button></div>
    </header>
    <div v-if="!isPreview" class="admin-content">
      <div class="detail-heading">
        <div>
          <p class="admin-kicker">Order operations</p>
          <h1 id="page-heading" data-page-heading tabindex="-1">{{ order?.orderNumber || 'Order detail' }}</h1>
          <p v-if="order">Version {{ order.version }}, created {{ date(order.createdAt) }}</p>
        </div>
        <span v-if="order" class="order-status">{{ order.status.replaceAll('_', ' ') }} / {{ order.paymentStatus }}</span>
      </div>
      <p v-if="cancellationPending" class="status-warning" role="status">Cancellation requested. Packeta reconciliation is still required before the order can be cancelled.</p>
      <p v-if="loading" role="status">Loading the latest order detail…</p>
      <p v-if="error" class="admin-error" role="alert">The request failed ({{ error }}). Review the latest order state before retrying.</p>
      <p v-if="notice" class="admin-notice" role="status">{{ notice }}</p>

      <template v-if="order">
        <AdminOrderActions :order="order" @updated="updated" @refresh="load" />

        <div class="detail-grid">
          <section class="detail-panel" aria-labelledby="payment-heading">
            <h2 id="payment-heading">Payment</h2>
            <dl>
              <div><dt>Provider</dt><dd>{{ order.paymentProvider }}</dd></div>
              <div><dt>Status</dt><dd>{{ order.paymentStatus }}</dd></div>
              <div><dt>Reference</dt><dd>{{ order.paymentReference || 'Not recorded' }}</dd></div>
              <div><dt>Paid at</dt><dd>{{ date(order.paidAt) }}</dd></div>
              <div><dt>Refunded at</dt><dd>{{ date(order.refundedAt) }}</dd></div>
              <div><dt>Total</dt><dd>{{ money(order.totals.total.amountMinor) }}</dd></div>
            </dl>
          </section>

          <section class="detail-panel" aria-labelledby="shipment-heading">
            <h2 id="shipment-heading">Shipment health</h2>
            <dl>
              <div><dt>Status</dt><dd>{{ order.shipment.status.replaceAll('_', ' ') }}</dd></div>
              <div><dt>Creation attempt</dt><dd>{{ order.shipment.creationAttempt }}</dd></div>
              <div><dt>Packet ID</dt><dd>{{ order.shipment.packetaPacketId || 'Not recorded' }}</dd></div>
              <div><dt>Barcode</dt><dd>{{ order.shipment.barcode || 'Not recorded' }}</dd></div>
              <div><dt>Courier number</dt><dd>{{ order.shipment.courierNumber || 'Not recorded' }}</dd></div>
              <div><dt>Stored until</dt><dd>{{ date(order.shipment.storedUntil) }}</dd></div>
              <div><dt>Last synchronized</dt><dd>{{ date(order.shipment.lastSyncedAt) }}</dd></div>
            </dl>
            <p v-if="order.shipment.safeError" class="inline-error">Safe Packeta error: {{ order.shipment.safeError }}</p>
            <a v-if="order.shipment.labelUrl" class="secondary-button artifact-link" :href="order.shipment.labelUrl">Download protected label</a>
          </section>

          <section class="detail-panel" aria-labelledby="customer-heading">
            <h2 id="customer-heading">Customer and billing snapshot</h2>
            <p><strong>{{ order.customer.firstName }} {{ order.customer.lastName }}</strong></p>
            <p>{{ order.customer.email }}<br>{{ order.customer.phone }}</p>
            <p v-if="order.customer.companyName">{{ order.customer.companyName }}</p>
            <p>{{ order.billingAddress.street }} {{ order.billingAddress.houseNumber }}<br>
              <span v-if="order.billingAddress.addressLine2">{{ order.billingAddress.addressLine2 }}<br></span>
              {{ order.billingAddress.postalCode }} {{ order.billingAddress.city }}, {{ order.billingAddress.countryCode }}</p>
          </section>

          <section class="detail-panel" aria-labelledby="delivery-heading">
            <h2 id="delivery-heading">Delivery snapshot</h2>
            <p>{{ order.delivery.method.replaceAll('_', ' ') }}</p>
            <p>{{ order.delivery.destinationLabel }}</p>
            <p v-if="order.delivery.homeCarrier">Carrier: {{ order.delivery.homeCarrier.name }}</p>
            <p>Destination country: {{ order.delivery.countryCode }}</p>
          </section>

          <section class="detail-panel" aria-labelledby="legal-heading">
            <h2 id="legal-heading">Legal consent</h2>
            <dl>
              <div><dt>Terms version</dt><dd>{{ order.legalConsent.termsVersion }}</dd></div>
              <div><dt>Privacy version</dt><dd>{{ order.legalConsent.privacyVersion }}</dd></div>
              <div><dt>Accepted</dt><dd>{{ date(order.legalConsent.acceptedAt) }}</dd></div>
            </dl>
          </section>

          <section class="detail-panel" aria-labelledby="invoice-heading">
            <h2 id="invoice-heading">Invoice</h2>
            <template v-if="order.invoice">
              <p>{{ order.invoice.number }}</p>
              <p>Issued {{ date(order.invoice.issuedAt) }}<br>Artifact status: {{ order.invoice.artifactStatus }}</p>
              <div class="artifact-actions">
                <a class="secondary-button" :href="order.invoice.htmlUrl" target="_blank" rel="noreferrer">Open printable invoice</a>
                <a v-if="order.invoice.pdfUrl" class="secondary-button" :href="order.invoice.pdfUrl">Download protected PDF</a>
              </div>
            </template>
            <p v-else>No invoice has been issued.</p>
          </section>
        </div>

        <section class="detail-panel wide-panel" aria-labelledby="items-heading">
          <h2 id="items-heading">Items and totals</h2>
          <div class="items-table" tabindex="0" role="region" aria-label="Ordered items">
            <table>
              <thead><tr><th scope="col">Item</th><th scope="col">Quantity</th><th scope="col">Unit price</th><th scope="col">Line total</th></tr></thead>
              <tbody><tr v-for="item in order.items" :key="item.variantId">
                <th scope="row">{{ item.name }}, {{ item.modelLabel }}, {{ item.colourLabel }}</th>
                <td>{{ item.quantity }}</td><td>{{ money(item.unitCurrent.amountMinor) }}</td><td>{{ money(item.lineTotal.amountMinor) }}</td>
              </tr></tbody>
            </table>
          </div>
          <dl class="totals-list">
            <div><dt>Subtotal</dt><dd>{{ money(order.totals.subtotal.amountMinor) }}</dd></div>
            <div><dt>Shipping</dt><dd>{{ money(order.totals.shipping.amountMinor) }}</dd></div>
            <div><dt>VAT</dt><dd>{{ money(order.totals.vat.amountMinor) }}</dd></div>
            <div><dt>Total</dt><dd>{{ money(order.totals.total.amountMinor) }}</dd></div>
          </dl>
        </section>

        <div class="detail-grid">
          <section class="detail-panel" aria-labelledby="notes-heading">
            <h2 id="notes-heading">Immutable internal notes</h2>
            <form @submit.prevent="submitNote">
              <label for="new-note">New note</label>
              <textarea id="new-note" v-model="noteBody" rows="5" maxlength="5000" required />
              <button type="submit" class="primary-button" :disabled="notePending || !noteBody.trim()">{{ notePending ? 'Adding…' : 'Add note' }}</button>
            </form>
            <ol class="notes-list">
              <li v-for="note in order.notes" :key="note.id"><p>{{ note.body }}</p><span>{{ note.adminEmail }}, {{ date(note.createdAt) }}</span></li>
            </ol>
          </section>

          <section class="detail-panel" aria-labelledby="emails-heading">
            <h2 id="emails-heading">Email health and resend</h2>
            <p v-if="!order.emails.length">No email rows recorded.</p>
            <ul class="email-list">
              <li v-for="email in order.emails" :key="email.id">
                <strong>{{ email.type.replaceAll('_', ' ') }}</strong>
                <span>{{ email.status }}, {{ email.attemptCount }} attempts</span>
                <span>{{ email.toEmail }}</span>
                <span v-if="email.safeError" class="inline-error">Safe error: {{ email.safeError }}</span>
                <div class="email-actions">
                  <NuxtLink :to="`/admin/emails/${email.id}`" class="secondary-button">Preview</NuxtLink>
                  <button type="button" class="secondary-button" :disabled="Boolean(resendPending)" @click="resend(email.type)">
                    {{ resendPending === email.type ? 'Queueing…' : 'Resend' }}
                  </button>
                </div>
              </li>
            </ul>
          </section>
        </div>

        <section class="detail-panel wide-panel" aria-labelledby="audit-heading">
          <h2 id="audit-heading">Append-only audit timeline</h2>
          <AdminAuditTimeline :events="order.audit" />
        </section>
      </template>
    </div>
    <section v-else class="admin-content">
      <h1 id="page-heading" data-page-heading tabindex="-1">Order detail</h1>
      <PreviewNotice :generated-at="generatedAt" />
    </section>
  </main>
</template>

<style scoped>
:global(body:has(.admin-page) .shop-header),:global(body:has(.admin-page) .shop-footer){display:none}
.admin-page{min-height:100dvh;background:var(--soft)}
.admin-header{display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:1rem max(1rem,calc((100% - 80rem)/2));border-bottom:1px solid var(--line);background:var(--paper)}
.admin-back{display:inline-flex;align-items:center;color:var(--ink);text-underline-offset:3px}
.admin-account{display:flex;align-items:center;gap:1rem;font-size:.875rem}
.admin-content{width:min(80rem,calc(100% - 2rem));margin-inline:auto;padding-block:2rem 4rem}
.admin-content>*+*{margin-top:1.5rem}
.detail-heading{display:flex;align-items:end;justify-content:space-between;gap:1rem;margin-bottom:2rem}
.admin-kicker{margin:0;color:var(--muted);font-size:.75rem;text-transform:uppercase;letter-spacing:.1em}
h1{margin:.35rem 0;font-size:2.5rem;font-weight:300}
.detail-heading p:last-child{margin:0;color:var(--muted)}
.order-status{padding:.5rem .75rem;border:1px solid var(--control-border);border-radius:var(--control-radius);background:var(--paper);text-transform:capitalize}
.detail-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1.5rem}
.detail-panel{min-width:0;padding:1.25rem;border:1px solid var(--line);border-radius:var(--control-radius);background:var(--paper)}
.detail-panel h2{margin:0 0 1rem;font-size:1.25rem;font-weight:400}
.detail-panel dl{display:grid;gap:.6rem;margin:0}
.detail-panel dl div{display:grid;grid-template-columns:minmax(8rem,1fr) minmax(0,1.5fr);gap:1rem}
dt{color:var(--muted)}dd{margin:0;overflow-wrap:anywhere}
.detail-panel p{line-height:1.6}
.admin-error,.inline-error{padding:.75rem;border-left:3px solid var(--danger);background:var(--danger-surface);color:var(--danger)}
.admin-notice{padding:1rem;border-left:3px solid var(--success);background:var(--success-surface);color:var(--success)}
.artifact-actions,.email-actions{display:flex;gap:.75rem;flex-wrap:wrap;margin-top:1rem}
.artifact-link{margin-top:1rem}
.items-table{max-width:100%;overflow:auto}
table{width:100%;border-collapse:collapse;font-size:.875rem}th,td{padding:.75rem;border-bottom:1px solid var(--line);text-align:left}tbody th{font-weight:400}
.totals-list{max-width:28rem;margin:1rem 0 0 auto}.totals-list div{display:flex!important;justify-content:space-between}
form label{display:block;margin-bottom:.4rem;font-size:.875rem}form textarea{width:100%;padding:.75rem;border:1px solid var(--control-border);border-radius:var(--control-radius);font:inherit;font-size:1rem;resize:vertical}form button{margin-top:.75rem}
.notes-list,.email-list{display:grid;gap:1rem;margin:1.5rem 0 0;padding:0;list-style:none}
.notes-list li{padding-top:1rem;border-top:1px solid var(--line)}.notes-list p{white-space:pre-wrap;overflow-wrap:anywhere}.notes-list span,.email-list span{display:block;color:var(--muted);font-size:.75rem}
.email-list li{padding:1rem;border:1px solid var(--line);border-radius:var(--control-radius)}.email-list strong,.email-list span{display:block;margin-bottom:.3rem}.email-list .inline-error{color:var(--danger)}
@media(max-width:750px){.admin-header,.detail-heading{align-items:stretch;flex-direction:column}.admin-account{justify-content:space-between}.detail-grid{grid-template-columns:1fr}.detail-panel dl div{grid-template-columns:1fr;gap:.15rem}.detail-panel dd{margin-bottom:.4rem}h1{font-size:2rem}}
</style>
