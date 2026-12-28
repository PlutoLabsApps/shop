import { createHash } from 'node:crypto'
import { and, eq } from 'drizzle-orm'
import { getDatabase, transaction } from '../../database/client.ts'
import { packetaCarriers, packetaFeedState, packetaPoints } from '../../database/schema.ts'
import { getPricingConfig, shippingCountries } from '../../utils/config.ts'
import {
  FEED_MAX_BYTES,
  FEED_TIMEOUT_MS,
  getConfiguredHomeCarrierIds,
  getPacketaFeedApiKey,
  PACKETA_FEED_ORIGIN,
} from './config.ts'

export type FeedKind = 'box' | 'branch' | 'carrier'
export type FeedScheduleMode = 'standard' | 'seasonal_hourly'

type FeedPoint = {
  kind: 'box' | 'branch'
  id: string
  locale: 'cs' | 'en'
  countryCode: 'CZ' | 'SK'
  name: string
  street: string
  city: string
  postalCode: string
  latitude: number
  longitude: number
  active: boolean
  displayFrontend: boolean
  wheelchairAccessible: boolean | null
  maxWeightGrams: number | null
  openingHoursJson: string
  url: string | null
  rawSafeJson: string
  syncedAt: number
}

type FeedCarrier = {
  id: string
  countryCode: 'CZ' | 'SK'
  name: string
  available: boolean
  apiAllowed: boolean
  separateHouseNumber: boolean
  requiresEmail: boolean
  requiresPhone: boolean
  requiresSize: boolean
  maxWeightGrams: number | null
  currency: string
  rawSafeJson: string
  syncedAt: number
}

export class PacketaFeedError extends Error {
  readonly statusCode = 503

  constructor(readonly code = 'packeta_feed_unavailable') {
    super(code)
    this.name = 'PacketaFeedError'
  }
}

function text(value: unknown, maximum = 500): string {
  if (typeof value !== 'string' && typeof value !== 'number') return ''
  return String(value).replaceAll(/[\u0000-\u001f\u007f]/g, ' ').replaceAll(/\s+/g, ' ').trim().slice(0, maximum)
}

