import { createHmac, timingSafeEqual } from 'node:crypto'
import { and, eq } from 'drizzle-orm'
import { quoteRequestSchema } from '../../shared/schemas/api'
import type {
  PriceBreakdown,
  PricedItem,
  QuoteRequest,
  QuoteResponse,
} from '../../shared/types/api'
import { getDatabase } from '../database/client'
import {
  packetaCarriers,
  packetaFeedState,
  packetaPoints,
  productTranslations,
  products,
  variantTranslations,
  variants,
} from '../database/schema'
import { ConfigurationError, getPricingConfig } from '../utils/config'

const HOUR_MS = 60 * 60 * 1000
const QUOTE_LIFETIME_MS = 15 * 60 * 1000

export type GrossLine = {
  kind: 'product' | 'shipping'
  quantity: number
  unitGrossMinor: number
  lineGrossMinor: number
  sortOrder: number
}

export type TaxLine = GrossLine & {
  lineNetMinor: number
  lineVatMinor: number
  vatRateBps: number
}

export function calculateTaxLines(
  lines: GrossLine[],
  vatPayer: boolean,
  vatRateBps: number,
): {
  lines: TaxLine[]
  subtotalMinor: number
  shippingMinor: number
  vatMinor: number
  totalMinor: number
} {
  if (!Number.isSafeInteger(vatRateBps) || vatRateBps < 0 || vatRateBps > 10000) {
    throw new ConfigurationError('VAT_RATE_BPS')
  }
  const taxLines = lines.map((line) => {
    if (!Number.isSafeInteger(line.lineGrossMinor) || line.lineGrossMinor < 0) {
      throw new PricingError('invalid_price', 500)
    }
    const lineNetMinor = vatPayer
      ? Math.round(line.lineGrossMinor / (1 + vatRateBps / 10000))
      : line.lineGrossMinor
    return {
      ...line,
      lineNetMinor,
      lineVatMinor: line.lineGrossMinor - lineNetMinor,
      vatRateBps: vatPayer ? vatRateBps : 0,
    }
  })
  const subtotalMinor = taxLines.filter((line) => line.kind === 'product').reduce((sum, line) => sum + line.lineGrossMinor, 0)
  const shippingMinor = taxLines.filter((line) => line.kind === 'shipping').reduce((sum, line) => sum + line.lineGrossMinor, 0)
  const vatMinor = taxLines.reduce((sum, line) => sum + line.lineVatMinor, 0)
  return {
    lines: taxLines,
    subtotalMinor,
    shippingMinor,
    vatMinor,
    totalMinor: subtotalMinor + shippingMinor,
  }
}

export class PricingError extends Error {
  constructor(
    readonly code: string,
    readonly statusCode: number = 422,
    readonly fields?: Record<string, string[]>,
  ) {
    super(code)
    this.name = 'PricingError'
  }
}

function money(amountMinor: number): { amountMinor: number, currency: 'CZK' } {
  return { amountMinor, currency: 'CZK' }
}

function quoteSecret(): string {
  const secret = process.env.SESSION_SECRET
  if (!secret || Buffer.byteLength(secret, 'utf8') < 32) throw new ConfigurationError('SESSION_SECRET')
  return secret
}

function sign(value: string, secret: string): string {
  return createHmac('sha256', secret).update(value).digest('base64url')
}

function canonicalDelivery(delivery: QuoteRequest['delivery']) {
  if (!delivery) return null
  if (delivery.method === 'packeta_address') {
    return {
      method: delivery.method,
      countryCode: delivery.countryCode,
      address: delivery.address,
    }
  }
  return {
    method: delivery.method,
    countryCode: delivery.countryCode,
    pointId: delivery.pointId,
  }
}

export async function createQuote(input: QuoteRequest): Promise<QuoteResponse> {
  const priced = await priceCart(input)
  const parsed = quoteRequestSchema.parse(input)
  const issuedAt = Date.now()
  const expiresAt = issuedAt + QUOTE_LIFETIME_MS
  const canonicalItems = new Map<string, number>()
  for (const item of parsed.items) {
    canonicalItems.set(item.variantId, (canonicalItems.get(item.variantId) ?? 0) + item.quantity)
  }
  const payload = {
    version: 1,
    items: Array.from(canonicalItems, ([variantId, quantity]) => ({ variantId, quantity }))
      .sort((a, b) => a.variantId.localeCompare(b.variantId)),
    delivery: canonicalDelivery(parsed.delivery),
    issuedAt,
    expiresAt,
  }
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const quoteId = `${encoded}.${sign(encoded, quoteSecret())}`
  return {
    ...priced,
    quoteId,
    expiresAt: new Date(expiresAt).toISOString(),
  }
}

