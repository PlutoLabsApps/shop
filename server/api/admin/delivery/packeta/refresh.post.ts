import { refreshPacketaRequestSchema } from '../../../../../shared/schemas/api'
import { requireAdminMutation } from '../../../../services/adminAuth'
import { refreshFeeds } from '../../../../services/packeta/feeds'
import { readJsonBody } from '../../../../utils/http'
import { adminFailure, adminNoStore } from '../../_helpers'

export default defineEventHandler(async (event): Promise<{ refreshedAt: string }> => {
  adminNoStore(event)
  try {
    await requireAdminMutation(event)
    await readJsonBody(event, refreshPacketaRequestSchema, 1024)
    await refreshFeeds()
    return { refreshedAt: new Date().toISOString() }
  } catch (error) {
    adminFailure(error)
  }
})
