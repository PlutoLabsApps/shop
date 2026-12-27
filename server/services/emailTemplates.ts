import type {
  AdminOrderDetail,
  EmailType,
  InvoiceSnapshot,
  Locale,
  PricedItem,
  PriceBreakdown,
} from '../../shared/types/api'
import type { EmailBodies } from './jobs'

export type EmailOrder = {
  id: string
  orderNumber: string
  locale: Locale
  items: PricedItem[]
  totals: PriceBreakdown
  delivery: AdminOrderDetail['delivery']
  paymentInstructions: string | null
  paymentReference: string | null
  paymentStatus: 'pending' | 'paid' | 'failed' | 'refunded'
  paidAt: string | null
  refundedAt: string | null
  shipment?: {
    status: string
    packetaPacketId: string | null
    barcode: string | null
    courierNumber: string | null
    storedUntil: string | null
  } | null
  supportEmail?: string
}

type ContentLine = string | { label: string, url: string }
type EmailContent = { subject: string, lines: ContentLine[] }

function clean(value: unknown): string {
  return String(value ?? '').replace(/[\u00b7\u22c5]/g, '-')
}

function escapeHtml(value: unknown): string {
  return clean(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]!)
}

function money(locale: Locale, amountMinor: number): string {
  return new Intl.NumberFormat(locale === 'cs' ? 'cs-CZ' : 'en-CZ', {
    style: 'currency',
    currency: 'CZK',
  }).format(amountMinor / 100).replace(/\u00a0/g, ' ')
}

function itemDescription(item: PricedItem): string {
  return [item.name, item.modelLabel, item.colourLabel].filter(Boolean).join(', ')
}

function storageDate(locale: Locale, value: string | null | undefined): string | null {
  if (!value) return null
  return new Intl.DateTimeFormat(locale === 'cs' ? 'cs-CZ' : 'en-CZ', {
    dateStyle: 'long',
    timeZone: 'UTC',
  }).format(new Date(value))
}

