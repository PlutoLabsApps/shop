import { getRouterParam, setHeader } from 'h3'
import { getInvoicePdf, InvoiceArtifactError } from '../../../../services/invoicePdf'
import { getIssuedInvoiceByOrder } from '../../../../services/invoices'
import { OrderAccessError, requireCustomerOrder } from '../../../../services/orderSessions'

export default defineEventHandler(async (event): Promise<Buffer> => {
  setHeader(event, 'Cache-Control', 'private, no-store')
  setHeader(event, 'X-Frame-Options', 'DENY')
  setHeader(event, 'Referrer-Policy', 'no-referrer')
  const orderNumber = getRouterParam(event, 'orderNumber') || ''
  try {
    const access = await requireCustomerOrder(event, orderNumber)
    const pdf = await getInvoicePdf(access.orderId)
    const snapshot = await getIssuedInvoiceByOrder(access.orderId)
    const filename = snapshot?.number || 'invoice'
    setHeader(event, 'Content-Type', 'application/pdf')
    setHeader(event, 'Content-Length', pdf.length)
    setHeader(event, 'Content-Disposition', `attachment; filename="${filename}.pdf"`)
    return pdf
  } catch (error) {
    if (error instanceof OrderAccessError) {
      throw createError({ statusCode: 401, statusMessage: error.code, data: { code: error.code } })
    }
    if (error instanceof InvoiceArtifactError) {
      const status = error.code === 'invoice_not_found' ? 404 : error.code === 'invoice_pending' ? 409 : 503
      throw createError({ statusCode: status, statusMessage: error.code, data: { code: error.code } })
    }
    throw error
  }
})
