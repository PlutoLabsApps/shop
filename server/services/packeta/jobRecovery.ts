import { and, eq, inArray, lte } from 'drizzle-orm'
import { getDatabase, transaction, type DbExecutor } from '../../database/client.ts'
import { jobs, shipments } from '../../database/schema.ts'
import { appendOrderEvent } from '../orders.ts'

function creationPayload(row: typeof jobs.$inferSelect): { orderId: string, creationAttempt: number } | null {
  try {
    const value = JSON.parse(row.payloadJson) as { orderId?: unknown, creationAttempt?: unknown }
    return typeof value.orderId === 'string' && Number.isSafeInteger(value.creationAttempt)
      ? { orderId: value.orderId, creationAttempt: value.creationAttempt as number }
      : null
  } catch {
    return null
  }
}

function clearLease(now: number) {
  return {
    lockedAt: null,
    lockedBy: null,
    leaseToken: null,
    leaseExpiresAt: null,
    updatedAt: now,
  }
}

function recoverCreation(executor: DbExecutor, row: typeof jobs.$inferSelect, now: number): boolean {
  const current = executor.select().from(jobs).where(eq(jobs.id, row.id)).get()
  if (!current || current.status !== 'running' || (current.leaseExpiresAt ?? 0) > now) return false
  const payload = creationPayload(current)
  const shipment = payload ? executor.select().from(shipments).where(eq(shipments.orderId, payload.orderId)).get() : undefined
  const currentAttempt = payload && shipment?.creationAttempt === payload.creationAttempt
  if (current.dispatchState === 'not_dispatched' && current.dispatchMarkedAt === null && shipment && currentAttempt && !shipment.packetaPacketId) {
    executor.update(jobs).set({
      status: 'queued',
      resultCode: null,
      runAt: now,
      ...clearLease(now),
    }).where(and(eq(jobs.id, current.id), eq(jobs.status, 'running'))).run()
    return true
  }
  if (current.dispatchState === 'committed' && shipment?.packetaPacketId && currentAttempt) {
    executor.update(jobs).set({
      status: 'done',
      resultCode: current.resultCode ?? 'created',
      lastSafeError: null,
      ...clearLease(now),
    }).where(and(eq(jobs.id, current.id), eq(jobs.status, 'running'))).run()
    executor.update(shipments).set({ status: 'created', safeError: null, updatedAt: now }).where(and(
      eq(shipments.id, shipment.id),
      eq(shipments.packetaPacketId, shipment.packetaPacketId),
    )).run()
    return true
  }
  executor.update(jobs).set({
    status: 'failed',
    resultCode: 'reconciliation_required',
    lastSafeError: 'reconciliation_required',
    ...clearLease(now),
  }).where(and(eq(jobs.id, current.id), eq(jobs.status, 'running'))).run()
  if (shipment && currentAttempt && !shipment.packetaPacketId) {
    executor.update(shipments).set({
      status: 'error',
      safeError: 'reconciliation_required',
      version: shipment.version + 1,
      updatedAt: now,
    }).where(and(eq(shipments.id, shipment.id), eq(shipments.version, shipment.version))).run()
    if (payload) {
      appendOrderEvent(executor, {
        orderId: payload.orderId,
        actor: { actorType: 'system', actorId: null },
        eventType: 'packeta_reconciliation_required',
        data: { jobId: current.id, shipmentId: shipment.id, creationAttempt: payload.creationAttempt },
      })
    }
  }
  return true
}

function recoverOne(row: typeof jobs.$inferSelect, now: number): boolean {
  return transaction((tx) => {
    if (row.type === 'create_packet') return recoverCreation(tx, row, now)
    const current = tx.select().from(jobs).where(eq(jobs.id, row.id)).get()
    if (!current || current.status !== 'running' || (current.leaseExpiresAt ?? 0) > now) return false
    tx.update(jobs).set({
      status: 'queued',
      resultCode: null,
      runAt: now,
      lastSafeError: null,
      ...clearLease(now),
    }).where(and(eq(jobs.id, current.id), eq(jobs.status, 'running'))).run()
    return true
  })
}

export function recoverExpiredJobs(now = new Date()): number {
  const timestamp = now.getTime()
  if (!Number.isSafeInteger(timestamp)) throw new Error('invalid_recovery_time')
  const candidates = getDatabase().select().from(jobs).where(and(
    eq(jobs.status, 'running'),
    inArray(jobs.type, ['email', 'invoice', 'create_packet', 'sync_packet', 'packeta_feed', 'cleanup']),
    lte(jobs.leaseExpiresAt, timestamp),
  )).all()
  let recovered = 0
  for (const candidate of candidates) {
    if (recoverOne(candidate, timestamp)) recovered += 1
  }
  return recovered
}
