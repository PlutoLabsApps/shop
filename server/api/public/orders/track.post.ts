import { and, eq } from 'drizzle-orm'
import { setHeader } from 'h3'
import { trackOrderRequestSchema } from '../../../../shared/schemas/api'
import type { CustomerOrderResponse } from '../../../../shared/types/api'
import { getDatabase } from '../../../database/client'
import { orders } from '../../../database/schema'
import { getCustomerOrder } from '../../../services/orders'
import { setCustomerOrderCookie } from '../../../services/orderSessions'
import { assertOrigin, rateLimit, readJsonBody } from '../../../utils/http'

export default defineEventHandler(async (event): Promise<CustomerOrderResponse> => {
  assertOrigin(event)
  const input = await readJsonBody(event, trackOrderRequestSchema, 2048)
  rateLimit(event, 'order_track')
  setHeader(event, 'Cache-Control', 'no-store')
  setHeader(event, 'Referrer-Policy', 'no-referrer')
  const order = getDatabase().select({
    id: orders.id,
    accessTokenVersion: orders.accessTokenVersion,
  }).from(orders).where(and(
    eq(orders.orderNumber, input.orderNumber),
    eq(orders.customerEmail, input.email),
  )).get()
  if (!order) {
    throw createError({
      statusCode: 404,
      statusMessage: 'order_not_found',
      data: { code: 'order_not_found' },
    })
  }
  setCustomerOrderCookie(event, order.id, order.accessTokenVersion)
  return getCustomerOrder(order.id)
})
