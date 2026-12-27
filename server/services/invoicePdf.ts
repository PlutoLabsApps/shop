import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, rm, stat } from 'node:fs/promises'
import { dirname, resolve, sep } from 'node:path'
import fontkit from '@pdf-lib/fontkit'
import { PDFDocument, rgb, type PDFFont } from 'pdf-lib'
import { useStorage } from 'nitropack/runtime'
import { eq } from 'drizzle-orm'
import type { InvoiceSnapshot } from '../../shared/types/api'
import { getDatabase } from '../database/client'
import { invoices } from '../database/schema'

const PAGE_WIDTH = 595.28
const PAGE_HEIGHT = 841.89
const MARGIN = 42
const MAX_PDF_BYTES = 10 * 1024 * 1024

export class InvoiceArtifactError extends Error {
  constructor(readonly code: 'invoice_not_found' | 'invoice_pending' | 'invoice_failed' | 'invoice_artifact_invalid') {
    super(code)
    this.name = 'InvoiceArtifactError'
  }
}

function clean(value: unknown): string {
  return String(value ?? '').replace(/[\u00b7\u22c5]/g, '-')
}

function money(snapshot: InvoiceSnapshot, amountMinor: number): string {
  return new Intl.NumberFormat(snapshot.locale === 'cs' ? 'cs-CZ' : 'en-CZ', {
    style: 'currency',
    currency: snapshot.currency,
  }).format(amountMinor / 100).replace(/\u00a0/g, ' ')
}

async function embeddedFont(document: PDFDocument): Promise<PDFFont> {
  const stored = await useStorage('assets:server').getItemRaw('fonts/NotoSans-Regular.ttf') as ArrayBuffer | Buffer | null
  if (!stored) throw new Error('invoice_font_missing')
  const bytes = Buffer.isBuffer(stored) ? stored : Buffer.from(stored)
  if (!bytes.length) throw new Error('invoice_font_missing')
  document.registerFontkit(fontkit)
  return await document.embedFont(bytes, { subset: true })
}

function storageDirectory(): string {
  const configured = process.env.STORAGE_PATH?.trim()
  if (!configured) throw new Error('configuration_error: STORAGE_PATH')
  const directory = resolve(configured, 'invoices')
  const publicDirectory = resolve('public')
  if (directory === publicDirectory || directory.startsWith(`${publicDirectory}${sep}`)) {
    throw new Error('configuration_error: STORAGE_PATH')
  }
  return directory
}

function expectedPath(invoiceId: string): string {
  if (!/^[0-9a-f-]{36}$/i.test(invoiceId)) throw new Error('validation_invoice_id')
  return resolve(storageDirectory(), `${invoiceId}.pdf`)
}

async function validatePdf(path: string): Promise<Buffer> {
  const details = await stat(path)
  if (!details.isFile() || details.size < 8 || details.size > MAX_PDF_BYTES) {
    throw new InvoiceArtifactError('invoice_artifact_invalid')
  }
  const bytes = await readFile(path)
  if (bytes.subarray(0, 5).toString('ascii') !== '%PDF-') {
    throw new InvoiceArtifactError('invoice_artifact_invalid')
  }
  return bytes
}

