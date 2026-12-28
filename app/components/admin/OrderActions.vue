<script setup lang="ts">
import type { AdminOrderDetail } from '../../../shared/types/api'
import type { AdminOrderAction, AdminActionPayload } from '../../composables/useAdminOrders'
import { adminErrorCode } from '../../composables/useAdminAuth'

const props = defineProps<{ order: AdminOrderDetail }>()
const emit = defineEmits<{ updated: [order: AdminOrderDetail], refresh: [] }>()
const { orderAction } = useAdminOrders()
const currentAction = ref<AdminOrderAction | null>(null)
const pending = ref(false)
const dialogError = ref<string | null>(null)
const pageError = ref<string | null>(null)
const success = ref('')
const successPending = ref(false)
const form = reactive({
  paidAt: '',
  paymentReference: '',
  shippedAt: '',
  refundedAt: '',
  reason: '',
  outcome: 'found' as 'found' | 'not_found',
  packetaPacketId: '',
  barcode: '',
  courierNumber: '',
  verificationNote: '',
})

const definitions: Record<AdminOrderAction, { title: string, consequence: string, confirm: string }> = {
  'mark-paid': { title: 'Record external payment', consequence: 'This marks the placeholder payment as paid and queues the invoice.', confirm: 'Mark paid' },
  'create-packet': { title: 'Queue packet creation', consequence: 'This queues one durable Packeta creation attempt for the current order.', confirm: 'Create packet' },
  'reconcile-packet': { title: 'Reconcile packet outcome', consequence: 'This records the outcome you independently verified in Packeta.', confirm: 'Record reconciliation' },
  'sync-packet': { title: 'Synchronize packet', consequence: 'This queues a current status and tracking synchronization.', confirm: 'Synchronize' },
  'mark-shipped': { title: 'Record physical handover', consequence: 'This marks the order as shipped and queues the shipment email.', confirm: 'Mark handed over' },
  cancel: { title: 'Cancel order', consequence: 'This requests cancellation. An active packet must be confirmed cancelled by Packeta first.', confirm: 'Cancel order' },
  refund: { title: 'Record external refund', consequence: 'This records a refund already completed outside the shop. It does not execute a financial transaction.', confirm: 'Record refund' },
  'revoke-access': { title: 'Revoke customer access', consequence: 'This invalidates every existing management link and customer session for this order.', confirm: 'Revoke access' },
}

const canCreate = computed(() => props.order.status === 'paid' || (props.order.status === 'processing' && props.order.shipment.status === 'not_created' && !props.order.shipment.packetaPacketId))
const canReconcile = computed(() => props.order.status === 'processing' && props.order.shipment.status === 'error' && props.order.shipment.safeError === 'reconciliation_required')
const canSync = computed(() => ['processing', 'shipped'].includes(props.order.status) && Boolean(props.order.shipment.packetaPacketId) && ['created', 'submitted', 'ready_for_pickup', 'out_for_delivery', 'returning'].includes(props.order.shipment.status))
const canShip = computed(() => props.order.status === 'processing' && Boolean(props.order.shipment.packetaPacketId) && ['created', 'submitted'].includes(props.order.shipment.status))
const cancellationPending = computed(() => props.order.status !== 'cancelled' && props.order.shipment.status === 'error' && props.order.shipment.safeError === 'reconciliation_required')
const canCancel = computed(() => ['awaiting_payment', 'paid', 'processing'].includes(props.order.status) && !cancellationPending.value)
const canRefund = computed(() => ['paid', 'processing', 'delivered', 'returned'].includes(props.order.status) && props.order.paymentStatus === 'paid')

function open(action: AdminOrderAction): void {
  Object.assign(form, {
    paidAt: '', paymentReference: props.order.paymentReference ?? '', shippedAt: '', refundedAt: '', reason: '',
    outcome: 'found', packetaPacketId: '', barcode: '', courierNumber: '', verificationNote: '',
  })
  dialogError.value = null
  pageError.value = null
  success.value = ''
  successPending.value = false
  currentAction.value = action
}

function close(): void {
  if (!pending.value) currentAction.value = null
}

function iso(value: string): string | undefined {
  return value ? new Date(value).toISOString() : undefined
}

function payload(action: AdminOrderAction): AdminActionPayload {
  if (action === 'mark-paid') return { paidAt: iso(form.paidAt), paymentReference: form.paymentReference.trim() || undefined }
  if (action === 'mark-shipped') return { shippedAt: iso(form.shippedAt) }
  if (action === 'cancel') return { reason: form.reason.trim() }
  if (action === 'refund') return { refundedAt: iso(form.refundedAt), paymentReference: form.paymentReference.trim() || undefined, reason: form.reason.trim() }
  if (action === 'reconcile-packet') return {
    outcome: form.outcome,
    verificationNote: form.verificationNote.trim(),
    ...(form.outcome === 'found' ? {
      packetaPacketId: form.packetaPacketId.trim(),
      barcode: form.barcode.trim(),
      courierNumber: form.courierNumber.trim() || undefined,
    } : {}),
  }
  return {}
}

function validate(action: AdminOrderAction): boolean {
  if ((action === 'cancel' || action === 'refund') && !form.reason.trim()) {
    dialogError.value = 'Enter the reason before continuing.'
    return false
  }
  if (action === 'reconcile-packet') {
    if (!form.verificationNote.trim()) {
      dialogError.value = 'Record where you verified the unique order number.'
      return false
    }
    if (form.outcome === 'found' && (!/^\d{1,20}$/.test(form.packetaPacketId.trim()) || form.barcode.trim() !== `Z${form.packetaPacketId.trim()}`)) {
      dialogError.value = 'Enter the numeric packet ID and its matching Z-prefixed barcode.'
      return false
    }
  }
  return true
}

