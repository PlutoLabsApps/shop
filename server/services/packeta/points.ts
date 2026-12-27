import { and, asc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { packetaPointsQuerySchema } from '../../../shared/schemas/api.ts'
import type { CountryCode, Locale, PacketaPoint, PacketaPointsResponse } from '../../../shared/types/api.ts'
import { getDatabase } from '../../database/client.ts'
import { packetaPoints } from '../../database/schema.ts'
import { decodeSignedValue } from '../../utils/security.ts'
import { signedCursor } from '../../utils/http.ts'
import { cachedFeedSnapshot } from './feeds.ts'

export type PacketaPointsQuery = {
  kind: 'box' | 'branch'
  countryCode: CountryCode
  locale: Locale
  limit: number
  cursor?: string
  lat?: number
  lng?: number
}

export class PacketaPointsError extends Error {
  constructor(readonly code: string, readonly statusCode = 400) {
    super(code)
    this.name = 'PacketaPointsError'
  }
}

const querySchema = packetaPointsQuerySchema.superRefine((query, context) => {
  if (query.limit > 50) context.addIssue({ code: 'custom', message: 'Maximum limit is 50', path: ['limit'] })
})

const cursorSchema = z.object({
  version: z.literal(1),
  kind: z.enum(['box', 'branch']),
  countryCode: z.enum(['CZ', 'SK']),
  locale: z.enum(['cs', 'en']),
  lat: z.number().finite().min(-90).max(90).optional(),
  lng: z.number().finite().min(-180).max(180).optional(),
  offset: z.number().int().nonnegative().max(50_000),
}).strict()

type Cursor = z.output<typeof cursorSchema>

function cursorSecret(): string {
  const secret = process.env.SESSION_SECRET
  if (!secret || Buffer.byteLength(secret, 'utf8') < 32) throw new PacketaPointsError('configuration_error', 503)
  return secret
}

function distanceMeters(latitude: number, longitude: number, pointLatitude: number, pointLongitude: number): number {
  const radians = Math.PI / 180
  const earthRadius = 6_371_000
  const deltaLatitude = (pointLatitude - latitude) * radians
  const deltaLongitude = (pointLongitude - longitude) * radians
  const a = Math.sin(deltaLatitude / 2) ** 2 + Math.cos(latitude * radians) * Math.cos(pointLatitude * radians) * Math.sin(deltaLongitude / 2) ** 2
  return Math.round(earthRadius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))
}

function decodeCursor(value: string): Cursor {
  const cursor = decodeSignedValue<unknown>(value, [cursorSecret()])
  const parsed = cursorSchema.safeParse(cursor)
  if (!parsed.success) throw new PacketaPointsError('invalid_cursor')
  return parsed.data
}

export function listPoints(input: PacketaPointsQuery): PacketaPointsResponse {
  const parsed = querySchema.safeParse(input)
  if (!parsed.success) throw new PacketaPointsError('validation_failed', 422)
  const query = parsed.data
  let offset = 0
  if (query.cursor) {
    const cursor = decodeCursor(query.cursor)
    const sameCoordinates = cursor.lat === query.lat && cursor.lng === query.lng
    if (cursor.kind !== query.kind || cursor.countryCode !== query.countryCode || cursor.locale !== query.locale || !sameCoordinates) {
      throw new PacketaPointsError('invalid_cursor')
    }
    offset = cursor.offset
  }
  const rows = getDatabase().select().from(packetaPoints).where(and(
    eq(packetaPoints.kind, query.kind),
    eq(packetaPoints.countryCode, query.countryCode),
    eq(packetaPoints.locale, query.locale),
    eq(packetaPoints.active, true),
    eq(packetaPoints.displayFrontend, true),
  )).orderBy(asc(packetaPoints.id)).all()
  const cache = cachedFeedSnapshot(query.kind, query.locale)
  if (!cache) throw new PacketaPointsError('delivery_unavailable', 503)
  let items: PacketaPoint[] = rows.map((row) => ({
    id: row.id,
    kind: row.kind as 'box' | 'branch',
    name: row.name,
    street: row.street,
    city: row.city,
    postalCode: row.postalCode,
    countryCode: row.countryCode as CountryCode,
    latitude: row.latitude,
    longitude: row.longitude,
    openingHours: JSON.parse(row.openingHoursJson) as Record<string, string>,
    wheelchairAccessible: row.wheelchairAccessible,
    maxWeightGrams: row.maxWeightGrams,
    url: row.url,
  }))
  if (query.lat !== undefined && query.lng !== undefined) {
    const latitude = query.lat
    const longitude = query.lng
    items = items.map((point) => ({
      ...point,
      distanceMeters: distanceMeters(latitude, longitude, point.latitude, point.longitude),
    })).sort((left, right) => left.distanceMeters! - right.distanceMeters! || left.id.localeCompare(right.id))
  }
  const page = items.slice(offset, offset + query.limit)
  const nextOffset = offset + page.length
  const nextCursor = nextOffset < items.length ? signedCursor({
    version: 1,
    kind: query.kind,
    countryCode: query.countryCode,
    locale: query.locale,
    ...(query.lat !== undefined ? { lat: query.lat, lng: query.lng } : {}),
    offset: nextOffset,
  }) : null
  return {
    items: page,
    nextCursor,
    cache: { syncedAt: new Date(cache.syncedAt).toISOString(), stale: cache.stale },
  }
}
