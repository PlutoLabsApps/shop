import { randomUUID } from 'node:crypto'
import { and, asc, eq } from 'drizzle-orm'
import { addressSchema, customerSchema } from '../../shared/schemas/api'
import type {
  AdminOrderDetail,
  CustomerInput,
  InvoiceLineSnapshot,
  InvoiceSnapshot,
  InvoiceSupplierSnapshot,
  PricedItem,
} from '../../shared/types/api'
import { getDatabase, transaction, type DbExecutor } from '../database/client'
import { invoiceItems, invoiceSequences, invoices, orderItems, orders } from '../database/schema'
import { ConfigurationError } from '../utils/config'
import { appendOrderEvent } from './orders'
import { calculateTaxLines, type GrossLine } from './pricing'
import { queueEmail } from './jobs'
import { writeInvoicePdf } from './invoicePdf'

type OrderRow = typeof orders.$inferSelect
type ProductSnapshot = { version: 1, sortOrder: number, weightGrams: number, item: PricedItem }
type AddressSnapshot<T> = { version: 1, address: T }
type PointSnapshot = {
  version: 1
  point: NonNullable<AdminOrderDetail['delivery']['point']> & {
    kind: 'box' | 'branch'
    countryCode: string
  }
}
type CarrierSnapshot = { version: 1, carrier: { id: string, name: string } }

function requiredSeller(name: string, maximum = 500): string {
  const value = process.env[name]?.trim()
  if (!value || value.length > maximum) throw new ConfigurationError(name)
  return value
}

function supplierSnapshot(order: OrderRow): InvoiceSupplierSnapshot {
  const vatId = process.env.COMPANY_VAT_ID?.trim() || null
  if (order.vatPayer && !vatId) throw new ConfigurationError('COMPANY_VAT_ID')
  return {
    legalName: requiredSeller('COMPANY_LEGAL_NAME', 200),
    companyId: requiredSeller('COMPANY_ID', 64),
    address: requiredSeller('COMPANY_ADDRESS', 1000),
    email: requiredSeller('COMPANY_EMAIL', 254),
    vatId: order.vatPayer ? vatId : null,
    nonVatPayerWording: order.vatPayer ? null : order.locale === 'cs' ? 'Neplátce DPH' : 'Not a VAT payer',
  }
}

function customerSnapshot(order: OrderRow): CustomerInput {
  return customerSchema.parse({
    email: order.customerEmail,
    phone: order.customerPhone,
    firstName: order.firstName,
    lastName: order.lastName,
    companyName: order.companyName ?? undefined,
    companyId: order.companyId ?? undefined,
    vatId: order.vatId ?? undefined,
  })
}

function deliverySnapshot(order: OrderRow): AdminOrderDetail['delivery'] {
  const delivery: AdminOrderDetail['delivery'] = {
    method: order.deliveryMethod as AdminOrderDetail['delivery']['method'],
    countryCode: order.deliveryCountry as AdminOrderDetail['delivery']['countryCode'],
    destinationLabel: '',
    homeCarrier: null,
  }
  if (order.deliveryMethod === 'packeta_address') {
    const snapshot = JSON.parse(order.deliveryAddressJson || '') as AddressSnapshot<AdminOrderDetail['delivery']['address']>
    const address = addressSchema.parse(snapshot.address)
    delivery.address = address
    delivery.destinationLabel = `${address.street} ${address.houseNumber}, ${address.postalCode} ${address.city}`
    if (order.homeCarrierSnapshotJson) {
      const carrier = JSON.parse(order.homeCarrierSnapshotJson) as CarrierSnapshot
      delivery.homeCarrier = { id: carrier.carrier.id, name: carrier.carrier.name }
    }
  } else {
    const snapshot = JSON.parse(order.packetaPointSnapshotJson || '') as PointSnapshot
    delivery.point = {
      id: snapshot.point.id,
      name: snapshot.point.name,
      street: snapshot.point.street,
      city: snapshot.point.city,
      postalCode: snapshot.point.postalCode,
    }
    delivery.destinationLabel = `${snapshot.point.name}, ${snapshot.point.street}, ${snapshot.point.postalCode} ${snapshot.point.city}`
  }
  return delivery
}

function productDescription(item: PricedItem): string {
  return [item.name, item.modelLabel, item.colourLabel].filter(Boolean).join(', ')
}

function shippingDescription(order: OrderRow): string {
  const cs = order.locale === 'cs'
  if (order.deliveryMethod === 'packeta_box') return cs ? 'Doprava do výdejního boxu' : 'Parcel box delivery'
  if (order.deliveryMethod === 'packeta_branch') return cs ? 'Doprava na výdejní místo' : 'Pickup point delivery'
  return cs ? 'Doprava na adresu' : 'Home delivery'
}