function stripHtml(value: unknown): string {
  if (typeof value !== 'string') return ''
  return text(value
    .replaceAll(/<(?:script|style)\b[^>]*>[\s\S]*?<\/(?:script|style)>/gi, ' ')
    .replaceAll(/<(?:br|hr)\b[^>]*>|<\/(?:p|div|li|ul|ol|h[1-6])\s*>/gi, ' ')
    .replaceAll(/<[^>]*>/g, '')
    .replaceAll('&nbsp;', ' ')
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>'), 4000)
}

function booleanValue(value: unknown): boolean {
  return value === true || value === 1 || value === '1' || value === 'true' || value === 'yes'
}

function optionalBoolean(value: unknown): boolean | null {
  if (value === null || value === undefined || value === '') return null
  if (['yes', 'true', '1', true, 1].includes(value as string | number | boolean)) return true
  if (['no', 'false', '0', false, 0].includes(value as string | number | boolean)) return false
  return null
}

function finiteNumber(value: unknown): number | null {
  const number = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(number) ? number : null
}

function safeUrl(value: unknown): string | null {
  try {
    const url = new URL(text(value, 2048))
    const allowedHost = url.hostname === 'www.zasilkovna.cz' || url.hostname === 'packeta.com' || url.hostname.endsWith('.packeta.com')
    return url.protocol === 'https:' && allowedHost && !url.username && !url.password ? url.toString() : null
  } catch {
    return null
  }
}

function openingHours(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object') return {}
  const container = value as Record<string, unknown>
  const regular = container.regular
  if (!regular || typeof regular !== 'object' || Array.isArray(regular)) return {}
  const result: Record<string, string> = {}
  for (const day of ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']) {
    const hours = stripHtml((regular as Record<string, unknown>)[day])
    if (hours) result[day] = hours.slice(0, 200)
  }
  return result
}

function feedArray(value: unknown): Record<string, unknown>[] {
  const candidate: unknown = Array.isArray(value)
    ? value
    : value && typeof value === 'object' && Array.isArray((value as Record<string, unknown>).data)
      ? (value as Record<string, unknown>).data
      : null
  if (!Array.isArray(candidate) || candidate.length > 50_000) throw new PacketaFeedError('packeta_feed_invalid')
  return candidate.filter((row): row is Record<string, unknown> => Boolean(row && typeof row === 'object' && !Array.isArray(row)))
}

function mapPoint(row: Record<string, unknown>, kind: 'box' | 'branch', countryCode: 'CZ' | 'SK', locale: 'cs' | 'en', syncedAt: number): FeedPoint | null {
  const id = text(row.id, 64)
  const latitude = finiteNumber(row.latitude)
  const longitude = finiteNumber(row.longitude)
  const name = text(row.name, 300)
  const street = text(row.street, 300)
  const city = text(row.city, 200)
  const postalCode = text(row.zip, 32)
  if (!id || !name || !street || !city || !postalCode || latitude === null || longitude === null || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null
  if (text(row.country, 2).toUpperCase() !== countryCode) return null
  const status = row.status && typeof row.status === 'object' ? (row.status as Record<string, unknown>).statusId : row.status
  const active = text(status, 8) === '1'
  const displayFrontend = booleanValue(row.displayFrontend)
  if (!active || !displayFrontend) return null
  const maxWeight = finiteNumber(row.maxWeight)
  return {
    kind,
    id,
    locale,
    countryCode,
    name,
    street,
    city,
    postalCode,
    latitude,
    longitude,
    active,
    displayFrontend,
    wheelchairAccessible: optionalBoolean(row.wheelchairAccessible),
    maxWeightGrams: maxWeight !== null && maxWeight > 0 ? Math.round(maxWeight * 1000) : null,
    openingHoursJson: JSON.stringify(openingHours(row.openingHours)),
    url: safeUrl(row.url),
    rawSafeJson: JSON.stringify({
      place: text(row.place, 300),
      special: stripHtml(row.special),
      directions: stripHtml(row.directions),
      directionsCar: stripHtml(row.directionsCar),
      directionsPublic: stripHtml(row.directionsPublic),
    }),
    syncedAt,
  }
}

function mapCarrier(row: Record<string, unknown>, enabled: Set<string>, syncedAt: number): FeedCarrier | null {
  const id = text(row.id, 64)
  const countryCode = text(row.country, 2).toUpperCase()
  if (!enabled.has(id) || (countryCode !== 'CZ' && countryCode !== 'SK')) return null
  const name = text(row.name, 300)
  const currency = text(row.currency, 3).toUpperCase()
  if (!name || !/^[A-Z]{3}$/.test(currency)) return null
  const maxWeight = finiteNumber(row.maxWeight)
  return {
    id,
    countryCode,
    name,
    available: booleanValue(row.available),
    apiAllowed: booleanValue(row.apiAllowed),
    separateHouseNumber: booleanValue(row.separateHouseNumber),
    requiresEmail: booleanValue(row.requiresEmail),
    requiresPhone: booleanValue(row.requiresPhone),
    requiresSize: booleanValue(row.requiresSize),
    maxWeightGrams: maxWeight !== null && maxWeight > 0 ? Math.round(maxWeight * 1000) : null,
    currency,
    rawSafeJson: JSON.stringify({ pickupPoints: booleanValue(row.pickupPoints), disallowsCod: booleanValue(row.disallowsCod) }),
    syncedAt,
  }
}

async function readLimited(response: Response): Promise<string> {
  const declared = Number(response.headers.get('content-length') || 0)
  if (declared > FEED_MAX_BYTES) throw new PacketaFeedError('packeta_feed_too_large')
  if (!response.body) return ''
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > FEED_MAX_BYTES) {
      await reader.cancel()
      throw new PacketaFeedError('packeta_feed_too_large')
    }
    chunks.push(value)
  }
  return new TextDecoder().decode(Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)), size))
}

