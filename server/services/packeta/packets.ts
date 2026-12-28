import { randomUUID } from 'node:crypto'
import { and, eq, inArray, isNotNull, isNull, like } from 'drizzle-orm'
import { z } from 'zod'
import { cancelOrderRequestSchema } from '../../../shared/schemas/api.ts'
import type { EmailType, ShipmentStatus } from '../../../shared/types/api.ts'
import { getDatabase, transaction, type DbExecutor } from '../../database/client.ts'
import { jobs, orders, shipmentEvents, shipments } from '../../database/schema.ts'
import { enqueueJob, queueEmail } from '../jobs.ts'
import { appendOrderEvent, transitionOrder, type AdminActor } from '../orders.ts'
import { createPacketaGateway, PacketaApiError, type PacketaGateway, type TrackingEvent, type TrackingResult } from './client.ts'
import { canAdvanceShipment, mapPacketStatus, trackingTimestamp } from './status.ts'

function safeError(error: unknown): string {
  return error instanceof PacketaApiError ? error.code.slice(0, 128) : 'packeta_unavailable'
}

function insertTrackingEvents(executor: DbExecutor, shipmentId: string, source: string, events: TrackingEvent[]): void {
  for (const event of events) {
    const occurredAt = trackingTimestamp(event)
    executor.insert(shipmentEvents).values({
      id: randomUUID(),
      shipmentId,
      source,
      externalCode: event.code.slice(0, 128),
      occurredAt,
      safeStatusText: event.statusText.slice(0, 500) || event.codeText.slice(0, 500),
      externalTrackingCode: event.externalTrackingCode.slice(0, 128),
      dataJson: JSON.stringify({ codeText: event.codeText.slice(0, 128), isReturning: event.isReturning }),
    }).onConflictDoNothing().run()
  }
}

function emailType(status: ShipmentStatus): EmailType | null {
  if (status === 'ready_for_pickup') return 'shipment_ready_for_pickup'
  if (status === 'delivered') return 'shipment_delivered'
  return null
}

function transitionForStatus(
  executor: DbExecutor,
  input: { orderId: string, shipmentId: string, status: ShipmentStatus, event: TrackingEvent, eventId: string },
): void {
  const order = executor.select().from(orders).where(eq(orders.id, input.orderId)).get()
  if (!order) throw new Error('order_not_found')
  const occurredAt = new Date(trackingTimestamp(input.event)).toISOString()
  const data = {
    shipmentId: input.shipmentId,
    status: input.status,
    externalCode: input.event.code.slice(0, 128),
    occurredAt,
  }
  let version = order.version
  let orderStatus = order.status
  if (['submitted', 'out_for_delivery', 'ready_for_pickup', 'delivered', 'returning', 'returned'].includes(input.status) && orderStatus === 'processing') {
    version = transitionOrder(executor, {
      orderId: order.id,
      expectedVersion: version,
      nextStatus: 'shipped',
      actor: { actorType: 'packeta', actorId: null },
      eventType: 'order_shipped',
      data,
    })
    queueEmail(executor, {
      orderId: order.id,
      type: 'shipment_shipped',
      dedupeKey: `email:${order.id}:shipment_shipped:${input.eventId}`,
    })
    orderStatus = 'shipped'
  }
  if (input.status === 'delivered' && orderStatus === 'shipped') {
    transitionOrder(executor, {
      orderId: order.id,
      expectedVersion: version,
      nextStatus: 'delivered',
      actor: { actorType: 'packeta', actorId: null },
      eventType: 'order_delivered',
      data,
    })
  } else if (input.status === 'returned' && orderStatus === 'shipped') {
    transitionOrder(executor, {
      orderId: order.id,
      expectedVersion: version,
      nextStatus: 'returned',
      actor: { actorType: 'packeta', actorId: null },
      eventType: 'order_returned',
      data,
    })
  } else if (input.status === 'cancelled' && orderStatus === 'processing') {
    transitionOrder(executor, {
      orderId: order.id,
      expectedVersion: version,
      nextStatus: 'cancelled',
      actor: { actorType: 'packeta', actorId: null },
      eventType: 'order_cancelled',
      data: { ...data, reason: 'Packeta confirmed packet cancellation' },
    })
  }
}

