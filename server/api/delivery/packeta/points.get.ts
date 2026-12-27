import { getQuery, setHeader } from 'h3'
import type { PacketaPointsResponse } from '../../../../shared/types/api.ts'
import { listPoints, PacketaPointsError, type PacketaPointsQuery } from '../../../../server/services/packeta/points.ts'

function httpError(statusCode: number, code: string) {
  return createError({ statusCode, statusMessage: code, data: { code } })
}

export default defineEventHandler((event): PacketaPointsResponse => {
  setHeader(event, 'Cache-Control', 'public, max-age=60')
  try {
    return listPoints(getQuery(event) as unknown as PacketaPointsQuery)
  } catch (error) {
    if (error instanceof PacketaPointsError) throw httpError(error.statusCode, error.code)
    throw error
  }
})
