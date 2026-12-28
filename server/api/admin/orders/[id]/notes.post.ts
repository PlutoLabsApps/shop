import { getRouterParam } from 'h3'
import type { AdminOrderDetail } from '../../../../../shared/types/api'
import { requireAdminMutation } from '../../../../services/adminAuth'
import { addAdminOrderNote } from '../../../../services/adminOrders'
import { readJsonBody } from '../../../../utils/http'
import { createOrderNoteRequestSchema } from '../../../../../shared/schemas/api'
import { adminFailure, adminNoStore } from '../../_helpers'

export default defineEventHandler(async (event): Promise<AdminOrderDetail> => {
  adminNoStore(event)
  try {
    const admin = await requireAdminMutation(event)
    const body = await readJsonBody(event, createOrderNoteRequestSchema, 16 * 1024)
    return await addAdminOrderNote(getRouterParam(event, 'id') || '', body, admin)
  } catch (error) {
    adminFailure(error)
  }
})
