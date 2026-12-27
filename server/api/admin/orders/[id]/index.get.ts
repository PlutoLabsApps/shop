import { getRouterParam } from 'h3'
import type { AdminOrderDetail } from '../../../../../shared/types/api'
import { requireAdmin } from '../../../../services/adminAuth'
import { getAdminOrder } from '../../../../services/adminOrders'
import { adminFailure, adminNoStore } from '../../_helpers'

export default defineEventHandler(async (event): Promise<AdminOrderDetail> => {
  adminNoStore(event)
  try {
    await requireAdmin(event)
    return await getAdminOrder(getRouterParam(event, 'id') || '')
  } catch (error) {
    adminFailure(error)
  }
})
