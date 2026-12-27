import { quoteRequestSchema } from '../../../shared/schemas/api'
import type { QuoteResponse } from '../../../shared/types/api'
import { createQuote, PricingError } from '../../services/pricing'
import { apiError, readJsonBody } from '../../utils/http'

export default defineEventHandler(async (event): Promise<QuoteResponse | ReturnType<typeof apiError>> => {
  const input = await readJsonBody(event, quoteRequestSchema, 32 * 1024)
  setHeader(event, 'Cache-Control', 'no-store')
  try {
    return await createQuote(input)
  } catch (error) {
    if (error instanceof PricingError) return apiError(event, error.statusCode, error.code, error.fields)
    throw error
  }
})