async function fetchFeed(kind: FeedKind, locale: 'cs' | 'en', countryCode?: 'CZ' | 'SK'): Promise<{ raw: string, rows: Record<string, unknown>[] }> {
  const path = `/v5/${encodeURIComponent(getPacketaFeedApiKey())}/${kind}/json`
  const url = new URL(path, PACKETA_FEED_ORIGIN)
  if (url.origin !== PACKETA_FEED_ORIGIN || !/^\/v5\/[^/]+\/(?:box|branch|carrier)\/json$/.test(url.pathname)) {
    throw new PacketaFeedError('packeta_feed_invalid_url')
  }
  url.searchParams.set('lang', locale)
  if (countryCode) url.searchParams.set('country', countryCode.toLowerCase())
  let response: Response
  try {
    response = await fetch(url, {
      headers: { accept: 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(FEED_TIMEOUT_MS),
    })
  } catch {
    throw new PacketaFeedError('packeta_feed_timeout')
  }
  if (!response.ok) throw new PacketaFeedError('packeta_feed_unavailable')
  const raw = await readLimited(response)
  try {
    return { raw, rows: feedArray(JSON.parse(raw)) }
  } catch (error) {
    if (error instanceof PacketaFeedError) throw error
    throw new PacketaFeedError('packeta_feed_invalid')
  }
}

function recordFailure(kind: FeedKind, locale: 'cs' | 'en', now: number, error: unknown): void {
  const safeError = error instanceof PacketaFeedError ? error.code : 'packeta_feed_unavailable'
  transaction((tx) => {
    tx.insert(packetaFeedState).values({
      feedKind: kind,
      locale,
      lastSuccessAt: null,
      lastAttemptAt: now,
      safeError,
      payloadHash: null,
    }).onConflictDoUpdate({
      target: [packetaFeedState.feedKind, packetaFeedState.locale],
      set: { lastAttemptAt: now, safeError },
    }).run()
  })
}

async function refreshPoints(kind: 'box' | 'branch', locale: 'cs' | 'en', now: number): Promise<void> {
  const snapshots = await Promise.all(shippingCountries().map(async (countryCode) => {
    const feed = await fetchFeed(kind, locale, countryCode)
    return {
      feed,
      points: feed.rows.map((row) => mapPoint(row, kind, countryCode, locale, now)).filter((point): point is FeedPoint => point !== null),
    }
  }))
  const points = snapshots.flatMap((snapshot) => snapshot.points)
  const payloadHash = createHash('sha256').update(snapshots.map((snapshot) => snapshot.feed.raw).join('\n')).digest('hex')
  transaction((tx) => {
    tx.delete(packetaPoints).where(and(eq(packetaPoints.kind, kind), eq(packetaPoints.locale, locale))).run()
    for (const point of points) tx.insert(packetaPoints).values(point).run()
    tx.insert(packetaFeedState).values({
      feedKind: kind,
      locale,
      lastSuccessAt: now,
      lastAttemptAt: now,
      safeError: null,
      payloadHash,
    }).onConflictDoUpdate({
      target: [packetaFeedState.feedKind, packetaFeedState.locale],
      set: { lastSuccessAt: now, lastAttemptAt: now, safeError: null, payloadHash },
    }).run()
  })
}

async function refreshCarriers(locale: 'cs' | 'en', now: number): Promise<void> {
  const feed = await fetchFeed('carrier', locale)
  const configured = getConfiguredHomeCarrierIds()
  const enabled = new Set(Object.values(configured).filter((id): id is string => Boolean(id)))
  const carriers = feed.rows.map((row) => mapCarrier(row, enabled, now)).filter((carrier): carrier is FeedCarrier => carrier !== null)
  const expectedCountries = shippingCountries()
  for (const country of expectedCountries) {
    const id = configured[country]
    if (id && !carriers.some((carrier) => carrier.id === id && carrier.countryCode === country)) {
      throw new PacketaFeedError('packeta_carrier_not_configured')
    }
  }
  const payloadHash = createHash('sha256').update(feed.raw).digest('hex')
  transaction((tx) => {
    for (const carrier of carriers) {
      tx.insert(packetaCarriers).values(carrier).onConflictDoUpdate({ target: packetaCarriers.id, set: carrier }).run()
    }
    tx.insert(packetaFeedState).values({
      feedKind: 'carrier',
      locale,
      lastSuccessAt: now,
      lastAttemptAt: now,
      safeError: null,
      payloadHash,
    }).onConflictDoUpdate({
      target: [packetaFeedState.feedKind, packetaFeedState.locale],
      set: { lastSuccessAt: now, lastAttemptAt: now, safeError: null, payloadHash },
    }).run()
  })
}

let activeRefresh: Promise<void> | null = null

async function performRefresh(now: Date): Promise<void> {
  getPricingConfig()
  const timestamp = now.getTime()
  if (!Number.isSafeInteger(timestamp)) throw new PacketaFeedError('invalid_feed_time')
  let firstError: unknown
  for (const locale of ['cs', 'en'] as const) {
    for (const kind of ['box', 'branch', 'carrier'] as const) {
      try {
        if (kind === 'carrier') await refreshCarriers(locale, timestamp)
        else await refreshPoints(kind, locale, timestamp)
      } catch (error) {
        recordFailure(kind, locale, timestamp, error)
        firstError ??= error
      }
    }
  }
  if (firstError) throw firstError
}

export function refreshFeeds(now = new Date()): Promise<void> {
  if (activeRefresh) return activeRefresh
  const refresh = performRefresh(now).finally(() => {
    if (activeRefresh === refresh) activeRefresh = null
  })
  activeRefresh = refresh
  return refresh
}

function pragueOffset(date: Date): number {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Prague',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  const localAsUtc = Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day), Number(values.hour), Number(values.minute), Number(values.second))
  return localAsUtc - Math.floor(date.getTime() / 1000) * 1000
}

function pragueTime(localDate: string, hour: number): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(localDate)
  if (!match) throw new Error('invalid_local_date')
  const year = Number(match[1])
  const month = Number(match[2]) - 1
  const day = Number(match[3])
  const desired = Date.UTC(year, month, day, hour, 17, 0, 0)
  const check = new Date(desired)
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month || check.getUTCDate() !== day) throw new Error('invalid_local_date')
  let timestamp = desired
  for (let pass = 0; pass < 2; pass += 1) timestamp = desired - pragueOffset(new Date(timestamp))
  return new Date(timestamp)
}

