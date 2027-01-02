<script setup lang="ts">
import type { NuxtError } from 'nuxt/app'
import type { Locale } from '../shared/types/api'
import { translate, type MessageKey } from './i18n'

const props = defineProps<{ error: NuxtError }>()

const route = useRoute()
const config = useRuntimeConfig()

function localeFromPath(path: string): Locale {
  return path === '/en' || path.startsWith('/en/') ? 'en' : 'cs'
}

const activeLocale = ref<Locale>(localeFromPath(route.path))
const nextLocale = computed<Locale>(() => activeLocale.value === 'en' ? 'cs' : 'en')
const isOnline = ref(true)

const statusCode = computed(() => Number(props.error.statusCode || (props.error as NuxtError & { status?: number }).status) || 500)
const isNotFound = computed(() => statusCode.value === 404)

function t(key: MessageKey): string {
  return translate(activeLocale.value, key)
}

const homeUrl = computed(() => activeLocale.value === 'en' ? '/en' : '/')

const content = computed(() => {
  if (isNotFound.value) return { title: t('error404Title'), description: t('error404Description') }
  if (statusCode.value === 401 || statusCode.value === 403) return { title: t('errorForbiddenTitle'), description: t('errorForbiddenDescription') }
  if ([502, 503, 504].includes(statusCode.value)) return { title: t('errorUnavailableTitle'), description: t('errorUnavailableDescription') }
  if (statusCode.value >= 500) return { title: t('errorServerTitle'), description: t('errorServerDescription') }
  return { title: t('errorClientTitle'), description: t('errorClientDescription') }
})

const supportEmail = computed(() => String((config.public.seller as { email?: string } | undefined)?.email || '').trim())
const supportHref = computed(() => {
  if (!supportEmail.value) return ''
  const subject = activeLocale.value === 'cs' ? `Chyba ${statusCode.value} — Sololit` : `Sololit error ${statusCode.value}`
  return `mailto:${supportEmail.value}?subject=${encodeURIComponent(subject)}`
})

useHead(() => ({
  htmlAttrs: { lang: activeLocale.value },
  title: `${statusCode.value} — Sololit`,
  meta: [
    { name: 'description', content: content.value.description },
    { name: 'robots', content: 'noindex, nofollow' },
  ],
}))

function toggleLocale(): void {
  activeLocale.value = nextLocale.value
  if (import.meta.client) {
    try { localStorage.setItem('plutolabs.locale.v1', activeLocale.value) } catch {}
  }
}

function reloadPage(): void {
  window.location.reload()
}

function handleOnline(): void {
  isOnline.value = true
}

function handleOffline(): void {
  isOnline.value = false
}

watch(() => route.fullPath, (path) => {
  activeLocale.value = localeFromPath(path)
})

onMounted(async () => {
  document.body.classList.add('shop-open')
  window.__viewer?.setSuspended?.(true)
  isOnline.value = navigator.onLine
  window.addEventListener('online', handleOnline)
  window.addEventListener('offline', handleOffline)
  try {
    const saved = localStorage.getItem('plutolabs.locale.v1')
    if (!route.path.startsWith('/en') && (saved === 'en' || saved === 'cs')) activeLocale.value = saved
  } catch {}
  await nextTick()
  document.querySelector<HTMLElement>('.error-main h1')?.focus({ preventScroll: true })
})

onBeforeUnmount(() => {
  window.removeEventListener('online', handleOnline)
  window.removeEventListener('offline', handleOffline)
})
</script>

