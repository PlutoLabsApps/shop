import { randomUUID } from 'node:crypto'
import type { H3Event } from 'h3'
import { and, asc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { createOrderRequestSchema, emailTypeSchema } from '../../shared/schemas/api'
import type {
  CreateOrderRequest,
  CreateOrderResponse,
  CustomerOrderResponse,
  OrderStatus,
  PricedItem,
} from '../../shared/types/api'
import { getDatabase, transaction, type DbExecutor } from '../database/client'
import {
  invoices,
  orderEvents,
  orderItems,
  orderSequences,
  orders,
  packetaCarriers,
  packetaPoints,
  variants,
} from '../database/schema'
import { getPricingConfig, requireLegalVersionConfiguration } from '../utils/config'
import { findOrderReplay, orderRequestHash, storeOrderIdempotency } from './idempotency'
import { queueEmail } from './jobs'
import { mintOrderToken } from './orderAccess'
import { setCustomerOrderCookie } from './orderSessions'
import { placeholderPayment } from './payment'
import { priceCart, PricingError } from './pricing'

export type AuditActor = {
  actorType: 'customer' | 'admin' | 'system' | 'packeta'
  actorId: string | null
}

export type AdminActor = { actorType: 'admin', actorId: string }

export type OrderEventInput = {
  orderId: string
  actor: AuditActor
  eventType: string
  data: Record<string, unknown>
}

export type TransitionOrderInput = {
  orderId: string
  expectedVersion: number
  nextStatus: OrderStatus
  paymentStatus?: CustomerOrderResponse['paymentStatus']
  actor: AuditActor
  eventType: string
  data: Record<string, unknown>
  paidAt?: string | null
  refundedAt?: string | null
  paymentReference?: string | null
}

export class OrderTransitionConflictError extends Error {
  readonly code = 'order_transition_conflict'
  readonly statusCode = 409

  constructor() {
    super('The order version or transition is no longer valid')
    this.name = 'OrderTransitionConflictError'
  }
}

export class LegalVersionMismatchError extends Error {
  readonly code = 'legal_version_mismatch'
  readonly statusCode = 409

  constructor() {
    super('The accepted legal versions are no longer current')
    this.name = 'LegalVersionMismatchError'
  }
}

type TransactionExecutor = DbExecutor & {
  transaction: <T>(fn: (tx: DbExecutor) => T, options: { behavior: 'immediate' }) => T
}

function immediate<T>(executor: DbExecutor, fn: (tx: DbExecutor) => T): T {
  if ('transaction' in executor && typeof executor.transaction === 'function') {
    return (executor as TransactionExecutor).transaction(fn, { behavior: 'immediate' })
  }
  return fn(executor)
}

function timestamp(value: string | null | undefined, field: string): number | null | undefined {
  if (value === null || value === undefined) return value
  const parsed = Date.parse(value)
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(value) || !Number.isSafeInteger(parsed)) {
    throw new Error(`invalid_${field}`)
  }
  return parsed
}

const auditId = z.string().uuid()
const auditVersion = z.number().int().positive().max(1_000_000)
const auditIsoDate = z.string().datetime({ offset: false }).regex(/Z$/)
const auditText = (max: number) => z.string().trim().min(1).max(max)
const commonAuditFields = {
  version: auditVersion.optional(),
  expectedVersion: auditVersion.optional(),
  jobId: auditId.optional(),
}
const paymentAuditFields = {
  paidAt: auditIsoDate.optional(),
  refundedAt: auditIsoDate.optional(),
  paymentReference: auditText(160).optional(),
  invoiceId: auditId.optional(),
  emailId: auditId.optional(),
}
const shipmentAuditFields = {
  shipmentId: auditId.optional(),
  creationAttempt: z.number().int().positive().max(1_000_000).optional(),
  occurredAt: auditIsoDate.optional(),
  externalCode: auditText(128).optional(),
  status: z.enum([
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
  ]).optional(),
}
const strictAuditSchema = <T extends z.ZodRawShape>(fields: T) => z.object({
  ...commonAuditFields,
  ...fields,
}).strict()
const transitionAuditSchema = strictAuditSchema({
  reason: auditText(1000).optional(),
  ...paymentAuditFields,
  ...shipmentAuditFields,
})
const shipmentEventAuditSchema = strictAuditSchema(shipmentAuditFields)

