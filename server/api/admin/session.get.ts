import type { AdminSessionResponse } from '../../../shared/types/api'
import { adminSessionResponse, requireAdmin } from '../../services/adminAuth'
import { adminFailure, adminNoStore } from './_helpers'

export default defineEventHandler(async (event): Promise<AdminSessionResponse> => {
  adminNoStore(event)
  try {
    return adminSessionResponse(await requireAdmin(event))
  } catch (error) {
    adminFailure(error)
  }
})
