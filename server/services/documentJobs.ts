import { and, eq, isNotNull, lte, ne, or } from 'drizzle-orm'
import { getDatabase, transaction } from '../database/client'
import {
  adminSessions,
  emails,
  idempotencyKeys,
  jobs,
  orderAccessTokens,
  orders,
  rateLimits,
} from '../database/schema'
import { processEmailJob } from './email'
import { issueInvoice } from './invoices'
import { registerJobHandler } from './jobs'

const DAY_MS = 24 * 60 * 60 * 1000
const BODY_RETENTION_MS = 90 * DAY_MS

export async function processInvoiceJob(jobId: string): Promise<void> {
  const job = getDatabase().select().from(jobs).where(eq(jobs.id, jobId)).get()
  if (!job || job.type !== 'invoice') throw new Error('validation_invoice_job')
  const payload = JSON.parse(job.payloadJson) as { orderId?: unknown }
  if (typeof payload.orderId !== 'string') throw new Error('validation_invoice_job_payload')
  const result = await issueInvoice(payload.orderId)
  if (result.artifactStatus === 'failed') {
    const failure = getDatabase().$client.prepare('SELECT artifact_safe_error FROM invoices WHERE id = ?')
      .get(result.invoiceId) as { artifact_safe_error: string | null } | undefined
    throw new Error(failure?.artifact_safe_error || 'invoice_artifact_failed')
  }
}

export async function runCleanup(now = new Date()): Promise<void> {
  if (!Number.isFinite(now.getTime())) throw new Error('validation_cleanup_time')
  const timestamp = now.getTime()
  const bodyCutoff = timestamp - BODY_RETENTION_MS
  transaction((tx) => {
    tx.delete(idempotencyKeys).where(lte(idempotencyKeys.expiresAt, timestamp)).run()
    tx.delete(adminSessions).where(or(
      lte(adminSessions.idleExpiresAt, timestamp),
      lte(adminSessions.absoluteExpiresAt, timestamp),
      lte(adminSessions.revokedAt, timestamp),
    )).run()
    tx.delete(orderAccessTokens).where(lte(orderAccessTokens.expiresAt, timestamp)).run()
    tx.delete(rateLimits).where(lte(rateLimits.expiresAt, timestamp)).run()
    tx.update(orders).set({ consentIpHash: null }).where(and(
      isNotNull(orders.consentIpHash),
      lte(orders.createdAt, bodyCutoff),
    )).run()
    tx.update(emails).set({ subject: '', textBody: '', htmlBody: '', updatedAt: timestamp }).where(and(
      lte(emails.createdAt, bodyCutoff),
      or(ne(emails.subject, ''), ne(emails.textBody, ''), ne(emails.htmlBody, '')),
    )).run()
  })
}

export function registerDocumentJobHandlers(): void {
  registerJobHandler('invoice', async (job) => processInvoiceJob(job.id))
  registerJobHandler('email', async (job) => processEmailJob(job.id))
  registerJobHandler('cleanup', async () => runCleanup())
}
