import { randomUUID } from 'node:crypto'
import { and, eq } from 'drizzle-orm'
import nodemailer from 'nodemailer'
import type {
  AdminEmailPreview,
  EmailType,
  PricedItem,
} from '../../shared/types/api'
import { getDatabase, transaction } from '../database/client'
import { emailAttempts, emails, jobs, orderItems, orders, shipments } from '../database/schema'
import { ConfigurationError } from '../utils/config'
import { getIssuedInvoiceByOrder } from './invoices'
import { getInvoicePdf } from './invoicePdf'
import { mintOrderToken, orderManagementUrl } from './orderAccess'
import { renderEmail, type EmailOrder } from './emailTemplates'

export type EmailPreview = AdminEmailPreview & {
  envelopeFrom: string
  displayFrom: string
  replyTo: string
}

export type MailTransport = {
  sendMail(message: {
    from: { name: string, address: string }
    to: string
    replyTo: string
    envelope: { from: string, to: string }
    subject: string
    text: string
    html: string
    attachments?: Array<{ filename: string, content: Buffer, contentType: string }>
  }): Promise<{ messageId?: string }>
}

type ProductSnapshot = { version: 1, sortOrder: number, item: PricedItem }

const LINK_EMAIL_TYPES = new Set<EmailType>([
  'order_confirmation',
  'payment_received',
  'shipment_shipped',
  'shipment_ready_for_pickup',
  'shipment_delivered',
  'tracking_link',
])

function required(name: string): string {
  const value = process.env[name]?.trim()
  if (!value) throw new ConfigurationError(name)
  return value
}

function createSmtpTransport(): MailTransport {
  const port = Number(required('SMTP_PORT'))
  const secureValue = required('SMTP_SECURE')
  if (!Number.isSafeInteger(port) || port < 1 || port > 65535 || !['true', 'false'].includes(secureValue)) {
    throw new ConfigurationError(secureValue === 'true' || secureValue === 'false' ? 'SMTP_PORT' : 'SMTP_SECURE')
  }
  return nodemailer.createTransport({
    host: required('SMTP_HOST'),
    port,
    secure: secureValue === 'true',
    auth: { user: required('SMTP_USER'), pass: required('SMTP_PASSWORD') },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  }) as MailTransport
}

function emailOrder(orderId: string): EmailOrder {
  const database = getDatabase()
  const order = database.select().from(orders).where(eq(orders.id, orderId)).get()
  if (!order) throw new Error('order_not_found')
  const items = database.select().from(orderItems).where(eq(orderItems.orderId, orderId)).all()
    .map((row) => JSON.parse(row.productSnapshotJson) as ProductSnapshot)
    .sort((left, right) => left.sortOrder - right.sortOrder)
    .map((snapshot) => snapshot.item)
  const locale = order.locale as EmailOrder['locale']
  let delivery: EmailOrder['delivery']
  if (order.deliveryMethod === 'packeta_address') {
    const snapshot = JSON.parse(order.deliveryAddressJson || '') as { version: 1, address: NonNullable<EmailOrder['delivery']['address']> }
    delivery = {
      method: 'packeta_address',
      countryCode: order.deliveryCountry as EmailOrder['delivery']['countryCode'],
      destinationLabel: `${snapshot.address.street} ${snapshot.address.houseNumber}, ${snapshot.address.postalCode} ${snapshot.address.city}`,
      address: snapshot.address,
      homeCarrier: null,
    }
    if (order.homeCarrierSnapshotJson) {
      const carrier = JSON.parse(order.homeCarrierSnapshotJson) as { version: 1, carrier: { id: string, name: string } }
      delivery.homeCarrier = { id: carrier.carrier.id, name: carrier.carrier.name }
    }
  } else {
    const snapshot = JSON.parse(order.packetaPointSnapshotJson || '') as {
      version: 1
      point: NonNullable<EmailOrder['delivery']['point']>
    }
    delivery = {
      method: order.deliveryMethod as EmailOrder['delivery']['method'],
      countryCode: order.deliveryCountry as EmailOrder['delivery']['countryCode'],
      destinationLabel: `${snapshot.point.name}, ${snapshot.point.street}, ${snapshot.point.postalCode} ${snapshot.point.city}`,
      point: {
        id: snapshot.point.id,
        name: snapshot.point.name,
        street: snapshot.point.street,
        city: snapshot.point.city,
        postalCode: snapshot.point.postalCode,
      },
      homeCarrier: null,
    }
  }
  const shipment = database.select().from(shipments).where(eq(shipments.orderId, orderId)).get()
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    locale,
    items,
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
    paymentReference: order.paymentReference,
    paymentStatus: order.paymentStatus as EmailOrder['paymentStatus'],
    paidAt: order.paidAt === null ? null : new Date(order.paidAt).toISOString(),
    refundedAt: order.refundedAt === null ? null : new Date(order.refundedAt).toISOString(),
    shipment: shipment ? {
      status: shipment.status,
      packetaPacketId: shipment.packetaPacketId,
      barcode: shipment.barcode,
      courierNumber: shipment.courierNumber,
      storedUntil: shipment.storedUntil === null ? null : new Date(shipment.storedUntil).toISOString(),
    } : null,
    supportEmail: process.env.COMPANY_EMAIL?.trim() || undefined,
  }
}

