import { randomUUID } from 'node:crypto'
import { and, asc, eq, isNull, lte, or, sql } from 'drizzle-orm'
import type { EmailType, Locale } from '../../shared/types/api'
import { getDatabase, transaction, type DbExecutor } from '../database/client'
import { emails, jobs, orderEvents, orders, shipments } from '../database/schema'

export type JobType = 'email' | 'invoice' | 'create_packet' | 'sync_packet' | 'packeta_feed' | 'cleanup'
export type JobStatus = 'queued' | 'running' | 'done' | 'failed'
export type DispatchState = 'not_dispatched' | 'possibly_dispatched' | 'committed'

export type JobRecord = {
  id: string
  type: JobType
  dedupeKey: string
  payload: Record<string, unknown>
  status: JobStatus
  resultCode: string | null
  dispatchState: DispatchState | null
  dispatchMarkedAt: number | null
  attemptCount: number
  maxAttempts: number
  runAt: number
  lockedAt: number | null
  lockedBy: string | null
  leaseToken: string | null
  leaseExpiresAt: number | null
  lastSafeError: string | null
  createdAt: number
  updatedAt: number
}

export type EnqueueJobInput = {
  type: JobType
  dedupeKey: string
  payload: Record<string, unknown>
  runAt?: number | Date
  maxAttempts?: number
}

export type EmailBodies = { subject: string, textBody: string, htmlBody: string }

export type JobHandler = (job: JobRecord) => Promise<void>

const handlers = new Map<JobType, JobHandler>()
const RETRY_DELAYS_MS = [1, 5, 15, 60, 60, 60, 60].map((minutes) => minutes * 60 * 1000)
const FORBIDDEN_PAYLOAD_KEYS = new Set([
  'accesstoken',
  'authorization',
  'cookie',
  'credential',
  'credentials',
  'htmlbody',
  'manageurl',
  'password',
  'pdf',
  'pdfcontent',
  'requestbody',
  'secret',
  'sessionsecret',
  'textbody',
  'token',
])

function safePayload(payload: Record<string, unknown>): string {
  const serialized = JSON.stringify(payload)
  if (!serialized || Buffer.byteLength(serialized, 'utf8') > 16384) throw new Error('invalid_job_payload')
  const inspect = (value: unknown): void => {
    if (!value || typeof value !== 'object') return
    for (const [key, nested] of Object.entries(value)) {
      if (FORBIDDEN_PAYLOAD_KEYS.has(key.toLowerCase())) throw new Error('invalid_job_payload')
      inspect(nested)
    }
  }
  inspect(payload)
  return serialized
}