function persistSync(
  shipmentId: string,
  currentShipment: typeof shipments.$inferSelect,
  status: TrackingResult,
  internal: TrackingResult,
  external: TrackingResult | null,
  courierNumber: string | null,
): void {
  transaction((tx) => {
    const shipment = tx.select().from(shipments).where(eq(shipments.id, shipmentId)).get()
    if (!shipment || shipment.version !== currentShipment.version || shipment.packetaPacketId !== currentShipment.packetaPacketId) {
      throw new PacketaApiError('packeta_sync_conflict')
    }
    insertTrackingEvents(tx, shipmentId, 'packeta', [...internal.events, ...status.current ? [status.current] : []])
    if (external) insertTrackingEvents(tx, shipmentId, 'carrier', external.events)
    const current = status.current ?? internal.current
    const mapped = current ? mapPacketStatus(current.code, current.codeText) : null
    const now = Date.now()
    let statusEventId: string | null = null
    if (current && mapped && canAdvanceShipment(shipment.status as ShipmentStatus, mapped)) {
      statusEventId = appendOrderEvent(tx, {
        orderId: shipment.orderId,
        actor: { actorType: 'packeta', actorId: null },
        eventType: `shipment_${mapped}`,
        data: {
          shipmentId: shipment.id,
          status: mapped,
          externalCode: current.code.slice(0, 128),
          occurredAt: new Date(trackingTimestamp(current)).toISOString(),
        },
      })
    }
    const storedUntil = current?.storedUntil ? Date.parse(`${current.storedUntil}T00:00:00.000Z`) : null
    const updated = tx.update(shipments).set({
      status: mapped && canAdvanceShipment(shipment.status as ShipmentStatus, mapped) ? mapped : shipment.status,
      courierNumber: courierNumber ?? shipment.courierNumber,
      lastStatusCode: current?.code.slice(0, 128) ?? shipment.lastStatusCode,
      lastSyncedAt: now,
      storedUntil: storedUntil !== null && Number.isSafeInteger(storedUntil) ? storedUntil : null,
      safeError: null,
      version: shipment.version + 1,
      updatedAt: now,
    }).where(and(eq(shipments.id, shipment.id), eq(shipments.version, shipment.version))).run()
    if (updated.changes !== 1) throw new PacketaApiError('packeta_sync_conflict')
    if (current && statusEventId) {
      transitionForStatus(tx, { orderId: shipment.orderId, shipmentId: shipment.id, status: mapped!, event: current, eventId: statusEventId })
      const type = emailType(mapped!)
      if (type) queueEmail(tx, {
        orderId: shipment.orderId,
        type,
        dedupeKey: `email:${shipment.orderId}:${type}:${statusEventId}`,
      })
    }
  })
}

export async function synchronizeShipment(shipmentId: string, gateway: PacketaGateway = createPacketaGateway()): Promise<void> {
  if (!z.string().uuid().safeParse(shipmentId).success) throw new Error('shipment_not_found')
  const shipment = getDatabase().select().from(shipments).where(eq(shipments.id, shipmentId)).get()
  if (!shipment?.packetaPacketId) throw new Error('shipment_not_found')
  const order = getDatabase().select({ deliveryMethod: orders.deliveryMethod }).from(orders).where(eq(orders.id, shipment.orderId)).get()
  try {
    let courierNumber = shipment.courierNumber
    if (order?.deliveryMethod === 'packeta_address' && !courierNumber) {
      courierNumber = await gateway.packetCourierNumberV2(shipment.packetaPacketId)
    }
    const status = await gateway.packetStatus(shipment.packetaPacketId)
    const internal = await gateway.packetTracking(shipment.packetaPacketId)
    const external = order?.deliveryMethod === 'packeta_address' && courierNumber
      ? await gateway.packetCourierTracking(shipment.packetaPacketId, courierNumber)
      : null
    persistSync(shipmentId, shipment, status, internal, external, courierNumber)
  } catch (error) {
    const code = safeError(error)
    getDatabase().update(shipments).set({ safeError: code, updatedAt: Date.now() })
      .where(and(eq(shipments.id, shipmentId), eq(shipments.version, shipment.version))).run()
    throw new PacketaApiError(code)
  }
}

