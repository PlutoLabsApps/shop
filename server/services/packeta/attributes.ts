import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import type { AddressInput, CountryCode } from '../../../shared/types/api.ts'
import { getDatabase, type DbExecutor } from '../../database/client.ts'
import { orderItems, orders, packetaCarriers, packetaPoints } from '../../database/schema.ts'
import { getConfiguredHomeCarrierIds, getPacketaDimensions, type PacketaDimensions } from './config.ts'

export type PacketAttributes = {
  number: string
  name: string
  surname: string
  company?: string
  email: string
  phone: string
  addressId: string
  valueMinor: number
  currency: 'CZK'
  weightGrams: number
  street?: string
  houseNumber?: string
  city?: string
  zip?: string
  size?: PacketaDimensions
}

const packetaText = z.string().trim().min(1).max(32).regex(/^[\p{L}\p{N} ,.'\-&()]+$/u)
const packetSchema = z.object({
  number: z.string().regex(/^PL-\d{4}-\d{6}$/),
  name: packetaText,
  surname: packetaText,
  company: packetaText.optional(),
  email: z.string().trim().toLowerCase().email().max(254),
  phone: z.string().regex(/^\+[1-9]\d{7,14}$/),
  addressId: z.string().regex(/^\d{1,20}$/),
  valueMinor: z.number().int().positive().max(1_000_000_000),
  currency: z.literal('CZK'),
  weightGrams: z.number().int().positive().max(1_000_000),
  street: packetaText.optional(),
  houseNumber: z.string().trim().min(1).max(16).regex(/^[\p{L}\p{N} .\-/]+$/u).optional(),
  city: packetaText.optional(),
  zip: z.string().trim().regex(/^\d{3} \d{2}$/).optional(),
  size: z.object({
    length: z.number().int().positive().max(10000),
    width: z.number().int().positive().max(10000),
    height: z.number().int().positive().max(10000),
  }).strict().optional(),
}).strict().superRefine((attributes, context) => {
  const homeFields = [attributes.street, attributes.houseNumber, attributes.city, attributes.zip]
  if (homeFields.some((value) => value !== undefined) && homeFields.some((value) => value === undefined)) {
    context.addIssue({ code: 'custom', message: 'Complete structured home address required' })
  }
})

export class PacketAttributesError extends Error {
  readonly code = 'invalid_packet_attributes'

  constructor() {
    super('Packet attributes are no longer valid')
    this.name = 'PacketAttributesError'
  }
}

export function validatePacketAttributes(input: PacketAttributes): PacketAttributes {
  const parsed = packetSchema.safeParse(input)
  if (!parsed.success) throw new PacketAttributesError()
  return parsed.data
}

type AddressSnapshot = { version: 1, address: AddressInput }
type CarrierSnapshot = {
  version: 1
  carrier: {
    id: string
    countryCode: CountryCode
    separateHouseNumber: boolean
    requiresEmail: boolean
    requiresPhone: boolean
    requiresSize: boolean
    maxWeightGrams: number | null
  }
}

export function buildPacketAttributes(orderId: string, executor: DbExecutor = getDatabase()): PacketAttributes {
  const order = executor.select().from(orders).where(eq(orders.id, orderId)).get()
  if (!order || order.currency !== 'CZK') throw new PacketAttributesError()
  const items = executor.select({ weightGrams: orderItems.weightGrams, quantity: orderItems.quantity })
    .from(orderItems).where(eq(orderItems.orderId, orderId)).all()
  const weightGrams = items.reduce((total, item) => total + item.weightGrams * item.quantity, 0)
  if (!items.length || weightGrams <= 0) throw new PacketAttributesError()
  const base: PacketAttributes = {
    number: order.orderNumber,
    name: order.firstName,
    surname: order.lastName,
    ...(order.companyName ? { company: order.companyName } : {}),
    email: order.customerEmail,
    phone: order.customerPhone,
    addressId: order.packetaPointId || order.homeCarrierId || '',
    valueMinor: order.totalMinor,
    currency: 'CZK',
    weightGrams,
  }
  if (order.deliveryMethod === 'packeta_address') {
    if (!order.deliveryAddressJson || !order.homeCarrierSnapshotJson || !order.homeCarrierId) throw new PacketAttributesError()
    const configuredId = getConfiguredHomeCarrierIds()[order.deliveryCountry as CountryCode]
    if (configuredId !== order.homeCarrierId) throw new PacketAttributesError()
    const carrier = executor.select().from(packetaCarriers).where(and(
      eq(packetaCarriers.id, order.homeCarrierId),
      eq(packetaCarriers.countryCode, order.deliveryCountry),
      eq(packetaCarriers.available, true),
      eq(packetaCarriers.apiAllowed, true),
    )).get()
    if (!carrier) throw new PacketAttributesError()
    const snapshot = JSON.parse(order.homeCarrierSnapshotJson) as CarrierSnapshot
    const address = (JSON.parse(order.deliveryAddressJson) as AddressSnapshot).address
    if (snapshot.version !== 1 || snapshot.carrier.id !== carrier.id || snapshot.carrier.requiresSize !== carrier.requiresSize) {
      throw new PacketAttributesError()
    }
    if (carrier.maxWeightGrams !== null && weightGrams > carrier.maxWeightGrams) throw new PacketAttributesError()
    if (carrier.requiresEmail && !order.customerEmail) throw new PacketAttributesError()
    if (carrier.requiresPhone && !order.customerPhone) throw new PacketAttributesError()
    base.street = address.street
    base.houseNumber = address.houseNumber
    base.city = address.city
    base.zip = address.postalCode
    if (address.countryCode !== order.deliveryCountry) throw new PacketAttributesError()
    if (carrier.requiresSize) base.size = getPacketaDimensions()
  } else {
    const kind = order.deliveryMethod === 'packeta_box' ? 'box' : order.deliveryMethod === 'packeta_branch' ? 'branch' : null
    if (!kind || !order.packetaPointId) throw new PacketAttributesError()
    const point = executor.select().from(packetaPoints).where(and(
      eq(packetaPoints.kind, kind),
      eq(packetaPoints.id, order.packetaPointId),
      eq(packetaPoints.locale, order.locale),
      eq(packetaPoints.countryCode, order.deliveryCountry),
      eq(packetaPoints.active, true),
      eq(packetaPoints.displayFrontend, true),
    )).get()
    if (!point || (point.maxWeightGrams !== null && weightGrams > point.maxWeightGrams)) throw new PacketAttributesError()
  }
  return validatePacketAttributes(base)
}
