import { getRouterParam } from 'h3'
import { markShippedRequestSchema } from '../../../../../../shared/schemas/api'
import type { AdminOrderDetail } from '../../../../../../shared/types/api'
import { requireAdminMutation } from '../../../../../services/adminAuth'
import { markAdminOrderShipped } from '../../../../../services/adminOrders'
import { readJsonBody } from '../../../../../utils/http'
import { adminFailure, adminNoStore } from '../../../_helpers'

export default defineEventHandler(async (event): Promise<AdminOrderDetail> => {
  adminNoStore(event)
  try {
    const admin = await requireAdminMutation(event)
    const body = await readJsonBody(event, markShippedRequestSchema, 8192)
    return await markAdminOrderShipped(getRouterParam(event, 'id') || '', body, admin)
  } catch (error) {
    adminFailure(error)
  }
})
