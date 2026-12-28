import { getRouterParam } from 'h3'
import { z } from 'zod'
import { emailTypeSchema } from '../../../../../shared/schemas/api'
import type { AdminOrderDetail } from '../../../../../shared/types/api'
import { requireAdminMutation } from '../../../../services/adminAuth'
import { resendAdminOrderEmail } from '../../../../services/adminOrders'
import { readJsonBody } from '../../../../utils/http'
import { adminFailure, adminNoStore } from '../../_helpers'

const bodySchema = z.object({
  version: z.number().int().positive().max(1_000_000),
  type: emailTypeSchema,
}).strict()

export default defineEventHandler(async (event): Promise<AdminOrderDetail> => {
  adminNoStore(event)
  try {
    const admin = await requireAdminMutation(event)
    const body = await readJsonBody(event, bodySchema, 4096)
    return await resendAdminOrderEmail(getRouterParam(event, 'id') || '', body, admin)
  } catch (error) {
    adminFailure(error)
  }
})
