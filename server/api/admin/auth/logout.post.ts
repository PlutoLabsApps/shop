import { logoutAdmin, requireAdminMutation } from '../../../services/adminAuth'
import { adminFailure, adminNoStore } from '../_helpers'

export default defineEventHandler(async (event): Promise<{ loggedOut: true }> => {
  adminNoStore(event)
  try {
    const admin = await requireAdminMutation(event)
    await logoutAdmin(event, admin)
    return { loggedOut: true }
  } catch (error) {
    adminFailure(error)
  }
})
