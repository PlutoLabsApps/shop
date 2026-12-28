import { randomUUID } from 'node:crypto'
import { and, eq, gt, inArray, isNull, like } from 'drizzle-orm'
import { z } from 'zod'
import { reconcilePacketRequestSchema } from '../../../shared/schemas/api.ts'
import type { ReconcilePacketRequest } from '../../../shared/types/api.ts'
import { getDatabase, transaction, type DbExecutor } from '../../database/client.ts'
import { jobs, orders, shipments } from '../../database/schema.ts'
import { enqueueJob } from '../jobs.ts'
import { appendOrderEvent, transitionOrder, type AdminActor } from '../orders.ts'
import { buildPacketAttributes } from './attributes.ts'
import type { PacketaGateway, PacketResult } from './client.ts'

const creationPayloadSchema = z.object({
  orderId: z.string().uuid(),
  creationAttempt: z.number().int().positive().max(1_000_000),
}).strict()

const packetResultSchema = z.object({
  id: z.string().regex(/^\d{10}$/),
  barcode: z.string().regex(/^Z\d{10}$/),
  courierNumber: z.string().trim().min(1).max(128).optional(),
}).strict().refine((packet) => packet.barcode === `Z${packet.id}`)

type CreationPayload = z.output<typeof creationPayloadSchema>
type JobRow = typeof jobs.$inferSelect
type ShipmentRow = typeof shipments.$inferSelect

export class PacketCreationConflictError extends Error {
  readonly code: string = 'packet_creation_conflict'
  readonly statusCode = 409

  constructor(code = 'packet_creation_conflict') {
    super(code)
    this.name = 'PacketCreationConflictError'
    this.code = code
  }
}

function normalizedActor(actor: AdminActor): AdminActor {
  const parsed = z.string().trim().toLowerCase().email().max(254).safeParse(actor.actorId)
  if (!parsed.success || actor.actorType !== 'admin') throw new Error('invalid_admin_actor')
  return { actorType: 'admin', actorId: parsed.data }
}

function payload(row: JobRow): CreationPayload {
  const parsed = creationPayloadSchema.safeParse(JSON.parse(row.payloadJson))
  if (!parsed.success) throw new PacketCreationConflictError('invalid_creation_job')
  return parsed.data
}

function activeCreationJob(executor: DbExecutor, orderId: string): JobRow | undefined {
  return executor.select().from(jobs).where(and(
    eq(jobs.type, 'create_packet'),
    like(jobs.dedupeKey, `create_packet:${orderId}:%`),
    inArray(jobs.status, ['queued', 'running']),
  )).get()
}

function changed(result: { changes: number }): void {
  if (result.changes !== 1) throw new PacketCreationConflictError()
}

export function requestPacketCreation(
  executor: DbExecutor,
  input: { orderId: string, expectedVersion: number, actor: AdminActor },
): number {
  if (!z.string().uuid().safeParse(input.orderId).success || !Number.isSafeInteger(input.expectedVersion) || input.expectedVersion < 1) {
    throw new PacketCreationConflictError()
  }
  const actor = normalizedActor(input.actor)
  const order = executor.select().from(orders).where(eq(orders.id, input.orderId)).get()
  if (!order || order.version !== input.expectedVersion || !['paid', 'processing'].includes(order.status)) {
    throw new PacketCreationConflictError()
  }
  if (activeCreationJob(executor, order.id)) throw new PacketCreationConflictError('packet_creation_active')
  let shipment = executor.select().from(shipments).where(eq(shipments.orderId, order.id)).get()
  if (shipment?.packetaPacketId) throw new PacketCreationConflictError()
  if (order.status === 'processing' && (!shipment || shipment.status !== 'not_created')) throw new PacketCreationConflictError()
  if (order.status === 'paid' && shipment && shipment.status !== 'not_created') throw new PacketCreationConflictError()
  const now = Date.now()
  const shipmentId = shipment?.id ?? randomUUID()
  const creationAttempt = shipment?.creationAttempt ?? 1
  if (shipment) {
    changed(executor.update(shipments).set({
      status: 'pending',
      safeError: null,
      version: shipment.version + 1,
      updatedAt: now,
    }).where(and(
      eq(shipments.id, shipment.id),
      eq(shipments.version, shipment.version),
      eq(shipments.status, 'not_created'),
      isNull(shipments.packetaPacketId),
    )).run())
  } else {
    executor.insert(shipments).values({
      id: shipmentId,
      orderId: order.id,
      status: 'pending',
      creationAttempt,
      carrierId: order.homeCarrierId,
      version: 1,
      createdAt: now,
      updatedAt: now,
    }).run()
  }
  let nextVersion: number
  if (order.status === 'paid') {
    nextVersion = transitionOrder(executor, {
      orderId: order.id,
      expectedVersion: order.version,
      nextStatus: 'processing',
      actor,
      eventType: 'order_processing',
      data: { shipmentId, creationAttempt },
    })
  } else {
    nextVersion = order.version + 1
    changed(executor.update(orders).set({ version: nextVersion, updatedAt: now }).where(and(
      eq(orders.id, order.id),
      eq(orders.version, order.version),
      eq(orders.status, 'processing'),
    )).run())
  }
  const jobId = enqueueJob(executor, {
    type: 'create_packet',
    dedupeKey: `create_packet:${order.id}:${creationAttempt}`,
    payload: { orderId: order.id, creationAttempt },
  })
  appendOrderEvent(executor, {
    orderId: order.id,
    actor,
    eventType: 'packeta_creation_requested',
    data: { jobId, creationAttempt, version: nextVersion },
  })
  return nextVersion
}

