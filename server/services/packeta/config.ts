import { resolve } from 'node:path'
import { z } from 'zod'
import { ConfigurationError, getPricingConfig } from '../../utils/config.ts'

export const PACKETA_FEED_ORIGIN = 'https://pickup-point.api.packeta.com'
export const PACKETA_API_URL = 'https://www.zasilkovna.cz/api/rest'
export const FEED_TIMEOUT_MS = 15_000
export const FEED_MAX_BYTES = 16 * 1024 * 1024
export const XML_TIMEOUT_MS = 15_000
export const XML_MAX_BYTES = 2 * 1024 * 1024
export const LABEL_MAX_BYTES = 12 * 1024 * 1024

const dimensionsSchema = z.object({
  length: z.number().int().positive().max(10000),
  width: z.number().int().positive().max(10000),
  height: z.number().int().positive().max(10000),
}).strict()

export type PacketaDimensions = z.output<typeof dimensionsSchema>

function required(name: string): string {
  const value = process.env[name]?.trim()
  if (!value) throw new ConfigurationError(name)
  return value
}

export function getPacketaFeedApiKey(): string {
  return required('PACKETA_FEED_API_KEY')
}

export function getPacketaApiPassword(): string {
  return required('PACKETA_API_PASSWORD')
}

export function getPacketaSenderIndication(): string {
  return required('PACKETA_SENDER_INDICATION')
}

export function getPacketaLabelFormat(): string {
  return required('PACKETA_LABEL_FORMAT')
}

export function getPacketaApiUrl(): string {
  const value = required('PACKETA_API_URL')
  if (value !== PACKETA_API_URL) throw new ConfigurationError('PACKETA_API_URL')
  return value
}

export function getPacketaDimensions(): PacketaDimensions {
  const raw = required('PACKETA_PARCEL_DIMENSIONS_MM_JSON')
  try {
    const parsed = dimensionsSchema.safeParse(JSON.parse(raw))
    if (!parsed.success) throw new ConfigurationError('PACKETA_PARCEL_DIMENSIONS_MM_JSON')
    return parsed.data
  } catch (error) {
    if (error instanceof ConfigurationError) throw error
    throw new ConfigurationError('PACKETA_PARCEL_DIMENSIONS_MM_JSON')
  }
}

export function getConfiguredHomeCarrierIds(): Partial<Record<'CZ' | 'SK', string>> {
  return getPricingConfig().homeCarrierIds
}

export function getPacketaStoragePath(): string {
  const storagePath = resolve(required('STORAGE_PATH'))
  const publicPath = resolve('public')
  if (storagePath === publicPath || storagePath.startsWith(`${publicPath}/`)) {
    throw new ConfigurationError('STORAGE_PATH')
  }
  return storagePath
}

export function getFeedScheduleMode(): 'standard' | 'seasonal_hourly' {
  const value = process.env.PACKETA_FEED_SEASONAL_HOURLY?.trim() || 'false'
  if (value === 'true') return 'seasonal_hourly'
  if (value === 'false') return 'standard'
  throw new ConfigurationError('PACKETA_FEED_SEASONAL_HOURLY')
}
