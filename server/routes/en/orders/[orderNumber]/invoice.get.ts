import { getRouterParam, setHeader } from 'h3'
import { getIssuedInvoiceByOrder } from '../../../../services/invoices'
import { renderInvoiceHtml } from '../../../../services/invoiceHtml'
import { OrderAccessError, requireCustomerOrder } from '../../../../services/orderSessions'

export default defineEventHandler(async (event): Promise<string> => {
  setHeader(event, 'Cache-Control', 'private, no-store')
  setHeader(event, 'X-Frame-Options', 'DENY')
  setHeader(event, 'Referrer-Policy', 'no-referrer')
  setHeader(event, 'Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
  let orderId: string
  try {
    const access = await requireCustomerOrder(event, getRouterParam(event, 'orderNumber') || '')
    orderId = access.orderId
  } catch (error) {
    if (error instanceof OrderAccessError) {
      throw createError({ statusCode: 401, statusMessage: error.code, data: { code: error.code } })
    }
    throw error
  }
  const snapshot = await getIssuedInvoiceByOrder(orderId)
  if (!snapshot) throw createError({ statusCode: 404, statusMessage: 'invoice_not_found', data: { code: 'invoice_not_found' } })
  setHeader(event, 'Content-Type', 'text/html; charset=utf-8')
  return renderInvoiceHtml(snapshot)
})
