import { PREVIEW_CATALOG } from '../../shared/content/catalogSeed'

export function usePreview() {
  const config = useRuntimeConfig()
  const isPreview = computed(() => Boolean(config.public.preview))
  const generatedAt = computed(() => String(config.public.previewCatalogGeneratedAt || ''))
  const snapshot = computed<typeof PREVIEW_CATALOG>(() => (config.public.previewCatalog as typeof PREVIEW_CATALOG | undefined) || PREVIEW_CATALOG)

  return { isPreview, generatedAt, snapshot }
}
