import { z } from 'zod'

export const localeSchema = z.enum(['cs', 'en'])
export const countryCodeSchema = z.enum(['CZ', 'SK'])
export const deliveryMethodSchema = z.enum(['packeta_box', 'packeta_branch', 'packeta_address'])
export const orderStatusSchema = z.enum([
  'awaiting_payment',
  'paid',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
  'returned',
  'refunded',
])
export const paymentStatusSchema = z.enum(['pending', 'paid', 'failed', 'refunded'])
export const emailTypeSchema = z.enum([
  'order_confirmation',
  'payment_received',
  'shipment_shipped',
  'shipment_ready_for_pickup',
  'shipment_delivered',
  'order_cancelled',
  'order_refunded',
  'tracking_link',
])

const boundedText = (max: number) => z.string().trim().min(1).max(max)
const optionalText = (max: number) => z.string().trim().min(1).max(max).optional()
export const uuidSchema = z.string().uuid()
export const moneySchema = z.object({
  amountMinor: z.number().int().nonnegative().max(1_000_000_000),
  currency: z.literal('CZK'),
}).strict()

export const postalCodeSchema = z.string().trim().regex(/^\d{3}\s?\d{2}$/).max(6)

export const addressSchema = z.object({
  street: boundedText(120),
  houseNumber: boundedText(24),
  addressLine2: optionalText(120),
  city: boundedText(100),
  postalCode: postalCodeSchema,
  countryCode: countryCodeSchema,
}).strict().transform((address) => ({
  ...address,
  postalCode: `${address.postalCode.slice(0, 3)} ${address.postalCode.slice(-2)}`,
}))

export const emailSchema = z.string().trim().toLowerCase().email().max(254)
export const phoneSchema = z.string().trim().max(32).transform((phone, context) => {
  let normalized = phone.replace(/[\s().-]/g, '')
  if (normalized.startsWith('00')) normalized = `+${normalized.slice(2)}`
  if (/^\d{9}$/.test(normalized)) normalized = `+420${normalized}`
  if (!/^\+[1-9]\d{7,14}$/.test(normalized)) {
    context.addIssue({ code: 'custom', message: 'Phone must use E.164 format' })
    return z.NEVER
  }
  return normalized
})

export const customerSchema = z.object({
  email: emailSchema,
  phone: phoneSchema,
  firstName: boundedText(80),
  lastName: boundedText(80),
  companyName: optionalText(160),
  companyId: optionalText(32),
  vatId: optionalText(32),
}).strict()

export const cartItemSchema = z.object({
  variantId: uuidSchema,
  quantity: z.number().int().min(1).max(10),
}).strict()

export const cartItemsSchema = z.array(cartItemSchema).min(1).max(20).superRefine((items, context) => {
  const quantities = new Map<string, number>()
  let total = 0
  for (const item of items) {
    const quantity = (quantities.get(item.variantId) ?? 0) + item.quantity
    quantities.set(item.variantId, quantity)
    total += item.quantity
    if (quantity > 10) {
      context.addIssue({ code: 'custom', message: 'Maximum 10 items per variant', path: ['items'] })
    }
  }
  if (total > 20) {
    context.addIssue({ code: 'custom', message: 'Maximum 20 total items', path: ['items'] })
  }
})

const deliveryBase = { countryCode: countryCodeSchema }
const boxDeliverySchema = z.object({
  method: z.literal('packeta_box'),
  ...deliveryBase,
  pointId: boundedText(64),
}).strict()
const branchDeliverySchema = z.object({
  method: z.literal('packeta_branch'),
  ...deliveryBase,
  pointId: boundedText(64),
}).strict()
const homeDeliverySchema = z.object({
  method: z.literal('packeta_address'),
  ...deliveryBase,
  address: addressSchema,
}).strict()

export const deliverySchema = z.discriminatedUnion('method', [
  boxDeliverySchema,
  branchDeliverySchema,
  homeDeliverySchema,
]).superRefine((delivery, context) => {
  if (delivery.method === 'packeta_address' && delivery.address.countryCode !== delivery.countryCode) {
    context.addIssue({ code: 'custom', message: 'Address country must match delivery country', path: ['address', 'countryCode'] })
  }
})

export const quoteRequestSchema = z.object({
  locale: localeSchema,
  items: cartItemsSchema,
  delivery: deliverySchema.optional(),
}).strict()

export const createOrderRequestSchema = z.object({
  locale: localeSchema,
  items: cartItemsSchema,
  customer: customerSchema,
  billingAddress: addressSchema,
  delivery: deliverySchema,
  paymentMethod: z.literal('placeholder'),
  termsAccepted: z.literal(true),
  termsVersion: boundedText(64),
  privacyVersion: boundedText(64),
}).strict()

export const idempotencyKeySchema = z.string().regex(/^[A-Za-z0-9_-]{22,128}$/)
export const orderNumberSchema = z.string().regex(/^PL-\d{4}-\d{6}$/)
export const accessTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43,256}$/)

export const orderAccessRequestSchema = z.object({
  orderNumber: orderNumberSchema,
  accessToken: accessTokenSchema,
}).strict()

export const recoverOrderRequestSchema = z.object({
  orderNumber: orderNumberSchema,
  email: emailSchema,
  locale: localeSchema,
}).strict()

