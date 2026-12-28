import { randomUUID } from 'node:crypto'
import { and, asc, desc, eq, inArray, or, sql, type SQL } from 'drizzle-orm'
import { z } from 'zod'
import {
  addressSchema,
  cancelOrderRequestSchema,
  createOrderNoteRequestSchema,
  customerSchema,
  emailTypeSchema,
  markPaidRequestSchema,
  markShippedRequestSchema,
  orderStatusSchema,
  reconcilePacketRequestSchema,
  refundOrderRequestSchema,
  uuidSchema,
  versionedOrderRequestSchema,
} from '../../shared/schemas/api'
import type {
  AdminEmailPreview,
  AdminOrderDetail,
  AdminOrderListItem,
  AdminOrderListResponse,
  EmailType,
  ReconcilePacketRequest,
} from '../../shared/types/api'
import { getDatabase, transaction, type DbExecutor } from '../database/client'
import {
  emailAttempts,
  emails,
  invoices,
  jobs,
  orderEvents,
  orderItems,
  orderNotes,
  orders,
  shipments,
} from '../database/schema'
import { ConfigurationError } from '../utils/config'
import { signedCursor } from '../utils/http'
import { decodeSignedValue } from '../utils/security'
import type { AdminContext } from './adminAuth'
import { adminActorType, appendAdminAudit, safeAuditData } from './adminAudit'
import { getEmailPreview } from './email'
import { enqueueJob, queueEmail } from './jobs'
import { revokeOrderAccess } from './orderAccess'
import { getCustomerOrder, OrderTransitionConflictError, transitionOrder, type AdminActor } from './orders'
import { reconcilePacket, requestPacketCreation } from './packeta/createPacketJob'
import { cancelOrder } from './packeta/packets'

const adminOrdersQuerySchema = z.object({
  status: z.enum([...orderStatusSchema.options, 'exceptions']).optional(),
  cursor: z.string().trim().min(1).max(2048).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(50),
}).strict()

const resendSchema = z.object({
  version: z.number().int().positive().max(1_000_000),
  type: emailTypeSchema,
}).strict()

const cursorSchema = z.object({
  createdAt: z.number().int().nonnegative(),
  id: uuidSchema,
  status: z.enum([...orderStatusSchema.options, 'exceptions']).nullable(),
}).strict()

export class AdminOrderError extends Error {
  constructor(readonly code: string, readonly statusCode = 409) {
    super(code)
    this.name = 'AdminOrderError'
  }
}

function actor(admin: AdminContext): AdminActor {
  return { actorType: 'admin', actorId: admin.email }
}

function signingSecrets(): string[] {
  const current = process.env.SESSION_SECRET
  if (!current || Buffer.byteLength(current, 'utf8') < 32) throw new ConfigurationError('SESSION_SECRET')
  const previous = process.env.SESSION_PREVIOUS_SECRET
  return previous && Buffer.byteLength(previous, 'utf8') >= 32 ? [current, previous] : [current]
}

function readCursor(value: string | undefined, status: string | null): { createdAt: number, id: string } | null {
  if (!value) return null
  const parsed = cursorSchema.safeParse(decodeSignedValue<unknown>(value, signingSecrets()))
  if (!parsed.success || parsed.data.status !== status) throw new AdminOrderError('invalid_cursor', 400)
  return { createdAt: parsed.data.createdAt, id: parsed.data.id }
}