const ORDER_EVENT_SCHEMAS = {
  order_created: strictAuditSchema({ jobId: auditId }),
  payment_received: strictAuditSchema(paymentAuditFields),
  payment_marked_paid: strictAuditSchema(paymentAuditFields),
  order_processing: shipmentEventAuditSchema,
  order_shipped: strictAuditSchema({ ...shipmentAuditFields, shippedAt: auditIsoDate.optional(), emailId: auditId.optional() }),
  order_delivered: shipmentEventAuditSchema,
  order_returned: shipmentEventAuditSchema,
  order_cancellation_requested: strictAuditSchema({ reason: auditText(1000), ...shipmentAuditFields }),
  order_cancelled: transitionAuditSchema,
  order_refunded: transitionAuditSchema,
  order_access_revoked: strictAuditSchema({ tokenVersion: auditVersion.optional() }),
  order_recovery_requested: strictAuditSchema({ emailId: auditId.optional(), tokenVersion: auditVersion.optional() }),
  order_note_created: strictAuditSchema({ noteId: auditId }),
  order_note_added: strictAuditSchema({ noteId: auditId }),
  order_email_resent: strictAuditSchema({ emailId: auditId, emailType: emailTypeSchema }),
  email_resent: strictAuditSchema({ emailId: auditId, emailType: emailTypeSchema }),
  invoice_issued: strictAuditSchema({ invoiceId: auditId, emailId: auditId.optional() }),
  invoice_ready: strictAuditSchema({ invoiceId: auditId, emailId: auditId.optional() }),
  invoice_failed: strictAuditSchema({ invoiceId: auditId, safeError: auditText(500) }),
  packeta_creation_requested: strictAuditSchema({
    jobId: auditId,
    creationAttempt: z.number().int().positive().max(1_000_000),
  }),
  packeta_dispatch_marked: strictAuditSchema({ ...shipmentAuditFields, jobId: auditId }),
  packeta_packet_created: strictAuditSchema({
    ...shipmentAuditFields,
    jobId: auditId,
    packetId: z.string().regex(/^\d{1,20}$/),
    barcode: z.string().regex(/^Z\d{10}$/).optional(),
  }),
  packeta_reconciliation_required: strictAuditSchema({ ...shipmentAuditFields, jobId: auditId }),
  packeta_reconciliation_found: strictAuditSchema({
    ...shipmentAuditFields,
    packetaPacketId: z.string().regex(/^\d{1,20}$/),
    barcode: z.string().regex(/^Z\d{10}$/),
    courierNumber: auditText(128).optional(),
    verificationNote: auditText(2000),
  }),
  packeta_reconciliation_not_found: strictAuditSchema({
    ...shipmentAuditFields,
    verificationNote: auditText(2000),
  }),
  packeta_status_changed: strictAuditSchema({
    ...shipmentAuditFields,
    status: shipmentAuditFields.status.unwrap(),
  }),
  shipment_created: shipmentEventAuditSchema,
  shipment_submitted: shipmentEventAuditSchema,
  shipment_ready_for_pickup: shipmentEventAuditSchema,
  shipment_out_for_delivery: shipmentEventAuditSchema,
  shipment_delivered: shipmentEventAuditSchema,
  shipment_returning: shipmentEventAuditSchema,
  shipment_returned: shipmentEventAuditSchema,
  shipment_cancelled: shipmentEventAuditSchema,
} satisfies Record<string, z.ZodTypeAny>

function eventData(eventType: string, data: Record<string, unknown>): string {
  const schema = ORDER_EVENT_SCHEMAS[eventType as keyof typeof ORDER_EVENT_SCHEMAS]
  if (!schema) throw new Error('invalid_order_event_data')
  const parsed = schema.safeParse(data)
  if (!parsed.success) throw new Error('invalid_order_event_data')
  const serialized = JSON.stringify(parsed.data)
  if (!serialized || Buffer.byteLength(serialized, 'utf8') > 16384) throw new Error('invalid_order_event_data')
  return serialized
}

