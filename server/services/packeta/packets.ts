import { randomUUID } from 'node:crypto'
import { and, eq, inArray, isNotNull } from 'drizzle-orm'
import { z } from 'zod'
import { cancelOrderRequestSchema } from '../../../shared/schemas/api.ts'
import type { EmailType, ShipmentStatus } from '../../../shared/types/api.ts'
import { getDatabase, transaction, type DbExecutor } from '../../database/client.ts'
import { orders, shipmentEvents, shipments } from '../../database/schema.ts'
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

export async function cancelOrder(
  input: { orderId: string, version: number, reason: string, actor: AdminActor },
  gateway: PacketaGateway = createPacketaGateway(),
): Promise<number> {
  const request = cancelOrderRequestSchema.parse({ version: input.version, reason: input.reason })
  const initial = getDatabase().select().from(orders).where(eq(orders.id, input.orderId)).get()
  if (!initial || !['paid', 'processing'].includes(initial.status)) throw new PacketaApiError('order_cancellation_conflict')
  const shipment = getDatabase().select().from(shipments).where(eq(shipments.orderId, input.orderId)).get()
  transaction((tx) => {
    const order = tx.select().from(orders).where(eq(orders.id, input.orderId)).get()
    if (!order || order.version !== request.version) throw new PacketaApiError('order_cancellation_conflict')
    appendOrderEvent(tx, {
      orderId: order.id,
      actor: input.actor,
      eventType: 'order_cancellation_requested',
      data: { reason: request.reason, ...(shipment ? { shipmentId: shipment.id } : {}) },
    })
  })
  if (shipment?.packetaPacketId) {
    if (shipment.status !== 'created') throw new PacketaApiError('order_cancellation_conflict')
    await gateway.packetCancel(shipment.packetaPacketId)
  }
  return transaction((tx) => {
    const order = tx.select().from(orders).where(eq(orders.id, input.orderId)).get()
    if (!order || order.version !== request.version || !['paid', 'processing'].includes(order.status)) {
      throw new PacketaApiError('order_cancellation_conflict')
    }
    if (shipment?.packetaPacketId) {
      const current = tx.select().from(shipments).where(eq(shipments.id, shipment.id)).get()
      if (!current || current.status !== 'created') throw new PacketaApiError('order_cancellation_conflict')
      tx.update(shipments).set({ status: 'cancelled', safeError: null, version: current.version + 1, updatedAt: Date.now() })
        .where(and(eq(shipments.id, current.id), eq(shipments.version, current.version))).run()
      appendOrderEvent(tx, {
        orderId: order.id,
        actor: input.actor,
        eventType: 'shipment_cancelled',
        data: { shipmentId: current.id, status: 'cancelled' },
      })
    }
    return transitionOrder(tx, {
      orderId: order.id,
      expectedVersion: order.version,
      nextStatus: 'cancelled',
      actor: input.actor,
      eventType: 'order_cancelled',
      data: { reason: request.reason, ...(shipment ? { shipmentId: shipment.id, status: 'cancelled' as const } : {}) },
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
