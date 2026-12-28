import { getRouterParam, setHeader } from 'h3'
import { requireAdmin } from '../../../../services/adminAuth'
import { getInvoicePdf } from '../../../../services/invoicePdf'
import { getIssuedInvoiceByOrder } from '../../../../services/invoices'
import { adminFailure, adminNoStore } from '../../_helpers'

export default defineEventHandler(async (event): Promise<Buffer> => {
  adminNoStore(event)
  try {
    await requireAdmin(event)
    const orderId = getRouterParam(event, 'id') || ''
    const snapshot = await getIssuedInvoiceByOrder(orderId)
    if (!snapshot) {
      throw createError({ statusCode: 404, statusMessage: 'invoice_not_found', data: { code: 'invoice_not_found' } })
    }
    const pdf = await getInvoicePdf(orderId)
    setHeader(event, 'Content-Type', 'application/pdf')
    setHeader(event, 'Content-Length', pdf.length)
    setHeader(event, 'Content-Disposition', `attachment; filename="${snapshot.number}.pdf"`)
    return pdf
  } catch (error) {
    adminFailure(error)
  }
})