function assertLease(row: JobRow, workerId: string, leaseToken: string, now: number): void {
  if (row.type !== 'create_packet' || row.status !== 'running' || row.lockedBy !== workerId || row.leaseToken !== leaseToken || (row.leaseExpiresAt ?? 0) <= now) {
    throw new PacketCreationConflictError('job_lease_lost')
  }
}

function creationContext(executor: DbExecutor, jobId: string): { job: JobRow, payload: CreationPayload, shipment: ShipmentRow, order: typeof orders.$inferSelect } {
  const job = executor.select().from(jobs).where(eq(jobs.id, jobId)).get()
  if (!job) throw new PacketCreationConflictError('job_lease_lost')
  const jobPayload = payload(job)
  const shipment = executor.select().from(shipments).where(eq(shipments.orderId, jobPayload.orderId)).get()
  if (!shipment || shipment.creationAttempt !== jobPayload.creationAttempt) throw new PacketCreationConflictError('stale_creation_attempt')
  const order = executor.select().from(orders).where(eq(orders.id, jobPayload.orderId)).get()
  if (!order) throw new PacketCreationConflictError('order_not_eligible')
  return { job, payload: jobPayload, shipment, order }
}

function markDispatch(executor: DbExecutor, jobId: string, workerId: string, leaseToken: string): void {
  const now = Date.now()
  const { job, payload: jobPayload, shipment, order } = creationContext(executor, jobId)
  assertLease(job, workerId, leaseToken, now)
  if (order.status !== 'processing' || job.dispatchState !== 'not_dispatched' || job.dispatchMarkedAt !== null || shipment.packetaPacketId || shipment.status !== 'pending') {
    throw new PacketCreationConflictError('invalid_dispatch_state')
  }
  changed(executor.update(jobs).set({
    dispatchState: 'possibly_dispatched',
    dispatchMarkedAt: now,
    updatedAt: now,
  }).where(and(
    eq(jobs.id, job.id),
    eq(jobs.status, 'running'),
    eq(jobs.lockedBy, workerId),
    eq(jobs.leaseToken, leaseToken),
    gt(jobs.leaseExpiresAt, now),
    eq(jobs.dispatchState, 'not_dispatched'),
  )).run())
  appendOrderEvent(executor, {
    orderId: jobPayload.orderId,
    actor: { actorType: 'system', actorId: null },
    eventType: 'packeta_dispatch_marked',
    data: { jobId: job.id, shipmentId: shipment.id, creationAttempt: jobPayload.creationAttempt },
  })
}

function bestEffortMarkReconciliationRequired(jobId: string, workerId: string, leaseToken: string): void {
  try {
    transaction((tx) => {
      const now = Date.now()
      const { job, payload: jobPayload, shipment } = creationContext(tx, jobId)
      if (job.status !== 'running' || job.lockedBy !== workerId || job.leaseToken !== leaseToken || (job.leaseExpiresAt ?? 0) <= now) return
      if (job.dispatchState !== 'possibly_dispatched' || shipment.packetaPacketId) return
      changed(tx.update(jobs).set({
        status: 'failed',
        resultCode: 'reconciliation_required',
        lockedAt: null,
        lockedBy: null,
        leaseToken: null,
        leaseExpiresAt: null,
        lastSafeError: 'reconciliation_required',
        updatedAt: now,
      }).where(and(
        eq(jobs.id, job.id),
        eq(jobs.status, 'running'),
        eq(jobs.lockedBy, workerId),
        eq(jobs.leaseToken, leaseToken),
        gt(jobs.leaseExpiresAt, now),
        eq(jobs.dispatchState, 'possibly_dispatched'),
      )).run())
      changed(tx.update(shipments).set({
        status: 'error',
        safeError: 'reconciliation_required',
        version: shipment.version + 1,
        updatedAt: now,
      }).where(and(eq(shipments.id, shipment.id), eq(shipments.version, shipment.version), isNull(shipments.packetaPacketId))).run())
      appendOrderEvent(tx, {
        orderId: jobPayload.orderId,
        actor: { actorType: 'system', actorId: null },
        eventType: 'packeta_reconciliation_required',
        data: { jobId: job.id, shipmentId: shipment.id, creationAttempt: jobPayload.creationAttempt },
      })
    })
  } catch {
    return
  }
}

