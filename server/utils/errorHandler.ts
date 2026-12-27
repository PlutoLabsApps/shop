import { apiError } from './http'

export default defineNitroErrorHandler((error, event) => {
  if (!event.path.startsWith('/api/')) return sendError(event, error)
  const data = error.data as { code?: string, fields?: Record<string, string[]> } | undefined
  const payload = apiError(
    event,
    error.statusCode || 500,
    data?.code || 'internal_error',
    data?.fields,
  )
  setHeader(event, 'Content-Type', 'application/json; charset=utf-8')
  return send(event, JSON.stringify(payload))
})