export function verifyQuoteToken(quoteId: string): {
  version: 1
  items: QuoteRequest['items']
  delivery: QuoteRequest['delivery'] | null
  issuedAt: number
  expiresAt: number
} {
  const [encoded, suppliedSignature, extra] = quoteId.split('.')
  if (!encoded || !suppliedSignature || extra) throw new PricingError('invalid_quote', 400)
  const secrets = [process.env.SESSION_SECRET, process.env.SESSION_PREVIOUS_SECRET]
    .filter((secret): secret is string => Boolean(secret && Buffer.byteLength(secret, 'utf8') >= 32))
  const valid = secrets.some((secret) => {
    const expected = Buffer.from(sign(encoded, secret))
    const supplied = Buffer.from(suppliedSignature)
    return expected.length === supplied.length && timingSafeEqual(expected, supplied)
  })
  if (!valid) throw new PricingError('invalid_quote', 400)
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'))
    if (payload.version !== 1 || !Number.isSafeInteger(payload.expiresAt) || payload.expiresAt <= Date.now()) {
      throw new PricingError('quote_expired', 409)
    }
    quoteRequestSchema.parse({ locale: 'cs', items: payload.items, delivery: payload.delivery ?? undefined })
    return payload
  } catch (error) {
    if (error instanceof PricingError) throw error
    throw new PricingError('invalid_quote', 400)
  }
}