function nextInvoiceNumber(executor: DbExecutor, year: number): string {
  executor.insert(invoiceSequences).values({ year, nextNumber: 1 }).onConflictDoNothing().run()
  const sequence = executor.select().from(invoiceSequences).where(eq(invoiceSequences.year, year)).get()
  if (!sequence || sequence.nextNumber > 999999) throw new Error('invoice_number_exhausted')
  const updated = executor.update(invoiceSequences).set({ nextNumber: sequence.nextNumber + 1 }).where(and(
    eq(invoiceSequences.year, year),
    eq(invoiceSequences.nextNumber, sequence.nextNumber),
  )).run()
  if (updated.changes !== 1) throw new Error('invoice_sequence_conflict')
  return `INV-${year}-${String(sequence.nextNumber).padStart(6, '0')}`
}

function createIssuedInvoice(orderId: string): { invoiceId: string, artifactStatus: 'pending' | 'ready' | 'failed' } {
  return transaction((tx) => {
    const existing = tx.select({ id: invoices.id, artifactStatus: invoices.artifactStatus })
      .from(invoices).where(eq(invoices.orderId, orderId)).get()
    if (existing) return { invoiceId: existing.id, artifactStatus: existing.artifactStatus as 'pending' | 'ready' | 'failed' }
    const order = tx.select().from(orders).where(eq(orders.id, orderId)).get()
    if (!order) throw new Error('order_not_found')
    const wasPaid = order.paymentStatus === 'paid' || (order.paymentStatus === 'refunded' && order.paidAt !== null)
    if (!wasPaid) throw new Error('validation_order_not_paid')
    const items = tx.select().from(orderItems).where(eq(orderItems.orderId, orderId)).all()
      .map((row) => ({ row, snapshot: JSON.parse(row.productSnapshotJson) as ProductSnapshot }))
      .sort((left, right) => left.snapshot.sortOrder - right.snapshot.sortOrder)
    if (!items.length) throw new Error('validation_order_items_missing')
    const grossLines: GrossLine[] = items.map(({ row, snapshot }) => ({
      kind: 'product',
      quantity: row.quantity,
      unitGrossMinor: row.unitCurrentMinor,
      lineGrossMinor: row.lineTotalMinor,
      sortOrder: snapshot.sortOrder,
    }))
    grossLines.push({
      kind: 'shipping',
      quantity: 1,
      unitGrossMinor: order.shippingMinor,
      lineGrossMinor: order.shippingMinor,
      sortOrder: items.length,
    })
    const tax = calculateTaxLines(grossLines, order.vatPayer, order.vatRateBps)
    if (tax.subtotalMinor !== order.subtotalMinor || tax.shippingMinor !== order.shippingMinor || tax.vatMinor !== order.vatMinor || tax.totalMinor !== order.totalMinor) {
      throw new Error('validation_order_totals_mismatch')
    }
    const now = Date.now()
    const invoiceId = randomUUID()
    const invoiceNumber = nextInvoiceNumber(tx, new Date(now).getUTCFullYear())
    const supplier = supplierSnapshot(order)
    const customer = customerSnapshot(order)
    const delivery = deliverySnapshot(order)
    const billingSnapshot = JSON.parse(order.billingAddressJson) as AddressSnapshot<unknown>
    const billingAddress = addressSchema.parse(billingSnapshot.address)
    tx.insert(invoices).values({
      id: invoiceId,
      orderId,
      invoiceNumber,
      status: 'issued',
      artifactStatus: 'pending',
      locale: order.locale,
      issuedAt: now,
      taxableSupplyDate: new Date(order.paidAt ?? now).toISOString().slice(0, 10),
      supplierSnapshotJson: JSON.stringify(supplier),
      customerSnapshotJson: JSON.stringify({ version: 1, customer, billingAddress }),
      deliverySnapshotJson: JSON.stringify(delivery),
      currency: 'CZK',
      subtotalMinor: order.subtotalMinor,
      shippingMinor: order.shippingMinor,
      vatMinor: order.vatMinor,
      totalMinor: order.totalMinor,
      vatRateBps: order.vatRateBps,
      vatPayer: order.vatPayer,
      paymentReference: order.paymentReference,
      pdfPath: null,
      createdAt: now,
    }).run()
    const descriptions = items.map(({ snapshot }) => productDescription(snapshot.item))
    descriptions.push(shippingDescription(order))
    for (const line of tax.lines) {
      tx.insert(invoiceItems).values({
        id: randomUUID(),
        invoiceId,
        kind: line.kind,
        descriptionJson: JSON.stringify({ version: 1, description: descriptions[line.sortOrder] }),
        quantity: line.quantity,
        unitGrossMinor: line.unitGrossMinor,
        lineGrossMinor: line.lineGrossMinor,
        lineNetMinor: line.lineNetMinor,
        lineVatMinor: line.lineVatMinor,
        vatRateBps: line.vatRateBps,
        sortOrder: line.sortOrder,
      }).run()
    }
    getDatabase().$client.prepare('INSERT INTO invoice_order_snapshots (invoice_id, order_number) VALUES (?, ?)')
      .run(invoiceId, order.orderNumber)
    appendOrderEvent(tx, {
      orderId,
      actor: { actorType: 'system', actorId: null },
      eventType: 'invoice_issued',
      data: { invoiceId },
    })
    return { invoiceId, artifactStatus: 'pending' as const }
  })
}

