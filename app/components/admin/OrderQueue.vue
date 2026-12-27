<script setup lang="ts">
import type { AdminOrderListItem, OrderStatus } from '../../../shared/types/api'

defineProps<{
  items: AdminOrderListItem[]
  activeStatus: OrderStatus | 'exceptions' | null
  nextCursor: string | null
  loading: boolean
}>()
const emit = defineEmits<{
  filter: [status: OrderStatus | 'exceptions' | null]
  more: []
}>()
const tabs: Array<{ value: OrderStatus | 'exceptions' | null, label: string }> = [
  { value: null, label: 'All' },
  { value: 'awaiting_payment', label: 'Awaiting payment' },
  { value: 'paid', label: 'Paid' },
  { value: 'processing', label: 'Processing' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'exceptions', label: 'Exceptions' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'returned', label: 'Returned' },
  { value: 'refunded', label: 'Refunded' },
]
const statusLabels: Record<string, string> = Object.fromEntries(tabs.filter((tab) => tab.value).map((tab) => [tab.value, tab.label]))
const deliveryLabels: Record<string, string> = {
  packeta_box: 'Packeta box',
  packeta_branch: 'Packeta branch',
  packeta_address: 'Home delivery',
}
function money(amountMinor: number): string {
  return new Intl.NumberFormat('en-CZ', { style: 'currency', currency: 'CZK' }).format(amountMinor / 100)
}
function date(value: string): string {
  return new Intl.DateTimeFormat('en-CZ', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Prague' }).format(new Date(value))
}
</script>

<template>
  <div class="queue">
    <nav class="queue-tabs" aria-label="Order status filters">
      <button
        v-for="tab in tabs"
        :key="tab.label"
        type="button"
        :aria-pressed="activeStatus === tab.value"
        @click="emit('filter', tab.value)"
      >{{ tab.label }}</button>
    </nav>
    <div class="table-wrapper" tabindex="0" role="region" aria-labelledby="order-table-caption">
      <table>
        <caption id="order-table-caption">Orders, newest first</caption>
        <thead><tr>
          <th scope="col">Order</th>
          <th scope="col">Created</th>
          <th scope="col">Status</th>
          <th scope="col">Customer</th>
          <th scope="col">Total</th>
          <th scope="col">Delivery</th>
          <th scope="col">Email health</th>
        </tr></thead>
        <tbody>
          <tr v-for="order in items" :key="order.id">
            <th scope="row" data-label="Order"><NuxtLink :to="`/admin/orders/${order.id}`">{{ order.orderNumber }}</NuxtLink></th>
            <td data-label="Created">{{ date(order.createdAt) }}</td>
            <td data-label="Status">{{ statusLabels[order.status] }}<span class="shipment-status">{{ order.shipmentStatus.replaceAll('_', ' ') }}</span></td>
            <td data-label="Customer"><span class="customer-name">{{ order.customerName }}</span><span class="customer-email">{{ order.customerEmail }}</span></td>
            <td data-label="Total">{{ money(order.total.amountMinor) }}</td>
            <td data-label="Delivery">{{ deliveryLabels[order.deliveryMethod] }}</td>
            <td data-label="Email health"><span class="health" :data-health="order.emailHealth">{{ order.emailHealth }}</span></td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-if="!loading && !items.length" class="empty">No orders in this view.</p>
    <p class="queue-status" role="status" aria-live="polite">{{ loading ? 'Loading orders…' : `${items.length} orders shown` }}</p>
    <button v-if="nextCursor" type="button" class="secondary-button" :disabled="loading" @click="emit('more')">Load more</button>
  </div>
</template>

<style scoped>
.queue-tabs{display:flex;gap:.5rem;overflow-x:auto;padding:.25rem .25rem .75rem;margin-bottom:1rem}
.queue-tabs button{flex:0 0 auto;min-height:2.75rem;padding:.5rem .8rem;border:1px solid var(--control-border);border-radius:var(--control-radius);background:var(--paper);color:var(--ink);font-size:.875rem;cursor:pointer}
.queue-tabs button[aria-pressed="true"]{background:var(--ink);color:var(--paper);border-color:var(--ink)}
.table-wrapper{max-inline-size:100%;overflow:auto;container-type:inline-size;border:1px solid var(--table-border);border-radius:var(--control-radius)}
table{width:100%;border-collapse:separate;border-spacing:0;font-size:.875rem;background:var(--paper)}
caption{padding:1rem;text-align:left;font-weight:400}
thead{position:sticky;inset-block-start:0;z-index:1;background:var(--soft)}
th,td{padding:.7rem .8rem;border-bottom:1px solid var(--table-border);text-align:left;vertical-align:top}
thead th{font-size:.75rem;color:var(--muted);white-space:nowrap}
tbody th{background:var(--paper);white-space:nowrap}
tbody tr:last-child th,tbody tr:last-child td{border-bottom:0}
td:nth-child(2),td:nth-child(5){white-space:nowrap;font-variant-numeric:tabular-nums}
a{color:var(--ink);text-underline-offset:3px}
.shipment-status,.customer-email{display:block;margin-top:.25rem;color:var(--muted);font-size:.75rem;font-weight:400}
.customer-name{font-weight:400}
.health{display:inline-block;padding:.2rem .45rem;border:1px solid var(--control-border);border-radius:.4rem;text-transform:capitalize}
.health[data-health="failed"]{border-color:var(--danger);color:var(--danger)}
.health[data-health="queued"]{border-color:var(--warning);color:var(--warning)}
.empty,.queue-status{color:var(--muted);font-size:.875rem}
@container (width < 650px){
  table,thead,tbody,tr,th,td{display:block}
  thead{display:none}
  caption{display:block;width:100%}
  tbody tr{margin:1rem;border:1px solid var(--table-border);border-radius:.5rem}
  tbody th{position:static;font-size:1rem;background:var(--soft)}
  td{border-bottom:1px solid var(--table-border);padding-inline-start:45%;position:relative;white-space:normal}
  td::before{content:attr(data-label);position:absolute;inset-inline-start:.8rem;width:40%;color:var(--muted);font-size:.75rem}
  td:nth-child(5){text-align:left}
}
</style>
