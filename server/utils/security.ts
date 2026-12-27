import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

export const ORDER_COOKIE_NAME = '__Host-pluto_order'
export const ADMIN_COOKIE_NAME = '__Host-pluto_admin'
export const ORDER_COOKIE_MAX_AGE_SECONDS = 7 * 24 * 60 * 60
export const ADMIN_IDLE_SECONDS = 8 * 60 * 60
export const ADMIN_ABSOLUTE_SECONDS = 12 * 60 * 60

export const SECURE_COOKIE_FLAGS = {
  secure: true,
  httpOnly: true,
  sameSite: 'strict',
  path: '/',
} as const

export function randomToken(bytes = 32): string {
  if (!Number.isSafeInteger(bytes) || bytes < 32) throw new Error('invalid_token_size')
  return randomBytes(bytes).toString('base64url')
}

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex')
}

export function hashManagementToken(token: string): string {
  return sha256Hex(token)
}

export function hmacSha256(value: string, secret: string): string {
  return createHmac('sha256', secret).update(value, 'utf8').digest('base64url')
}

export function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left)
  const b = Buffer.from(right)
  return a.length === b.length && timingSafeEqual(a, b)
}

export function encodeSignedValue(payload: unknown, secret: string): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  return `${encoded}.${hmacSha256(encoded, secret)}`
}

export function decodeSignedValue<T>(value: string, secrets: string[]): T | null {
  const [encoded, signature, extra] = value.split('.')
  if (!encoded || !signature || extra) return null
  const valid = secrets.some((secret) => safeEqual(hmacSha256(encoded, secret), signature))
  if (!valid) return null
  try {
    return JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as T
  } catch {
    return null
  }
}