function safeArtifactError(error: unknown): string {
  if (error instanceof ConfigurationError) return `${error.code}: ${error.setting}`.slice(0, 500)
  const message = error instanceof Error ? error.message : ''
  const code = /^configuration_[a-z0-9_]*: [A-Z][A-Z0-9_]*$/.test(message) || /^[a-z][a-z0-9_:-]{1,100}$/.test(message)
    ? message
    : 'invoice_pdf_generation_failed'
  return code.slice(0, 500)
}

function setArtifact(invoiceId: string, status: 'pending' | 'ready' | 'failed', path: string | null, safeError: string | null): void {
  getDatabase().$client.prepare('UPDATE invoices SET artifact_status = ?, pdf_path = ?, artifact_safe_error = ? WHERE id = ?')
    .run(status, path, safeError, invoiceId)
}

export async function issueInvoice(orderId: string): Promise<{ invoiceId: string, artifactStatus: 'ready' | 'failed' }> {
  const issued = createIssuedInvoice(orderId)
  if (issued.artifactStatus === 'ready') return { invoiceId: issued.invoiceId, artifactStatus: 'ready' }
  try {
    const snapshot = await getIssuedInvoiceByOrder(orderId)
    if (!snapshot || snapshot.id !== issued.invoiceId) throw new Error('invoice_not_found')
    const path = await writeInvoicePdf(snapshot)
    transaction((tx) => {
      const current = tx.select({ artifactStatus: invoices.artifactStatus }).from(invoices)
        .where(eq(invoices.id, issued.invoiceId)).get()
      if (!current) throw new Error('invoice_not_found')
      if (current.artifactStatus === 'ready') return
      setArtifact(issued.invoiceId, 'ready', path, null)
      const email = queueEmail(tx, {
        orderId,
        type: 'payment_received',
        dedupeKey: `email:${orderId}:payment_received:${issued.invoiceId}`,
      })
      appendOrderEvent(tx, {
        orderId,
        actor: { actorType: 'system', actorId: null },
        eventType: 'invoice_ready',
        data: { invoiceId: issued.invoiceId, emailId: email.emailId },
      })
    })
    return { invoiceId: issued.invoiceId, artifactStatus: 'ready' }
  } catch (error) {
    const safeError = safeArtifactError(error)
    transaction((tx) => {
      setArtifact(issued.invoiceId, 'failed', null, safeError)
      appendOrderEvent(tx, {
        orderId,
        actor: { actorType: 'system', actorId: null },
        eventType: 'invoice_failed',
        data: { invoiceId: issued.invoiceId, safeError },
      })
    })
    return { invoiceId: issued.invoiceId, artifactStatus: 'failed' }
  }
}

export async function getIssuedInvoiceByOrder(orderId: string): Promise<InvoiceSnapshot | null> {
  const database = getDatabase()
  const row = database.select().from(invoices).where(eq(invoices.orderId, orderId)).get()
  if (!row) return null
  const storedOrder = database.$client.prepare('SELECT order_number FROM invoice_order_snapshots WHERE invoice_id = ?')
    .get(row.id) as { order_number: string } | undefined
  if (!storedOrder) throw new Error('invoice_order_snapshot_missing')
  const lines = database.select().from(invoiceItems).where(eq(invoiceItems.invoiceId, row.id))
    .orderBy(asc(invoiceItems.sortOrder)).all()
  const storedCustomer = JSON.parse(row.customerSnapshotJson) as {
    version: 1
    customer: CustomerInput
    billingAddress: InvoiceSnapshot['billingAddress']
  }
  return {
    id: row.id,
    orderId: row.orderId,
    orderNumber: storedOrder.order_number,
    number: row.invoiceNumber,
    locale: row.locale as InvoiceSnapshot['locale'],
    issuedAt: new Date(row.issuedAt).toISOString(),
    taxableSupplyDate: row.taxableSupplyDate,
    supplier: JSON.parse(row.supplierSnapshotJson) as InvoiceSupplierSnapshot,
    customer: storedCustomer.customer,
    billingAddress: storedCustomer.billingAddress,
    delivery: JSON.parse(row.deliverySnapshotJson) as AdminOrderDetail['delivery'],
    items: lines.map((line): InvoiceLineSnapshot => ({
      kind: line.kind as InvoiceLineSnapshot['kind'],
      description: (JSON.parse(line.descriptionJson) as { version: 1, description: string }).description,
      quantity: line.quantity,
      unitGrossMinor: line.unitGrossMinor,
      lineGrossMinor: line.lineGrossMinor,
      lineNetMinor: line.lineNetMinor,
      lineVatMinor: line.lineVatMinor,
      vatRateBps: line.vatRateBps,
      sortOrder: line.sortOrder,
    })),
    currency: 'CZK',
    subtotalMinor: row.subtotalMinor,
    shippingMinor: row.shippingMinor,
    vatMinor: row.vatMinor,
    totalMinor: row.totalMinor,
    vatRateBps: row.vatRateBps,
    vatPayer: row.vatPayer,
    paymentReference: row.paymentReference,
    artifactStatus: row.artifactStatus as InvoiceSnapshot['artifactStatus'],
  }
}