<template>
  <div class="shop-shell error-shell">
    <div class="shop-shell-main error-shell-main">
      <a class="skip-link" href="#page-heading">{{ t('skipToContent') }}</a>

      <header class="error-topbar">
        <NuxtLink :to="homeUrl" class="shop-topbar-brand">
          <span class="shop-topbar-brand-text">SHOP.PLUTOLABS</span>
          <img src="/logo-solid-black.svg" alt="SHOP.PLUTOLABS" class="shop-topbar-icon">
        </NuxtLink>

        <button
          type="button"
          class="shop-topbar-action shop-topbar-locale"
          :aria-label="t('localeSwitcher')"
          :lang="nextLocale"
          @click="toggleLocale"
        >
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
            <circle cx="12" cy="12" r="8.75" fill="none" stroke="currentColor" stroke-width="1.7" />
            <path d="M3.25 12h17.5M12 3.25c2.4 2.4 3.6 5.35 3.6 8.75s-1.2 6.35-3.6 8.75c-2.4-2.4-3.6-5.35-3.6-8.75S9.6 5.65 12 3.25Z" fill="none" stroke="currentColor" stroke-width="1.5" />
          </svg>
          <span>{{ activeLocale === 'en' ? 'EN' : 'CZ' }}</span>
        </button>
      </header>

      <main class="error-main">
        <div class="error-content">
          <p class="error-code" aria-hidden="true">{{ statusCode }}</p>
          <h1 id="page-heading" class="error-title" tabindex="-1">{{ content.title }}</h1>
          <p class="error-copy">{{ content.description }}</p>
          <p v-if="!isNotFound && !isOnline" class="error-offline" role="status">{{ t('errorOfflineNotice') }}</p>

          <div class="error-actions">
            <button v-if="!isNotFound" type="button" class="error-button error-button-primary" @click="reloadPage">
              {{ t('errorRefresh') }}
            </button>
            <NuxtLink :to="homeUrl" class="error-button" :class="isNotFound ? 'error-button-primary' : 'error-button-secondary'">
              {{ t('errorBackToConfigurator') }}
            </NuxtLink>
          </div>

          <a v-if="!isNotFound && supportHref" :href="supportHref" class="error-support-link">{{ t('errorContactSupport') }}</a>
        </div>
      </main>
    </div>
  </div>
</template>

<style scoped>
.error-shell-main{background:var(--paper)}
.error-topbar{display:flex;align-items:center;justify-content:space-between;gap:var(--space-4);min-height:72px;padding:max(12px,env(safe-area-inset-top,0px)) var(--space-6) 12px}
.error-topbar button{min-block-size:40px}
.error-main{flex:1;display:grid;place-items:center;padding:clamp(3rem,9vh,6rem) 1.5rem}
.error-content{max-width:32rem;text-align:center}
.error-code{margin:0;color:oklch(58% .06 60);font-size:clamp(4.5rem,14vw,7rem);font-weight:300;line-height:1;letter-spacing:-.06em;font-variant-numeric:tabular-nums}
.error-title{margin:1.5rem 0 0;font-size:clamp(1.75rem,4vw,2.5rem);font-weight:300;line-height:1.15;letter-spacing:-.035em}
.error-title:focus,.error-title:focus-visible{outline:none}
.error-copy{max-width:26rem;margin:1rem auto 0;color:var(--muted);font-size:1.0625rem;line-height:1.65}
.error-offline{margin:1rem 0 0;color:var(--warning);font-size:.875rem}
.error-actions{display:flex;flex-wrap:wrap;justify-content:center;gap:.75rem;margin-top:2.25rem}
.error-button{display:inline-flex;align-items:center;justify-content:center;min-height:3rem;padding:.75rem 1.375rem;border:1px solid var(--ink);border-radius:var(--control-radius);font-size:.9375rem;line-height:1.2;text-decoration:none;cursor:pointer;transition:background-color .18s ease,border-color .18s ease}
.error-button-primary{background:var(--ink);color:var(--paper)}
.error-button-primary:hover{background:oklch(30% .01 80)}
.error-button-secondary{background:var(--paper);border-color:var(--line);color:var(--ink)}
.error-button-secondary:hover{background:var(--soft);border-color:var(--control-border)}
.error-support-link{display:inline-block;margin-top:1.5rem;color:var(--muted);font-size:.8125rem;text-decoration:underline;text-underline-offset:3px}
.error-support-link:hover{color:var(--ink)}
@media(max-width:600px){
  .error-topbar{padding-inline:var(--space-4)}
  .error-main{padding-inline:1.25rem}
  .error-actions{flex-direction:column;align-items:stretch}
  .error-button{width:100%}
}
@media(prefers-reduced-motion:reduce){
  .error-button{transition:none}
}
</style>
