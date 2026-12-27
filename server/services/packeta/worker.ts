import { z } from 'zod'
import { registerJobHandler } from '../jobs.ts'
import { createPacketaGateway } from './client.ts'
import { runCreatePacket } from './createPacketJob.ts'
import { getFeedSchedule, getFeedScheduleMode, refreshFeeds } from './feeds.ts'
import { pollActivePackets, synchronizeShipment } from './packets.ts'
import { getPacketaFeedApiKey } from './config.ts'

const syncPayloadSchema = z.object({
  orderId: z.string().uuid(),
  shipmentId: z.string().uuid(),
}).strict()

let schedulesStarted = false
let refreshing = false
let polling = false

function pragueDate(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Prague',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${values.year}-${values.month}-${values.day}`
}

function scheduleNextFeed(): void {
  const now = new Date()
  const dates = [pragueDate(now), pragueDate(new Date(now.getTime() + 24 * 60 * 60 * 1000))]
  const next = dates.flatMap((date) => getFeedSchedule(getFeedScheduleMode(), date)).find((date) => date.getTime() > now.getTime())
  if (!next) throw new Error('feed_schedule_unavailable')
  const timer = setTimeout(() => {
    void runFeedRefresh().finally(scheduleNextFeed)
  }, Math.max(1000, next.getTime() - now.getTime()))
  timer.unref()
}

async function runFeedRefresh(): Promise<void> {
  if (refreshing) return
  refreshing = true
  try {
    await refreshFeeds()
  } catch {
    return
  } finally {
    refreshing = false
  }
}

function scheduleNextPoll(): void {
  const jitter = Math.round((Math.random() * 2 - 1) * 60_000)
  const timer = setTimeout(() => {
    void runPolling().finally(scheduleNextPoll)
  }, 15 * 60 * 1000 + jitter)
  timer.unref()
}

async function runPolling(): Promise<void> {
  if (polling) return
  polling = true
  try {
    await pollActivePackets()
  } catch {
    return
  } finally {
    polling = false
  }
}

export function registerPacketaJobHandlers(): void {
  registerJobHandler('create_packet', async (job) => {
    if (!job.lockedBy || !job.leaseToken) throw new Error('job_lease_lost')
    await runCreatePacket(job.id, job.lockedBy, job.leaseToken, createPacketaGateway())
  })
  registerJobHandler('sync_packet', async (job) => {
    const payload = syncPayloadSchema.parse(job.payload)
    await synchronizeShipment(payload.shipmentId)
  })
  registerJobHandler('packeta_feed', async () => {
    getPacketaFeedApiKey()
    await refreshFeeds()
  })
}

export function startPacketaSchedules(): void {
  if (schedulesStarted) return
  schedulesStarted = true
  scheduleNextFeed()
  scheduleNextPoll()
}
