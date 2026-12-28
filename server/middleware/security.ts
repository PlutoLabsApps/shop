import { BASE_SECURITY_HEADERS, contentSecurityPolicy } from '../../shared/content/securityHeaders'
import { rateLimit, requestId } from '../utils/http'

const PRIVATE_RESPONSE = /^\/(?:api\/(?:admin|orders|public)|admin(?:\/|$)|orders(?:\/|$)|en\/orders(?:\/|$))/

export default defineEventHandler((event) => {
  const path = event.path.split('?', 1)[0]
  const id = requestId(event)
  setHeader(event, 'X-Request-Id', id)
  for (const [name, value] of Object.entries(BASE_SECURITY_HEADERS)) setHeader(event, name, value)
  const googleCheckout = /^\/(?:en\/)?checkout\/?$/.test(path)
  if (googleCheckout) setHeader(event, 'Content-Security-Policy', contentSecurityPolicy(true))
  if (PRIVATE_RESPONSE.test(path)) setHeader(event, 'Cache-Control', 'no-store')
  if (path.startsWith('/api/')) rateLimit(event, 'general')
})
