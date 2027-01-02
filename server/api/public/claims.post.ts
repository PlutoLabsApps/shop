import { randomUUID } from 'node:crypto'
import { setHeader, setResponseStatus } from 'h3'
import { createClaimRequestSchema } from '../../../shared/schemas/api'
import type { CreateClaimResponse } from '../../../shared/types/api'
import { getDatabase } from '../../database/client'
import { warrantyClaims } from '../../database/schema'
import { assertOrigin, rateLimit, readJsonBody } from '../../utils/http'

export default defineEventHandler(async (event): Promise<CreateClaimResponse> => {
  assertOrigin(event)
  const input = await readJsonBody(event, createClaimRequestSchema, 8192)
  rateLimit(event, 'claim_create')

  const id = randomUUID()
  const now = Date.now()
  getDatabase().insert(warrantyClaims).values({
    id,
    orderNumber: input.orderNumber,
    email: input.email,
    description: input.description,
    locale: input.locale,
    status: 'new',
    createdAt: now,
  }).run()

  setHeader(event, 'Cache-Control', 'no-store')
  setHeader(event, 'Referrer-Policy', 'no-referrer')
  setResponseStatus(event, 201)
  return { claimId: id, createdAt: new Date(now).toISOString() }
})