function commitPacket(executor: DbExecutor, jobId: string, workerId: string, leaseToken: string, packet: PacketResult): void {
  const validated = packetResultSchema.parse(packet)
  const now = Date.now()
  const { job, payload: jobPayload, shipment, order } = creationContext(executor, jobId)
  assertLease(job, workerId, leaseToken, now)
  if (order.status !== 'processing' || job.dispatchState !== 'possibly_dispatched' || shipment.packetaPacketId) throw new PacketCreationConflictError('job_lease_lost')
  changed(executor.update(shipments).set({
    status: 'created',
    packetaPacketId: validated.id,
    barcode: validated.barcode,
    courierNumber: validated.courierNumber ?? shipment.courierNumber,
    safeError: null,
    version: shipment.version + 1,
    updatedAt: now,
  }).where(and(
    eq(shipments.id, shipment.id),
    eq(shipments.version, shipment.version),
    eq(shipments.creationAttempt, jobPayload.creationAttempt),
    isNull(shipments.packetaPacketId),
  )).run())
  changed(executor.update(jobs).set({
    status: 'done',
    resultCode: 'created',
    dispatchState: 'committed',
    lockedAt: null,
    lockedBy: null,
    leaseToken: null,
    leaseExpiresAt: null,
    lastSafeError: null,
    updatedAt: now,
  }).where(and(
    eq(jobs.id, job.id),
    eq(jobs.status, 'running'),
    eq(jobs.lockedBy, workerId),
    eq(jobs.leaseToken, leaseToken),
    gt(jobs.leaseExpiresAt, now),
    eq(jobs.dispatchState, 'possibly_dispatched'),
  )).run())
  appendOrderEvent(executor, {
    orderId: jobPayload.orderId,
    actor: { actorType: 'system', actorId: null },
    eventType: 'packeta_packet_created',
    data: {
      jobId: job.id,
      shipmentId: shipment.id,
      creationAttempt: jobPayload.creationAttempt,
      packetId: validated.id,
      barcode: validated.barcode,
    },
  })
}

export async function runCreatePacket(jobId: string, workerId: string, leaseToken: string, gateway: PacketaGateway): Promise<void> {
  const claimed = getDatabase().select().from(jobs).where(eq(jobs.id, jobId)).get()
  if (!claimed) throw new PacketCreationConflictError('job_lease_lost')
  const jobPayload = payload(claimed)
  const attributes = buildPacketAttributes(jobPayload.orderId)
  transaction((tx) => markDispatch(tx, jobId, workerId, leaseToken))
  let packet: PacketResult
  try {
    packet = await gateway.createPacket(attributes)
  } catch {
    bestEffortMarkReconciliationRequired(jobId, workerId, leaseToken)
    return
  }
  try {
    transaction((tx) => commitPacket(tx, jobId, workerId, leaseToken, packet))
  } catch {
    bestEffortMarkReconciliationRequired(jobId, workerId, leaseToken)
  }
}

