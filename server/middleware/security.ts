import { BASE_SECURITY_HEADERS, contentSecurityPolicy } from '../../shared/content/securityHeaders'
import { rateLimit, requestId } from '../utils/http'

const PRIVATE_RESPONSE = /^\/(?:api\/(?:admin|orders|public)|admin(?:\/|$)|orders(?:\/|$)|en\/orders(?:\/|$))/

export default defineEventHandler((event) => {
  const path = event.path.split('?', 1)[0]
  const id = requestId(event)
  setHeader(event, 'X-Request-Id', id)
  for (const [name, value] of Object.entries(BASE_SECURITY_HEADERS)) setHeader(event, name, value)
  if (/^\/(?:api\/public\/orders(?:\/|$)|(?:en\/)?orders(?:\/|$))/.test(path)) setHeader(event, 'Referrer-Policy', 'no-referrer')
  if (path === '/admin/login') setHeader(event, 'Content-Security-Policy', contentSecurityPolicy('admin'))
  else if (/^\/(?:en\/)?checkout\/?$/.test(path)) setHeader(event, 'Content-Security-Policy', contentSecurityPolicy('checkout'))
  if (PRIVATE_RESPONSE.test(path)) setHeader(event, 'Cache-Control', 'no-store')
  if (path.startsWith('/api/')) rateLimit(event, 'general')
})
