import { createError, setHeader, type H3Event } from 'h3'
import { ZodError } from 'zod'
import { AdminAuthError } from '../../services/adminAuth'
import { AdminOrderError } from '../../services/adminOrders'
import { InvoiceArtifactError } from '../../services/invoicePdf'
import { OrderTransitionConflictError } from '../../services/orders'
import { PacketaApiError } from '../../services/packeta/client'
import { PacketCreationConflictError } from '../../services/packeta/createPacketJob'
import { PacketaFeedError } from '../../services/packeta/feeds'

export function adminNoStore(event: H3Event): void {
  setHeader(event, 'Cache-Control', 'private, no-store')
  setHeader(event, 'Referrer-Policy', 'no-referrer')
  setHeader(event, 'X-Frame-Options', 'DENY')
}

export function adminFailure(error: unknown): never {
  if (error instanceof ZodError) {
    throw createError({ statusCode: 422, statusMessage: 'validation_failed', data: { code: 'validation_failed' } })
  }
  if (error instanceof AdminAuthError || error instanceof AdminOrderError || error instanceof PacketaApiError ||
      error instanceof PacketCreationConflictError || error instanceof PacketaFeedError || error instanceof OrderTransitionConflictError) {
    throw createError({ statusCode: error.statusCode, statusMessage: error.code, data: { code: error.code } })
  }
  if (error instanceof InvoiceArtifactError) {
    const statusCode = error.code === 'invoice_not_found' ? 404 : error.code === 'invoice_pending' ? 409 : 503
    throw createError({ statusCode, statusMessage: error.code, data: { code: error.code } })
  }
  if (error && typeof error === 'object' && 'statusCode' in error && 'data' in error) {
    throw error
  }
  throw error
}
