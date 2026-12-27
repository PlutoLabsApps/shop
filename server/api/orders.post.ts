import { getHeader } from 'h3'
import { createOrderRequestSchema, idempotencyKeySchema } from '../../shared/schemas/api'
import type { CreateOrderResponse } from '../../shared/types/api'
import { createOrder, LegalVersionMismatchError } from '../services/orders'
import { IdempotencyConflictError } from '../services/idempotency'
import { PricingError } from '../services/pricing'
import { ConfigurationError, isCheckoutEnabled, requireCheckoutConfig } from '../utils/config'
import { assertOrigin, rateLimit, readJsonBody, trustedRequestIp } from '../utils/http'
import { hmacSha256 } from '../utils/security'

function httpError(statusCode: number, code: string, fields?: Record<string, string[]>) {
  return createError({ statusCode, statusMessage: code, data: { code, ...(fields ? { fields } : {}) } })
}

export default defineEventHandler(async (event): Promise<CreateOrderResponse> => {
  assertOrigin(event)
  if (!isCheckoutEnabled()) throw httpError(503, 'checkout_disabled')
  const config = requireCheckoutConfig()
  rateLimit(event, 'order-create')
  const parsedKey = idempotencyKeySchema.safeParse(getHeader(event, 'idempotency-key'))
  if (!parsedKey.success) throw httpError(400, 'invalid_idempotency_key')
  const input = await readJsonBody(event, createOrderRequestSchema, 64 * 1024)
  try {
    const response = await createOrder(input, {
      event,
      idempotencyKey: parsedKey.data,
      requestIpHash: hmacSha256(trustedRequestIp(event), config.sessionSecret),
    })
    setResponseStatus(event, response.accessToken === null ? 200 : 201)
    setHeader(event, 'Cache-Control', 'no-store')
    setHeader(event, 'Referrer-Policy', 'no-referrer')
    return response
  } catch (error) {
    if (error instanceof PricingError) throw httpError(error.statusCode, error.code, error.fields)
    if (error instanceof IdempotencyConflictError || error instanceof LegalVersionMismatchError) {
      throw httpError(error.statusCode, error.code)
    }
    if (error instanceof ConfigurationError && error.code === 'legal_version_mismatch') {
      throw httpError(409, error.code)
    }
    throw error
  }
})