export async function getAdminOrders(input: unknown): Promise<AdminOrderListResponse> {
  const parsed = adminOrdersQuerySchema.safeParse(input)
  if (!parsed.success) throw new AdminOrderError('validation_failed', 422)
  const query = parsed.data
  const status = query.status ?? null
  const cursor = readCursor(query.cursor, status)
  const conditions: SQL[] = []
  if (query.status === 'exceptions') {
    conditions.push(sql`(
      ${shipments.status} = 'error' OR ${shipments.safeError} IS NOT NULL OR
      EXISTS (SELECT 1 FROM ${emails} WHERE ${emails.orderId} = ${orders.id} AND ${emails.status} = 'failed') OR
      EXISTS (SELECT 1 FROM ${invoices} WHERE ${invoices.orderId} = ${orders.id} AND ${invoices.artifactStatus} = 'failed')
    )`)
  } else if (query.status) {
    conditions.push(eq(orders.status, query.status))
  }
  if (cursor) {
    conditions.push(sql`(${orders.createdAt} < ${cursor.createdAt} OR (${orders.createdAt} = ${cursor.createdAt} AND ${orders.id} < ${cursor.id}))`)
  }
  const database = getDatabase()
  const rows = database.select({ order: orders, shipmentStatus: shipments.status }).from(orders)
    .leftJoin(shipments, eq(shipments.orderId, orders.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(orders.createdAt), desc(orders.id))
    .limit(query.limit + 1)
    .all()
  const page = rows.slice(0, query.limit)
  const ids = page.map((row) => row.order.id)
  const emailRows = ids.length ? database.select({ orderId: emails.orderId, status: emails.status }).from(emails)
    .where(inArray(emails.orderId, ids)).all() : []
  const items = page.map(({ order, shipmentStatus }): AdminOrderListItem => {
    const health = emailRows.filter((email) => email.orderId === order.id)
    const emailHealth: AdminOrderListItem['emailHealth'] = !health.length
      ? 'none'
      : health.some((email) => email.status === 'failed')
        ? 'failed'
        : health.some((email) => email.status === 'queued' || email.status === 'sending')
          ? 'queued'
          : 'sent'
    return {
      id: order.id,
      orderNumber: order.orderNumber,
      createdAt: new Date(order.createdAt).toISOString(),
      status: order.status as AdminOrderListItem['status'],
      paymentStatus: order.paymentStatus as AdminOrderListItem['paymentStatus'],
      customerName: `${order.firstName} ${order.lastName}`,
      customerEmail: order.customerEmail,
      total: { amountMinor: order.totalMinor, currency: 'CZK' },
      deliveryMethod: order.deliveryMethod as AdminOrderListItem['deliveryMethod'],
      shipmentStatus: shipmentStatus ?? 'not_created',
      emailHealth,
      version: order.version,
    }
  })
  const last = page.at(-1)
  return {
    items,
    nextCursor: rows.length > query.limit && last
      ? signedCursor({ createdAt: last.order.createdAt, id: last.order.id, status })
      : null,
  }
}

function getOrder(executor: DbExecutor, id: string, expectedVersion?: number): typeof orders.$inferSelect {
  if (!uuidSchema.safeParse(id).success) throw new AdminOrderError('order_not_found', 404)
  const order = executor.select().from(orders).where(eq(orders.id, id)).get()
  if (!order) throw new AdminOrderError('order_not_found', 404)
  if (expectedVersion !== undefined && order.version !== expectedVersion) throw new AdminOrderError('order_version_conflict')
  return order
}

function incrementVersion(executor: DbExecutor, order: typeof orders.$inferSelect): number {
  const nextVersion = order.version + 1
  const updated = executor.update(orders).set({ version: nextVersion, updatedAt: Date.now() }).where(and(
    eq(orders.id, order.id),
    eq(orders.version, order.version),
  )).run()
  if (updated.changes !== 1) throw new AdminOrderError('order_version_conflict')
  return nextVersion
}

function homeCarrier(order: typeof orders.$inferSelect): AdminOrderDetail['delivery']['homeCarrier'] {
  if (!order.homeCarrierSnapshotJson) return null
  const schema = z.object({
    version: z.literal(1),
    carrier: z.object({ id: z.string(), name: z.string() }).passthrough(),
  }).passthrough()
  const parsed = schema.safeParse(JSON.parse(order.homeCarrierSnapshotJson))
  return parsed.success ? { id: parsed.data.carrier.id, name: parsed.data.carrier.name } : null
}

export async function getAdminOrder(id: string): Promise<AdminOrderDetail> {
  const database = getDatabase()
  const order = getOrder(database, id)
  const base = await getCustomerOrder(id)
  const shipment = database.select().from(shipments).where(eq(shipments.orderId, id)).get()
  const noteRows = database.select().from(orderNotes).where(eq(orderNotes.orderId, id))
    .orderBy(asc(orderNotes.createdAt), asc(orderNotes.id)).all()
  const emailRows = database.select().from(emails).where(eq(emails.orderId, id))
    .orderBy(asc(emails.createdAt), asc(emails.id)).all()
  const auditRows = database.select().from(orderEvents).where(eq(orderEvents.orderId, id))
    .orderBy(asc(orderEvents.createdAt), asc(orderEvents.id)).all()
  const billingSnapshot = JSON.parse(order.billingAddressJson) as { version: 1, address: unknown }
  const customer = customerSchema.parse({
    email: order.customerEmail,
    phone: order.customerPhone,
    firstName: order.firstName,
    lastName: order.lastName,
    companyName: order.companyName ?? undefined,
    companyId: order.companyId ?? undefined,
    vatId: order.vatId ?? undefined,
  })
  return {
    ...base,
    id: order.id,
    version: order.version,
    customer,
    billingAddress: addressSchema.parse(billingSnapshot.address),
    delivery: { ...base.delivery, countryCode: order.deliveryCountry as AdminOrderDetail['delivery']['countryCode'], homeCarrier: homeCarrier(order) },
    paymentProvider: 'placeholder',
    paymentReference: order.paymentReference,
    paidAt: order.paidAt === null ? null : new Date(order.paidAt).toISOString(),
    refundedAt: order.refundedAt === null ? null : new Date(order.refundedAt).toISOString(),
    legalConsent: {
      termsVersion: order.termsVersion,
      privacyVersion: order.privacyVersion,
      acceptedAt: new Date(order.termsAcceptedAt).toISOString(),
    },
    invoice: base.invoice ? {
      ...base.invoice,
      htmlUrl: `/admin/orders/${order.id}/invoice`,
      pdfUrl: base.invoice.artifactStatus === 'ready' ? `/api/admin/orders/${order.id}/invoice.pdf` : null,
    } : null,
    shipment: {
      status: (shipment?.status ?? 'not_created') as AdminOrderDetail['shipment']['status'],
      creationAttempt: shipment?.creationAttempt ?? 0,
      packetaPacketId: shipment?.packetaPacketId ?? null,
      barcode: shipment?.barcode ?? null,
      courierNumber: shipment?.courierNumber ?? null,
      storedUntil: shipment?.storedUntil == null ? null : new Date(shipment.storedUntil).toISOString(),
      lastSyncedAt: shipment?.lastSyncedAt == null ? null : new Date(shipment.lastSyncedAt).toISOString(),
      safeError: shipment?.safeError?.slice(0, 500) ?? null,
      labelUrl: shipment?.packetaPacketId ? `/api/admin/orders/${order.id}/label.pdf` : null,
    },
    notes: noteRows.map((note) => ({
      id: note.id,
      adminEmail: note.adminEmail,
      body: note.body,
      createdAt: new Date(note.createdAt).toISOString(),
    })),
    emails: emailRows.map((email) => ({
      id: email.id,
      type: email.type as EmailType,
      status: email.status as AdminOrderDetail['emails'][number]['status'],
      toEmail: email.toEmail,
      subject: email.subject,
      attemptCount: email.attemptCount,
      sentAt: email.sentAt === null ? null : new Date(email.sentAt).toISOString(),
      safeError: email.safeError?.slice(0, 500) ?? null,
    })),
    audit: auditRows.map((event) => ({
      id: event.id,
      actorType: adminActorType(event.actorType),
      actorId: event.actorId,
      eventType: event.eventType,
      data: safeAuditData(event.eventType, event.dataJson),
      createdAt: new Date(event.createdAt).toISOString(),
    })),
  }
}

export async function markOrderPaid(id: string, input: unknown, admin: AdminContext): Promise<AdminOrderDetail> {
  const request = markPaidRequestSchema.parse(input)
  transaction((tx) => {
    const order = getOrder(tx, id, request.version)
    if (order.status !== 'awaiting_payment' || order.paymentStatus !== 'pending' || order.paymentProvider !== 'placeholder') {
      throw new AdminOrderError('order_transition_conflict')
    }
    const paidAt = request.paidAt ?? new Date().toISOString()
    const jobId = enqueueJob(tx, { type: 'invoice', dedupeKey: `invoice:${order.id}`, payload: { orderId: order.id } })
    transitionOrder(tx, {
      orderId: order.id,
      expectedVersion: order.version,
      nextStatus: 'paid',
      paymentStatus: 'paid',
      paidAt,
      paymentReference: request.paymentReference ?? order.paymentReference,
      actor: actor(admin),
      eventType: 'payment_marked_paid',
      data: {
        jobId,
        paidAt,
        ...(request.paymentReference ? { paymentReference: request.paymentReference } : {}),
      },
    })
  })
  return getAdminOrder(id)
}

export async function createAdminPacket(id: string, input: unknown, admin: AdminContext): Promise<AdminOrderDetail> {
  const request = versionedOrderRequestSchema.parse(input)
  transaction((tx) => requestPacketCreation(tx, { orderId: id, expectedVersion: request.version, actor: actor(admin) }))
  return getAdminOrder(id)
}

export async function reconcileAdminPacket(
  id: string,
  input: unknown,
  admin: AdminContext,
): Promise<AdminOrderDetail> {
  const request = reconcilePacketRequestSchema.parse(input) as ReconcilePacketRequest
  transaction((tx) => reconcilePacket(tx, { ...request, orderId: id, actor: actor(admin) }))
  return getAdminOrder(id)
}

export async function synchronizeAdminPacket(id: string, input: unknown, admin: AdminContext): Promise<AdminOrderDetail> {
  const request = versionedOrderRequestSchema.parse(input)
  transaction((tx) => {
    const order = getOrder(tx, id, request.version)
    if (!['processing', 'shipped'].includes(order.status)) throw new AdminOrderError('packet_sync_conflict')
    const shipment = tx.select().from(shipments).where(eq(shipments.orderId, order.id)).get()
    if (!shipment?.packetaPacketId || !['created', 'submitted', 'ready_for_pickup', 'out_for_delivery', 'returning'].includes(shipment.status)) {
      throw new AdminOrderError('packet_sync_conflict')
    }
    const version = incrementVersion(tx, order)
    const eventId = randomUUID()
    const jobId = enqueueJob(tx, {
      type: 'sync_packet',
      dedupeKey: `sync_packet:${shipment.id}:admin:${eventId}`,
      payload: { orderId: order.id, shipmentId: shipment.id },
    })
    appendAdminAudit(tx, {
      eventId,
      orderId: order.id,
      actor: actor(admin),
      eventType: 'packeta_sync_requested',
      data: { jobId, shipmentId: shipment.id, status: shipment.status, version },
    })
  })
  return getAdminOrder(id)
}

export async function markAdminOrderShipped(id: string, input: unknown, admin: AdminContext): Promise<AdminOrderDetail> {
  const request = markShippedRequestSchema.parse(input)
  transaction((tx) => {
    const order = getOrder(tx, id, request.version)
    if (order.status !== 'processing') throw new AdminOrderError('order_transition_conflict')
    const shipment = tx.select().from(shipments).where(eq(shipments.orderId, order.id)).get()
    if (!shipment?.packetaPacketId || !['created', 'submitted'].includes(shipment.status)) {
      throw new AdminOrderError('order_transition_conflict')
    }
    const now = Date.now()
    const shippedAt = request.shippedAt ?? new Date(now).toISOString()
    const version = incrementVersion(tx, order)
    const statusUpdate = tx.update(orders).set({ status: 'shipped', updatedAt: now }).where(and(
      eq(orders.id, order.id), eq(orders.version, version),
    )).run()
    const shipmentUpdate = tx.update(shipments).set({
      status: 'submitted',
      version: shipment.version + 1,
      updatedAt: now,
    }).where(and(eq(shipments.id, shipment.id), eq(shipments.version, shipment.version))).run()
    if (statusUpdate.changes !== 1 || shipmentUpdate.changes !== 1) throw new AdminOrderError('order_version_conflict')
    const eventId = randomUUID()
    const email = queueEmail(tx, {
      orderId: order.id,
      type: 'shipment_shipped',
      dedupeKey: `email:${order.id}:shipment_shipped:${eventId}`,
    })
    appendAdminAudit(tx, {
      eventId,
      orderId: order.id,
      actor: actor(admin),
      eventType: 'order_shipped',
      data: { shipmentId: shipment.id, shippedAt, emailId: email.emailId, version },
    })
  })
  return getAdminOrder(id)
}

export async function cancelAdminOrder(id: string, input: unknown, admin: AdminContext): Promise<AdminOrderDetail> {
  const request = cancelOrderRequestSchema.parse(input)
  const order = getOrder(getDatabase(), id, request.version)
  if (order.status === 'awaiting_payment') {
    transaction((tx) => {
      const current = getOrder(tx, id, request.version)
      if (current.status !== 'awaiting_payment') throw new AdminOrderError('order_transition_conflict')
      const shipment = tx.select().from(shipments).where(eq(shipments.orderId, current.id)).get()
      if (shipment?.packetaPacketId || shipment?.status === 'pending' || shipment?.safeError === 'reconciliation_required') {
        throw new AdminOrderError('order_cancellation_conflict')
      }
      transitionOrder(tx, {
        orderId: current.id,
        expectedVersion: current.version,
        nextStatus: 'cancelled',
        actor: actor(admin),
        eventType: 'order_cancelled',
        data: { reason: request.reason },
      })
      const event = tx.select({ id: orderEvents.id }).from(orderEvents).where(and(
        eq(orderEvents.orderId, current.id),
        eq(orderEvents.eventType, 'order_cancelled'),
        eq(orderEvents.actorId, admin.email),
      )).orderBy(desc(orderEvents.createdAt), desc(orderEvents.id)).limit(1).get()
      if (!event) throw new AdminOrderError('order_transition_conflict')
      queueEmail(tx, {
        orderId: current.id,
        type: 'order_cancelled',
        dedupeKey: `email:${current.id}:order_cancelled:${event.id}`,
      })
    })
  } else {
    try {
      await cancelOrder({ orderId: id, version: request.version, reason: request.reason, actor: actor(admin) })
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'order_cancellation_conflict') {
        throw new AdminOrderError('order_cancellation_conflict')
      }
      throw error
    }
  }
  return getAdminOrder(id)
}

