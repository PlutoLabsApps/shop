import { and, eq } from 'drizzle-orm'
import { setHeader, setResponseStatus } from 'h3'
import { recoverOrderRequestSchema } from '../../../../shared/schemas/api'
import type { RecoverOrderResponse } from '../../../../shared/types/api'
import { transaction } from '../../../database/client'
import { orders } from '../../../database/schema'
import { renderEmail, type EmailOrder } from '../../../services/emailTemplates'
import { queueEmail } from '../../../services/jobs'
import { rotateOrderToken } from '../../../services/orderAccess'
import { appendOrderEvent } from '../../../services/orders'
import { assertOrigin, rateLimit, readJsonBody } from '../../../utils/http'

export default defineEventHandler(async (event): Promise<RecoverOrderResponse> => {
  assertOrigin(event)
  const input = await readJsonBody(event, recoverOrderRequestSchema, 2048)
  rateLimit(event, 'recovery')
  rateLimit(event, 'recovery_email', input.email)
  try {
    transaction((tx) => {
      const order = tx.select().from(orders).where(and(
        eq(orders.orderNumber, input.orderNumber),
        eq(orders.customerEmail, input.email),
      )).get()
      if (!order) return
      const access = rotateOrderToken(tx, order.id, 'recovery')
      const emailOrder: EmailOrder = {
        id: order.id,
        orderNumber: order.orderNumber,
        locale: order.locale as EmailOrder['locale'],
        items: [],
        totals: {
          subtotal: { amountMinor: order.subtotalMinor, currency: 'CZK' },
          shipping: { amountMinor: order.shippingMinor, currency: 'CZK' },
          vat: { amountMinor: order.vatMinor, currency: 'CZK' },
          total: { amountMinor: order.totalMinor, currency: 'CZK' },
          vatRateBps: order.vatRateBps,
          vatPayer: order.vatPayer,
        },
        delivery: {
          method: order.deliveryMethod as EmailOrder['delivery']['method'],
          countryCode: order.deliveryCountry as EmailOrder['delivery']['countryCode'],
          destinationLabel: '',
          homeCarrier: null,
        },
        paymentInstructions: null,
        paymentReference: order.paymentReference,
        paymentStatus: order.paymentStatus as EmailOrder['paymentStatus'],
        paidAt: order.paidAt === null ? null : new Date(order.paidAt).toISOString(),
        refundedAt: order.refundedAt === null ? null : new Date(order.refundedAt).toISOString(),
        shipment: null,
      }
      const rendered = renderEmail(emailOrder, 'tracking_link', access.manageUrl)
      const queued = queueEmail(tx, {
        orderId: order.id,
        type: 'tracking_link',
        dedupeKey: `email:${order.id}:tracking_link:${queuedTokenVersion(order.accessTokenVersion)}`,
        rendered,
      })
      appendOrderEvent(tx, {
        orderId: order.id,
        actor: { actorType: 'customer', actorId: null },
        eventType: 'order_recovery_requested',
        data: { emailId: queued.emailId, tokenVersion: queuedTokenVersion(order.accessTokenVersion) },
      })
    })
  } catch {
  }
  setHeader(event, 'Cache-Control', 'no-store')
  setResponseStatus(event, 202)
  return { accepted: true }
})

function queuedTokenVersion(previousVersion: number): number {
  return previousVersion + 1
}
