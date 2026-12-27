import { XMLParser } from 'fast-xml-parser'
import {
  getPacketaApiPassword,
  getPacketaApiUrl,
  getPacketaLabelFormat,
  getPacketaSenderIndication,
  LABEL_MAX_BYTES,
  XML_MAX_BYTES,
  XML_TIMEOUT_MS,
} from './config.ts'
import { validatePacketAttributes, type PacketAttributes } from './attributes.ts'

export type PacketResult = { id: string, barcode: string, courierNumber?: string }

export type TrackingEvent = {
  code: string
  codeText: string
  statusText: string
  occurredAt: string
  externalTrackingCode: string
  storedUntil: string | null
  isReturning: boolean
}

export type TrackingResult = { current: TrackingEvent | null, events: TrackingEvent[] }

export interface PacketaGateway {
  createPacket(attributes: PacketAttributes): Promise<PacketResult>
  packetCancel(packetId: string): Promise<void>
  packetStatus(packetId: string): Promise<TrackingResult>
  packetTracking(packetId: string): Promise<TrackingResult>
  packetCourierTracking(packetId: string, courierNumber: string): Promise<TrackingResult>
  packetCourierNumberV2(packetId: string): Promise<string>
  packetLabelPdf(packetId: string): Promise<Buffer>
  packetCourierLabelPdf(packetId: string, courierNumber: string): Promise<Buffer>
}

export class PacketaApiError extends Error {
  constructor(readonly code = 'packeta_unavailable', readonly statusCode = 503) {
    super(code)
    this.name = 'PacketaApiError'
  }
}

type XmlValue = string | number | XmlValue[] | { [key: string]: XmlValue }

function xmlEscape(value: string | number): string {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;')
}

function xmlElement(name: string, value: string | number): string {
  return `<${name}>${xmlEscape(value)}</${name}>`
}

function decimalMinor(value: number): string {
  return `${Math.floor(value / 100)}.${String(value % 100).padStart(2, '0')}`
}

function decimalGrams(value: number): string {
  const kilograms = value / 1000
  return kilograms.toFixed(3).replace(/\.?0+$/, '')
}

function packetXml(attributes: PacketAttributes): Record<string, XmlValue> {
  const valid = validatePacketAttributes(attributes)
  return {
    number: valid.number,
    name: valid.name,
    surname: valid.surname,
    ...(valid.company ? { company: valid.company } : {}),
    email: valid.email,
    phone: valid.phone,
    addressId: valid.addressId,
    value: decimalMinor(valid.valueMinor),
    currency: valid.currency,
    weight: decimalGrams(valid.weightGrams),
    eshop: getPacketaSenderIndication(),
    ...(valid.street ? {
      street: valid.street,
      houseNumber: valid.houseNumber!,
      city: valid.city!,
      zip: valid.zip!,
    } : {}),
    ...(valid.size ? { size: valid.size } : {}),
  }
}

function toXml(name: string, value: XmlValue): string {
  if (Array.isArray(value)) return value.map((entry) => toXml(name, entry)).join('')
  if (value && typeof value === 'object') {
    return `<${name}>${Object.entries(value).map(([key, nested]) => toXml(key, nested)).join('')}</${name}>`
  }
  return xmlElement(name, value)
}

async function readBounded(response: Response, maximum: number): Promise<Buffer> {
  const declared = Number(response.headers.get('content-length') || 0)
  if (declared > maximum) throw new PacketaApiError('packeta_response_too_large')
  if (!response.body) return Buffer.alloc(0)
  const reader = response.body.getReader()
  const chunks: Buffer[] = []
  let size = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > maximum) {
      await reader.cancel()
      throw new PacketaApiError('packeta_response_too_large')
    }
    chunks.push(Buffer.from(value))
  }
  return Buffer.concat(chunks, size)
}

async function post(operation: string, fields: Record<string, XmlValue>, maximum = XML_MAX_BYTES): Promise<Buffer> {
  const body = `<?xml version="1.0" encoding="UTF-8"?>${toXml(operation, { apiPassword: getPacketaApiPassword(), ...fields })}`
  let response: Response
  try {
    response = await fetch(getPacketaApiUrl(), {
      method: 'POST',
      headers: { 'content-type': 'application/xml; charset=utf-8', accept: 'application/xml, application/pdf' },
      body,
      redirect: 'error',
      signal: AbortSignal.timeout(XML_TIMEOUT_MS),
    })
  } catch {
    throw new PacketaApiError('packeta_timeout')
  }
  if (!response.ok) throw new PacketaApiError('packeta_unavailable')
  return readBounded(response, maximum)
}

function parsedXml(buffer: Buffer): Record<string, unknown> {
  const source = buffer.toString('utf8')
  if (!source.trim() || /<!DOCTYPE|<!ENTITY/i.test(source)) throw new PacketaApiError('packeta_invalid_response')
  try {
    const parser = new XMLParser({
      ignoreAttributes: false,
      parseTagValue: false,
      trimValues: true,
      processEntities: false,
      isArray: (name) => ['record', 'statusRecord', 'externalStatusRecord', 'packetIdWithCourierNumber'].includes(name),
    })
    const document = parser.parse(source) as Record<string, unknown>
    const response = document.response
    if (!response || typeof response !== 'object' || Array.isArray(response)) throw new PacketaApiError('packeta_invalid_response')
    const result = response as Record<string, unknown>
    if (result.status !== 'ok') throw new PacketaApiError('packeta_request_rejected')
    return result.result && typeof result.result === 'object' && !Array.isArray(result.result)
      ? result.result as Record<string, unknown>
      : result
  } catch (error) {
    if (error instanceof PacketaApiError) throw error
    throw new PacketaApiError('packeta_invalid_response')
  }
}

