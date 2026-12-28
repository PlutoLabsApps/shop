import { randomUUID } from 'node:crypto'
import { closeDatabase, getDatabase } from '../database/client'
import { claimNextJob, completeJob, enqueueJob, failOrdinaryJob, getJobHandler } from '../services/jobs'
import { registerDocumentJobHandlers } from '../services/documentJobs'
import { recoverExpiredJobs } from '../services/packeta/jobRecovery'
import { registerPacketaJobHandlers, startPacketaSchedules } from '../services/packeta/worker'

const workerId = randomUUID()
let started = false
let stopped = false
let active: Promise<void> | null = null
let jobTimer: NodeJS.Timeout | null = null
let cleanupTimer: NodeJS.Timeout | null = null
let cleanupDate = ''

function safeError(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error) {
    const code = (error as { code?: unknown }).code
    if (typeof code === 'string' && /^[a-z][a-z0-9_:-]{0,127}$/.test(code)) return code
  }
  if (error instanceof Error && /^[a-z][a-z0-9_:-]{0,127}$/.test(error.message)) return error.message
  return 'worker_job_failed'
}

function scheduleCleanup(): void {
  const date = new Date().toISOString().slice(0, 10)
  if (cleanupDate === date) return
  try {
    enqueueJob(getDatabase(), {
      type: 'cleanup',
      dedupeKey: `cleanup:${date}`,
      payload: {},
    })
    cleanupDate = date
  } catch (error) {
    if (error instanceof Error && error.message.includes('UNIQUE constraint failed: jobs.dedupe_key')) cleanupDate = date
  }
}

async function runJob(): Promise<boolean> {
  recoverExpiredJobs()
  scheduleCleanup()
  const job = claimNextJob(workerId, 60_000)
  if (!job) return false
  try {
    await getJobHandler(job.type)(job)
    if (job.type !== 'create_packet') completeJob(job.id, workerId, job.leaseToken || '')
  } catch (error) {
    failOrdinaryJob(job.id, workerId, job.leaseToken || '', safeError(error))
  }
  return true
}

function scheduleLoop(delayMs: number): void {
  if (stopped) return
  jobTimer = setTimeout(() => {
    active = (async () => {
      let worked = false
      try {
        worked = await runJob()
      } catch {
        worked = false
      }
      scheduleLoop(worked ? 25 : 1_000 + Math.floor(Math.random() * 1_000))
    })().finally(() => {
      active = null
    })
  }, delayMs)
  jobTimer.unref()
}

function startWorker(): void {
  if (started || stopped) return
  started = true
  registerDocumentJobHandlers()
  registerPacketaJobHandlers()
  startPacketaSchedules()
  scheduleLoop(0)
  cleanupTimer = setInterval(scheduleCleanup, 60 * 60 * 1000)
  cleanupTimer.unref()
}

async function stopWorker(): Promise<void> {
  stopped = true
  if (jobTimer) clearTimeout(jobTimer)
  if (cleanupTimer) clearInterval(cleanupTimer)
  jobTimer = null
  cleanupTimer = null
  await active
  closeDatabase()
}

export default defineNitroPlugin((nitroApp) => {
  if (process.env.WORKER_ENABLED === 'true') startWorker()
  nitroApp.hooks.hook('close', async () => {
    if (started) await stopWorker()
  })
})
