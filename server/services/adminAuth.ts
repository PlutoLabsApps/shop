import { getCookie, getHeader, setHeader, type H3Event } from 'h3'
import { and, eq, isNull } from 'drizzle-orm'
import { z } from 'zod'
import type { AdminSessionResponse } from '../../shared/types/api'
import { getDatabase, transaction } from '../database/client'
import { adminSessions } from '../database/schema'
import { ConfigurationError } from '../utils/config'
import { assertOrigin } from '../utils/http'
import {
  ADMIN_ABSOLUTE_SECONDS,
  ADMIN_COOKIE_NAME,
  ADMIN_IDLE_SECONDS,
  decodeSignedValue,
  encodeSignedValue,
  hmacSha256,
  randomToken,
  safeEqual,
  sha256Hex,
} from '../utils/security'

const GOOGLE_TOKEN_INFO_URL = 'https://oauth2.googleapis.com/tokeninfo'
const GOOGLE_USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo'
const GOOGLE_RESPONSE_MAX_BYTES = 64 * 1024
const CSRF_PURPOSE = 'admin-order-mutation'

const cookiePayloadSchema = z.object({
  sessionId: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  issuedAt: z.number().int().nonnegative(),
  absoluteExpiresAt: z.number().int().positive(),
}).strict()

const googleIdentitySchema = z.object({
  sub: z.string().trim().min(1).max(255).optional(),
  email: z.string().trim().toLowerCase().email().max(254).optional(),
  email_verified: z.union([z.boolean(), z.string()]).optional(),
  name: z.string().trim().min(1).max(200).optional(),
}).passthrough()

type GoogleIdentity = z.infer<typeof googleIdentitySchema>

export type AdminContext = {
  email: string
  name: string
  sessionId: string
  csrfContext: string
  idleExpiresAt: number
  absoluteExpiresAt: number
}

export class AdminAuthError extends Error {
  constructor(readonly code = 'admin_unauthorized', readonly statusCode = 401) {
    super(code)
    this.name = 'AdminAuthError'
  }
}

function currentSecret(): string {
  const secret = process.env.SESSION_SECRET
  if (!secret || Buffer.byteLength(secret, 'utf8') < 32) throw new ConfigurationError('SESSION_SECRET')
  return secret
}

function verificationSecrets(): string[] {
  const current = currentSecret()
  const previous = process.env.SESSION_PREVIOUS_SECRET
  return previous && Buffer.byteLength(previous, 'utf8') >= 32 ? [current, previous] : [current]
}

function googleClientId(): string {
  const value = process.env.NUXT_PUBLIC_GOOGLE_CLIENT_ID?.trim()
  if (!value || value.length > 512) throw new ConfigurationError('NUXT_PUBLIC_GOOGLE_CLIENT_ID')
  return value
}

export function adminEmailAllowlist(): Set<string> {
  const raw = process.env.ADMIN_EMAILS
  if (!raw?.trim()) throw new ConfigurationError('ADMIN_EMAILS')
  const entries = raw.split(',').map((value) => value.trim().toLowerCase()).filter(Boolean)
  if (!entries.length || entries.some((value) => !z.string().email().max(254).safeParse(value).success)) {
    throw new ConfigurationError('ADMIN_EMAILS')
  }
  return new Set(entries)
}

function verified(value: unknown): boolean {
  return value === true || value === 'true' || value === '1' || value === 1
}

async function readGoogleJson(response: Response): Promise<unknown> {
  if (!response.ok) throw new AdminAuthError('admin_authentication_failed')
  const declared = Number(response.headers.get('content-length') || 0)
  if (declared > GOOGLE_RESPONSE_MAX_BYTES) throw new AdminAuthError('admin_authentication_failed')
  if (!response.body) throw new AdminAuthError('admin_authentication_failed')
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > GOOGLE_RESPONSE_MAX_BYTES) {
      await reader.cancel()
      throw new AdminAuthError('admin_authentication_failed')
    }
    chunks.push(value)
  }
  try {
    return JSON.parse(new TextDecoder().decode(Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)), size)))
  } catch {
    throw new AdminAuthError('admin_authentication_failed')
  }
}

