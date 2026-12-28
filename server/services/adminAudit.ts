import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import type { ActorType } from '../../shared/types/api'
import { emailSchema, emailTypeSchema } from '../../shared/schemas/api'
import type { DbExecutor } from '../database/client'
import { orderEvents } from '../database/schema'
import type { AdminActor } from './orders'

const idSchema = z.string().uuid()
const versionSchema = z.number().int().positive().max(1_000_000)
const isoDateSchema = z.string().datetime({ offset: false }).regex(/Z$/)
const textSchema = (maximum: number) => z.string().trim().min(1).max(maximum)
const shipmentStatusSchema = z.enum([
  'not_created',
  'pending',
  'created',
  'submitted',
  'ready_for_pickup',
  'out_for_delivery',
  'delivered',
  'returning',
  'returned',
  'cancelled',
  'error',
])

const adminEventSchemas = {
  order_access_revoked: z.object({
    tokenVersion: versionSchema,
    version: versionSchema,
  }).strict(),
  order_note_added: z.object({
    noteId: idSchema,
    version: versionSchema,
  }).strict(),
  order_email_resent: z.object({
    emailId: idSchema,
    emailType: emailTypeSchema,
    jobId: idSchema,
    version: versionSchema,
  }).strict(),
  order_shipped: z.object({
    shipmentId: idSchema,
    shippedAt: isoDateSchema,
    emailId: idSchema,
    version: versionSchema,
  }).strict(),
  packeta_sync_requested: z.object({
    jobId: idSchema,
    shipmentId: idSchema,
    status: shipmentStatusSchema,
    version: versionSchema,
  }).strict(),
} satisfies Record<string, z.ZodTypeAny>

export type AdminAuditEventType = keyof typeof adminEventSchemas

export function appendAdminAudit(
  executor: DbExecutor,
  input: {
    eventId?: string
    orderId: string
    actor: AdminActor
    eventType: AdminAuditEventType
    data: Record<string, unknown>
  },
): string {
  if (!idSchema.safeParse(input.orderId).success || input.actor.actorType !== 'admin' || !emailSchema.safeParse(input.actor.actorId).success) {
    throw new Error('invalid_admin_audit_actor')
  }
  const schema = adminEventSchemas[input.eventType]
  const parsed = schema.safeParse(input.data)
  if (!parsed.success) throw new Error('invalid_admin_audit_data')
  const id = input.eventId ?? randomUUID()
  if (!idSchema.safeParse(id).success) throw new Error('invalid_admin_audit_id')
  executor.insert(orderEvents).values({
    id,
    orderId: input.orderId,
    actorType: 'admin',
    actorId: input.actor.actorId,
    eventType: input.eventType,
    dataJson: JSON.stringify(parsed.data),
    createdAt: Date.now(),
  }).run()
  return id
}

