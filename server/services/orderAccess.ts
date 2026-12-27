import { randomUUID } from 'node:crypto'
import { and, eq, gt, isNull } from 'drizzle-orm'
import { orderAccessRequestSchema } from '../../shared/schemas/api'
import type { Locale } from '../../shared/types/api'
import { getDatabase, type DbExecutor } from '../database/client'
import { orderAccessTokens, orders } from '../database/schema'
import { ConfigurationError } from '../utils/config'
import { hashManagementToken, randomToken } from '../utils/security'
import { createOrderCookie, OrderAccessError } from './orderSessions'

export { OrderAccessError } from './orderSessions'

export type OrderTokenPurpose = 'checkout' | 'email' | 'recovery'

const TOKEN_LIFETIME_MS = 90 * 24 * 60 * 60 * 1000

type TransactionExecutor = DbExecutor & {
  transaction: <T>(fn: (tx: DbExecutor) => T, options: { behavior: 'immediate' }) => T
}

function immediate<T>(executor: DbExecutor, fn: (tx: DbExecutor) => T): T {
  if ('transaction' in executor && typeof executor.transaction === 'function') {
    return (executor as TransactionExecutor).transaction(fn, { behavior: 'immediate' })
  }
  return fn(executor)
}

function appOrigin(): string {
  const raw = process.env.APP_ORIGIN?.trim()
  if (!raw) throw new ConfigurationError('APP_ORIGIN')
  try {
    const url = new URL(raw)
    const localHttp = url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)
    if ((url.protocol !== 'https:' && !localHttp) || url.origin !== raw || url.username || url.password) {
      throw new Error('invalid origin')
    }
    return url.origin
  } catch {
    throw new ConfigurationError('APP_ORIGIN')
  }
}

export function orderManagementUrl(
  orderNumber: string,
  locale: Locale,
  accessToken?: string,
): string {
  const path = `${locale === 'en' ? '/en' : ''}/orders/${encodeURIComponent(orderNumber)}`
  const url = new URL(path, `${appOrigin()}/`)
  if (accessToken) url.searchParams.set('accessToken', accessToken)
  return url.toString()
}

function insertOrderToken(
  executor: DbExecutor,
  input: { orderId: string, purpose: OrderTokenPurpose },
): { token: string, manageUrl: string, expiresAt: string } {
  if (!['checkout', 'email', 'recovery'].includes(input.purpose)) throw new Error('invalid_order_token_purpose')
  const order = executor.select({
    orderNumber: orders.orderNumber,
    locale: orders.locale,
    accessTokenVersion: orders.accessTokenVersion,
  }).from(orders).where(eq(orders.id, input.orderId)).get()
  if (!order) throw new Error('order_not_found')
  const now = Date.now()
  const expiresAt = now + TOKEN_LIFETIME_MS
  const token = randomToken(32)
  executor.insert(orderAccessTokens).values({
    id: randomUUID(),
    orderId: input.orderId,
    tokenHash: hashManagementToken(token),
    tokenVersion: order.accessTokenVersion,
    purpose: input.purpose,
    createdAt: now,
    expiresAt,
    revokedAt: null,
    lastUsedAt: null,
  }).run()
  return {
    token,
    manageUrl: orderManagementUrl(order.orderNumber, order.locale as Locale, token),
    expiresAt: new Date(expiresAt).toISOString(),
  }
}

export function mintOrderToken(
  executor: DbExecutor,
  input: { orderId: string, purpose: OrderTokenPurpose },
): { token: string, manageUrl: string, expiresAt: string } {
  return immediate(executor, (tx) => insertOrderToken(tx, input))
}

export function rotateOrderToken(
  executor: DbExecutor,
  orderId: string,
  purpose: OrderTokenPurpose,
): { token: string, manageUrl: string, expiresAt: string } {
  return immediate(executor, (tx) => {
    const order = tx.select({ accessTokenVersion: orders.accessTokenVersion }).from(orders)
      .where(eq(orders.id, orderId)).get()
    if (!order) throw new Error('order_not_found')
    const now = Date.now()
    const updated = tx.update(orders).set({
      accessTokenVersion: order.accessTokenVersion + 1,
      updatedAt: now,
    }).where(and(eq(orders.id, orderId), eq(orders.accessTokenVersion, order.accessTokenVersion))).run()
    if (updated.changes !== 1) throw new OrderAccessError()
    tx.update(orderAccessTokens).set({ revokedAt: now }).where(eq(orderAccessTokens.orderId, orderId)).run()
    return insertOrderToken(tx, { orderId, purpose })
  })
}

export function revokeOrderAccess(executor: DbExecutor, orderId: string): void {
  immediate(executor, (tx) => {
    const order = tx.select({ accessTokenVersion: orders.accessTokenVersion }).from(orders)
      .where(eq(orders.id, orderId)).get()
    if (!order) throw new Error('order_not_found')
    const now = Date.now()
    const updated = tx.update(orders).set({
      accessTokenVersion: order.accessTokenVersion + 1,
      updatedAt: now,
    }).where(and(eq(orders.id, orderId), eq(orders.accessTokenVersion, order.accessTokenVersion))).run()
    if (updated.changes !== 1) throw new OrderAccessError()
    tx.update(orderAccessTokens).set({ revokedAt: now }).where(eq(orderAccessTokens.orderId, orderId)).run()
  })
}

export async function exchangeOrderToken(
  orderNumber: string,
  accessToken: string,
): Promise<{ orderId: string, expiresAt: string, cookie: string }> {
  const parsed = orderAccessRequestSchema.safeParse({ orderNumber, accessToken })
  if (!parsed.success) throw new OrderAccessError()
  return immediate(getDatabase(), (tx) => {
    const row = tx.select({
      token: orderAccessTokens,
      order: orders,
    }).from(orderAccessTokens).innerJoin(orders, eq(orderAccessTokens.orderId, orders.id))
      .where(eq(orderAccessTokens.tokenHash, hashManagementToken(accessToken))).get()
    const now = Date.now()
    if (!row || row.order.orderNumber !== orderNumber || row.token.revokedAt !== null || row.token.expiresAt <= now || row.token.tokenVersion !== row.order.accessTokenVersion) {
      throw new OrderAccessError()
    }
    const updated = tx.update(orderAccessTokens).set({ lastUsedAt: now }).where(and(
      eq(orderAccessTokens.id, row.token.id),
      eq(orderAccessTokens.orderId, row.order.id),
      eq(orderAccessTokens.tokenVersion, row.order.accessTokenVersion),
      isNull(orderAccessTokens.revokedAt),
      gt(orderAccessTokens.expiresAt, now),
    )).run()
    if (updated.changes !== 1) throw new OrderAccessError()
    const session = createOrderCookie(row.order.id, row.order.accessTokenVersion, now)
    return { orderId: row.order.id, ...session }
  })
}