export function appendOrderEvent(executor: DbExecutor, input: OrderEventInput): string {
  if (!input.eventType.trim() || input.eventType.length > 128) throw new Error('invalid_order_event_type')
  if (input.actor.actorId !== null && (!input.actor.actorId.trim() || input.actor.actorId.length > 254)) {
    throw new Error('invalid_order_actor')
  }
  const id = randomUUID()
  executor.insert(orderEvents).values({
    id,
    orderId: input.orderId,
    actorType: input.actor.actorType,
    actorId: input.actor.actorId,
    eventType: input.eventType,
    dataJson: eventData(input.eventType, input.data),
    createdAt: Date.now(),
  }).run()
  return id
}

function nextOrderNumber(executor: DbExecutor, year: number): string {
  executor.insert(orderSequences).values({ year, nextNumber: 1 }).onConflictDoNothing().run()
  const sequence = executor.select().from(orderSequences).where(eq(orderSequences.year, year)).get()
  if (!sequence || sequence.nextNumber > 999999) throw new Error('order_number_exhausted')
  const updated = executor.update(orderSequences).set({ nextNumber: sequence.nextNumber + 1 }).where(and(
    eq(orderSequences.year, year),
    eq(orderSequences.nextNumber, sequence.nextNumber),
  )).run()
  if (updated.changes !== 1) throw new OrderTransitionConflictError()
  return `PL-${year}-${String(sequence.nextNumber).padStart(6, '0')}`
}

type SnapshotResult = {
  deliveryAddressJson: string | null
  packetaPointId: string | null
  packetaPointSnapshotJson: string | null
  homeCarrierId: string | null
  homeCarrierSnapshotJson: string | null
}

function deliverySnapshots(executor: DbExecutor, input: CreateOrderRequest): SnapshotResult {
  if (input.delivery.method === 'packeta_address') {
    const config = getPricingConfig()
    const carrierId = config.homeCarrierIds[input.delivery.countryCode]
    const carrier = carrierId ? executor.select().from(packetaCarriers).where(and(
      eq(packetaCarriers.id, carrierId),
      eq(packetaCarriers.countryCode, input.delivery.countryCode),
      eq(packetaCarriers.available, true),
      eq(packetaCarriers.apiAllowed, true),
    )).get() : undefined
    if (!carrier) throw new PricingError('delivery_unavailable')
    return {
      deliveryAddressJson: JSON.stringify({ version: 1, address: input.delivery.address }),
      packetaPointId: null,
      packetaPointSnapshotJson: null,
      homeCarrierId: carrier.id,
      homeCarrierSnapshotJson: JSON.stringify({
        version: 1,
        carrier: {
          id: carrier.id,
          countryCode: carrier.countryCode,
          name: carrier.name,
          currency: carrier.currency,
          separateHouseNumber: carrier.separateHouseNumber,
          requiresEmail: carrier.requiresEmail,
          requiresPhone: carrier.requiresPhone,
          requiresSize: carrier.requiresSize,
          maxWeightGrams: carrier.maxWeightGrams,
        },
      }),
    }
  }
  const kind = input.delivery.method === 'packeta_box' ? 'box' : 'branch'
  const point = executor.select().from(packetaPoints).where(and(
    eq(packetaPoints.kind, kind),
    eq(packetaPoints.id, input.delivery.pointId!),
    eq(packetaPoints.locale, input.locale),
    eq(packetaPoints.countryCode, input.delivery.countryCode),
    eq(packetaPoints.active, true),
    eq(packetaPoints.displayFrontend, true),
  )).get()
  if (!point) throw new PricingError('delivery_unavailable')
  return {
    deliveryAddressJson: null,
    packetaPointId: point.id,
    packetaPointSnapshotJson: JSON.stringify({
      version: 1,
      point: {
        id: point.id,
        kind: point.kind,
        name: point.name,
        street: point.street,
        city: point.city,
        postalCode: point.postalCode,
        countryCode: point.countryCode,
        openingHours: JSON.parse(point.openingHoursJson),
        wheelchairAccessible: point.wheelchairAccessible,
        maxWeightGrams: point.maxWeightGrams,
        url: point.url,
      },
    }),
    homeCarrierId: null,
    homeCarrierSnapshotJson: null,
  }
}

