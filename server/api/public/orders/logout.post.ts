import { clearCustomerOrderCookie } from '../../../services/orderSessions'
import { assertOrigin } from '../../../utils/http'

export default defineEventHandler((event): null => {
  assertOrigin(event)
  clearCustomerOrderCookie(event)
  setHeader(event, 'Cache-Control', 'no-store')
  setResponseStatus(event, 204)
  return null
})