function stringValue(value: unknown, maximum = 500): string {
  if (typeof value !== 'string' && typeof value !== 'number') return ''
  return String(value).replaceAll(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, maximum)
}

function packetId(value: string): string {
  if (!/^\d{1,20}$/.test(value)) throw new PacketaApiError('invalid_packet_id')
  return value
}

function arrayValues(value: unknown): unknown[] {
  if (value === null || value === undefined || value === '') return []
  return Array.isArray(value) ? value : [value]
}

function trackingEvent(value: unknown): TrackingEvent | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const record = value as Record<string, unknown>
  const code = stringValue(record.statusCode ?? record.code, 32)
  const codeText = stringValue(record.codeText ?? record.externalStatusName ?? record.statusCode, 128)
  const occurredAt = stringValue(record.dateTime ?? record.occurredAt, 64)
  if (!code || !codeText || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?$/.test(occurredAt)) return null
  return {
    code,
    codeText,
    statusText: stringValue(record.statusText ?? record.externalNote ?? record.externalStatusName, 500),
    occurredAt,
    externalTrackingCode: stringValue(record.externalTrackingCode, 128),
    storedUntil: /^\d{4}-\d{2}-\d{2}$/.test(stringValue(record.storedUntil, 10)) ? stringValue(record.storedUntil, 10) : null,
    isReturning: record.isReturning === true || record.isReturning === 'true' || record.isReturning === '1',
  }
}

function resultRecords(result: Record<string, unknown>): unknown[] {
  for (const key of ['record', 'statusRecord', 'externalStatusRecord', 'records', 'statusRecords', 'externalStatusRecords']) {
    if (result[key] !== undefined) {
      const value = result[key]
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        const container = value as Record<string, unknown>
        for (const nestedKey of ['record', 'statusRecord', 'externalStatusRecord']) {
          if (container[nestedKey] !== undefined) return arrayValues(container[nestedKey])
        }
      }
      return arrayValues(value)
    }
  }
  return result.statusCode !== undefined ? [result] : []
}

function trackingResult(result: Record<string, unknown>, currentOnly = false): TrackingResult {
  const events = resultRecords(result).map(trackingEvent).filter((event): event is TrackingEvent => event !== null)
  if (currentOnly && !events.length) throw new PacketaApiError('packeta_invalid_response')
  return { current: currentOnly ? events[0]! : events.at(-1) ?? null, events }
}

function validatePdf(buffer: Buffer): Buffer {
  if (buffer.length < 5 || buffer.length > LABEL_MAX_BYTES || buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
    throw new PacketaApiError('packeta_invalid_label')
  }
  return buffer
}

async function pdfResponse(buffer: Buffer): Promise<Buffer> {
  if (buffer.subarray(0, 5).toString('ascii') === '%PDF-') return validatePdf(buffer)
  const result = parsedXml(buffer)
  for (const key of ['result', 'pdf', 'label']) {
    const value = stringValue(result[key], LABEL_MAX_BYTES * 2)
    if (value) {
      try {
        return validatePdf(Buffer.from(value, 'base64'))
      } catch (error) {
        if (error instanceof PacketaApiError) throw error
      }
    }
  }
  throw new PacketaApiError('packeta_invalid_label')
}

export class PacketaXmlGateway implements PacketaGateway {
  async createPacket(attributes: PacketAttributes): Promise<PacketResult> {
    const result = parsedXml(await post('createPacket', { packetAttributes: packetXml(attributes) }))
    const id = stringValue(result.id, 20)
    const barcode = stringValue(result.barcode, 11)
    if (!/^\d{1,20}$/.test(id) || barcode !== `Z${id}` || !/^Z\d{10}$/.test(barcode)) throw new PacketaApiError('packeta_invalid_response')
    const courierNumber = stringValue(result.courierNumber, 128)
    return { id, barcode, ...(courierNumber ? { courierNumber } : {}) }
  }

  async packetCancel(id: string): Promise<void> {
    parsedXml(await post('cancelPacket', { packetId: packetId(id) }))
  }

  async packetStatus(id: string): Promise<TrackingResult> {
    return trackingResult(parsedXml(await post('packetStatus', { packetId: packetId(id) })), true)
  }

  async packetTracking(id: string): Promise<TrackingResult> {
    return trackingResult(parsedXml(await post('packetTracking', { packetId: packetId(id) })))
  }

  async packetCourierTracking(id: string, courierNumber: string): Promise<TrackingResult> {
    if (!courierNumber.trim() || courierNumber.length > 128) throw new PacketaApiError('invalid_courier_number')
    return trackingResult(parsedXml(await post('packetCourierTracking', { packetId: packetId(id) })))
  }

  async packetCourierNumberV2(id: string): Promise<string> {
    const result = parsedXml(await post('packetCourierNumberV2', { packetId: packetId(id) }))
    const courierNumber = stringValue(result.courierNumber ?? result.packetCourierNumberV2Result, 128)
    if (!courierNumber) throw new PacketaApiError('packeta_invalid_response')
    return courierNumber
  }

  async packetLabelPdf(id: string): Promise<Buffer> {
    return pdfResponse(await post('packetLabelPdf', { packetId: packetId(id), format: getPacketaLabelFormat(), offset: 0 }, LABEL_MAX_BYTES))
  }

  async packetCourierLabelPdf(id: string, courierNumber: string): Promise<Buffer> {
    if (!courierNumber.trim() || courierNumber.length > 128) throw new PacketaApiError('invalid_courier_number')
    return pdfResponse(await post('packetCourierLabelPdf', { packetId: packetId(id), courierNumber }, LABEL_MAX_BYTES))
  }
}

export function createPacketaGateway(): PacketaGateway {
  return new PacketaXmlGateway()
}