export const trackOrderRequestSchema = z.object({
  orderNumber: z.string().trim().toUpperCase().pipe(orderNumberSchema),
  email: emailSchema,
}).strict()

export const createClaimRequestSchema = z.object({
  orderNumber: z.string().trim().toUpperCase().pipe(orderNumberSchema),
  email: emailSchema,
  description: z.string().trim().min(10).max(2000),
  locale: localeSchema,
}).strict()

export const catalogQuerySchema = z.object({
  locale: localeSchema.default('cs'),
}).strict()

export const packetaPointsQuerySchema = z.object({
  kind: z.enum(['box', 'branch']),
  countryCode: countryCodeSchema,
  locale: localeSchema.default('cs'),
  limit: z.coerce.number().int().min(1).max(50).default(50),
  cursor: boundedText(2048).optional(),
  lat: z.coerce.number().finite().min(-90).max(90).optional(),
  lng: z.coerce.number().finite().min(-180).max(180).optional(),
}).strict().superRefine((query, context) => {
  if ((query.lat === undefined) !== (query.lng === undefined)) {
    context.addIssue({ code: 'custom', message: 'Both coordinates are required together', path: ['lat'] })
  }
})

export const adminGoogleAuthRequestSchema = z.object({
  accessToken: boundedText(4096),
}).strict()

export const adminOrdersQuerySchema = z.object({
  status: z.enum([...orderStatusSchema.options, 'exceptions']).optional(),
  cursor: boundedText(2048).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(50),
}).strict()

const versionSchema = z.number().int().positive().max(1_000_000)
export const versionedOrderRequestSchema = z.object({ version: versionSchema }).strict()
const optionalIsoDate = z.string().datetime({ offset: false }).regex(/Z$/).optional()
const paymentReferenceSchema = boundedText(160)

export const markPaidRequestSchema = versionedOrderRequestSchema.extend({
  paidAt: optionalIsoDate,
  paymentReference: paymentReferenceSchema.optional(),
}).strict()
export const createPacketRequestSchema = versionedOrderRequestSchema
export const syncPacketRequestSchema = versionedOrderRequestSchema
export const markShippedRequestSchema = versionedOrderRequestSchema.extend({
  shippedAt: optionalIsoDate,
}).strict()
export const cancelOrderRequestSchema = versionedOrderRequestSchema.extend({
  reason: boundedText(1000),
}).strict()
export const refundOrderRequestSchema = versionedOrderRequestSchema.extend({
  refundedAt: optionalIsoDate,
  paymentReference: paymentReferenceSchema.optional(),
  reason: boundedText(1000),
}).strict()
export const revokeOrderAccessRequestSchema = versionedOrderRequestSchema
export const createOrderNoteRequestSchema = versionedOrderRequestSchema.extend({
  body: boundedText(5000),
}).strict()
export const resendOrderEmailRequestSchema = versionedOrderRequestSchema.extend({ type: emailTypeSchema }).strict()
export const refreshPacketaRequestSchema = z.object({}).strict()

const reconciliationBase = {
  version: versionSchema,
  verificationNote: boundedText(2000),
}
export const reconcilePacketRequestSchema = z.discriminatedUnion('outcome', [
  z.object({
    ...reconciliationBase,
    outcome: z.literal('found'),
    packetaPacketId: z.string().regex(/^[0-9]{1,20}$/),
    barcode: z.string().regex(/^Z\d{10}$/),
    courierNumber: boundedText(128).optional(),
  }).strict(),
  z.object({
    ...reconciliationBase,
    outcome: z.literal('not_found'),
  }).strict(),
])

export const quoteResponseSchema = z.object({
  quoteId: boundedText(8192),
  expiresAt: z.string().datetime(),
  items: z.array(z.object({
    variantId: uuidSchema,
    productId: uuidSchema,
    modelId: boundedText(64),
    colourId: boundedText(64),
    name: boundedText(200),
    modelLabel: boundedText(200),
    colourLabel: boundedText(200),
    swatch: boundedText(32),
    quantity: z.number().int().min(1).max(10),
    unitList: moneySchema,
    unitCurrent: moneySchema,
    lineTotal: moneySchema,
  }).strict()).max(20),
  subtotal: moneySchema,
  delivery: z.object({
    method: deliveryMethodSchema,
    label: boundedText(200),
    destinationLabel: boundedText(300),
  }).strict().nullable(),
  totals: z.object({
    subtotal: moneySchema,
    shipping: moneySchema,
    vat: moneySchema,
    total: moneySchema,
    vatRateBps: z.number().int().min(0).max(10000),
    vatPayer: z.boolean(),
  }).strict().nullable(),
  warnings: z.array(z.object({
    code: z.enum(['price_changed', 'availability_changed', 'feed_stale']),
  }).strict()).max(20),
}).strict()

export type QuoteRequestInput = z.input<typeof quoteRequestSchema>
export type CreateOrderRequestInput = z.input<typeof createOrderRequestSchema>
export type PacketaPointsQueryInput = z.input<typeof packetaPointsQuerySchema>
export type ReconcilePacketRequestInput = z.input<typeof reconcilePacketRequestSchema>
