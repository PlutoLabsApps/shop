import { getRouterParam } from 'h3'
import { cancelOrderRequestSchema } from '../../../../../../shared/schemas/api'
import type { AdminOrderDetail } from '../../../../../../shared/types/api'
import { requireAdminMutation } from '../../../../../services/adminAuth'
import { cancelAdminOrder } from '../../../../../services/adminOrders'
import { readJsonBody } from '../../../../../utils/http'
import { adminFailure, adminNoStore } from '../../../_helpers'

export default defineEventHandler(async (event): Promise<AdminOrderDetail> => {
  adminNoStore(event)
  try {
    const admin = await requireAdminMutation(event)
    const body = await readJsonBody(event, cancelOrderRequestSchema, 8192)
    return await cancelAdminOrder(getRouterParam(event, 'id') || '', body, admin)
  } catch (error) {
    adminFailure(error)
  }
})