const commonFields = ['version', 'expectedVersion', 'jobId'] as const
const eventFields: Record<string, ReadonlySet<string>> = {
  order_created: new Set([...commonFields]),
  payment_received: new Set([...commonFields, 'paidAt', 'paymentReference', 'invoiceId', 'emailId']),
  payment_marked_paid: new Set([...commonFields, 'paidAt', 'paymentReference', 'invoiceId', 'emailId']),
  order_processing: new Set([...commonFields, 'shipmentId', 'creationAttempt']),
  order_shipped: new Set([...commonFields, 'shipmentId', 'creationAttempt', 'occurredAt', 'externalCode', 'status', 'shippedAt', 'emailId']),
  order_delivered: new Set([...commonFields, 'shipmentId', 'creationAttempt', 'occurredAt', 'externalCode', 'status']),
  order_returned: new Set([...commonFields, 'shipmentId', 'creationAttempt', 'occurredAt', 'externalCode', 'status']),
  order_cancellation_requested: new Set([...commonFields, 'reason', 'shipmentId', 'creationAttempt', 'occurredAt', 'externalCode', 'status']),
  order_cancelled: new Set([...commonFields, 'reason', 'shipmentId', 'creationAttempt', 'occurredAt', 'externalCode', 'status', 'paymentReference']),
  order_refunded: new Set([...commonFields, 'reason', 'refundedAt', 'paymentReference', 'shipmentId', 'status']),
  order_access_revoked: new Set([...commonFields, 'tokenVersion']),
  order_recovery_requested: new Set([...commonFields, 'emailId', 'tokenVersion']),
  order_note_created: new Set([...commonFields, 'noteId']),
  order_note_added: new Set([...commonFields, 'noteId']),
  order_email_resent: new Set([...commonFields, 'emailId', 'emailType']),
  email_resent: new Set([...commonFields, 'emailId', 'emailType']),
  invoice_issued: new Set([...commonFields, 'invoiceId', 'emailId']),
  invoice_ready: new Set([...commonFields, 'invoiceId', 'emailId']),
  invoice_failed: new Set([...commonFields, 'invoiceId', 'safeError']),
  packeta_creation_requested: new Set([...commonFields, 'creationAttempt']),
  packeta_dispatch_marked: new Set([...commonFields, 'shipmentId', 'creationAttempt']),
  packeta_packet_created: new Set([...commonFields, 'shipmentId', 'creationAttempt', 'packetId', 'barcode']),
  packeta_reconciliation_required: new Set([...commonFields, 'shipmentId', 'creationAttempt']),
  packeta_reconciliation_found: new Set([...commonFields, 'shipmentId', 'creationAttempt', 'packetaPacketId', 'barcode', 'courierNumber', 'verificationNote', 'occurredAt']),
  packeta_reconciliation_not_found: new Set([...commonFields, 'shipmentId', 'creationAttempt', 'verificationNote', 'occurredAt']),
  packeta_status_changed: new Set([...commonFields, 'shipmentId', 'creationAttempt', 'occurredAt', 'externalCode', 'status']),
  packeta_sync_requested: new Set([...commonFields, 'shipmentId', 'status']),
  shipment_created: new Set([...commonFields, 'shipmentId', 'creationAttempt', 'occurredAt', 'externalCode', 'status']),
  shipment_submitted: new Set([...commonFields, 'shipmentId', 'creationAttempt', 'occurredAt', 'externalCode', 'status']),
  shipment_ready_for_pickup: new Set([...commonFields, 'shipmentId', 'creationAttempt', 'occurredAt', 'externalCode', 'status']),
  shipment_out_for_delivery: new Set([...commonFields, 'shipmentId', 'creationAttempt', 'occurredAt', 'externalCode', 'status']),
  shipment_delivered: new Set([...commonFields, 'shipmentId', 'creationAttempt', 'occurredAt', 'externalCode', 'status']),
  shipment_returning: new Set([...commonFields, 'shipmentId', 'creationAttempt', 'occurredAt', 'externalCode', 'status']),
  shipment_returned: new Set([...commonFields, 'shipmentId', 'creationAttempt', 'occurredAt', 'externalCode', 'status']),
  shipment_cancelled: new Set([...commonFields, 'shipmentId', 'creationAttempt', 'occurredAt', 'externalCode', 'status']),
}

export function safeAuditData(eventType: string, dataJson: string): Record<string, unknown> {
  const allowed = eventFields[eventType]
  if (!allowed) return {}
  try {
    const parsed = JSON.parse(dataJson) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const result: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(parsed)) {
      if (!allowed.has(key)) continue
      if (typeof value === 'string') result[key] = value.slice(0, 5000)
      else if (typeof value === 'number' && Number.isSafeInteger(value)) result[key] = value
      else if (typeof value === 'boolean') result[key] = value
    }
    return result
  } catch {
    return {}
  }
}

export function adminActorType(value: string): ActorType {
  return ['customer', 'admin', 'system', 'packeta'].includes(value) ? value as ActorType : 'system'
}