async function confirm(): Promise<void> {
  const action = currentAction.value
  if (!action || pending.value || !validate(action)) return
  pending.value = true
  dialogError.value = null
  try {
    const updated = await orderAction(props.order.id, action, props.order.version, payload(action))
    emit('updated', updated)
    successPending.value = action === 'cancel' && updated.status !== 'cancelled'
    success.value = successPending.value
      ? `Cancellation request recorded. Packeta reconciliation is still required before cancellation can complete. Order version is ${updated.version}.`
      : `${definitions[action].title} completed. Order version is ${updated.version}.`
    currentAction.value = null
  } catch (error) {
    const code = adminErrorCode(error)
    if (code.includes('conflict') || code === 'order_transition_conflict') {
      pageError.value = 'The order changed or this action is no longer legal. The latest order is being loaded. Review it before retrying.'
      currentAction.value = null
      emit('refresh')
    } else {
      dialogError.value = `The action could not be completed (${code}). No success was recorded. You can retry after resolving the shown error.`
    }
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <section class="order-actions" aria-labelledby="actions-heading">
    <h2 id="actions-heading">Order actions</h2>
    <p>Every action uses order version {{ order.version }}. Conflicts require a fresh review.</p>
    <div class="action-buttons">
      <button v-if="order.status === 'awaiting_payment'" type="button" class="primary-button" @click="open('mark-paid')">Mark paid</button>
      <button v-if="canCreate" type="button" class="primary-button" @click="open('create-packet')">Create packet</button>
      <button v-if="canReconcile" type="button" class="primary-button" @click="open('reconcile-packet')">Reconcile packet</button>
      <button v-if="canSync" type="button" class="secondary-button" @click="open('sync-packet')">Synchronize packet</button>
      <button v-if="canShip" type="button" class="primary-button" @click="open('mark-shipped')">Mark handed over</button>
      <button v-if="canCancel" type="button" class="secondary-button danger-button" @click="open('cancel')">Cancel order</button>
      <button v-if="canRefund" type="button" class="secondary-button danger-button" @click="open('refund')">Record refund</button>
      <button type="button" class="secondary-button danger-button" @click="open('revoke-access')">Revoke customer access</button>
    </div>
    <p v-if="pageError" class="action-error" role="alert">{{ pageError }}</p>
    <p v-if="success" :class="successPending ? 'action-warning' : 'action-success'" role="status">{{ success }}</p>

    <AdminConfirmActionDialog
      v-if="currentAction"
      :open="Boolean(currentAction)"
      :title="definitions[currentAction].title"
      :order-number="order.orderNumber"
      :consequence="definitions[currentAction].consequence"
      :confirm-label="definitions[currentAction].confirm"
      :pending="pending"
      :error="dialogError"
      @close="close"
      @confirm="confirm"
    >
      <template v-if="currentAction === 'mark-paid'">
        <label>Payment reference (optional)<input v-model="form.paymentReference" type="text" maxlength="160" autocomplete="off"></label>
        <label>Paid at, local time (optional)<input v-model="form.paidAt" type="datetime-local"></label>
      </template>
      <template v-else-if="currentAction === 'mark-shipped'">
        <label>Handover time, local time (optional)<input v-model="form.shippedAt" type="datetime-local"></label>
      </template>
      <template v-else-if="currentAction === 'cancel'">
        <label>Cancellation reason (required)<textarea v-model="form.reason" rows="4" maxlength="1000" required /></label>
      </template>
      <template v-else-if="currentAction === 'refund'">
        <label>External refund reason (required)<textarea v-model="form.reason" rows="4" maxlength="1000" required /></label>
        <label>Refund payment reference (optional)<input v-model="form.paymentReference" type="text" maxlength="160" autocomplete="off"></label>
        <label>Refunded at, local time (optional)<input v-model="form.refundedAt" type="datetime-local"></label>
      </template>
      <template v-else-if="currentAction === 'reconcile-packet'">
        <label>Verified outcome
          <select v-model="form.outcome"><option value="found">Packet found</option><option value="not_found">Packet not found</option></select>
        </label>
        <template v-if="form.outcome === 'found'">
          <label>Numeric Packeta packet ID<input v-model="form.packetaPacketId" type="text" inputmode="numeric" maxlength="20" required></label>
          <label>Z-prefixed barcode<input v-model="form.barcode" type="text" maxlength="11" required></label>
          <label>Courier number (optional)<input v-model="form.courierNumber" type="text" maxlength="128"></label>
        </template>
        <label>Verification note (required)<textarea v-model="form.verificationNote" rows="4" maxlength="2000" required /></label>
      </template>
    </AdminConfirmActionDialog>
  </section>
</template>

<style scoped>
.order-actions{padding:1.25rem;border:1px solid var(--line);border-radius:var(--control-radius)}
h2{margin:0;font-size:1.25rem;font-weight:400}
p{color:var(--muted);font-size:.875rem;line-height:1.6}
.action-buttons{display:flex;gap:.75rem;flex-wrap:wrap}
.danger-button{border-color:var(--danger);color:var(--danger)}
.action-error{padding:.75rem;border-left:3px solid var(--danger);background:var(--danger-surface);color:var(--danger)}
.action-success{padding:.75rem;border-left:3px solid var(--success);background:var(--success-surface);color:var(--success)}
.action-warning{padding:.75rem;border-left:3px solid var(--warning);background:var(--warning-surface);color:var(--warning)}
label{display:grid;gap:.4rem;color:var(--ink);font-size:.875rem}
input,select,textarea{width:100%;min-width:0;padding:.65rem;border:1px solid var(--control-border);border-radius:var(--control-radius);background:var(--paper);color:var(--ink);font:inherit;font-size:1rem}
textarea{resize:vertical}
</style>