export async function refundAdminOrder(id: string, input: unknown, admin: AdminContext): Promise<AdminOrderDetail> {
  const request = refundOrderRequestSchema.parse(input)
  transaction((tx) => {
    const order = getOrder(tx, id, request.version)
    if (!['paid', 'processing', 'delivered', 'returned'].includes(order.status) || order.paymentStatus !== 'paid') {
      throw new AdminOrderError('order_transition_conflict')
    }
    const refundedAt = request.refundedAt ?? new Date().toISOString()
    transitionOrder(tx, {
      orderId: order.id,
      expectedVersion: order.version,
      nextStatus: 'refunded',
      paymentStatus: 'refunded',
      refundedAt,
      paymentReference: request.paymentReference ?? order.paymentReference,
      actor: actor(admin),
      eventType: 'order_refunded',
      data: {
        reason: request.reason,
        refundedAt,
        ...(request.paymentReference ? { paymentReference: request.paymentReference } : {}),
      },
    })
  })
  return getAdminOrder(id)
}

export async function revokeAdminOrderAccess(id: string, input: unknown, admin: AdminContext): Promise<AdminOrderDetail> {
  const request = versionedOrderRequestSchema.parse(input)
  transaction((tx) => {
    const order = getOrder(tx, id, request.version)
    revokeOrderAccess(tx, order.id)
    const version = incrementVersion(tx, order)
    const current = tx.select({ tokenVersion: orders.accessTokenVersion }).from(orders).where(eq(orders.id, order.id)).get()
    if (!current) throw new AdminOrderError('order_not_found', 404)
    appendAdminAudit(tx, {
      orderId: order.id,
      actor: actor(admin),
      eventType: 'order_access_revoked',
      data: { tokenVersion: current.tokenVersion, version },
    })
  })
  return getAdminOrder(id)
}