function storedSender(emailId: string): { displayFrom: string, replyTo: string } {
  const row = getDatabase().$client.prepare('SELECT display_from, reply_to FROM emails WHERE id = ?')
    .get(emailId) as { display_from: string, reply_to: string | null } | undefined
  if (!row?.display_from || !row.reply_to) throw new Error('configuration_error: email_sender_snapshot')
  return { displayFrom: row.display_from, replyTo: row.reply_to }
}

async function ensureRendered(emailId: string): Promise<void> {
  const database = getDatabase()
  const current = database.select().from(emails).where(eq(emails.id, emailId)).get()
  if (!current || (current.subject && current.textBody && current.htmlBody)) return
  const type = current.type as EmailType
  const order = emailOrder(current.orderId)
  const invoice = type === 'payment_received' ? await getIssuedInvoiceByOrder(current.orderId) : undefined
  transaction((tx) => {
    const latest = tx.select().from(emails).where(eq(emails.id, emailId)).get()
    if (!latest || (latest.subject && latest.textBody && latest.htmlBody)) return
    const access = LINK_EMAIL_TYPES.has(type)
      ? mintOrderToken(tx, { orderId: latest.orderId, purpose: 'email' })
      : null
    const manageUrl = access?.manageUrl ?? orderManagementUrl(order.orderNumber, order.locale)
    const rendered = renderEmail(order, type, manageUrl, invoice ?? undefined)
    tx.update(emails).set({
      subject: rendered.subject,
      textBody: rendered.textBody,
      htmlBody: rendered.htmlBody,
      updatedAt: Date.now(),
    }).where(eq(emails.id, emailId)).run()
  })
}

function safeSmtpError(error: unknown): string {
  if (error instanceof ConfigurationError) return `${error.code}: ${error.setting}`.slice(0, 500)
  if (error instanceof Error && /^(?:invoice_|order_|validation_|configuration_)[a-z0-9_:-]*$/.test(error.message)) {
    return error.message.slice(0, 500)
  }
  return 'smtp_send_failed'
}

function beginAttempt(emailId: string): { attemptId: string, attemptNumber: number } {
  return transaction((tx) => {
    const email = tx.select().from(emails).where(eq(emails.id, emailId)).get()
    if (!email) throw new Error('email_not_found')
    if (email.status === 'sent') throw new Error('email_already_sent')
    if (email.attemptCount >= 8) throw new Error('permanent:email_attempts_exhausted')
    const attemptNumber = email.attemptCount + 1
    const now = Date.now()
    const attemptId = randomUUID()
    tx.insert(emailAttempts).values({
      id: attemptId,
      emailId,
      attemptNumber,
      startedAt: now,
      finishedAt: null,
      status: 'sending',
      safeError: null,
      providerMessageId: null,
    }).run()
    tx.update(emails).set({
      status: 'sending',
      attemptCount: attemptNumber,
      safeError: null,
      nextAttemptAt: null,
      updatedAt: now,
    }).where(and(eq(emails.id, emailId), eq(emails.attemptCount, email.attemptCount))).run()
    return { attemptId, attemptNumber }
  })
}