function replayOrder(
  executor: DbExecutor,
  key: string,
  requestHash: string,
): { response: CreateOrderResponse, tokenVersion: number, orderId: string } | null {
  const replay = findOrderReplay(executor, key, requestHash)
  if (!replay) return null
  const order = executor.select({ accessTokenVersion: orders.accessTokenVersion }).from(orders)
    .where(eq(orders.id, replay.orderId)).get()
  if (!order) throw new Error('order_not_found')
  return { response: replay.response, tokenVersion: order.accessTokenVersion, orderId: replay.orderId }
}

export async function createOrder(
  input: CreateOrderRequest,
  context: { event: H3Event, idempotencyKey: string, requestIpHash: string },
): Promise<CreateOrderResponse> {
  const parsed = createOrderRequestSchema.parse(input)
  if (!/^[A-Za-z0-9_-]{43}$/.test(context.requestIpHash)) throw new Error('invalid_request_ip_hash')
  const requestHash = orderRequestHash(parsed)
  const existing = transaction((tx) => replayOrder(tx, context.idempotencyKey, requestHash))
  if (existing) {
    setCustomerOrderCookie(context.event, existing.orderId, existing.tokenVersion)
    return existing.response
  }

  const priced = await priceCart({
    locale: parsed.locale,
    items: parsed.items,
    delivery: parsed.delivery,
  })
  if (!priced.totals || !priced.delivery) throw new PricingError('delivery_unavailable')
  const legalVersions = requireLegalVersionConfiguration()
  if (parsed.termsVersion !== legalVersions.terms || parsed.privacyVersion !== legalVersions.privacy) {
    throw new LegalVersionMismatchError()
  }

  const orderId = randomUUID()
  const payment = await placeholderPayment.createOrderPayment({
    orderId,
    amountMinor: priced.totals.total.amountMinor,
    currency: 'CZK',
  })
  const result = transaction((tx): { response: CreateOrderResponse, tokenVersion: number, orderId: string } => {
    const replay = replayOrder(tx, context.idempotencyKey, requestHash)
    if (replay) return replay
    const now = Date.now()
    const snapshots = deliverySnapshots(tx, parsed)
    const orderNumber = nextOrderNumber(tx, new Date(now).getUTCFullYear())
    tx.insert(orders).values({
      id: orderId,
      orderNumber,
      locale: parsed.locale,
      status: 'awaiting_payment',
      paymentProvider: placeholderPayment.id,
      paymentStatus: payment.status,
      paymentReference: payment.providerReference,
      paidAt: null,
      refundedAt: null,
      currency: 'CZK',
      subtotalMinor: priced.totals!.subtotal.amountMinor,
      shippingMinor: priced.totals!.shipping.amountMinor,
      vatMinor: priced.totals!.vat.amountMinor,
      totalMinor: priced.totals!.total.amountMinor,
      vatRateBps: priced.totals!.vatRateBps,
      vatPayer: priced.totals!.vatPayer,
      customerEmail: parsed.customer.email,
      customerPhone: parsed.customer.phone,
      firstName: parsed.customer.firstName,
      lastName: parsed.customer.lastName,
      companyName: parsed.customer.companyName ?? null,
      companyId: parsed.customer.companyId ?? null,
      vatId: parsed.customer.vatId ?? null,
      billingAddressJson: JSON.stringify({ version: 1, address: parsed.billingAddress }),
      deliveryMethod: parsed.delivery.method,
      deliveryCountry: parsed.delivery.countryCode,
      ...snapshots,
      termsVersion: legalVersions.terms,
      privacyVersion: legalVersions.privacy,
      termsAcceptedAt: now,
      consentIpHash: context.requestIpHash,
      accessTokenVersion: 1,
      version: 1,
      createdAt: now,
      updatedAt: now,
    }).run()

    for (const [sortOrder, item] of priced.items.entries()) {
      const variant = tx.select({ weightGrams: variants.weightGrams }).from(variants)
        .where(eq(variants.id, item.variantId)).get()
      if (!variant) throw new PricingError('unknown_variant', 422, { items: ['Unknown variant'] })
      tx.insert(orderItems).values({
        id: randomUUID(),
        orderId,
        variantId: item.variantId,
        productSnapshotJson: JSON.stringify({ version: 1, sortOrder, weightGrams: variant.weightGrams, item }),
        quantity: item.quantity,
        unitListMinor: item.unitList.amountMinor,
        unitCurrentMinor: item.unitCurrent.amountMinor,
        lineTotalMinor: item.lineTotal.amountMinor,
        currency: 'CZK',
        weightGrams: variant.weightGrams,
      }).run()
    }

    const access = mintOrderToken(tx, { orderId, purpose: 'checkout' })
    const createdAt = new Date(now).toISOString()
    const response: CreateOrderResponse = {
      orderNumber,
      status: 'awaiting_payment',
      paymentStatus: payment.status,
      totals: priced.totals!,
      manageUrl: access.manageUrl,
      accessToken: access.token,
      createdAt,
    }
    const email = queueEmail(tx, {
      orderId,
      type: 'order_confirmation',
      dedupeKey: `email:${orderId}:order_confirmation:created`,
    })
    appendOrderEvent(tx, {
      orderId,
      actor: { actorType: 'customer', actorId: null },
      eventType: 'order_created',
      data: { jobId: email.jobId },
    })
    storeOrderIdempotency(tx, {
      key: context.idempotencyKey,
      requestHash,
      orderId,
      response,
      now,
    })
    return { response, tokenVersion: 1, orderId }
  })
  setCustomerOrderCookie(context.event, result.orderId, result.tokenVersion)
  return result.response
}

