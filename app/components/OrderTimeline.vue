<script setup lang="ts">
import type { CustomerOrderResponse } from '../../shared/types/api'
import { customerMessage, customerMessages } from './checkout/customerCopy'

const props = defineProps<{ events: CustomerOrderResponse['timeline'] }>()
const { locale } = useLocale()
const copy = computed(() => customerMessages[locale.value])

function label(event: CustomerOrderResponse['timeline'][number]): string {
  const keys: Record<string, Parameters<typeof customerMessage>[1]> = {
    order_created: 'orderReceived',
    payment_received: 'paymentPaid',
    payment_marked_paid: 'paymentPaid',
    order_processing: 'statusProcessing',
    order_shipped: 'statusShipped',
    order_delivered: 'statusDelivered',
    order_returned: 'statusReturned',
    order_cancelled: 'statusCancelled',
    order_refunded: 'statusRefunded',
    invoice_issued: 'timelineInvoiceIssued',
    invoice_ready: 'timelineInvoiceIssued',
    shipment_created: 'statusShipped',
    shipment_submitted: 'statusShipped',
    shipment_ready_for_pickup: 'timelineReadyForPickup',
    shipment_out_for_delivery: 'timelineOutForDelivery',
    shipment_delivered: 'statusDelivered',
    shipment_returning: 'timelineReturning',
    shipment_returned: 'statusReturned',
    shipment_cancelled: 'statusCancelled',
    packeta_status_changed: 'timelineUpdate',
  }
  const key = keys[event.code]
  return key ? customerMessage(locale.value, key) : event.label || copy.value.timelineUpdate
}

function isPacketa(event: CustomerOrderResponse['timeline'][number]): boolean {
  return event.code.startsWith('packeta_') || event.code.startsWith('shipment_')
}

function formattedDate(value: string): string {
  return new Intl.DateTimeFormat(locale.value === 'cs' ? 'cs-CZ' : 'en-CZ', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Europe/Prague',
  }).format(new Date(value))
}
</script>

<template>
  <ol class="order-timeline">
    <li v-for="event in props.events" :key="event.id">
      <span class="timeline-marker" aria-hidden="true" />
      <div>
        <p class="timeline-label"><strong>{{ label(event) }}</strong></p>
        <p class="timeline-meta">
          <span>{{ isPacketa(event) ? copy.packetaEvent : copy.shopEvent }}</span>
          <time :datetime="event.occurredAt">{{ formattedDate(event.occurredAt) }}</time>
        </p>
      </div>
    </li>
  </ol>
</template>

<style scoped>
.order-timeline{display:grid;gap:0;margin:0;padding:0;list-style:none}
.order-timeline li{position:relative;display:grid;grid-template-columns:1rem minmax(0,1fr);gap:var(--space-3);padding-bottom:var(--space-5)}
.order-timeline li:not(:last-child)::before{content:"";position:absolute;inset:1rem auto 0 .3rem;width:1px;background:var(--line)}
.timeline-marker{position:relative;z-index:1;display:block;width:.65rem;height:.65rem;margin-top:.35rem;border:2px solid var(--ink);border-radius:50%;background:var(--paper)}
.timeline-label{margin:0;line-height:1.5}
.timeline-meta{display:flex;gap:var(--space-3);flex-wrap:wrap;margin:.25rem 0 0;color:var(--muted);font-size:.8125rem;line-height:1.5}
</style>
