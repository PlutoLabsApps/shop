import type { ShipmentStatus } from '../../../shared/types/api.ts'
import type { TrackingEvent } from './client.ts'

const CODE_STATUSES: Record<number, ShipmentStatus | null> = {
  1: 'created',
  2: 'submitted',
  3: 'submitted',
  4: 'submitted',
  5: 'ready_for_pickup',
  6: 'out_for_delivery',
  7: 'delivered',
  9: 'returning',
  10: 'returned',
  11: 'cancelled',
  12: 'submitted',
  14: 'submitted',
  15: 'returning',
  16: 'out_for_delivery',
  17: 'returning',
  18: 'returning',
  19: 'returning',
  20: 'returning',
  21: 'returning',
  22: 'returning',
  23: 'out_for_delivery',
  24: 'out_for_delivery',
  25: 'out_for_delivery',
  26: null,
  27: null,
  28: null,
  29: null,
  30: null,
  31: null,
  32: null,
  33: null,
  999: null,
}

const TEXT_STATUSES: Record<string, ShipmentStatus | null> = Object.fromEntries(
  Object.entries({
    'received data': 'created',
    arrived: 'submitted',
    'prepared for departure': 'submitted',
    departed: 'submitted',
    'ready for pickup': 'ready_for_pickup',
    'handed to carrier': 'out_for_delivery',
    delivered: 'delivered',
    'posted back': 'returning',
    returned: 'returned',
    cancelled: 'cancelled',
    collected: 'submitted',
    customs: 'submitted',
    'reverse packet arrived': 'returning',
    'delivery attempt': 'out_for_delivery',
    'rejected by recipient': 'returning',
    'return from hd no branch nearby': 'returning',
    'storage time expired': 'returning',
    'packet cancelled but consigned': 'returning',
    'return overlimit': 'returning',
    'zbox delivery attempt': 'out_for_delivery',
    'zbox last delivery attempt': 'out_for_delivery',
    'carrier first delivery attempt': 'out_for_delivery',
  }),
) as Record<string, ShipmentStatus | null>

export function mapPacketStatus(code: string | number, codeText = ''): ShipmentStatus | null {
  const numeric = Number(code)
  if (Number.isSafeInteger(numeric) && Object.hasOwn(CODE_STATUSES, numeric)) return CODE_STATUSES[numeric]!
  const normalized = codeText.trim().toLowerCase().replaceAll(/\s+/g, ' ')
  return Object.hasOwn(TEXT_STATUSES, normalized) ? TEXT_STATUSES[normalized]! : null
}

export function trackingTimestamp(event: TrackingEvent): number {
  const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/.test(event.occurredAt)
  const timestamp = Date.parse(hasZone ? event.occurredAt : `${event.occurredAt}Z`)
  if (!Number.isSafeInteger(timestamp)) throw new Error('invalid_tracking_timestamp')
  return timestamp
}

export function canAdvanceShipment(current: ShipmentStatus, next: ShipmentStatus): boolean {
  if (current === next) return false
  if (['returned', 'cancelled'].includes(current)) return false
  if (current === 'delivered') return next === 'returning' || next === 'returned'
  if (current === 'returning') return next === 'returned'
  if (next === 'created' || next === 'not_created' || next === 'pending' || next === 'error') return false
  return true
}