async function googleRequest(url: string, accessToken: string, userinfo = false): Promise<unknown> {
  try {
    const response = await fetch(url, {
      headers: userinfo ? { authorization: `Bearer ${accessToken}`, accept: 'application/json' } : { accept: 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    })
    return await readGoogleJson(response)
  } catch (error) {
    if (error instanceof AdminAuthError) throw error
    throw new AdminAuthError('admin_authentication_failed')
  }
}

function allowedScopes(scope: unknown): boolean {
  if (scope === undefined) return true
  if (typeof scope !== 'string') return false
  const allowed = new Set([
    'openid',
    'email',
    'profile',
    'https://www.googleapis.com/auth/userinfo.email',
    'https://www.googleapis.com/auth/userinfo.profile',
  ])
  const scopes = scope.trim().split(/\s+/).filter(Boolean)
  return scopes.length > 0 && scopes.every((value) => allowed.has(value))
}

export async function verifyGoogleAdmin(accessToken: string): Promise<{ email: string, name: string }> {
  const tokenUrl = new URL(GOOGLE_TOKEN_INFO_URL)
  tokenUrl.searchParams.set('access_token', accessToken)
  const rawToken = await googleRequest(tokenUrl.toString(), accessToken)
  const token = googleIdentitySchema.extend({
    aud: z.string().optional(),
    expires_in: z.union([z.string(), z.number()]).optional(),
    exp: z.union([z.string(), z.number()]).optional(),
    scope: z.unknown().optional(),
  }).passthrough().safeParse(rawToken)
  if (!token.success || token.data.aud !== googleClientId() || !allowedScopes(token.data.scope)) {
    throw new AdminAuthError('admin_authentication_failed')
  }
  const nowSeconds = Math.floor(Date.now() / 1000)
  const expiresIn = Number(token.data.expires_in)
  const expiresAt = token.data.exp === undefined ? null : Number(token.data.exp)
  if ((token.data.expires_in === undefined && expiresAt === null) ||
      (token.data.expires_in !== undefined && (!Number.isFinite(expiresIn) || expiresIn <= 0)) ||
      (expiresAt !== null && (!Number.isSafeInteger(expiresAt) || expiresAt <= nowSeconds)) ||
      (token.data.email_verified !== undefined && !verified(token.data.email_verified))) {
    throw new AdminAuthError('admin_authentication_failed')
  }
  let identity: GoogleIdentity = token.data
  if (!identity.sub || !identity.email || identity.email_verified === undefined || !identity.name) {
    const rawProfile = await googleRequest(GOOGLE_USERINFO_URL, accessToken, true)
    const profile = googleIdentitySchema.safeParse(rawProfile)
    if (!profile.success) throw new AdminAuthError('admin_authentication_failed')
    if (identity.sub && profile.data.sub && identity.sub !== profile.data.sub) {
      throw new AdminAuthError('admin_authentication_failed')
    }
    if (identity.email && profile.data.email && identity.email !== profile.data.email) {
      throw new AdminAuthError('admin_authentication_failed')
    }
    identity = { ...identity, ...profile.data }
  }
  if (!identity.sub || !identity.email || !verified(identity.email_verified)) {
    throw new AdminAuthError('admin_authentication_failed')
  }
  const email = identity.email.trim().toLowerCase()
  if (!adminEmailAllowlist().has(email)) throw new AdminAuthError('admin_authentication_failed')
  return { email, name: identity.name?.trim().slice(0, 200) || email }
}

function csrfContext(sessionId: string): string {
  return sha256Hex(`${CSRF_PURPOSE}:${sessionId}`)
}

export function adminCsrfToken(sessionId: string, contextHash: string): string {
  return hmacSha256(`${CSRF_PURPOSE}:${sessionId}:${contextHash}`, currentSecret())
}

function cookieValue(sessionId: string, issuedAt: number, absoluteExpiresAt: number): string {
  return encodeSignedValue({ sessionId, issuedAt, absoluteExpiresAt }, currentSecret())
}

function serializeCookie(value: string, absoluteExpiresAt: number): string {
  const maxAge = Math.max(1, Math.ceil((absoluteExpiresAt - Date.now()) / 1000))
  return [
    `${ADMIN_COOKIE_NAME}=${value}`,
    `Max-Age=${maxAge}`,
    `Expires=${new Date(absoluteExpiresAt).toUTCString()}`,
    'Path=/',
    'Secure',
    'HttpOnly',
    'SameSite=Strict',
  ].join('; ')
}

export function clearAdminCookie(event: H3Event): void {
  setHeader(event, 'Set-Cookie', [
    `${ADMIN_COOKIE_NAME}=`,
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
    'Path=/',
    'Secure',
    'HttpOnly',
    'SameSite=Strict',
  ].join('; '))
}

export function adminSessionResponse(context: AdminContext): AdminSessionResponse {
  return {
    admin: { email: context.email, name: context.name },
    csrfToken: adminCsrfToken(context.sessionId, context.csrfContext),
    expiresAt: new Date(Math.min(context.idleExpiresAt, context.absoluteExpiresAt)).toISOString(),
  }
}

export async function authenticateGoogleAdmin(event: H3Event, accessToken: string): Promise<AdminSessionResponse> {
  const identity = await verifyGoogleAdmin(accessToken)
  const sessionId = randomToken(32)
  const now = Date.now()
  const context: AdminContext = {
    ...identity,
    sessionId,
    csrfContext: csrfContext(sessionId),
    idleExpiresAt: now + ADMIN_IDLE_SECONDS * 1000,
    absoluteExpiresAt: now + ADMIN_ABSOLUTE_SECONDS * 1000,
  }
  transaction((tx) => {
    tx.insert(adminSessions).values({
      idHash: sha256Hex(sessionId),
      email: identity.email,
      name: identity.name,
      csrfContextHash: context.csrfContext,
      createdAt: now,
      lastSeenAt: now,
      idleExpiresAt: context.idleExpiresAt,
      absoluteExpiresAt: context.absoluteExpiresAt,
      revokedAt: null,
    }).run()
  })
  setHeader(event, 'Set-Cookie', serializeCookie(cookieValue(sessionId, now, context.absoluteExpiresAt), context.absoluteExpiresAt))
  return adminSessionResponse(context)
}

function sessionFromCookie(event: H3Event): { sessionId: string, issuedAt: number, absoluteExpiresAt: number } {
  const value = getCookie(event, ADMIN_COOKIE_NAME)
  if (!value) throw new AdminAuthError()
  const decoded = decodeSignedValue<unknown>(value, verificationSecrets())
  const parsed = cookiePayloadSchema.safeParse(decoded)
  if (!parsed.success) throw new AdminAuthError()
  return parsed.data
}

export async function requireAdmin(event: H3Event): Promise<AdminContext> {
  const payload = sessionFromCookie(event)
  const now = Date.now()
  if (payload.issuedAt > now || payload.absoluteExpiresAt <= now) throw new AdminAuthError()
  const context = transaction((tx): AdminContext => {
    const row = tx.select().from(adminSessions).where(and(
      eq(adminSessions.idHash, sha256Hex(payload.sessionId)),
      isNull(adminSessions.revokedAt),
    )).get()
    if (!row || row.createdAt !== payload.issuedAt || row.absoluteExpiresAt !== payload.absoluteExpiresAt ||
        row.absoluteExpiresAt <= now || row.idleExpiresAt <= now) {
      throw new AdminAuthError()
    }
    if (!adminEmailAllowlist().has(row.email)) throw new AdminAuthError('admin_forbidden', 403)
    const idleExpiresAt = Math.min(row.absoluteExpiresAt, now + ADMIN_IDLE_SECONDS * 1000)
    const updated = tx.update(adminSessions).set({ lastSeenAt: now, idleExpiresAt }).where(and(
      eq(adminSessions.idHash, row.idHash),
      eq(adminSessions.lastSeenAt, row.lastSeenAt),
      isNull(adminSessions.revokedAt),
    )).run()
    if (updated.changes !== 1) throw new AdminAuthError()
    return {
      email: row.email,
      name: row.name,
      sessionId: payload.sessionId,
      csrfContext: row.csrfContextHash,
      idleExpiresAt,
      absoluteExpiresAt: row.absoluteExpiresAt,
    }
  })
  return context
}

export async function requireAdminMutation(event: H3Event): Promise<AdminContext> {
  const admin = await requireAdmin(event)
  assertOrigin(event)
  const supplied = getHeader(event, 'x-csrf-token') || ''
  const expected = adminCsrfToken(admin.sessionId, admin.csrfContext)
  if (!supplied || !safeEqual(supplied, expected)) throw new AdminAuthError('csrf_mismatch', 403)
  return admin
}

export async function logoutAdmin(event: H3Event, admin: AdminContext): Promise<void> {
  const now = Date.now()
  const updated = getDatabase().update(adminSessions).set({ revokedAt: now }).where(and(
    eq(adminSessions.idHash, sha256Hex(admin.sessionId)),
    isNull(adminSessions.revokedAt),
  )).run()
  if (updated.changes !== 1) throw new AdminAuthError()
  clearAdminCookie(event)
}
