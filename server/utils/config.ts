import { resolve } from 'node:path'
import { z } from 'zod'
import { LEGAL_VERSIONS, type LegalVersions } from '../../shared/content/legalVersions'
import type { CountryCode, DeliveryMethod } from '../../shared/types/api'

export class ConfigurationError extends Error {
  readonly code: string

  constructor(readonly setting: string, code = 'configuration_error') {
    super(code === 'configuration_error' ? `Invalid configuration: ${setting}` : `${code}: ${setting}`)
    this.name = 'ConfigurationError'
    this.code = code
  }
}

function required(name: string): string {
  const value = process.env[name]?.trim()
  if (!value) throw new ConfigurationError(name)
  return value
}

function booleanValue(name: string, fallback?: boolean): boolean {
  const value = process.env[name]?.trim()
  if (!value && fallback !== undefined) return fallback
  if (value === 'true') return true
  if (value === 'false') return false
  throw new ConfigurationError(name)
}

function integerValue(name: string, fallback: number | undefined, minimum: number, maximum: number): number {
  const raw = process.env[name]?.trim()
  if (!raw && fallback !== undefined) return fallback
  const value = Number(raw)
  if (!Number.isSafeInteger(value) || value < minimum || value > maximum) {
    throw new ConfigurationError(name)
  }
  return value
}

function originValue(name: string): string {
  const raw = required(name)
  try {
    const url = new URL(raw)
    const localHttp = url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)
    if ((url.protocol !== 'https:' && !localHttp) || url.origin !== raw || url.username || url.password) {
      throw new Error('invalid origin')
    }
    return url.origin
  } catch {
    throw new ConfigurationError(name)
  }
}

function privatePath(name: string): string {
  const path = required(name)
  const absolute = resolve(path)
  const publicDirectory = resolve('public')
  if (absolute === publicDirectory || absolute.startsWith(`${publicDirectory}/`)) {
    throw new ConfigurationError(name)
  }
  return path
}

const shippingRatesSchema = z.object({
  packeta_box: z.object({ CZ: z.number().int().nonnegative().optional(), SK: z.number().int().nonnegative().optional() }).strict(),
  packeta_branch: z.object({ CZ: z.number().int().nonnegative().optional(), SK: z.number().int().nonnegative().optional() }).strict(),
  packeta_address: z.object({ CZ: z.number().int().nonnegative().optional(), SK: z.number().int().nonnegative().optional() }).strict(),
}).strict()

const homeCarriersSchema = z.object({
  CZ: z.string().trim().min(1).max(64).optional(),
  SK: z.string().trim().min(1).max(64).optional(),
}).strict()

const parcelDimensionsSchema = z.object({
  length: z.number().int().positive().max(10000),
  width: z.number().int().positive().max(10000),
  height: z.number().int().positive().max(10000),
}).strict()

export type ShippingRates = Record<DeliveryMethod, Partial<Record<CountryCode, number>>>
export type HomeCarrierIds = Partial<Record<CountryCode, string>>

function jsonValue<T>(name: string, schema: z.ZodType<T>, fallback?: string): T {
  const raw = process.env[name]?.trim() || fallback
  if (!raw) throw new ConfigurationError(name)
  try {
    const parsed = schema.safeParse(JSON.parse(raw))
    if (!parsed.success) throw new ConfigurationError(name)
    return parsed.data
  } catch (error) {
    if (error instanceof ConfigurationError) throw error
    throw new ConfigurationError(name)
  }
}

export function shippingCountries(): CountryCode[] {
  const values = (process.env.SHIPPING_COUNTRIES || 'CZ,SK').split(',').map((value) => value.trim())
  if (!values.length || new Set(values).size !== values.length || values.some((value) => value !== 'CZ' && value !== 'SK')) {
    throw new ConfigurationError('SHIPPING_COUNTRIES')
  }
  return values as CountryCode[]
}

export function requireLegalVersionConfiguration(): LegalVersions {
  if ((process.env.TERMS_VERSION || LEGAL_VERSIONS.terms) !== LEGAL_VERSIONS.terms) {
    throw new ConfigurationError('TERMS_VERSION', 'legal_version_mismatch')
  }
  if ((process.env.PRIVACY_VERSION || LEGAL_VERSIONS.privacy) !== LEGAL_VERSIONS.privacy) {
    throw new ConfigurationError('PRIVACY_VERSION', 'legal_version_mismatch')
  }
  return LEGAL_VERSIONS
}

export interface PricingConfig {
  vatPayer: boolean
  vatRateBps: number
  countries: CountryCode[]
  shippingRates: ShippingRates
  homeCarrierIds: HomeCarrierIds
  defaultWeightGrams: number
}