export async function priceCart(input: QuoteRequest): Promise<Omit<QuoteResponse, 'quoteId' | 'expiresAt'>> {
  const parsed = quoteRequestSchema.parse(input)
  const config = getPricingConfig()
  const database = getDatabase()
  const quantities = new Map<string, number>()
  const order: string[] = []
  for (const item of parsed.items) {
    if (!quantities.has(item.variantId)) order.push(item.variantId)
    quantities.set(item.variantId, (quantities.get(item.variantId) ?? 0) + item.quantity)
  }

  const items: PricedItem[] = []
  const grossLines: GrossLine[] = []
  for (const [index, variantId] of order.entries()) {
    const row = database.select({
      variant: variants,
      product: products,
      translation: variantTranslations,
      productTranslation: productTranslations,
    }).from(variants)
      .innerJoin(products, eq(variants.productId, products.id))
      .innerJoin(variantTranslations, and(eq(variantTranslations.variantId, variants.id), eq(variantTranslations.locale, parsed.locale)))
      .innerJoin(productTranslations, and(eq(productTranslations.productId, products.id), eq(productTranslations.locale, parsed.locale)))
      .where(eq(variants.id, variantId))
      .get()
    if (!row) throw new PricingError('unknown_variant', 422, { items: ['Unknown variant'] })
    if (!row.variant.available || !row.product.active) {
      throw new PricingError('variant_unavailable', 409, { items: ['Variant is unavailable'] })
    }
    const quantity = quantities.get(variantId)!
    if (quantity > row.variant.maxQuantity || quantity > 10) {
      throw new PricingError('quantity_limit', 422, { items: ['Maximum quantity exceeded'] })
    }
    if (row.variant.currency !== 'CZK') throw new PricingError('invalid_price', 500)
    const lineTotalMinor = row.variant.currentPriceMinor * quantity
    if (!Number.isSafeInteger(lineTotalMinor)) throw new PricingError('invalid_price', 500)
    items.push({
      variantId,
      productId: row.product.id,
      modelId: row.variant.modelId,
      colourId: row.variant.colourId,
      name: row.productTranslation.name,
      modelLabel: row.translation.modelLabel,
      colourLabel: row.translation.colourLabel,
      swatch: row.variant.swatch,
      quantity,
      unitList: money(row.variant.listPriceMinor),
      unitCurrent: money(row.variant.currentPriceMinor),
      lineTotal: money(lineTotalMinor),
    })
    grossLines.push({
      kind: 'product',
      quantity,
      unitGrossMinor: row.variant.currentPriceMinor,
      lineGrossMinor: lineTotalMinor,
      sortOrder: index,
    })
  }
  const subtotalMinor = grossLines.reduce((sum, line) => sum + line.lineGrossMinor, 0)
  const warnings: Array<{ code: 'feed_stale' }> = []
  if (!parsed.delivery) {
    return { items, subtotal: money(subtotalMinor), delivery: null, totals: null, warnings }
  }

  const delivery = parsed.delivery
  if (!config.countries.includes(delivery.countryCode)) throw new PricingError('delivery_unavailable')
  const shippingMinor = config.shippingRates[delivery.method][delivery.countryCode]
  if (typeof shippingMinor !== 'number' || !Number.isSafeInteger(shippingMinor) || shippingMinor < 0) throw new PricingError('delivery_unavailable')
  let destinationLabel: string
  if (delivery.method === 'packeta_address') {
    const carrierId = config.homeCarrierIds[delivery.countryCode]
    if (!carrierId) throw new PricingError('delivery_unavailable')
    const carriers = database.select().from(packetaCarriers).where(and(
      eq(packetaCarriers.id, carrierId),
      eq(packetaCarriers.countryCode, delivery.countryCode),
      eq(packetaCarriers.available, true),
      eq(packetaCarriers.apiAllowed, true),
    )).limit(2).all()
    const carrier = carriers[0]
    if (carriers.length !== 1 || !carrier) throw new PricingError('delivery_unavailable')
    const feed = database.select().from(packetaFeedState).where(and(
      eq(packetaFeedState.feedKind, 'carrier'),
      eq(packetaFeedState.locale, parsed.locale),
    )).get()
    const syncedAt = feed ? feed.lastSuccessAt ?? 0 : carrier.syncedAt
    const age = Date.now() - syncedAt
    if (age > 72 * HOUR_MS) throw new PricingError('delivery_unavailable')
    if (age > 24 * HOUR_MS) warnings.push({ code: 'feed_stale' })
    destinationLabel = `${delivery.address.street} ${delivery.address.houseNumber}, ${delivery.address.city}`
  } else {
    const kind = delivery.method === 'packeta_box' ? 'box' : 'branch'
    const point = database.select().from(packetaPoints).where(and(
      eq(packetaPoints.kind, kind),
      eq(packetaPoints.id, delivery.pointId),
      eq(packetaPoints.locale, parsed.locale),
      eq(packetaPoints.countryCode, delivery.countryCode),
      eq(packetaPoints.active, true),
      eq(packetaPoints.displayFrontend, true),
    )).get()
    if (!point) throw new PricingError('delivery_unavailable')
    const feed = database.select().from(packetaFeedState).where(and(
      eq(packetaFeedState.feedKind, kind),
      eq(packetaFeedState.locale, parsed.locale),
    )).get()
    const syncedAt = feed ? feed.lastSuccessAt ?? 0 : point.syncedAt
    const age = Date.now() - syncedAt
    if (age > 72 * HOUR_MS) throw new PricingError('delivery_unavailable')
    if (age > 24 * HOUR_MS) warnings.push({ code: 'feed_stale' })
    destinationLabel = `${point.name}, ${point.street}, ${point.city}`
  }

  grossLines.push({
    kind: 'shipping',
    quantity: 1,
    unitGrossMinor: shippingMinor,
    lineGrossMinor: shippingMinor,
    sortOrder: grossLines.length,
  })
  const tax = calculateTaxLines(grossLines, config.vatPayer, config.vatRateBps)
  const totals: PriceBreakdown = {
    subtotal: money(tax.subtotalMinor),
    shipping: money(tax.shippingMinor),
    vat: money(tax.vatMinor),
    total: money(tax.totalMinor),
    vatRateBps: config.vatPayer ? config.vatRateBps : 0,
    vatPayer: config.vatPayer,
  }
  const labels = {
    cs: { packeta_box: 'Z-Box', packeta_branch: 'Výdejní místo', packeta_address: 'Doručení na adresu' },
    en: { packeta_box: 'Z-Box', packeta_branch: 'Pickup branch', packeta_address: 'Home delivery' },
  } as const
  return {
    items,
    subtotal: money(tax.subtotalMinor),
    delivery: { method: delivery.method, label: labels[parsed.locale][delivery.method], destinationLabel },
    totals,
    warnings,
  }
}
