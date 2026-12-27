import type { HealthResponse } from '../../shared/types/api'

export default defineEventHandler((): HealthResponse => ({
  status: 'ok',
  version: '1.0.0',
  time: new Date().toISOString(),
}))