export function reconcilePacket(
  executor: DbExecutor,
  input: ReconcilePacketRequest & { orderId: string, actor: AdminActor },
): number {
  const { orderId, actor: _actor, ...requestInput } = input
  const parsed = reconcilePacketRequestSchema.safeParse(requestInput)
  if (!parsed.success || !z.string().uuid().safeParse(orderId).success) throw new PacketCreationConflictError('invalid_reconciliation_request')
  const request = parsed.data
  if (request.outcome === 'found' && request.barcode !== `Z${request.packetaPacketId}`) {
    throw new PacketCreationConflictError('invalid_reconciliation_request')
  }
  const actor = normalizedActor(input.actor)
  try {
    const order = executor.select().from(orders).where(eq(orders.id, input.orderId)).get()
    if (!order || order.status !== 'processing' || order.version !== request.version) throw new PacketCreationConflictError()
    const shipment = executor.select().from(shipments).where(eq(shipments.orderId, order.id)).get()
    if (!shipment || shipment.status !== 'error' || shipment.safeError !== 'reconciliation_required' || shipment.packetaPacketId) {
      throw new PacketCreationConflictError()
    }
    if (activeCreationJob(executor, order.id)) throw new PacketCreationConflictError('packet_creation_active')
    const job = executor.select().from(jobs).where(eq(jobs.dedupeKey, `create_packet:${order.id}:${shipment.creationAttempt}`)).get()
    if (!job || job.status !== 'failed' || job.dispatchState !== 'possibly_dispatched' || job.lastSafeError !== 'reconciliation_required') {
      throw new PacketCreationConflictError('reconciliation_job_not_found')
    }
    const jobPayload = payload(job)
    if (jobPayload.orderId !== order.id || jobPayload.creationAttempt !== shipment.creationAttempt) throw new PacketCreationConflictError()
    const now = Date.now()
    const nextOrderVersion = order.version + 1
    changed(executor.update(orders).set({ version: nextOrderVersion, updatedAt: now }).where(and(
      eq(orders.id, order.id),
      eq(orders.version, order.version),
      eq(orders.status, 'processing'),
    )).run())
    if (request.outcome === 'found') {
      const duplicate = executor.select({ id: shipments.id }).from(shipments).where(eq(shipments.packetaPacketId, request.packetaPacketId)).get()
      if (duplicate) throw new PacketCreationConflictError('packet_identifier_conflict')
      changed(executor.update(jobs).set({
        status: 'done',
        resultCode: 'reconciled_externally',
        dispatchState: 'committed',
        lockedAt: null,
        lockedBy: null,
        leaseToken: null,
        leaseExpiresAt: null,
        lastSafeError: null,
        updatedAt: now,
      }).where(and(eq(jobs.id, job.id), eq(jobs.status, 'failed'), eq(jobs.dispatchState, 'possibly_dispatched'))).run())
      changed(executor.update(shipments).set({
        status: 'created',
        packetaPacketId: request.packetaPacketId,
        barcode: request.barcode,
        courierNumber: request.courierNumber ?? null,
        safeError: null,
        version: shipment.version + 1,
        updatedAt: now,
      }).where(and(eq(shipments.id, shipment.id), eq(shipments.version, shipment.version), isNull(shipments.packetaPacketId))).run())
      enqueueJob(executor, {
        type: 'sync_packet',
        dedupeKey: `sync_packet:${shipment.id}:reconciled:${job.id}`,
        payload: { orderId: order.id, shipmentId: shipment.id },
      })
      appendOrderEvent(executor, {
        orderId: order.id,
        actor,
        eventType: 'packeta_reconciliation_found',
        data: {
          jobId: job.id,
          shipmentId: shipment.id,
          creationAttempt: shipment.creationAttempt,
          packetaPacketId: request.packetaPacketId,
          barcode: request.barcode,
          ...(request.courierNumber ? { courierNumber: request.courierNumber } : {}),
          verificationNote: request.verificationNote,
          occurredAt: new Date(now).toISOString(),
          version: nextOrderVersion,
        },
      })
    } else {
      changed(executor.update(jobs).set({
        status: 'failed',
        resultCode: 'reconciled_not_found',
        lockedAt: null,
        lockedBy: null,
        leaseToken: null,
        leaseExpiresAt: null,
        lastSafeError: null,
        updatedAt: now,
      }).where(and(eq(jobs.id, job.id), eq(jobs.status, 'failed'), eq(jobs.dispatchState, 'possibly_dispatched'))).run())
      changed(executor.update(shipments).set({
        status: 'not_created',
        creationAttempt: shipment.creationAttempt + 1,
        safeError: null,
        version: shipment.version + 1,
        updatedAt: now,
      }).where(and(eq(shipments.id, shipment.id), eq(shipments.version, shipment.version), isNull(shipments.packetaPacketId))).run())
      appendOrderEvent(executor, {
        orderId: order.id,
        actor,
        eventType: 'packeta_reconciliation_not_found',
        data: {
          jobId: job.id,
          shipmentId: shipment.id,
          creationAttempt: shipment.creationAttempt + 1,
          verificationNote: request.verificationNote,
          occurredAt: new Date(now).toISOString(),
          version: nextOrderVersion,
        },
      })
    }
    return nextOrderVersion
  } catch (error) {
    if (error instanceof PacketCreationConflictError) throw error
    if (error instanceof Error && error.message.includes('UNIQUE constraint failed: shipments.packeta_packet_id')) {
      throw new PacketCreationConflictError('packet_identifier_conflict')
    }
    throw error
  }
}