export async function writeInvoicePdf(snapshot: InvoiceSnapshot): Promise<string> {
  const document = await PDFDocument.create()
  document.setTitle(clean(`Invoice ${snapshot.number}`))
  document.setAuthor(clean(snapshot.supplier.legalName))
  document.setSubject(clean(`Order ${snapshot.orderNumber}`))
  document.setLanguage(snapshot.locale)
  const font = await embeddedFont(document)
  let page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT])
  let y = PAGE_HEIGHT - MARGIN

  const width = (value: string, size: number) => font.widthOfTextAtSize(clean(value), size)
  const draw = (value: unknown, size = 10, x = MARGIN, colour = rgb(0.1, 0.1, 0.1)) => {
    const text = clean(value)
    page.drawText(text, { x, y, size, font, color: colour, maxWidth: PAGE_WIDTH - x - MARGIN })
    return width(text, size)
  }
  const space = (needed: number) => {
    if (y - needed >= MARGIN) return
    page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT])
    y = PAGE_HEIGHT - MARGIN
  }
  const line = (value = '', size = 10, gap = 15) => {
    space(gap)
    if (value) draw(value, size)
    y -= gap
  }
  const wrapped = (value: unknown, size = 10, indent = 0) => {
    const words = clean(value).split(/\s+/).filter(Boolean)
    let current = ''
    const maximum = PAGE_WIDTH - 2 * MARGIN - indent
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word
      if (current && width(candidate, size) > maximum) {
        space(size + 5)
        draw(current, size, MARGIN + indent)
        y -= size + 5
        current = word
      } else {
        current = candidate
      }
    }
    if (current) {
      space(size + 5)
      draw(current, size, MARGIN + indent)
      y -= size + 5
    }
  }
  const heading = (value: string) => {
    y -= 5
    line(value, 13, 20)
  }
  const row = (label: string, value: string, bold = false) => {
    space(18)
    draw(label, bold ? 11 : 10)
    const text = clean(value)
    draw(text, bold ? 11 : 10, PAGE_WIDTH - MARGIN - width(text, bold ? 11 : 10))
    y -= 17
  }

  const cs = snapshot.locale === 'cs'
  const t = cs ? {
    invoice: 'Faktura', order: 'Objednávka', issued: 'Datum vystavení', taxable: 'Zdanitelné plnění',
    supplier: 'Dodavatel', customer: 'Odběratel', billing: 'Fakturační adresa', delivery: 'Dodací údaje',
    company: 'IČO', vatId: 'DIČ', email: 'E-mail', phone: 'Telefon', payment: 'Platební reference',
    items: 'Položky', quantity: 'Množství', unit: 'Jednotková cena', net: 'Základ daně', vat: 'DPH', gross: 'Cena s DPH',
    subtotal: 'Mezisoučet', shipping: 'Doprava', total: 'Celkem', carrier: 'Dopravce',
  } : {
    invoice: 'Invoice', order: 'Order', issued: 'Issue date', taxable: 'Taxable supply date',
    supplier: 'Supplier', customer: 'Customer', billing: 'Billing address', delivery: 'Delivery details',
    company: 'Company ID', vatId: 'VAT ID', email: 'Email', phone: 'Phone', payment: 'Payment reference',
    items: 'Items', quantity: 'Quantity', unit: 'Unit price', net: 'Net amount', vat: 'VAT', gross: 'Gross amount',
    subtotal: 'Subtotal', shipping: 'Shipping', total: 'Total', carrier: 'Carrier',
  }

  line(`${t.invoice} ${snapshot.number}`, 22, 30)
  row(t.order, snapshot.orderNumber)
  row(t.issued, new Intl.DateTimeFormat(cs ? 'cs-CZ' : 'en-CZ', { timeZone: 'UTC' }).format(new Date(snapshot.issuedAt)))
  row(t.taxable, snapshot.taxableSupplyDate)
  heading(t.supplier)
  wrapped(snapshot.supplier.legalName, 11)
  wrapped(snapshot.supplier.address)
  line(`${t.company}: ${snapshot.supplier.companyId}`)
  if (snapshot.supplier.vatId) line(`${t.vatId}: ${snapshot.supplier.vatId}`)
  line(`${t.email}: ${snapshot.supplier.email}`)
  if (snapshot.supplier.nonVatPayerWording) wrapped(snapshot.supplier.nonVatPayerWording)
  heading(t.customer)
  wrapped(`${snapshot.customer.firstName} ${snapshot.customer.lastName}`, 11)
  if (snapshot.customer.companyName) wrapped(snapshot.customer.companyName)
  if (snapshot.customer.companyId) line(`${t.company}: ${snapshot.customer.companyId}`)
  if (snapshot.customer.vatId) line(`${t.vatId}: ${snapshot.customer.vatId}`)
  line(`${t.email}: ${snapshot.customer.email}`)
  line(`${t.phone}: ${snapshot.customer.phone}`)
  line(t.billing, 10, 18)
  const billing = snapshot.billingAddress
  wrapped(`${billing.street} ${billing.houseNumber}${billing.addressLine2 ? `, ${billing.addressLine2}` : ''}, ${billing.postalCode} ${billing.city}, ${billing.countryCode}`)
  heading(t.delivery)
  wrapped(snapshot.delivery.destinationLabel)
  if (snapshot.delivery.address) {
    const address = snapshot.delivery.address
    wrapped(`${address.street} ${address.houseNumber}${address.addressLine2 ? `, ${address.addressLine2}` : ''}, ${address.postalCode} ${address.city}, ${address.countryCode}`)
  }
  if (snapshot.delivery.point) {
    const point = snapshot.delivery.point
    wrapped(`${point.name}, ${point.street}, ${point.postalCode} ${point.city}, ${snapshot.delivery.countryCode}`)
  }
  if (snapshot.delivery.homeCarrier) line(`${t.carrier}: ${snapshot.delivery.homeCarrier.name}`)
  if (snapshot.paymentReference) line(`${t.payment}: ${snapshot.paymentReference}`)
  heading(t.items)
  for (const item of snapshot.items) {
    space(74)
    wrapped(item.description, 11)
    line(`${t.quantity}: ${item.quantity}`)
    line(`${t.unit}: ${money(snapshot, item.unitGrossMinor)}`)
    line(`${t.net}: ${money(snapshot, item.lineNetMinor)}`)
    line(`${t.vat} ${item.vatRateBps / 100} %: ${money(snapshot, item.lineVatMinor)}`)
    line(`${t.gross}: ${money(snapshot, item.lineGrossMinor)}`)
    y -= 5
  }
  y -= 5
  row(t.subtotal, money(snapshot, snapshot.subtotalMinor))
  row(t.shipping, money(snapshot, snapshot.shippingMinor))
  row(t.vat, money(snapshot, snapshot.vatMinor))
  row(t.total, money(snapshot, snapshot.totalMinor), true)

  const bytes = await document.save()
  if (bytes.byteLength > MAX_PDF_BYTES || Buffer.from(bytes).subarray(0, 5).toString('ascii') !== '%PDF-') {
    throw new Error('invoice_pdf_invalid')
  }
  const path = expectedPath(snapshot.id)
  await mkdir(dirname(path), { recursive: true, mode: 0o700 })
  const temporary = `${path}.${randomUUID()}.tmp`
  try {
    await writeFilePrivate(temporary, bytes)
    await validatePdf(temporary)
    await rename(temporary, path)
  } catch (error) {
    await rm(temporary, { force: true }).catch(() => undefined)
    throw error
  }
  return path
}

async function writeFilePrivate(path: string, bytes: Uint8Array): Promise<void> {
  const { writeFile } = await import('node:fs/promises')
  await writeFile(path, bytes, { mode: 0o600, flag: 'wx' })
}

export async function getInvoicePdf(orderId: string): Promise<Buffer> {
  const row = getDatabase().select({
    id: invoices.id,
    artifactStatus: invoices.artifactStatus,
    pdfPath: invoices.pdfPath,
  }).from(invoices).where(eq(invoices.orderId, orderId)).get()
  if (!row) throw new InvoiceArtifactError('invoice_not_found')
  if (row.artifactStatus === 'pending') throw new InvoiceArtifactError('invoice_pending')
  if (row.artifactStatus === 'failed') throw new InvoiceArtifactError('invoice_failed')
  if (!row.pdfPath || row.pdfPath !== expectedPath(row.id)) {
    throw new InvoiceArtifactError('invoice_artifact_invalid')
  }
  try {
    return await validatePdf(row.pdfPath)
  } catch (error) {
    if (error instanceof InvoiceArtifactError) throw error
    throw new InvoiceArtifactError('invoice_artifact_invalid')
  }
}