type ProductSnapshot = { version: 1, sortOrder: number, weightGrams: number, item: PricedItem }
type AddressSnapshot<T> = { version: 1, address: T }
type PointSnapshot = {
  version: 1
  point: NonNullable<CustomerOrderResponse['delivery']['point']> & { kind: 'box' | 'branch', countryCode: string }
}

function localizedEventLabel(code: string, locale: 'cs' | 'en'): string {
  const labels: Record<string, { cs: string, en: string }> = {
    order_created: { cs: 'Objednávka přijata', en: 'Order received' },
    payment_received: { cs: 'Platba přijata', en: 'Payment received' },
    payment_marked_paid: { cs: 'Platba přijata', en: 'Payment received' },
    order_processing: { cs: 'Objednávka se zpracovává', en: 'Order processing' },
    order_shipped: { cs: 'Objednávka odeslána', en: 'Order shipped' },
    order_delivered: { cs: 'Objednávka doručena', en: 'Order delivered' },
    order_returned: { cs: 'Objednávka vrácena', en: 'Order returned' },
    order_cancelled: { cs: 'Objednávka zrušena', en: 'Order cancelled' },
    order_refunded: { cs: 'Platba vrácena', en: 'Order refunded' },
  }
  return labels[code]?.[locale] ?? (locale === 'cs' ? 'Aktualizace objednávky' : 'Order update')
}

