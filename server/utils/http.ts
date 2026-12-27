import { and, eq, sql } from 'drizzle-orm'
import type { H3Event } from 'h3'
import { z } from 'zod'
import type { ApiError } from '../../shared/types/api'
import { getDatabase, transaction } from '../database/client'
import { rateLimits } from '../database/schema'
import { ConfigurationError } from './config'
import { encodeSignedValue, hmacSha256, randomToken } from './security'

const SAFE_MESSAGES: Record<string, string> = {
  invalid_json: 'The JSON request body is invalid',
  validation_failed: 'The request contains invalid fields',
  unsupported_media_type: 'Content-Type must be application/json',
  payload_too_large: 'The request body is too large',
  origin_mismatch: 'The request origin is not allowed',
  rate_limited: 'Too many requests',
}

export function requestId(event: H3Event): string {
  const existing = event.context.requestId as string | undefined
  if (existing) return existing
  const supplied = getHeader(event, 'x-request-id')
  const value = supplied && /^[A-Za-z0-9_-]{1,64}$/.test(supplied) ? supplied : randomToken()
  event.context.requestId = value
  return value
}

export function apiError(
  event: H3Event,
  status: number,
  code: string,
  fields?: Record<string, string[]>,
): ApiError {
  setResponseStatus(event, status)
  setHeader(event, 'Cache-Control', 'no-store')
  setHeader(event, 'X-Request-Id', requestId(event))
  return {
    error: {
      code,
      message: SAFE_MESSAGES[code] ?? 'The request could not be completed',
      ...(fields ? { fields } : {}),
      requestId: requestId(event),
    },
  }
}

function throwHttpError(event: H3Event, status: number, code: string, fields?: Record<string, string[]>): never {
  const payload = apiError(event, status, code, fields)
  throw createError({
    statusCode: status,
    statusMessage: code,
    message: payload.error.message,
    data: payload.error,
  })
}

export function assertOrigin(event: H3Event): void {
  const origin = getHeader(event, 'origin')
  const expected = process.env.APP_ORIGIN?.trim()
  if (!expected) throw new ConfigurationError('APP_ORIGIN')
  if (!origin || origin !== expected) throwHttpError(event, 403, 'origin_mismatch')
}

function sessionKey(): string {
  const secret = process.env.SESSION_SECRET
  if (!secret || Buffer.byteLength(secret, 'utf8') < 32) throw new ConfigurationError('SESSION_SECRET')
  return secret
}

export function signedCursor(payload: Record<string, unknown>): string {
  return encodeSignedValue(payload, sessionKey())
}

export function trustedRequestIp(event: H3Event): string {
  const direct = event.node.req.socket.remoteAddress || 'unknown'
  const trusted = (process.env.TRUST_PROXY || '').split(',').map((value) => value.trim()).filter(Boolean)
  if (!trusted.includes(direct)) return direct
  const forwarded = getHeader(event, 'x-forwarded-for')
  if (!forwarded) return direct
  const candidate = forwarded.split(',')[0]?.trim() || direct
  return candidate.length <= 128 ? candidate : direct
}

type RateClass = 'admin_login' | 'order_create' | 'order_create_hourly' | 'recovery' | 'recovery_email' | 'general'
type Limit = { limit: number, windowMs: number }
const LIMITS: Record<RateClass, Limit> = {
  admin_login: { limit: 10, windowMs: 15 * 60 * 1000 },
  order_create: { limit: 3, windowMs: 60 * 1000 },
  order_create_hourly: { limit: 10, windowMs: 60 * 60 * 1000 },
  recovery: { limit: 5, windowMs: 15 * 60 * 1000 },
  recovery_email: { limit: 3, windowMs: 15 * 60 * 1000 },
  general: { limit: 120, windowMs: 60 * 1000 },
}

function normalizeRateClass(className: string, identity?: string): { classes: RateClass[], identity?: string } {
  const normalized = className.replaceAll('-', '_')
  if (normalized === 'order_create') return { classes: ['order_create', 'order_create_hourly'] }
  if (normalized === 'recovery' && identity) return { classes: ['recovery', 'recovery_email'], identity }
  if (normalized in LIMITS) return { classes: [normalized as RateClass], identity }
  throw new Error('invalid_rate_limit_class')
}

export function rateLimit(event: H3Event, className: string, identity?: string): void {
  const { classes, identity: normalizedIdentity } = normalizeRateClass(className, identity)
  const ip = trustedRequestIp(event)
  const now = Date.now()
  for (const rateClass of classes) {
    const { limit, windowMs } = LIMITS[rateClass]
    const bucketStartedAt = Math.floor(now / windowMs) * windowMs
    const expiresAt = bucketStartedAt + windowMs
    const keyMaterial = `${rateClass}:${ip}:${normalizedIdentity?.trim().toLowerCase() || ''}`
    const keyHash = hmacSha256(keyMaterial, sessionKey())
    const count = transaction((tx) => {
      tx.insert(rateLimits).values({
        keyHash,
        bucketStartedAt,
        count: 1,
        expiresAt,
      }).onConflictDoUpdate({
        target: [rateLimits.keyHash, rateLimits.bucketStartedAt],
        set: { count: sql`${rateLimits.count} + 1`, expiresAt },
      }).run()
      return tx.select({ count: rateLimits.count }).from(rateLimits).where(and(
        eq(rateLimits.keyHash, keyHash),
        eq(rateLimits.bucketStartedAt, bucketStartedAt),
      )).get()?.count ?? limit + 1
    })
    if (count > limit) {
      const retryAfter = Math.max(1, Math.ceil((expiresAt - now) / 1000))
      setHeader(event, 'Retry-After', retryAfter)
      throwHttpError(event, 429, 'rate_limited')
    }
  }
}

export async function readJsonBody<S extends z.ZodType>(
  event: H3Event,
  schema: S,
  maxBytes: number,
): Promise<z.output<S>> {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1 || maxBytes > 1_048_576) {
    throw new Error('invalid_body_limit')
  }
  const contentType = getHeader(event, 'content-type')?.split(';', 1)[0]?.trim().toLowerCase()
  if (contentType !== 'application/json') throwHttpError(event, 415, 'unsupported_media_type')
  const declaredLength = Number(getHeader(event, 'content-length') || 0)
  if (declaredLength > maxBytes) throwHttpError(event, 413, 'payload_too_large')
  const raw = await readRawBody(event, false)
  const bytes = raw ? Buffer.byteLength(raw, 'utf8') : 0
  if (bytes > maxBytes) throwHttpError(event, 413, 'payload_too_large')
  if (!raw) throwHttpError(event, 400, 'invalid_json')
  const text = typeof raw === 'string' ? raw : raw.toString('utf8')
  try {
    const parsed = schema.safeParse(JSON.parse(text))
    if (!parsed.success) {
      const fields: Record<string, string[]> = {}
      for (const issue of parsed.error.issues) {
        const path = issue.path.join('.') || 'body'
        fields[path] = [...(fields[path] ?? []), issue.message]
      }
      throwHttpError(event, 422, 'validation_failed', fields)
    }
    return parsed.data
  } catch (error) {
    if (error instanceof SyntaxError) throwHttpError(event, 400, 'invalid_json')
    throw error
  }
}
