import { createHash } from 'node:crypto'
import { and, eq, gt, lte } from 'drizzle-orm'
import type { CreateOrderResponse } from '../../shared/types/api'
import type { DbExecutor } from '../database/client'
import { idempotencyKeys } from '../database/schema'
import { safeEqual } from '../utils/security'

const ORDER_ROUTE = 'POST /api/orders'
const IDEMPOTENCY_LIFETIME_MS = 24 * 60 * 60 * 1000

export class IdempotencyConflictError extends Error {
  readonly code = 'idempotency_conflict'
  readonly statusCode = 409

  constructor() {
    super('Idempotency key was already used for a different request')
    this.name = 'IdempotencyConflictError'
  }
}

function canonicalValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalValue)
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, nested]) => [key, canonicalValue(nested)]),
    )
  }
  return value
}

export function canonicalOrderRequest(input: unknown): string {
  return JSON.stringify(canonicalValue(input))
}

export function orderRequestHash(input: unknown): string {
  return createHash('sha256').update(canonicalOrderRequest(input), 'utf8').digest('hex')
}

export type IdempotencyReplay = {
  response: CreateOrderResponse
  orderId: string
}

export function findOrderReplay(
  executor: DbExecutor,
  key: string,
  requestHash: string,
): IdempotencyReplay | null {
  const now = Date.now()
  executor.delete(idempotencyKeys).where(and(
    eq(idempotencyKeys.route, ORDER_ROUTE),
    eq(idempotencyKeys.key, key),
    lte(idempotencyKeys.expiresAt, now),
  )).run()
  const row = executor.select().from(idempotencyKeys).where(and(
    eq(idempotencyKeys.route, ORDER_ROUTE),
    eq(idempotencyKeys.key, key),
    gt(idempotencyKeys.expiresAt, now),
  )).get()
  if (!row) return null
  if (!safeEqual(row.requestHash, requestHash)) throw new IdempotencyConflictError()
  const response = JSON.parse(row.responseJson) as CreateOrderResponse
  return {
    orderId: row.orderId,
    response: {
      ...response,
      accessToken: null,
    },
  }
}

export function storeOrderIdempotency(
  executor: DbExecutor,
  input: {
    key: string
    requestHash: string
    orderId: string
    response: CreateOrderResponse
    now: number
  },
): void {
  const tokenlessResponse: CreateOrderResponse = {
    ...input.response,
    manageUrl: input.response.manageUrl.split('?', 1)[0]!,
    accessToken: null,
  }
  executor.insert(idempotencyKeys).values({
    key: input.key,
    route: ORDER_ROUTE,
    requestHash: input.requestHash,
    orderId: input.orderId,
    responseJson: JSON.stringify(tokenlessResponse),
    createdAt: input.now,
    expiresAt: input.now + IDEMPOTENCY_LIFETIME_MS,
  }).run()
}
