import { getRouterParam, setHeader } from 'h3'
import { eq } from 'drizzle-orm'
import { getDatabase } from '../../../../database/client'
import { orders, shipments } from '../../../../database/schema'
import { requireAdmin } from '../../../../services/adminAuth'
import { AdminOrderError } from '../../../../services/adminOrders'
import { PacketaApiError } from '../../../../services/packeta/client'
import { getLabel } from '../../../../services/packeta/labels'
import { adminFailure, adminNoStore } from '../../_helpers'

export default defineEventHandler(async (event): Promise<Buffer> => {
  adminNoStore(event)
  try {
    await requireAdmin(event)
    const orderId = getRouterParam(event, 'id') || ''
    const order = getDatabase().select({ id: orders.id, orderNumber: orders.orderNumber }).from(orders).where(eq(orders.id, orderId)).get()
    if (!order) throw new AdminOrderError('order_not_found', 404)
    const shipment = getDatabase().select({ id: shipments.id }).from(shipments).where(eq(shipments.orderId, order.id)).get()
    if (!shipment) throw new PacketaApiError('label_unavailable', 409)
    try {
      const pdf = await getLabel(shipment.id)
      setHeader(event, 'Content-Type', 'application/pdf')
      setHeader(event, 'Content-Length', pdf.length)
      setHeader(event, 'Content-Disposition', `attachment; filename="${order.orderNumber}-label.pdf"`)
      return pdf
    } catch (error) {
      if (error instanceof PacketaApiError && error.code === 'label_unavailable') {
        throw new PacketaApiError('label_unavailable', 409)
      }
      throw error
    }
  } catch (error) {
    adminFailure(error)
  }
})