function content(order: EmailOrder, type: EmailType, manageUrl: string, invoice?: InvoiceSnapshot): EmailContent {
  const cs = order.locale === 'cs'
  const total = money(order.locale, order.totals.total.amountMinor)
  const orderLabel = cs ? `Objednávka ${order.orderNumber}` : `Order ${order.orderNumber}`
  const manageLine: ContentLine = { label: cs ? 'Zobrazit objednávku' : 'View your order', url: manageUrl }
  const support = order.supportEmail
    ? (cs ? `Podpora: ${order.supportEmail}` : `Support: ${order.supportEmail}`)
    : (cs ? 'Pro podporu odpovězte na tento e-mail.' : 'Reply to this email for support.')

  switch (type) {
    case 'order_confirmation': {
      const items = order.items.map((item) => `${item.quantity} × ${itemDescription(item)}: ${money(order.locale, item.lineTotal.amountMinor)}`)
      return {
        subject: cs ? `Potvrzení objednávky ${order.orderNumber}` : `Order confirmation ${order.orderNumber}`,
        lines: [
          cs ? 'Děkujeme za vaši objednávku.' : 'Thank you for your order.',
          orderLabel,
          ...items,
          `${cs ? 'Celkem' : 'Total'}: ${total}`,
          cs ? 'Objednávka čeká na externí platbu. Zatím nebyla provedena žádná platba kartou.' : 'Your order awaits external payment. No card payment has been taken.',
          `${cs ? 'Platební pokyny' : 'Payment instructions'}: ${order.paymentInstructions || (cs ? 'Pokyny obdržíte od prodejce.' : 'The seller will provide instructions.')}`,
          manageLine,
        ],
      }
    }
    case 'payment_received':
      return {
        subject: cs ? `Platba přijata pro ${order.orderNumber}` : `Payment received for ${order.orderNumber}`,
        lines: [
          cs ? 'Vaše platba byla zaznamenána.' : 'Your payment has been recorded.',
          orderLabel,
          `${cs ? 'Zaplacená částka' : 'Paid amount'}: ${total}`,
          `${cs ? 'Reference platby' : 'Payment reference'}: ${order.paymentReference || '-'}`,
          invoice ? `${cs ? 'Faktura' : 'Invoice'}: ${invoice.number}` : (cs ? 'Faktura je přiložena.' : 'The invoice is attached.'),
          { label: cs ? 'Zobrazit fakturu a objednávku' : 'View your invoice and order', url: manageUrl },
        ],
      }
    case 'shipment_shipped':
      return {
        subject: cs ? `Objednávka ${order.orderNumber} byla odeslána` : `Order ${order.orderNumber} has been shipped`,
        lines: [
          cs ? 'Vaše zásilka byla předána dopravci.' : 'Your shipment has been handed to the carrier.',
          orderLabel,
          `${cs ? 'Dodací cíl' : 'Delivery destination'}: ${order.delivery.destinationLabel}`,
          `${cs ? 'Stav sledování' : 'Tracking state'}: ${order.shipment?.status || 'submitted'}`,
          order.shipment?.courierNumber || order.shipment?.packetaPacketId
            ? `${cs ? 'Sledovací kód' : 'Tracking code'}: ${order.shipment.courierNumber || order.shipment.packetaPacketId}`
            : (cs ? 'Sledovací údaje budou dostupné v detailu objednávky.' : 'Tracking details will be available in your order.'),
          manageLine,
        ],
      }
    case 'shipment_ready_for_pickup': {
      const deadline = storageDate(order.locale, order.shipment?.storedUntil)
      const point = order.delivery.point
      return {
        subject: cs ? `Objednávka ${order.orderNumber} je připravena k vyzvednutí` : `Order ${order.orderNumber} is ready for pickup`,
        lines: [
          cs ? 'Vaše zásilka je připravena k vyzvednutí.' : 'Your shipment is ready for pickup.',
          orderLabel,
          point ? `${point.name}\n${point.street}\n${point.postalCode} ${point.city}` : order.delivery.destinationLabel,
          deadline
            ? `${cs ? 'Vyzvedněte do' : 'Pickup deadline'}: ${deadline}`
            : (cs ? 'Lhůtu vyzvednutí najdete v detailu objednávky.' : 'See your order for the pickup deadline.'),
          manageLine,
        ],
      }
    }
    case 'shipment_delivered':
      return {
        subject: cs ? `Objednávka ${order.orderNumber} byla doručena` : `Order ${order.orderNumber} has been delivered`,
        lines: [
          cs ? 'Vaše zásilka byla potvrzena jako doručená.' : 'Your shipment has been confirmed as delivered.',
          orderLabel,
          `${cs ? 'Dodací cíl' : 'Delivery destination'}: ${order.delivery.destinationLabel}`,
          support,
          manageLine,
        ],
      }
    case 'order_cancelled':
      return {
        subject: cs ? `Objednávka ${order.orderNumber} byla zrušena` : `Order ${order.orderNumber} has been cancelled`,
        lines: [
          cs ? 'Vaše objednávka byla zrušena.' : 'Your order has been cancelled.',
          orderLabel,
          order.paymentStatus === 'pending'
            ? (cs ? 'Není potřeba provádět žádnou další platbu.' : 'No further payment is needed.')
            : (cs ? 'Pokud jste již provedli externí platbu, kontaktujte podporu ohledně dalšího postupu.' : 'If you already made an external payment, contact support about the next steps.'),
          support,
        ],
      }
    case 'order_refunded':
      return {
        subject: cs ? `Vrácení platby za ${order.orderNumber} bylo zaznamenáno` : `Refund recorded for ${order.orderNumber}`,
        lines: [
          cs ? 'Vrácení externí platby bylo zaznamenáno.' : 'An external refund has been recorded.',
          orderLabel,
          `${cs ? 'Částka' : 'Amount'}: ${total}`,
          `${cs ? 'Externí reference vrácení' : 'External refund reference'}: ${order.paymentReference || '-'}`,
          cs ? 'Tento záznam potvrzuje externí finanční operaci, nikoli provedení platby naším platebním systémem.' : 'This records an external financial action and does not claim execution by our payment system.',
          support,
        ],
      }
    case 'tracking_link':
      return {
        subject: cs ? `Nový odkaz k objednávce ${order.orderNumber}` : `New link for order ${order.orderNumber}`,
        lines: [
          cs ? 'Byl vytvořen nový zabezpečený odkaz k vaší objednávce.' : 'A new secure link has been created for your order.',
          orderLabel,
          cs ? 'Předchozí odkazy a přihlášení byla zneplatněna.' : 'Previous links and sign-ins have been invalidated.',
          { label: cs ? 'Otevřít objednávku pomocí nového odkazu' : 'Open your order with the new link', url: manageUrl },
        ],
      }
  }
}

export function renderEmail(
  order: EmailOrder,
  type: EmailType,
  manageUrl: string,
  invoice?: InvoiceSnapshot,
): EmailBodies {
  const rendered = content(order, type, manageUrl, invoice)
  const textLines = rendered.lines.map((line) => typeof line === 'string' ? line : `${line.label}: ${line.url}`)
  const htmlLines = rendered.lines.map((line) => {
    if (typeof line === 'string') return `<p style="margin:0 0 16px">${escapeHtml(line).replace(/\n/g, '<br>')}</p>`
    return `<p style="margin:24px 0"><a href="${escapeHtml(line.url)}" style="color:#174f3d;font-weight:bold">${escapeHtml(line.label)}</a></p><p style="margin:0 0 16px;word-break:break-all">${escapeHtml(line.url)}</p>`
  }).join('')
  const greeting = order.locale === 'cs' ? 'Plutolabs' : 'Plutolabs'
  return {
    subject: clean(rendered.subject),
    textBody: clean(`${greeting}\n\n${textLines.join('\n\n')}\n`),
    htmlBody: clean(`<!doctype html><html lang="${order.locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(rendered.subject)}</title></head><body style="margin:0;background:#f5f5f2;font-family:Arial,sans-serif;color:#17231f"><div style="max-width:640px;margin:0 auto;padding:24px"><div style="font-size:24px;margin-bottom:24px">${greeting}</div><div style="background:#ffffff;padding:24px;border:1px solid #dedfd9">${htmlLines}</div></div></body></html>`),
  }
}
