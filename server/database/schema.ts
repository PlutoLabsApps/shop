import { relations, sql } from 'drizzle-orm'
import {
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  unique,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core'

const id = text('id').primaryKey()
const createdAt = integer('created_at').notNull()
const updatedAt = integer('updated_at').notNull()
const money = (name: string) => integer(name).notNull()
const json = (name: string) => text(name).notNull()

export const products = sqliteTable('products', {
  id,
  slug: text('slug').notNull().unique(),
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
  createdAt,
  updatedAt,
})

export const productTranslations = sqliteTable('product_translations', {
  productId: text('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  locale: text('locale').notNull(),
  name: text('name').notNull(),
  description: text('description').notNull(),
}, (table) => [
  primaryKey({ columns: [table.productId, table.locale] }),
])

export const variants = sqliteTable('variants', {
  id,
  productId: text('product_id').notNull().references(() => products.id, { onDelete: 'restrict' }),
  modelId: text('model_id').notNull(),
  colourId: text('colour_id').notNull(),
  swatch: text('swatch').notNull(),
  available: integer('available', { mode: 'boolean' }).notNull().default(false),
  listPriceMinor: money('list_price_minor'),
  currentPriceMinor: money('current_price_minor'),
  currency: text('currency').notNull().default('CZK'),
  weightGrams: integer('weight_grams').notNull(),
  maxQuantity: integer('max_quantity').notNull().default(10),
  sortOrder: integer('sort_order').notNull(),
  createdAt,
  updatedAt,
}, (table) => [
  unique('variants_product_model_colour_unique').on(table.productId, table.modelId, table.colourId),
  index('variants_product_available_idx').on(table.productId, table.available),
])

export const variantTranslations = sqliteTable('variant_translations', {
  variantId: text('variant_id').notNull().references(() => variants.id, { onDelete: 'cascade' }),
  locale: text('locale').notNull(),
  modelLabel: text('model_label').notNull(),
  colourLabel: text('colour_label').notNull(),
}, (table) => [
  primaryKey({ columns: [table.variantId, table.locale] }),
])

export const orders = sqliteTable('orders', {
  id,
  orderNumber: text('order_number').notNull().unique(),
  locale: text('locale').notNull(),
  status: text('status').notNull(),
  paymentProvider: text('payment_provider').notNull(),
  paymentStatus: text('payment_status').notNull(),
  paymentReference: text('payment_reference'),
  paidAt: integer('paid_at'),
  refundedAt: integer('refunded_at'),
  currency: text('currency').notNull(),
  subtotalMinor: money('subtotal_minor'),
  shippingMinor: money('shipping_minor'),
  vatMinor: money('vat_minor'),
  totalMinor: money('total_minor'),
  vatRateBps: integer('vat_rate_bps').notNull(),
  vatPayer: integer('vat_payer', { mode: 'boolean' }).notNull(),
  customerEmail: text('customer_email').notNull(),
  customerPhone: text('customer_phone').notNull(),
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull(),
  companyName: text('company_name'),
  companyId: text('company_id'),
  vatId: text('vat_id'),
  billingAddressJson: json('billing_address_json'),
  deliveryMethod: text('delivery_method').notNull(),
  deliveryCountry: text('delivery_country').notNull(),
  deliveryAddressJson: text('delivery_address_json'),
  packetaPointId: text('packeta_point_id'),
  packetaPointSnapshotJson: text('packeta_point_snapshot_json'),
  homeCarrierId: text('home_carrier_id'),
  homeCarrierSnapshotJson: text('home_carrier_snapshot_json'),
  termsVersion: text('terms_version').notNull(),
  privacyVersion: text('privacy_version').notNull(),
  termsAcceptedAt: integer('terms_accepted_at').notNull(),
  consentIpHash: text('consent_ip_hash'),
  accessTokenVersion: integer('access_token_version').notNull().default(1),
  version: integer('version').notNull().default(1),
  createdAt,
  updatedAt,
}, (table) => [
  index('orders_status_created_idx').on(table.status, table.createdAt),
  index('orders_customer_email_idx').on(table.customerEmail),
])

export const warrantyClaims = sqliteTable('warranty_claims', {
  id,
  orderNumber: text('order_number').notNull(),
  email: text('email').notNull(),
  description: text('description').notNull(),
  locale: text('locale').notNull(),
  status: text('status').notNull().default('new'),
  createdAt,
}, (table) => [
  index('warranty_claims_order_number_idx').on(table.orderNumber),
  index('warranty_claims_status_created_idx').on(table.status, table.createdAt),
])

export const orderSequences = sqliteTable('order_sequences', {
  year: integer('year').primaryKey(),
  nextNumber: integer('next_number').notNull(),
})

export const orderAccessTokens = sqliteTable('order_access_tokens', {
  id,
  orderId: text('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  tokenVersion: integer('token_version').notNull(),
  purpose: text('purpose').notNull(),
  createdAt,
  expiresAt: integer('expires_at').notNull(),
  revokedAt: integer('revoked_at'),
  lastUsedAt: integer('last_used_at'),
}, (table) => [
  index('order_access_generation_idx').on(table.orderId, table.tokenVersion),
  index('order_access_expiry_idx').on(table.expiresAt),
])

export const orderItems = sqliteTable('order_items', {
  id,
  orderId: text('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  variantId: text('variant_id').notNull().references(() => variants.id, { onDelete: 'restrict' }),
  productSnapshotJson: json('product_snapshot_json'),
  quantity: integer('quantity').notNull(),
  unitListMinor: money('unit_list_minor'),
  unitCurrentMinor: money('unit_current_minor'),
  lineTotalMinor: money('line_total_minor'),
  currency: text('currency').notNull(),
  weightGrams: integer('weight_grams').notNull(),
}, (table) => [index('order_items_order_idx').on(table.orderId)])

export const orderEvents = sqliteTable('order_events', {
  id,
  orderId: text('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  actorType: text('actor_type').notNull(),
  actorId: text('actor_id'),
  eventType: text('event_type').notNull(),
  dataJson: json('data_json'),
  createdAt,
}, (table) => [
  index('order_events_order_created_idx').on(table.orderId, table.createdAt),
  uniqueIndex('order_events_job_dedupe_unique')
    .on(table.orderId, table.eventType, sql`json_extract(${table.dataJson}, '$.jobId')`)
    .where(sql`json_extract(${table.dataJson}, '$.jobId') IS NOT NULL`),
])

export const orderNotes = sqliteTable('order_notes', {
  id,
  orderId: text('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  adminEmail: text('admin_email').notNull(),
  body: text('body').notNull(),
  createdAt,
}, (table) => [index('order_notes_order_idx').on(table.orderId, table.createdAt)])

export const idempotencyKeys = sqliteTable('idempotency_keys', {
  key: text('key').notNull(),
  route: text('route').notNull(),
  requestHash: text('request_hash').notNull(),
  orderId: text('order_id').notNull().references(() => orders.id, { onDelete: 'restrict' }),
  responseJson: json('response_json'),
  createdAt,
  expiresAt: integer('expires_at').notNull(),
}, (table) => [
  primaryKey({ columns: [table.route, table.key] }),
  unique('idempotency_route_key_unique').on(table.route, table.key),
  index('idempotency_expiry_idx').on(table.expiresAt),
])

export const packetaPoints = sqliteTable('packeta_points', {
  kind: text('kind').notNull(),
  id: text('id').notNull(),
  locale: text('locale').notNull(),
  countryCode: text('country_code').notNull(),
  name: text('name').notNull(),
  street: text('street').notNull(),
  city: text('city').notNull(),
  postalCode: text('postal_code').notNull(),
  latitude: real('latitude').notNull(),
  longitude: real('longitude').notNull(),
  active: integer('active', { mode: 'boolean' }).notNull(),
  displayFrontend: integer('display_frontend', { mode: 'boolean' }).notNull(),
  wheelchairAccessible: integer('wheelchair_accessible', { mode: 'boolean' }),
  maxWeightGrams: integer('max_weight_grams'),
  openingHoursJson: json('opening_hours_json'),
  url: text('url'),
  rawSafeJson: json('raw_safe_json'),
  syncedAt: integer('synced_at').notNull(),
}, (table) => [
  primaryKey({ columns: [table.kind, table.id, table.locale] }),
  index('packeta_points_country_kind_idx').on(table.countryCode, table.kind, table.active, table.displayFrontend),
  index('packeta_points_synced_idx').on(table.syncedAt),
])

export const packetaCarriers = sqliteTable('packeta_carriers', {
  id: text('id').primaryKey(),
  countryCode: text('country_code').notNull(),
  name: text('name').notNull(),
  available: integer('available', { mode: 'boolean' }).notNull(),
  apiAllowed: integer('api_allowed', { mode: 'boolean' }).notNull(),
  separateHouseNumber: integer('separate_house_number', { mode: 'boolean' }).notNull(),
  requiresEmail: integer('requires_email', { mode: 'boolean' }).notNull(),
  requiresPhone: integer('requires_phone', { mode: 'boolean' }).notNull(),
  requiresSize: integer('requires_size', { mode: 'boolean' }).notNull(),
  maxWeightGrams: integer('max_weight_grams'),
  currency: text('currency').notNull(),
  rawSafeJson: json('raw_safe_json'),
  syncedAt: integer('synced_at').notNull(),
}, (table) => [index('packeta_carriers_country_idx').on(table.countryCode, table.available, table.apiAllowed)])

export const packetaFeedState = sqliteTable('packeta_feed_state', {
  feedKind: text('feed_kind').notNull(),
  locale: text('locale').notNull(),
  lastSuccessAt: integer('last_success_at'),
  lastAttemptAt: integer('last_attempt_at').notNull(),
  safeError: text('safe_error'),
  payloadHash: text('payload_hash'),
}, (table) => [primaryKey({ columns: [table.feedKind, table.locale] })])

export const shipments = sqliteTable('shipments', {
  id,
  orderId: text('order_id').notNull().unique().references(() => orders.id, { onDelete: 'cascade' }),
  status: text('status').notNull(),
  creationAttempt: integer('creation_attempt').notNull().default(1),
  packetaPacketId: text('packeta_packet_id'),
  barcode: text('barcode'),
  carrierId: text('carrier_id'),
  courierNumber: text('courier_number'),
  labelPath: text('label_path'),
  lastStatusCode: text('last_status_code'),
  lastSyncedAt: integer('last_synced_at'),
  storedUntil: integer('stored_until'),
  safeError: text('safe_error'),
  version: integer('version').notNull().default(1),
  createdAt,
  updatedAt,
}, (table) => [
  uniqueIndex('shipments_packet_unique').on(table.packetaPacketId),
  index('shipments_status_idx').on(table.status),
])

export const shipmentEvents = sqliteTable('shipment_events', {
  id,
  shipmentId: text('shipment_id').notNull().references(() => shipments.id, { onDelete: 'cascade' }),
  source: text('source').notNull(),
  externalCode: text('external_code').notNull(),
  occurredAt: integer('occurred_at').notNull(),
  safeStatusText: text('safe_status_text'),
  externalTrackingCode: text('external_tracking_code').notNull().default(''),
  dataJson: json('data_json'),
}, (table) => [
  unique('shipment_event_dedupe_unique').on(table.shipmentId, table.source, table.externalCode, table.occurredAt, table.externalTrackingCode),
  index('shipment_events_shipment_idx').on(table.shipmentId, table.occurredAt),
])

export const invoices = sqliteTable('invoices', {
  id,
  orderId: text('order_id').notNull().unique().references(() => orders.id, { onDelete: 'restrict' }),
  invoiceNumber: text('invoice_number').notNull().unique(),
  status: text('status').notNull(),
  artifactStatus: text('artifact_status').notNull(),
  locale: text('locale').notNull(),
  issuedAt: integer('issued_at').notNull(),
  taxableSupplyDate: text('taxable_supply_date').notNull(),
  supplierSnapshotJson: json('supplier_snapshot_json'),
  customerSnapshotJson: json('customer_snapshot_json'),
  deliverySnapshotJson: json('delivery_snapshot_json'),
  currency: text('currency').notNull(),
  subtotalMinor: money('subtotal_minor'),
  shippingMinor: money('shipping_minor'),
  vatMinor: money('vat_minor'),
  totalMinor: money('total_minor'),
  vatRateBps: integer('vat_rate_bps').notNull(),
  vatPayer: integer('vat_payer', { mode: 'boolean' }).notNull(),
  paymentReference: text('payment_reference'),
  pdfPath: text('pdf_path'),
  createdAt,
})

export const invoiceItems = sqliteTable('invoice_items', {
  id,
  invoiceId: text('invoice_id').notNull().references(() => invoices.id, { onDelete: 'restrict' }),
  kind: text('kind').notNull(),
  descriptionJson: json('description_json'),
  quantity: integer('quantity').notNull(),
  unitGrossMinor: money('unit_gross_minor'),
  lineGrossMinor: money('line_gross_minor'),
  lineNetMinor: money('line_net_minor'),
  lineVatMinor: money('line_vat_minor'),
  vatRateBps: integer('vat_rate_bps').notNull(),
  sortOrder: integer('sort_order').notNull(),
}, (table) => [index('invoice_items_invoice_sort_idx').on(table.invoiceId, table.sortOrder)])

export const invoiceSequences = sqliteTable('invoice_sequences', {
  year: integer('year').primaryKey(),
  nextNumber: integer('next_number').notNull(),
})

export const adminSessions = sqliteTable('admin_sessions', {
  idHash: text('id_hash').primaryKey(),
  email: text('email').notNull(),
  name: text('name').notNull(),
  csrfContextHash: text('csrf_context_hash').notNull(),
  createdAt,
  lastSeenAt: integer('last_seen_at').notNull(),
  idleExpiresAt: integer('idle_expires_at').notNull(),
  absoluteExpiresAt: integer('absolute_expires_at').notNull(),
  revokedAt: integer('revoked_at'),
}, (table) => [
  index('admin_sessions_idle_expiry_idx').on(table.idleExpiresAt),
  index('admin_sessions_absolute_expiry_idx').on(table.absoluteExpiresAt),
])

export const emails = sqliteTable('emails', {
  id,
  orderId: text('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  type: text('type').notNull(),
  locale: text('locale').notNull(),
  toEmail: text('to_email').notNull(),
  fromEmail: text('from_email').notNull(),
  subject: text('subject').notNull().default(''),
  textBody: text('text_body').notNull().default(''),
  htmlBody: text('html_body').notNull().default(''),
  status: text('status').notNull(),
  attemptCount: integer('attempt_count').notNull().default(0),
  providerMessageId: text('provider_message_id'),
  safeError: text('safe_error'),
  nextAttemptAt: integer('next_attempt_at'),
  sentAt: integer('sent_at'),
  manualResend: integer('manual_resend', { mode: 'boolean' }).notNull().default(false),
  createdAt,
  updatedAt,
}, (table) => [
  index('emails_order_idx').on(table.orderId, table.createdAt),
  index('emails_unsent_idx').on(table.status, table.nextAttemptAt),
])

export const emailAttempts = sqliteTable('email_attempts', {
  id,
  emailId: text('email_id').notNull().references(() => emails.id, { onDelete: 'cascade' }),
  attemptNumber: integer('attempt_number').notNull(),
  startedAt: integer('started_at').notNull(),
  finishedAt: integer('finished_at'),
  status: text('status').notNull(),
  safeError: text('safe_error'),
  providerMessageId: text('provider_message_id'),
}, (table) => [unique('email_attempt_number_unique').on(table.emailId, table.attemptNumber)])

export const jobs = sqliteTable('jobs', {
  id,
  type: text('type').notNull(),
  dedupeKey: text('dedupe_key').notNull().unique(),
  payloadJson: json('payload_json'),
  status: text('status').notNull(),
  resultCode: text('result_code'),
  dispatchState: text('dispatch_state'),
  dispatchMarkedAt: integer('dispatch_marked_at'),
  attemptCount: integer('attempt_count').notNull().default(0),
  maxAttempts: integer('max_attempts').notNull().default(8),
  runAt: integer('run_at').notNull(),
  lockedAt: integer('locked_at'),
  lockedBy: text('locked_by'),
  leaseToken: text('lease_token'),
  leaseExpiresAt: integer('lease_expires_at'),
  lastSafeError: text('last_safe_error'),
  createdAt,
  updatedAt,
}, (table) => [
  uniqueIndex('jobs_lease_token_unique').on(table.leaseToken),
  index('jobs_active_run_idx').on(table.status, table.runAt),
  index('jobs_lease_expiry_idx').on(table.status, table.leaseExpiresAt),
  index('jobs_type_status_idx').on(table.type, table.status),
])

export const rateLimits = sqliteTable('rate_limits', {
  keyHash: text('key_hash').notNull(),
  bucketStartedAt: integer('bucket_started_at').notNull(),
  count: integer('count').notNull(),
  expiresAt: integer('expires_at').notNull(),
}, (table) => [
  primaryKey({ columns: [table.keyHash, table.bucketStartedAt] }),
  index('rate_limits_expiry_idx').on(table.expiresAt),
])

export const productsRelations = relations(products, ({ many }) => ({
  translations: many(productTranslations),
  variants: many(variants),
}))
export const variantsRelations = relations(variants, ({ one, many }) => ({
  product: one(products, { fields: [variants.productId], references: [products.id] }),
  translations: many(variantTranslations),
}))
export const ordersRelations = relations(orders, ({ many, one }) => ({
  items: many(orderItems),
  events: many(orderEvents),
  notes: many(orderNotes),
  accessTokens: many(orderAccessTokens),
  emails: many(emails),
  shipment: one(shipments),
  invoice: one(invoices),
}))