export async function addAdminOrderNote(id: string, input: unknown, admin: AdminContext): Promise<AdminOrderDetail> {
  const request = createOrderNoteRequestSchema.parse(input)
  transaction((tx) => {
    const order = getOrder(tx, id, request.version)
    const version = incrementVersion(tx, order)
    const noteId = randomUUID()
    tx.insert(orderNotes).values({
      id: noteId,
      orderId: order.id,
      adminEmail: admin.email,
      body: request.body,
      createdAt: Date.now(),
    }).run()
    appendAdminAudit(tx, {
      orderId: order.id,
      actor: actor(admin),
      eventType: 'order_note_added',
      data: { noteId, version },
    })
  })
  return getAdminOrder(id)
}

function assertEmailState(
  executor: DbExecutor,
  order: typeof orders.$inferSelect,
  type: EmailType,
): void {
  const shipment = executor.select().from(shipments).where(eq(shipments.orderId, order.id)).get()
  const invoice = executor.select({ artifactStatus: invoices.artifactStatus }).from(invoices).where(eq(invoices.orderId, order.id)).get()
  const shippedStates = ['submitted', 'ready_for_pickup', 'out_for_delivery', 'delivered', 'returning', 'returned']
  const legal = type === 'order_confirmation' || type === 'tracking_link'
    ? true
    : type === 'payment_received'
      ? ['paid', 'refunded'].includes(order.paymentStatus) && invoice?.artifactStatus === 'ready'
      : type === 'shipment_shipped'
        ? Boolean(shipment && shippedStates.includes(shipment.status))
        : type === 'shipment_ready_for_pickup'
          ? Boolean(shipment && ['ready_for_pickup', 'out_for_delivery', 'delivered'].includes(shipment.status))
          : type === 'shipment_delivered'
            ? order.status === 'delivered' || shipment?.status === 'delivered'
            : type === 'order_cancelled'
              ? order.status === 'cancelled'
              : order.status === 'refunded' && order.paymentStatus === 'refunded'
  if (!legal) throw new AdminOrderError('email_resend_conflict')
}

