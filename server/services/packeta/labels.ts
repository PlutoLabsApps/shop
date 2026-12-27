import { mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { and, eq } from 'drizzle-orm'
import { getDatabase } from '../../database/client.ts'
import { orders, shipments } from '../../database/schema.ts'
import { createPacketaGateway, PacketaApiError, type PacketaGateway } from './client.ts'
import { getPacketaStoragePath, LABEL_MAX_BYTES } from './config.ts'

export function validateLabelPdf(buffer: Buffer): Buffer {
  if (buffer.length < 5 || buffer.length > LABEL_MAX_BYTES || buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
    throw new PacketaApiError('packeta_invalid_label')
  }
  return buffer
}

function cachedLabel(path: string): Buffer | null {
  try {
    if (statSync(path).size > LABEL_MAX_BYTES) return null
    return validateLabelPdf(readFileSync(path))
  } catch {
    return null
  }
}

export async function getLabel(shipmentId: string, gateway: PacketaGateway = createPacketaGateway()): Promise<Buffer> {
  const shipment = getDatabase().select().from(shipments).where(eq(shipments.id, shipmentId)).get()
  if (!shipment?.packetaPacketId) throw new PacketaApiError('label_unavailable')
  if (shipment.labelPath) {
    const cached = cachedLabel(shipment.labelPath)
    if (cached) return cached
  }
  const order = getDatabase().select({ deliveryMethod: orders.deliveryMethod }).from(orders).where(eq(orders.id, shipment.orderId)).get()
  let courierNumber = shipment.courierNumber
  if (order?.deliveryMethod === 'packeta_address' && !courierNumber) {
    courierNumber = await gateway.packetCourierNumberV2(shipment.packetaPacketId)
  }
  const pdf = order?.deliveryMethod === 'packeta_address'
    ? await gateway.packetCourierLabelPdf(shipment.packetaPacketId, courierNumber!)
    : await gateway.packetLabelPdf(shipment.packetaPacketId)
  validateLabelPdf(pdf)
  const directory = join(getPacketaStoragePath(), 'labels')
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  const path = join(directory, `${shipment.id}.pdf`)
  const temporary = join(directory, `.${shipment.id}.${process.pid}.tmp`)
  writeFileSync(temporary, pdf, { mode: 0o600, flag: 'w' })
  renameSync(temporary, path)
  const updated = getDatabase().update(shipments).set({
    courierNumber: courierNumber ?? shipment.courierNumber,
    labelPath: resolve(path),
    updatedAt: Date.now(),
  }).where(and(eq(shipments.id, shipment.id), eq(shipments.version, shipment.version))).run()
  if (updated.changes !== 1) throw new PacketaApiError('packeta_sync_conflict')
  return pdf
}

export function readStoredLabel(shipmentId: string): Buffer {
  const shipment = getDatabase().select().from(shipments).where(eq(shipments.id, shipmentId)).get()
  if (!shipment?.labelPath) throw new PacketaApiError('label_unavailable')
  const storage = resolve(getPacketaStoragePath())
  const path = resolve(shipment.labelPath)
  if (!path.startsWith(`${storage}/`)) throw new PacketaApiError('label_unavailable')
  const cached = cachedLabel(path)
  if (!cached) throw new PacketaApiError('label_unavailable')
  return cached
}
