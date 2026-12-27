import { setHeader } from 'h3'
import { orderAccessRequestSchema } from '../../../../shared/schemas/api'
import type { OrderAccessResponse } from '../../../../shared/types/api'
import { exchangeOrderToken, OrderAccessError } from '../../../services/orderAccess'
import { assertOrigin, readJsonBody } from '../../../utils/http'

export default defineEventHandler(async (event): Promise<OrderAccessResponse> => {
  assertOrigin(event)
  const input = await readJsonBody(event, orderAccessRequestSchema, 2048)
  try {
    const result = await exchangeOrderToken(input.orderNumber, input.accessToken)
    setHeader(event, 'Set-Cookie', result.cookie)
    setHeader(event, 'Cache-Control', 'no-store')
    setHeader(event, 'Referrer-Policy', 'no-referrer')
    return { orderNumber: input.orderNumber, expiresAt: result.expiresAt }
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