function toJobRecord(row: typeof jobs.$inferSelect): JobRecord {
  return {
    id: row.id,
    type: row.type as JobType,
    dedupeKey: row.dedupeKey,
    payload: JSON.parse(row.payloadJson) as Record<string, unknown>,
    status: row.status as JobStatus,
    resultCode: row.resultCode,
    dispatchState: row.dispatchState as DispatchState | null,
    dispatchMarkedAt: row.dispatchMarkedAt,
    attemptCount: row.attemptCount,
    maxAttempts: row.maxAttempts,
    runAt: row.runAt,
    lockedAt: row.lockedAt,
    lockedBy: row.lockedBy,
    leaseToken: row.leaseToken,
    leaseExpiresAt: row.leaseExpiresAt,
    lastSafeError: row.lastSafeError,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

export function enqueueJob(executor: DbExecutor, input: EnqueueJobInput): string {
  const maxAttempts = input.maxAttempts ?? 8
  if (!Number.isSafeInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 8) throw new Error('invalid_job_attempts')
  if (!input.dedupeKey.trim() || input.dedupeKey.length > 512) throw new Error('invalid_job_dedupe_key')
  const id = randomUUID()
  const now = Date.now()
  const runAt = input.runAt instanceof Date ? input.runAt.getTime() : input.runAt ?? now
  if (!Number.isSafeInteger(runAt) || runAt < 0) throw new Error('invalid_job_run_at')
  const creationJob = input.type === 'create_packet'
  executor.insert(jobs).values({
    id,
    type: input.type,
    dedupeKey: input.dedupeKey,
    payloadJson: safePayload(input.payload),
    status: 'queued',
    dispatchState: creationJob ? 'not_dispatched' : null,
    dispatchMarkedAt: null,
    attemptCount: 0,
    maxAttempts,
    runAt,
    createdAt: now,
    updatedAt: now,
  }).run()
  return id
}

export function registerJobHandler(type: JobType, handler: JobHandler): void {
  handlers.set(type, handler)
}

export function getJobHandler(type: JobType): JobHandler {
  const handler = handlers.get(type)
  if (!handler) throw new Error('job_handler_missing')
  return handler
}

type ClaimResult = { kind: 'claimed', job: JobRecord } | { kind: 'retry' }

function recoverCreationJob(executor: DbExecutor, row: typeof jobs.$inferSelect, now: number): boolean {
  const payload = JSON.parse(row.payloadJson) as { orderId?: unknown }
  const shipment = typeof payload.orderId === 'string'
    ? executor.select().from(shipments).where(eq(shipments.orderId, payload.orderId)).get()
    : undefined
  if (row.dispatchState === 'not_dispatched' && row.dispatchMarkedAt === null) return true
  if (row.dispatchState === 'committed' && shipment?.packetaPacketId) {
    executor.update(jobs).set({
      status: 'done',
      resultCode: row.resultCode ?? 'created',
      lockedAt: null,
      lockedBy: null,
      leaseToken: null,
      leaseExpiresAt: null,
      lastSafeError: null,
      updatedAt: now,
    }).where(eq(jobs.id, row.id)).run()
    executor.update(shipments).set({
      status: 'created',
      safeError: null,
      updatedAt: now,
    }).where(eq(shipments.id, shipment.id)).run()
    return false
  }
  executor.update(jobs).set({
    status: 'failed',
    resultCode: row.resultCode ?? 'reconciliation_required',
    lockedAt: null,
    lockedBy: null,
    leaseToken: null,
    leaseExpiresAt: null,
    lastSafeError: 'reconciliation_required',
    updatedAt: now,
  }).where(eq(jobs.id, row.id)).run()
  if (shipment && !shipment.packetaPacketId) {
    executor.update(shipments).set({
      status: 'error',
      safeError: 'reconciliation_required',
      updatedAt: now,
    }).where(eq(shipments.id, shipment.id)).run()
    executor.insert(orderEvents).values({
      id: randomUUID(),
      orderId: shipment.orderId,
      actorType: 'system',
      actorId: null,
      eventType: 'packeta_reconciliation_required',
      dataJson: JSON.stringify({ jobId: row.id }),
      createdAt: now,
    }).onConflictDoNothing().run()
  }
  return false
}

export function claimNextJob(workerId: string, leaseDurationMs: number): JobRecord | null {
  if (!workerId.trim() || workerId.length > 128) throw new Error('invalid_worker_id')
  if (!Number.isFinite(leaseDurationMs) || leaseDurationMs < 1000) throw new Error('invalid_lease_duration')
  const leaseDuration = Math.min(Math.floor(leaseDurationMs), 60 * 60 * 1000)
  while (true) {
    const result = transaction((tx): ClaimResult => {
      const now = Date.now()
      const candidate = tx.select().from(jobs).where(or(
        and(eq(jobs.status, 'queued'), lte(jobs.runAt, now)),
        and(eq(jobs.status, 'running'), sql`coalesce(${jobs.leaseExpiresAt}, 0) <= ${now}`),
      )).orderBy(asc(jobs.runAt), asc(jobs.createdAt)).limit(1).get()
      if (!candidate) return { kind: 'retry' }
      const row = tx.select().from(jobs).where(eq(jobs.id, candidate.id)).get()
      if (!row) return { kind: 'retry' }
      const expired = row.status === 'running' && (row.leaseExpiresAt ?? 0) <= now
      const claimable = (row.status === 'queued' && row.runAt <= now) || expired
      if (!claimable) return { kind: 'retry' }
      if (expired && row.type === 'create_packet' && !recoverCreationJob(tx, row, now)) return { kind: 'retry' }
      if (row.attemptCount >= row.maxAttempts) {
        tx.update(jobs).set({
          status: 'failed',
          lockedAt: null,
          lockedBy: null,
          leaseToken: null,
          leaseExpiresAt: null,
          lastSafeError: row.lastSafeError ?? 'max_attempts_exceeded',
          updatedAt: now,
        }).where(eq(jobs.id, row.id)).run()
        return { kind: 'retry' }
      }
      const leaseToken = randomUUID()
      const leaseExpiresAt = now + leaseDuration
      const updated = tx.update(jobs).set({
        status: 'running',
        attemptCount: row.attemptCount + 1,
        lockedAt: now,
        lockedBy: workerId,
        leaseToken,
        leaseExpiresAt,
        updatedAt: now,
      }).where(and(eq(jobs.id, row.id), eq(jobs.status, row.status))).run()
      if (updated.changes !== 1) return { kind: 'retry' }
      const claimed = tx.select().from(jobs).where(eq(jobs.id, row.id)).get()
      return claimed ? { kind: 'claimed', job: toJobRecord(claimed) } : { kind: 'retry' }
    })
    if (result.kind === 'claimed') return result.job
    const now = Date.now()
    const remaining = getDatabase().select({ id: jobs.id }).from(jobs).where(or(
      and(eq(jobs.status, 'queued'), lte(jobs.runAt, now)),
      and(eq(jobs.status, 'running'), sql`coalesce(${jobs.leaseExpiresAt}, 0) <= ${now}`),
    )).limit(1).get()
    if (!remaining) return null
  }
}

function assertLease(jobId: string, workerId: string, leaseToken: string): typeof jobs.$inferSelect {
  const row = getDatabase().select().from(jobs).where(eq(jobs.id, jobId)).get()
  if (!row || row.status !== 'running' || row.lockedBy !== workerId || row.leaseToken !== leaseToken || (row.leaseExpiresAt ?? 0) <= Date.now()) {
    throw new Error('job_lease_lost')
  }
  return row
}

export function completeJob(jobId: string, workerId: string, leaseToken: string): void {
  transaction(() => {
    const row = assertLease(jobId, workerId, leaseToken)
    const updated = getDatabase().update(jobs).set({
      status: 'done',
      resultCode: 'completed',
      lockedAt: null,
      lockedBy: null,
      leaseToken: null,
      leaseExpiresAt: null,
      lastSafeError: null,
      updatedAt: Date.now(),
    }).where(and(
      eq(jobs.id, row.id),
      eq(jobs.status, 'running'),
      eq(jobs.lockedBy, workerId),
      eq(jobs.leaseToken, leaseToken),
    )).run()
    if (updated.changes !== 1) throw new Error('job_lease_lost')
  })
}

function recordTerminalPreDispatchFailure(
  executor: DbExecutor,
  row: typeof jobs.$inferSelect,
  safeError: string,
  now: number,
): void {
  const payload = JSON.parse(row.payloadJson) as { orderId?: unknown, creationAttempt?: unknown }
  if (typeof payload.orderId !== 'string' || !Number.isSafeInteger(payload.creationAttempt)) return
  const creationAttempt = payload.creationAttempt as number
  const shipment = executor.select().from(shipments).where(eq(shipments.orderId, payload.orderId)).get()
  if (!shipment || shipment.creationAttempt !== creationAttempt || shipment.status !== 'pending' || shipment.packetaPacketId) return
  const nextAttempt = creationAttempt + 1
  const updated = executor.update(shipments).set({
    status: 'not_created',
    creationAttempt: nextAttempt,
    safeError: safeError.slice(0, 500),
    version: shipment.version + 1,
    updatedAt: now,
  }).where(and(
    eq(shipments.id, shipment.id),
    eq(shipments.version, shipment.version),
    eq(shipments.creationAttempt, creationAttempt),
    eq(shipments.status, 'pending'),
    isNull(shipments.packetaPacketId),
  )).run()
  if (updated.changes !== 1) throw new Error('job_lease_lost')
  executor.insert(orderEvents).values({
    id: randomUUID(),
    orderId: shipment.orderId,
    actorType: 'system',
    actorId: null,
    eventType: 'packeta_creation_failed',
    dataJson: JSON.stringify({
      jobId: row.id,
      shipmentId: shipment.id,
      previousCreationAttempt: creationAttempt,
      creationAttempt: nextAttempt,
      safeError: safeError.slice(0, 500),
    }),
    createdAt: now,
  }).run()
}

export function failOrdinaryJob(
  jobId: string,
  workerId: string,
  leaseToken: string,
  safeError: string,
): void {
  transaction(() => {
    const row = assertLease(jobId, workerId, leaseToken)
    if (row.type === 'create_packet' && row.dispatchState !== 'not_dispatched') throw new Error('invalid_job_operation')
    const permanent = /^(?:permanent:|configuration_|validation_|invalid_)/.test(safeError)
    const exhausted = row.attemptCount >= row.maxAttempts || row.attemptCount >= 8
    const failed = permanent || exhausted
    const delay = RETRY_DELAYS_MS[Math.min(Math.max(row.attemptCount - 1, 0), RETRY_DELAYS_MS.length - 1)] ?? 60 * 60 * 1000
    const jitter = failed ? 0 : Math.round(delay * 0.1 * (Math.random() * 2 - 1))
    const now = Date.now()
    if (failed && row.type === 'create_packet') recordTerminalPreDispatchFailure(getDatabase(), row, safeError, now)
    const updated = getDatabase().update(jobs).set({
      status: failed ? 'failed' : 'queued',
      resultCode: failed ? safeError.slice(0, 128) : null,
      runAt: failed ? row.runAt : now + delay + jitter,
      lockedAt: null,
      lockedBy: null,
      leaseToken: null,
      leaseExpiresAt: null,
      lastSafeError: safeError.slice(0, 500),
      updatedAt: now,
    }).where(and(
      eq(jobs.id, row.id),
      eq(jobs.status, 'running'),
      eq(jobs.lockedBy, workerId),
      eq(jobs.leaseToken, leaseToken),
    )).run()
    if (updated.changes !== 1) throw new Error('job_lease_lost')
  })
}

export function queueEmail(
  executor: DbExecutor,
  input: {
    orderId: string
    type: EmailType
    dedupeKey: string
    manualResend?: boolean
    rendered?: EmailBodies
  },
): { emailId: string, jobId: string } {
  const order = executor.select({
    customerEmail: orders.customerEmail,
    locale: orders.locale,
  }).from(orders).where(eq(orders.id, input.orderId)).get()
  if (!order) throw new Error('order_not_found')
  const fromEmail = process.env.MAIL_FROM?.trim()
  if (!fromEmail) throw new Error('configuration_error: MAIL_FROM')
  const displayFrom = process.env.MAIL_DISPLAY_FROM?.trim() || 'Plutolabs'
  const replyTo = process.env.MAIL_REPLY_TO?.trim()
  if (!replyTo) throw new Error('configuration_error: MAIL_REPLY_TO')
  if (displayFrom.length > 160 || /[\r\n]/.test(displayFrom)) throw new Error('configuration_error: MAIL_DISPLAY_FROM')
  if (fromEmail.length > 254 || replyTo.length > 254 || /[\r\n]/.test(fromEmail) || /[\r\n]/.test(replyTo)) {
    throw new Error('configuration_error: MAIL_ADDRESS')
  }
  const emailId = randomUUID()
  const now = Date.now()
  executor.insert(emails).values({
    id: emailId,
    orderId: input.orderId,
    type: input.type,
    locale: order.locale as Locale,
    toEmail: order.customerEmail,
    fromEmail,
    subject: input.rendered?.subject ?? '',
    textBody: input.rendered?.textBody ?? '',
    htmlBody: input.rendered?.htmlBody ?? '',
    status: 'queued',
    attemptCount: 0,
    nextAttemptAt: now,
    manualResend: input.manualResend ?? false,
    createdAt: now,
    updatedAt: now,
  }).run()
  getDatabase().$client.prepare('UPDATE emails SET display_from = ?, reply_to = ? WHERE id = ?')
    .run(displayFrom, replyTo, emailId)
  const jobId = enqueueJob(executor, {
    type: 'email',
    dedupeKey: input.dedupeKey,
    payload: { emailId, orderId: input.orderId, type: input.type },
  })
  return { emailId, jobId }
}