export async function pollActivePackets(gateway: PacketaGateway = createPacketaGateway()): Promise<void> {
  const active = getDatabase().select({ id: shipments.id }).from(shipments).where(and(
    inArray(shipments.status, ['created', 'submitted', 'ready_for_pickup', 'out_for_delivery', 'returning']),
    isNotNull(shipments.packetaPacketId),
  )).limit(250).all()
  for (const shipment of active) {
    try {
      await synchronizeShipment(shipment.id, gateway)
    } catch {
      continue
    }
  }
}

function cancellationConflict(): never {
  throw new PacketaApiError('order_cancellation_conflict')
}

function cancelWithoutPacket(
  executor: DbExecutor,
  input: { order: typeof orders.$inferSelect, reason: string, actor: AdminActor },
): number {
  const { order } = input
  const shipment = executor.select().from(shipments).where(eq(shipments.orderId, order.id)).get()
  const activeJobs = executor.select().from(jobs).where(and(
    eq(jobs.type, 'create_packet'),
    like(jobs.dedupeKey, `create_packet:${order.id}:%`),
    inArray(jobs.status, ['queued', 'running']),
  )).all()
  const uncertain = shipment?.safeError === 'reconciliation_required' || activeJobs.some((job) => job.dispatchState !== 'not_dispatched')
  const now = Date.now()
  const nextVersion = order.version + 1
  appendOrderEvent(executor, {
    orderId: order.id,
    actor: input.actor,
    eventType: 'order_cancellation_requested',
    data: { reason: input.reason, version: nextVersion, ...(shipment ? { shipmentId: shipment.id } : {}) },
  })
  for (const job of activeJobs) {
    const safeError = job.dispatchState === 'not_dispatched' ? 'order_cancelled' : 'reconciliation_required'
    const updated = executor.update(jobs).set({
      status: 'failed',
      resultCode: safeError,
      lockedAt: null,
      lockedBy: null,
      leaseToken: null,
      leaseExpiresAt: null,
      lastSafeError: safeError,
      updatedAt: now,
    }).where(and(
      eq(jobs.id, job.id),
      eq(jobs.status, job.status),
      eq(jobs.dispatchState, job.dispatchState!),
    )).run()
    if (updated.changes !== 1) cancellationConflict()
    if (job.dispatchState !== 'not_dispatched' && shipment) {
      appendOrderEvent(executor, {
        orderId: order.id,
        actor: { actorType: 'system', actorId: null },
        eventType: 'packeta_reconciliation_required',
        data: { jobId: job.id, shipmentId: shipment.id, creationAttempt: shipment.creationAttempt },
      })
    }
  }
  if (uncertain) {
    if (shipment) {
      const updated = executor.update(shipments).set({
        status: 'error',
        safeError: 'reconciliation_required',
        version: shipment.version + 1,
        updatedAt: now,
      }).where(and(eq(shipments.id, shipment.id), eq(shipments.version, shipment.version), isNull(shipments.packetaPacketId))).run()
      if (updated.changes !== 1) cancellationConflict()
    }
    const updatedOrder = executor.update(orders).set({ version: nextVersion, updatedAt: now }).where(and(
      eq(orders.id, order.id),
      eq(orders.version, order.version),
      eq(orders.status, order.status),
    )).run()
    if (updatedOrder.changes !== 1) cancellationConflict()
    return nextVersion
  }
  if (shipment && shipment.status !== 'cancelled') {
    const updated = executor.update(shipments).set({
      status: 'cancelled',
      safeError: null,
      version: shipment.version + 1,
      updatedAt: now,
    }).where(and(eq(shipments.id, shipment.id), eq(shipments.version, shipment.version))).run()
    if (updated.changes !== 1) cancellationConflict()
    appendOrderEvent(executor, {
      orderId: order.id,
      actor: input.actor,
      eventType: 'shipment_cancelled',
      data: { shipmentId: shipment.id, status: 'cancelled' },
    })
  }
  return transitionOrder(executor, {
    orderId: order.id,
    expectedVersion: order.version,
    nextStatus: 'cancelled',
    actor: input.actor,
    eventType: 'order_cancelled',
    data: { reason: input.reason, ...(shipment ? { shipmentId: shipment.id, status: 'cancelled' as const } : {}) },
  })
}

