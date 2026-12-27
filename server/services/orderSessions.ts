import type { H3Event } from 'h3'
import { getCookie, setHeader } from 'h3'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDatabase } from '../database/client'
import { orders } from '../database/schema'
import { ConfigurationError } from '../utils/config'
import {
  ORDER_COOKIE_MAX_AGE_SECONDS,
  ORDER_COOKIE_NAME,
  decodeSignedValue,
  encodeSignedValue,
} from '../utils/security'
export class OrderAccessError extends Error {
  readonly code = 'invalid_order_access'
  readonly statusCode = 401

  constructor() {
    super('Order access is invalid or expired')
    this.name = 'OrderAccessError'
  }
}

const cookiePayloadSchema = z.object({
  orderId: z.string().uuid(),
  tokenVersion: z.number().int().positive(),
  issuedAt: z.number().int().nonnegative(),
  expiresAt: z.number().int().positive(),
}).strict()

type OrderCookiePayload = z.infer<typeof cookiePayloadSchema>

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

function serializeOrderCookie(value: string, expiresAt: number): string {
  return [
    `${ORDER_COOKIE_NAME}=${value}`,
    `Max-Age=${ORDER_COOKIE_MAX_AGE_SECONDS}`,
    `Expires=${new Date(expiresAt).toUTCString()}`,
    'Path=/',
    'Secure',
    'HttpOnly',
    'SameSite=Strict',
  ].join('; ')
}

export function createOrderCookie(orderId: string, tokenVersion: number, now = Date.now()): {
  cookie: string
  expiresAt: string
} {
  const expiresAt = now + ORDER_COOKIE_MAX_AGE_SECONDS * 1000
  const payload: OrderCookiePayload = {
    orderId,
    tokenVersion,
    issuedAt: now,
    expiresAt,
  }
  const value = encodeSignedValue(payload, currentSecret())
  return {
    cookie: serializeOrderCookie(value, expiresAt),
    expiresAt: new Date(expiresAt).toISOString(),
  }
}

export function setCustomerOrderCookie(event: H3Event, orderId: string, tokenVersion: number): void {
  const { cookie } = createOrderCookie(orderId, tokenVersion)
  setHeader(event, 'Set-Cookie', cookie)
}

export function clearCustomerOrderCookie(event: H3Event): void {
  setHeader(event, 'Set-Cookie', [
    `${ORDER_COOKIE_NAME}=`,
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
    'Path=/',
    'Secure',
    'HttpOnly',
    'SameSite=Strict',
  ].join('; '))
}

export async function requireCustomerOrder(
  event: H3Event,
  orderNumber: string,
): Promise<{ orderId: string }> {
  const value = getCookie(event, ORDER_COOKIE_NAME)
  if (!value) throw new OrderAccessError()
  const decoded = decodeSignedValue<unknown>(value, verificationSecrets())
  const parsed = cookiePayloadSchema.safeParse(decoded)
  if (!parsed.success) throw new OrderAccessError()
  const payload = parsed.data
  const now = Date.now()
  if (payload.expiresAt <= now || payload.issuedAt > now || payload.expiresAt > payload.issuedAt + ORDER_COOKIE_MAX_AGE_SECONDS * 1000) {
    throw new OrderAccessError()
  }
  const order = getDatabase().select({
    id: orders.id,
    accessTokenVersion: orders.accessTokenVersion,
  }).from(orders).where(and(
    eq(orders.id, payload.orderId),
    eq(orders.orderNumber, orderNumber),
  )).get()
  if (!order || order.accessTokenVersion !== payload.tokenVersion) throw new OrderAccessError()
  return { orderId: order.id }
}
