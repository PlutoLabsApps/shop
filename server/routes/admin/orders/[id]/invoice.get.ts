import { createError, getRouterParam, sendRedirect, setHeader } from 'h3'
import { z } from 'zod'
import { AdminAuthError, requireAdmin } from '../../../../services/adminAuth'
import { renderInvoiceHtml } from '../../../../services/invoiceHtml'
import { getIssuedInvoiceByOrder } from '../../../../services/invoices'

export default defineEventHandler(async (event): Promise<string | void> => {
  setHeader(event, 'Cache-Control', 'private, no-store')
  setHeader(event, 'X-Frame-Options', 'DENY')
  setHeader(event, 'Referrer-Policy', 'no-referrer')
  setHeader(event, 'Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
  try {
    await requireAdmin(event)
  } catch (error) {
    if (error instanceof AdminAuthError) {
      if (error.statusCode === 401) return await sendRedirect(event, '/admin/login', 302)
      throw createError({ statusCode: 403, statusMessage: 'admin_forbidden', data: { code: 'admin_forbidden' } })
    }
    throw error
  }
  const orderId = getRouterParam(event, 'id') || ''
  if (!z.string().uuid().safeParse(orderId).success) {
    throw createError({ statusCode: 404, statusMessage: 'invoice_not_found', data: { code: 'invoice_not_found' } })
  }
  const snapshot = await getIssuedInvoiceByOrder(orderId)
  if (!snapshot) throw createError({ statusCode: 404, statusMessage: 'invoice_not_found', data: { code: 'invoice_not_found' } })
  setHeader(event, 'Content-Type', 'text/html; charset=utf-8')
  return renderInvoiceHtml(snapshot)
})