export async function cancelOrder(
  input: { orderId: string, version: number, reason: string, actor: AdminActor },
  gateway: PacketaGateway = createPacketaGateway(),
): Promise<number> {
  const request = cancelOrderRequestSchema.parse({ version: input.version, reason: input.reason })
  const preparation = transaction((tx): { kind: 'local', version: number } | { kind: 'upstream', packetId: string } => {
    const order = tx.select().from(orders).where(eq(orders.id, input.orderId)).get()
    if (!order || order.version !== request.version || !['paid', 'processing'].includes(order.status)) cancellationConflict()
    const shipment = tx.select().from(shipments).where(eq(shipments.orderId, order.id)).get()
    if (!shipment?.packetaPacketId) return { kind: 'local', version: cancelWithoutPacket(tx, { order, reason: request.reason, actor: input.actor }) }
    if (shipment.status !== 'created') cancellationConflict()
    return { kind: 'upstream', packetId: shipment.packetaPacketId }
  })
  if (preparation.kind === 'local') return preparation.version
  await gateway.packetCancel(preparation.packetId)
  return transaction((tx) => {
    const order = tx.select().from(orders).where(eq(orders.id, input.orderId)).get()
    if (!order || order.version !== request.version || !['paid', 'processing'].includes(order.status)) cancellationConflict()
    const shipment = tx.select().from(shipments).where(eq(shipments.orderId, order.id)).get()
    if (!shipment || shipment.packetaPacketId !== preparation.packetId || shipment.status !== 'created') cancellationConflict()
    const now = Date.now()
    appendOrderEvent(tx, {
      orderId: order.id,
      actor: input.actor,
      eventType: 'order_cancellation_requested',
      data: { reason: request.reason, shipmentId: shipment.id, version: order.version + 1 },
    })
    const updated = tx.update(shipments).set({
      status: 'cancelled',
      safeError: null,
      version: shipment.version + 1,
      updatedAt: now,
    }).where(and(eq(shipments.id, shipment.id), eq(shipments.version, shipment.version))).run()
    if (updated.changes !== 1) cancellationConflict()
    appendOrderEvent(tx, {
      orderId: order.id,
      actor: input.actor,
      eventType: 'shipment_cancelled',
      data: { shipmentId: shipment.id, status: 'cancelled' },
    })
    return transitionOrder(tx, {
      orderId: order.id,
      expectedVersion: order.version,
      nextStatus: 'cancelled',
      actor: input.actor,
      eventType: 'order_cancelled',
      data: { reason: request.reason, shipmentId: shipment.id, status: 'cancelled' },
    })
  })
}

export function queueShipmentSynchronization(executor: DbExecutor, shipmentId: string, dedupeKey: string): string {
  const shipment = executor.select().from(shipments).where(eq(shipments.id, shipmentId)).get()
  if (!shipment) throw new Error('shipment_not_found')
  return enqueueJob(executor, {
    type: 'sync_packet',
    dedupeKey,
    payload: { orderId: shipment.orderId, shipmentId: shipment.id },
  })
}
