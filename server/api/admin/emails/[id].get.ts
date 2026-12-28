import { getRouterParam } from 'h3'
import { requireAdmin } from '../../../services/adminAuth'
import { getAdminEmail, type AdminEmailDetail } from '../../../services/adminOrders'
import { adminFailure, adminNoStore } from '../_helpers'

export default defineEventHandler(async (event): Promise<AdminEmailDetail> => {
  adminNoStore(event)
  try {
    await requireAdmin(event)
    return await getAdminEmail(getRouterParam(event, 'id') || '')
  } catch (error) {
    adminFailure(error)
  }
})