function finishAttempt(attemptId: string, emailId: string, outcome: 'sent' | 'failed', safeError: string | null, providerMessageId: string | null): void {
  transaction((tx) => {
    const now = Date.now()
    tx.update(emailAttempts).set({
      finishedAt: now,
      status: outcome,
      safeError,
      providerMessageId,
    }).where(eq(emailAttempts.id, attemptId)).run()
    tx.update(emails).set({
      status: outcome,
      providerMessageId: providerMessageId ?? undefined,
      safeError,
      nextAttemptAt: outcome === 'failed' ? now : null,
      sentAt: outcome === 'sent' ? now : null,
      updatedAt: now,
    }).where(eq(emails.id, emailId)).run()
  })
}

export async function processEmailJob(jobId: string, transport?: MailTransport): Promise<void> {
  const database = getDatabase()
  const job = database.select().from(jobs).where(eq(jobs.id, jobId)).get()
  if (!job || job.type !== 'email') throw new Error('validation_email_job')
  const payload = JSON.parse(job.payloadJson) as { emailId?: unknown }
  if (typeof payload.emailId !== 'string') throw new Error('validation_email_job_payload')
  let email = database.select().from(emails).where(eq(emails.id, payload.emailId)).get()
  if (!email) throw new Error('validation_email_not_found')
  if (email.status === 'sent') return
  const sender = storedSender(email.id)
  await ensureRendered(email.id)
  email = database.select().from(emails).where(eq(emails.id, email.id)).get()!
  const attempt = beginAttempt(email.id)
  try {
    const mailTransport = transport ?? createSmtpTransport()
    const attachments = email.type === 'payment_received'
      ? [{
          filename: `${(await getIssuedInvoiceByOrder(email.orderId))?.number || 'invoice'}.pdf`,
          content: await getInvoicePdf(email.orderId),
          contentType: 'application/pdf',
        }]
      : undefined
    const result = await mailTransport.sendMail({
      from: { name: sender.displayFrom, address: email.fromEmail },
      to: email.toEmail,
      replyTo: sender.replyTo,
      envelope: { from: email.fromEmail, to: email.toEmail },
      subject: email.subject,
      text: email.textBody,
      html: email.htmlBody,
      attachments,
    })
    finishAttempt(attempt.attemptId, email.id, 'sent', null, result.messageId?.slice(0, 500) || null)
  } catch (error) {
    const safeError = safeSmtpError(error)
    finishAttempt(attempt.attemptId, email.id, 'failed', safeError, null)
    throw new Error(safeError)
  }
}

export async function getEmailPreview(emailId: string): Promise<EmailPreview> {
  const database = getDatabase()
  const email = database.select().from(emails).where(eq(emails.id, emailId)).get()
  if (!email) throw new Error('email_not_found')
  const sender = database.$client.prepare('SELECT display_from, reply_to FROM emails WHERE id = ?')
    .get(emailId) as { display_from: string, reply_to: string | null }
  return {
    id: email.id,
    orderId: email.orderId,
    type: email.type as EmailType,
    status: email.status as AdminEmailPreview['status'],
    toEmail: email.toEmail,
    fromEmail: email.fromEmail,
    envelopeFrom: email.fromEmail,
    displayFrom: sender.display_from,
    replyTo: sender.reply_to ?? '',
    subject: email.subject,
    textBody: email.textBody,
    htmlBody: email.htmlBody,
    attemptCount: email.attemptCount,
    sentAt: email.sentAt === null ? null : new Date(email.sentAt).toISOString(),
    safeError: email.safeError,
    manualResend: email.manualResend,
  }
}