export function getPricingConfig(): PricingConfig {
  const countries = shippingCountries()
  const shippingRates = jsonValue(
    'SHIPPING_RATES_JSON',
    shippingRatesSchema,
    '{"packeta_box":{"CZ":7900,"SK":7900},"packeta_branch":{"CZ":8900,"SK":8900},"packeta_address":{"CZ":11900,"SK":11900}}',
  )
  const homeCarrierIds = jsonValue('PACKETA_HOME_CARRIER_IDS_JSON', homeCarriersSchema, '{}')
  for (const country of countries) {
    for (const method of ['packeta_box', 'packeta_branch', 'packeta_address'] as const) {
      if (!Number.isSafeInteger(shippingRates[method][country])) throw new ConfigurationError('SHIPPING_RATES_JSON')
    }
  }
  const vatPayer = booleanValue('COMPANY_VAT_PAYER', false)
  return {
    vatPayer,
    vatRateBps: integerValue('VAT_RATE_BPS', 2100, 0, 10000),
    countries,
    shippingRates,
    homeCarrierIds,
    defaultWeightGrams: integerValue('PACKETA_DEFAULT_WEIGHT_GRAMS', 100, 1, 100000),
  }
}

export interface CheckoutConfig extends PricingConfig {
  appOrigin: string
  databasePath: string
  storagePath: string
  sessionSecret: string
  sessionPreviousSecret: string | null
  company: {
    legalName: string
    companyId: string
    address: string
    email: string
    vatId: string | null
  }
  packeta: {
    feedApiKey: string
    apiPassword: string
    apiUrl: string
    senderIndication: string
    parcelDimensionsMm: { length: number, width: number, height: number }
    labelFormat: string
  }
  smtp: {
    host: string
    port: number
    secure: boolean
    user: string
    password: string
    from: string
    replyTo: string
  }
  paymentInstructions: { cs: string, en: string }
  legalVersions: LegalVersions
  paymentProvider: 'placeholder'
}

export function isCheckoutEnabled(): boolean {
  return booleanValue('CHECKOUT_ENABLED', false)
}

export function requireCheckoutConfig(): CheckoutConfig {
  required('TERMS_VERSION')
  required('PRIVACY_VERSION')
  required('SHIPPING_RATES_JSON')
  const pricing = getPricingConfig()
  for (const country of pricing.countries) {
    if (!pricing.homeCarrierIds[country]) throw new ConfigurationError('PACKETA_HOME_CARRIER_IDS_JSON')
  }
  const sessionSecret = required('SESSION_SECRET')
  if (Buffer.byteLength(sessionSecret, 'utf8') < 32) throw new ConfigurationError('SESSION_SECRET')
  const previousSecret = process.env.SESSION_PREVIOUS_SECRET?.trim() || null
  if (previousSecret && Buffer.byteLength(previousSecret, 'utf8') < 32) {
    throw new ConfigurationError('SESSION_PREVIOUS_SECRET')
  }
  const vatId = process.env.COMPANY_VAT_ID?.trim() || null
  if (pricing.vatPayer && !vatId) throw new ConfigurationError('COMPANY_VAT_ID')
  if (pricing.vatPayer && pricing.vatRateBps === 0) throw new ConfigurationError('VAT_RATE_BPS')
  const apiUrl = required('PACKETA_API_URL')
  if (apiUrl !== 'https://www.zasilkovna.cz/api/rest') throw new ConfigurationError('PACKETA_API_URL')
  const paymentProvider = required('PAYMENT_PROVIDER')
  if (paymentProvider !== 'placeholder') throw new ConfigurationError('PAYMENT_PROVIDER')
  const smtpPort = integerValue('SMTP_PORT', undefined, 1, 65535)
  return {
    ...pricing,
    appOrigin: originValue('APP_ORIGIN'),
    databasePath: privatePath('DATABASE_PATH'),
    storagePath: privatePath('STORAGE_PATH'),
    sessionSecret,
    sessionPreviousSecret: previousSecret,
    company: {
      legalName: required('COMPANY_LEGAL_NAME'),
      companyId: required('COMPANY_ID'),
      address: required('COMPANY_ADDRESS'),
      email: required('COMPANY_EMAIL'),
      vatId,
    },
    packeta: {
      feedApiKey: required('PACKETA_FEED_API_KEY'),
      apiPassword: required('PACKETA_API_PASSWORD'),
      apiUrl,
      senderIndication: required('PACKETA_SENDER_INDICATION'),
      parcelDimensionsMm: jsonValue('PACKETA_PARCEL_DIMENSIONS_MM_JSON', parcelDimensionsSchema),
      labelFormat: required('PACKETA_LABEL_FORMAT'),
    },
    smtp: {
      host: required('SMTP_HOST'),
      port: smtpPort,
      secure: booleanValue('SMTP_SECURE'),
      user: required('SMTP_USER'),
      password: required('SMTP_PASSWORD'),
      from: required('MAIL_FROM'),
      replyTo: required('MAIL_REPLY_TO'),
    },
    paymentInstructions: {
      cs: required('PAYMENT_INSTRUCTIONS_CS'),
      en: required('PAYMENT_INSTRUCTIONS_EN'),
    },
    legalVersions: requireLegalVersionConfiguration(),
    paymentProvider,
  }
}
