import { adminGoogleAuthRequestSchema } from '../../../../shared/schemas/api'
import type { AdminSessionResponse } from '../../../../shared/types/api'
import { authenticateGoogleAdmin } from '../../../services/adminAuth'
import { assertOrigin, rateLimit, readJsonBody } from '../../../utils/http'
import { adminFailure, adminNoStore } from '../_helpers'

export default defineEventHandler(async (event): Promise<AdminSessionResponse> => {
  adminNoStore(event)
  try {
    rateLimit(event, 'admin_login')
    assertOrigin(event)
    const body = await readJsonBody(event, adminGoogleAuthRequestSchema, 8192)
    return await authenticateGoogleAdmin(event, body.accessToken)
  } catch (error) {
    adminFailure(error)
  }
})
