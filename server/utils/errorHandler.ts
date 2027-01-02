import { appendResponseHeader, getRequestHeader, setHeader, setResponseHeader, setResponseHeaders, setResponseStatus, send } from 'h3'
import { useNitroApp } from 'nitropack/runtime'
import { joinURL, withQuery, withoutBase } from 'ufo'
import { apiError } from './http'

function hasHeaderPart(event: Parameters<typeof getRequestHeader>[0], name: string, includes: string): boolean {
  const value = getRequestHeader(event, name)
  return Boolean(value && value.toLowerCase().includes(includes))
}

function wantsJson(event: Parameters<typeof getRequestHeader>[0]): boolean {
  if (hasHeaderPart(event, 'accept', 'text/html')) return false
  return hasHeaderPart(event, 'accept', 'application/json')
    || hasHeaderPart(event, 'user-agent', 'curl/')
    || hasHeaderPart(event, 'user-agent', 'httpie/')
    || hasHeaderPart(event, 'sec-fetch-mode', 'cors')
    || event.path.startsWith('/api/')
    || event.path.endsWith('.json')
}

export default defineNitroErrorHandler(async (error, event, { defaultHandler }) => {
  if (event.handled) return

  const data = error.data as { code?: string, fields?: Record<string, string[]> } | undefined
  if (event.path.startsWith('/api/')) {
    const payload = apiError(
      event,
      error.statusCode || 500,
      data?.code || 'internal_error',
      data?.fields,
    )
    setHeader(event, 'Content-Type', 'application/json; charset=utf-8')
    return send(event, JSON.stringify(payload))
  }

  const defaultRes = await defaultHandler(error, event, { json: true, silent: true })

  if (wantsJson(event)) {
    setResponseHeaders(event, defaultRes.headers)
    setResponseStatus(event, defaultRes.status, defaultRes.statusText)
    setHeader(event, 'Cache-Control', 'no-store')
    return send(event, JSON.stringify(defaultRes.body))
  }

  const err = error as typeof error & { status?: number, statusText?: string }
  if ((err.status || error.statusCode || 500) === 404 && defaultRes.status === 302) {
    setResponseHeaders(event, defaultRes.headers)
    setResponseStatus(event, defaultRes.status, defaultRes.statusText)
    return send(event, JSON.stringify(defaultRes.body))
  }

  const errorObject = defaultRes.body as Record<string, unknown>
  const rawUrl = typeof errorObject.url === 'string' ? errorObject.url : event.path
  const baseURL = useRuntimeConfig(event).app.baseURL
  try {
    const url = new URL(rawUrl)
    errorObject.url = withoutBase(url.pathname, baseURL) + url.search + url.hash
  } catch {
    errorObject.url = event.path
  }
  errorObject.statusText ||= err.statusText || error.statusMessage || ''
  if (errorObject.message === 'Server Error' && !error.unhandled && error.message) errorObject.message = error.message
  if (!error.unhandled && error.data !== undefined && errorObject.data === undefined) errorObject.data = error.data

  delete defaultRes.headers['content-type']
  delete defaultRes.headers['content-security-policy']
  setResponseHeaders(event, defaultRes.headers)
  setHeader(event, 'Cache-Control', 'no-store')

  const isRenderingError = Boolean(event.context.nuxt?.['~rendering-error'])
  if (!isRenderingError) {
    event.context.nuxt = { ...event.context.nuxt, '~rendering-error': true }
  }

  const errorPath = withQuery(joinURL(baseURL, '/__nuxt_error'), errorObject as Record<string, any>)
  const res = isRenderingError ? null : await useNitroApp().localFetch(errorPath, {
    headers: {
      accept: 'text/html',
      'x-request-id': String(event.node.res.getHeader('x-request-id') || ''),
    },
    redirect: 'manual',
    context: { nuxt: { '~rendering-error': true } },
  }).catch(() => null)

  if (!res) {
    setResponseHeader(event, 'Content-Type', 'text/html;charset=UTF-8')
    setResponseStatus(event, Number(error.statusCode) || 500)
    return send(event, `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${Number(error.statusCode) || 500} — Sololit</title></head><body style="font-family:sans-serif;padding:4rem 1.5rem;text-align:center"><h1>${Number(error.statusCode) || 500}</h1><p>The page could not be loaded.</p><p><a href="/">Back to the shop</a></p></body></html>`)
  }

  const html = await res.text()
  for (const [header, value] of res.headers.entries()) {
    if (header === 'set-cookie' || header === 'x-nitro-prerender') appendResponseHeader(event, header, value)
    else if (header.toLowerCase() !== 'cache-control') setResponseHeader(event, header, value)
  }
  setHeader(event, 'Cache-Control', 'no-store')
  setResponseStatus(event, res.status && res.status !== 200 ? res.status : defaultRes.status, res.statusText || defaultRes.statusText)
  return send(event, html)
})
