import type { Locale } from '../../shared/types/api'
import { translate, type MessageKey } from '../i18n'

const LOCALE_STORAGE_KEY = 'plutolabs.locale.v1'

export function useLocale(withShell = false) {
  const route = useRoute()
  const config = useRuntimeConfig()
  const requestUrl = useRequestURL()
  const showLanguageSuggestion = useState('locale-suggestion', () => false)
  const locale = computed<Locale>(() => route.path === '/en' || route.path.startsWith('/en/') ? 'en' : 'cs')

  function localizedPath(path: string, targetLocale: Locale): string {
    const pathname = path.split(/[?#]/, 1)[0] || '/'
    const czechPath = pathname === '/en' ? '/' : pathname.startsWith('/en/') ? pathname.slice(3) || '/' : pathname
    if (targetLocale === 'cs') return czechPath
    return czechPath === '/' ? '/en' : `/en${czechPath}`
  }

  function t(key: MessageKey): string {
    return translate(locale.value, key)
  }

  async function setLocale(targetLocale: Locale): Promise<void> {
    if (import.meta.client) {
      try {
        localStorage.setItem(LOCALE_STORAGE_KEY, targetLocale)
      } catch {}
    }
    showLanguageSuggestion.value = false
    const target = localizedPath(route.path, targetLocale)
    if (target !== route.path) await navigateTo(target)
  }

  function dismissLanguageSuggestion(): void {
    showLanguageSuggestion.value = false
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, 'cs')
    } catch {}
  }

  if (import.meta.client && withShell) {
    onMounted(() => {
      let explicitChoice: string | null = null
      try {
        explicitChoice = localStorage.getItem(LOCALE_STORAGE_KEY)
      } catch {}
      showLanguageSuggestion.value = locale.value === 'cs'
        && !explicitChoice
        && navigator.languages.some((language) => language.toLowerCase().startsWith('en'))
    })
  }

  const metadata = computed(() => {
    const path = route.path
    const isCart = path === '/cart' || path === '/en/cart'
    const isCheckout = path === '/checkout' || path === '/en/checkout'
    const isLegal = path.includes('/terms') || path.includes('/privacy-policy')
    const titleKey: MessageKey = isCart ? 'metaCartTitle' : isCheckout ? 'metaCheckoutTitle' : isLegal ? 'metaLegalTitle' : 'metaHomeTitle'
    const descriptionKey: MessageKey = isCart ? 'metaCartDescription' : 'metaHomeDescription'
    const configuredOrigin = String(config.public.siteUrl || '').trim()
    const origin = configuredOrigin ? new URL(configuredOrigin).origin : requestUrl.origin
    const canonicalPath = localizedPath(path, locale.value)
    return {
      htmlAttrs: { lang: locale.value },
      title: translate(locale.value, titleKey),
      meta: [
        { name: 'description', content: translate(locale.value, descriptionKey) },
        ...(path.includes('/admin') ? [{ name: 'robots', content: 'noindex' }] : []),
      ],
      link: [
        { rel: 'canonical' as const, href: `${origin}${canonicalPath}` },
        { rel: 'alternate' as const, type: 'text/html' as const, hreflang: 'cs', href: `${origin}${localizedPath(path, 'cs')}` },
        { rel: 'alternate' as const, type: 'text/html' as const, hreflang: 'en', href: `${origin}${localizedPath(path, 'en')}` },
        { rel: 'alternate' as const, type: 'text/html' as const, hreflang: 'x-default', href: `${origin}${localizedPath(path, 'cs')}` },
      ],
    }
  })
  if (withShell) useHead(metadata)

  return {
    locale,
    setLocale,
    localizedPath,
    t,
    showLanguageSuggestion,
    dismissLanguageSuggestion,
  }
}