export async function resendAdminOrderEmail(id: string, input: unknown, admin: AdminContext): Promise<AdminOrderDetail> {
  const request = resendSchema.parse(input)
  transaction((tx) => {
    const order = getOrder(tx, id, request.version)
    assertEmailState(tx, order, request.type)
    const version = incrementVersion(tx, order)
    const eventId = randomUUID()
    const email = queueEmail(tx, {
      orderId: order.id,
      type: request.type,
      dedupeKey: `email:${order.id}:${request.type}:manual:${eventId}`,
      manualResend: true,
    })
    appendAdminAudit(tx, {
      eventId,
      orderId: order.id,
      actor: actor(admin),
      eventType: 'order_email_resent',
      data: { emailId: email.emailId, emailType: request.type, jobId: email.jobId, version },
    })
  })
  return getAdminOrder(id)
}

function escapeAttribute(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]!)
}

export function sanitizeEmailHtml(html: string): string {
  const withoutDangerousContent = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(?:script|style|iframe|object|embed|svg|math|form|link|meta|base)\b[^>]*>[\s\S]*?<\/(?:script|style|iframe|object|embed|svg|math|form|link|meta|base)\s*>/gi, '')
    .replace(/<(?:script|style|iframe|object|embed|svg|math|form|link|meta|base|input|button|textarea|select)\b[^>]*\/?>/gi, '')
  const allowed = new Set(['a', 'b', 'blockquote', 'br', 'code', 'div', 'em', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'li', 'ol', 'p', 'pre', 'span', 'strong', 'table', 'tbody', 'td', 'tfoot', 'th', 'thead', 'tr', 'ul'])
  return withoutDangerousContent.replace(/<\/?([a-z0-9]+)(?:\s[^<>]*?)?\s*\/?>/gi, (tag, rawName: string) => {
    const name = rawName.toLowerCase()
    if (!allowed.has(name)) return ''
    const closing = /^<\//.test(tag)
    if (closing) return `</${name}>`
    if (name === 'a') {
      const match = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(tag)
      const href = match?.[1] ?? match?.[2] ?? match?.[3] ?? ''
      return href.startsWith('https://') ? `<a href="${escapeAttribute(href)}" rel="noreferrer noopener">` : '<a>'
    }
    return `<${name}>`
  }).slice(0, 1_000_000)
}