export async function getCustomerOrder(orderId: string): Promise<CustomerOrderResponse> {
  const database = getDatabase()
  const order = database.select().from(orders).where(eq(orders.id, orderId)).get()
  if (!order) throw new Error('order_not_found')
  const itemRows = database.select().from(orderItems).where(eq(orderItems.orderId, orderId)).all()
  const snapshots = itemRows.map((row) => JSON.parse(row.productSnapshotJson) as ProductSnapshot)
    .sort((left, right) => left.sortOrder - right.sortOrder)
  const delivery: CustomerOrderResponse['delivery'] = {
    method: order.deliveryMethod as CustomerOrderResponse['delivery']['method'],
    destinationLabel: '',
  }
  if (order.deliveryMethod === 'packeta_address') {
    const snapshot = JSON.parse(order.deliveryAddressJson!) as AddressSnapshot<NonNullable<CustomerOrderResponse['delivery']['address']>>
    delivery.address = snapshot.address
    delivery.destinationLabel = `${snapshot.address.street} ${snapshot.address.houseNumber}, ${snapshot.address.city}`
  } else {
    const snapshot = JSON.parse(order.packetaPointSnapshotJson!) as PointSnapshot
    delivery.point = {
      id: snapshot.point.id,
      name: snapshot.point.name,
      street: snapshot.point.street,
      city: snapshot.point.city,
      postalCode: snapshot.point.postalCode,
    }
    delivery.destinationLabel = `${snapshot.point.name}, ${snapshot.point.street}, ${snapshot.point.city}`
  }
  const invoiceRow = database.select().from(invoices).where(eq(invoices.orderId, orderId)).get()
  const locale = order.locale as 'cs' | 'en'
  const invoice: CustomerOrderResponse['invoice'] = invoiceRow ? {
    number: invoiceRow.invoiceNumber,
    issuedAt: new Date(invoiceRow.issuedAt).toISOString(),
    artifactStatus: invoiceRow.artifactStatus as 'pending' | 'ready' | 'failed',
    htmlUrl: `${locale === 'en' ? '/en' : ''}/orders/${order.orderNumber}/invoice`,
    pdfUrl: invoiceRow.artifactStatus === 'ready' ? `/api/public/orders/${order.orderNumber}/invoice.pdf` : null,
  } : null
  const timeline = database.select({
    id: orderEvents.id,
    code: orderEvents.eventType,
    occurredAt: orderEvents.createdAt,
  }).from(orderEvents).where(eq(orderEvents.orderId, orderId))
    .orderBy(asc(orderEvents.createdAt), asc(orderEvents.id)).all()
  return {
    orderNumber: order.orderNumber,
    locale,
    status: order.status as OrderStatus,
    paymentStatus: order.paymentStatus as CustomerOrderResponse['paymentStatus'],
    createdAt: new Date(order.createdAt).toISOString(),
    items: snapshots.map((snapshot) => snapshot.item),
    totals: {
      subtotal: { amountMinor: order.subtotalMinor, currency: 'CZK' },
      shipping: { amountMinor: order.shippingMinor, currency: 'CZK' },
      vat: { amountMinor: order.vatMinor, currency: 'CZK' },
      total: { amountMinor: order.totalMinor, currency: 'CZK' },
      vatRateBps: order.vatRateBps,
      vatPayer: order.vatPayer,
    },
    delivery,
    paymentInstructions: process.env[locale === 'en' ? 'PAYMENT_INSTRUCTIONS_EN' : 'PAYMENT_INSTRUCTIONS_CS']?.trim() || null,
    invoice,
    timeline: timeline.map((event) => ({
      id: event.id,
      code: event.code,
      occurredAt: new Date(event.occurredAt).toISOString(),
      label: localizedEventLabel(event.code, locale),
    })),
  }
}

const ALLOWED_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  awaiting_payment: ['paid', 'cancelled'],
  paid: ['processing', 'cancelled', 'refunded'],
  processing: ['shipped', 'cancelled', 'refunded'],
  shipped: ['delivered', 'returned'],
  delivered: ['refunded'],
  cancelled: [],
  returned: ['refunded'],
  refunded: [],
}

export function transitionOrder(executor: DbExecutor, input: TransitionOrderInput): number {
  return immediate(executor, (tx) => {
    const order = tx.select().from(orders).where(eq(orders.id, input.orderId)).get()
    if (!order || order.version !== input.expectedVersion || !ALLOWED_TRANSITIONS[order.status as OrderStatus].includes(input.nextStatus)) {
      throw new OrderTransitionConflictError()
    }
    const now = Date.now()
    const nextVersion = order.version + 1
    const updated = tx.update(orders).set({
      status: input.nextStatus,
      paymentStatus: input.paymentStatus ?? order.paymentStatus,
      paidAt: input.paidAt !== undefined ? timestamp(input.paidAt, 'paid_at') : order.paidAt,
      refundedAt: input.refundedAt !== undefined ? timestamp(input.refundedAt, 'refunded_at') : order.refundedAt,
      paymentReference: input.paymentReference !== undefined ? input.paymentReference : order.paymentReference,
      version: nextVersion,
      updatedAt: now,
    }).where(and(
      eq(orders.id, input.orderId),
      eq(orders.version, input.expectedVersion),
      eq(orders.status, order.status),
    )).run()
    if (updated.changes !== 1) throw new OrderTransitionConflictError()
    const eventId = appendOrderEvent(tx, {
      orderId: input.orderId,
      actor: input.actor,
      eventType: input.eventType,
      data: input.data,
    })
    if (input.nextStatus === 'refunded' || (input.nextStatus === 'cancelled' && order.paymentStatus !== 'pending')) {
      const emailType = input.nextStatus === 'refunded' ? 'order_refunded' : 'order_cancelled'
      queueEmail(tx, {
        orderId: input.orderId,
        type: emailType,
        dedupeKey: `email:${input.orderId}:${emailType}:${eventId}`,
      })
    }
    return nextVersion
  })
}