export function getFeedSchedule(mode: FeedScheduleMode, localDate: string): Date[] {
  if (mode !== 'standard' && mode !== 'seasonal_hourly') throw new Error('invalid_feed_schedule_mode')
  const hours = mode === 'standard' ? [7, 11, 15, 19] : Array.from({ length: 15 }, (_, index) => index + 7)
  return hours.map((hour) => pragueTime(localDate, hour))
}

export function getFeedScheduleMode(): FeedScheduleMode {
  const value = process.env.PACKETA_FEED_SEASONAL_HOURLY?.trim() || 'false'
  if (value === 'true') return 'seasonal_hourly'
  if (value === 'false') return 'standard'
  throw new Error('configuration_error: PACKETA_FEED_SEASONAL_HOURLY')
}

export function cachedFeedSnapshot(kind: 'box' | 'branch', locale: 'cs' | 'en'): { syncedAt: number, stale: boolean } | null {
  const state = getDatabase().select().from(packetaFeedState).where(and(
    eq(packetaFeedState.feedKind, kind),
    eq(packetaFeedState.locale, locale),
  )).get()
  const syncedAt = state?.lastSuccessAt ?? null
  return syncedAt === null ? null : { syncedAt, stale: Date.now() - syncedAt > 24 * 60 * 60 * 1000 }
}
