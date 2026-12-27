import { getRouterParam, setHeader } from 'h3'
import { orderNumberSchema } from '../../../../shared/schemas/api'
import type { CustomerOrderResponse } from '../../../../shared/types/api'
import { getCustomerOrder } from '../../../services/orders'
import { OrderAccessError } from '../../../services/orderAccess'
import { requireCustomerOrder } from '../../../services/orderSessions'

export default defineEventHandler(async (event): Promise<CustomerOrderResponse> => {
  setHeader(event, 'Cache-Control', 'no-store')
  setHeader(event, 'Referrer-Policy', 'no-referrer')
  const parsed = orderNumberSchema.safeParse(getRouterParam(event, 'orderNumber'))
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: 'validation_failed',
      data: { code: 'validation_failed', fields: { orderNumber: ['Invalid order number'] } },
    })
  }
  try {
    const access = await requireCustomerOrder(event, parsed.data)
    return await getCustomerOrder(access.orderId)
  } catch (error) {
    if (error instanceof OrderAccessError) {
      throw createError({
        statusCode: error.statusCode,
        statusMessage: error.code,
        data: { code: error.code },
      })
    }
    throw error
  }
})
