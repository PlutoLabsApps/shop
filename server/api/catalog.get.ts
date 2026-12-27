import { catalogQuerySchema } from '../../shared/schemas/api'
import type { CatalogResponse } from '../../shared/types/api'
import { getCatalog } from '../services/catalog'
import { apiError } from '../utils/http'

export default defineEventHandler((event): CatalogResponse | ReturnType<typeof apiError> => {
  const parsed = catalogQuerySchema.safeParse(getQuery(event))
  if (!parsed.success) {
    const fields: Record<string, string[]> = {}
    for (const issue of parsed.error.issues) {
      const path = issue.path.join('.') || 'query'
      fields[path] = [...(fields[path] ?? []), issue.message]
    }
    return apiError(event, 422, 'validation_failed', fields)
  }
  setHeader(event, 'Cache-Control', 'no-store')
  return getCatalog(parsed.data.locale)
})
