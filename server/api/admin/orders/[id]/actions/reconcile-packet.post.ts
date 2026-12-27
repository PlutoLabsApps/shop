import { getRouterParam } from 'h3'
import { reconcilePacketRequestSchema } from '../../../../../../shared/schemas/api'
import type { AdminOrderDetail } from '../../../../../../shared/types/api'
import { requireAdminMutation } from '../../../../../services/adminAuth'
import { reconcileAdminPacket } from '../../../../../services/adminOrders'
import { readJsonBody } from '../../../../../utils/http'
import { adminFailure, adminNoStore } from '../../../_helpers'

export default defineEventHandler(async (event): Promise<AdminOrderDetail> => {
  adminNoStore(event)
  try {
    const admin = await requireAdminMutation(event)
    const body = await readJsonBody(event, reconcilePacketRequestSchema, 8192)
    return await reconcileAdminPacket(getRouterParam(event, 'id') || '', body, admin)
  } catch (error) {
    adminFailure(error)
  }
})