export type AdminEmailDetail = AdminEmailPreview & {
  attempts: Array<{
    id: string
    attemptNumber: number
    startedAt: string
    finishedAt: string | null
    status: string
    safeError: string | null
  }>
}

export async function getAdminEmail(id: string): Promise<AdminEmailDetail> {
  if (!uuidSchema.safeParse(id).success) throw new AdminOrderError('email_not_found', 404)
  let preview
  try {
    preview = await getEmailPreview(id)
  } catch (error) {
    if (error instanceof Error && error.message === 'email_not_found') throw new AdminOrderError('email_not_found', 404)
    throw error
  }
  const attempts = getDatabase().select().from(emailAttempts).where(eq(emailAttempts.emailId, id))
    .orderBy(asc(emailAttempts.attemptNumber)).all()
  return {
    id: preview.id,
    orderId: preview.orderId,
    type: preview.type,
    status: preview.status,
    toEmail: preview.toEmail,
    fromEmail: preview.fromEmail,
    subject: preview.subject,
    textBody: preview.textBody,
    htmlBody: sanitizeEmailHtml(preview.htmlBody),
    attemptCount: preview.attemptCount,
    sentAt: preview.sentAt,
    safeError: preview.safeError?.slice(0, 500) ?? null,
    manualResend: preview.manualResend,
    attempts: attempts.map((attempt) => ({
      id: attempt.id,
      attemptNumber: attempt.attemptNumber,
      startedAt: new Date(attempt.startedAt).toISOString(),
      finishedAt: attempt.finishedAt === null ? null : new Date(attempt.finishedAt).toISOString(),
      status: attempt.status,
      safeError: attempt.safeError?.slice(0, 500) ?? null,
    })),
  }
}

export function isAdminConflict(error: unknown): boolean {
  return error instanceof AdminOrderError || error instanceof OrderTransitionConflictError ||
    error instanceof Error && 'statusCode' in error && error.statusCode === 409
}
