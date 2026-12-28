import { getQuery } from 'h3'
import type { AdminOrderListResponse } from '../../../../shared/types/api'
import { requireAdmin } from '../../../services/adminAuth'
import { getAdminOrders } from '../../../services/adminOrders'
import { adminFailure, adminNoStore } from '../_helpers'

export default defineEventHandler(async (event): Promise<AdminOrderListResponse> => {
  adminNoStore(event)
  try {
    await requireAdmin(event)
    return await getAdminOrders(getQuery(event))
  } catch (error) {
    adminFailure(error)
  }
})
