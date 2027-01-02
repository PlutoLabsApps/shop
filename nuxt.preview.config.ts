import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { LEGAL_VERSIONS } from './shared/content/legalVersions'
import { PREVIEW_CATALOG } from './shared/content/catalogSeed'
import { listGalleryImages } from './scripts/gallery.mjs'

const CHECKOUT_PAGES = ['app/pages/checkout.vue', 'app/pages/en/checkout.vue'] as const
const hasMailOrderFallback = CHECKOUT_PAGES.some((file) => existsSync(file) && readFileSync(file, 'utf8').includes('mailto:'))

const PRERENDER_ROUTES = [
  ['/', 'app/pages/index.vue'],
  ['/cart', 'app/pages/cart.vue'],
  ...(!hasMailOrderFallback ? CHECKOUT_PAGES.map((file) => [file.includes('/en/') ? '/en/checkout' : '/checkout', file] as const) : []),
  ['/terms', 'app/pages/terms.vue'],
  ['/privacy-policy', 'app/pages/privacy-policy.vue'],
  ['/en', 'app/pages/en/index.vue'],
  ['/en/cart', 'app/pages/en/cart.vue'],
  ['/track', 'app/pages/track.vue'],
  ['/en/track', 'app/pages/en/track.vue'],
  ['/en/terms', 'app/pages/en/terms.vue'],
  ['/en/privacy-policy', 'app/pages/en/privacy-policy.vue'],
  ['/reklamace', 'app/pages/reklamace.vue'],
  ['/en/reklamace', 'app/pages/en/reklamace.vue'],
] as const

const prerenderRoutes = PRERENDER_ROUTES.filter(([, file]) => existsSync(file)).map(([route]) => route)

export default defineNuxtConfig({
  compatibilityDate: '2025-12-01',
  ssr: false,
  devtools: { enabled: false },
  experimental: {
    prerenderErrorPages: true,
  },
  hooks: {
    'pages:extend': (pages) => {
      if (!hasMailOrderFallback) return
      const unavailable = new Set(['/checkout', '/en/checkout'])
      pages.splice(0, pages.length, ...pages.filter((page) => !unavailable.has(page.path)))
    },
  },
  app: {
    baseURL: '/',
    head: {
      htmlAttrs: { lang: 'cs', style: 'color-scheme: only light; background-color: #ffffff;' },
      title: 'Samolepka alcantara-like pro MacBook | Sololit',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'color-scheme', content: 'only light' },
        { name: 'theme-color', content: '#ffffff' },
        { name: 'description', content: 'A static catalogue and configurator preview.' },
      ],
      link: [{ rel: 'icon', type: 'image/png', href: '/favicon.png' }],
    },
  },
  css: ['~/assets/css/main.css'],
  runtimeConfig: {
    public: {
      googleClientId: process.env.NUXT_PUBLIC_GOOGLE_CLIENT_ID || '',
      siteUrl: process.env.NUXT_PUBLIC_SITE_URL || '',
      preview: true,
      galleryImages: listGalleryImages(resolve(process.cwd(), 'public/images')),
      legalVersions: LEGAL_VERSIONS,
      seller: {
        legalName: process.env.COMPANY_LEGAL_NAME || '',
        companyId: process.env.COMPANY_ID || '',
        address: process.env.COMPANY_ADDRESS || '',
        email: process.env.COMPANY_EMAIL || '',
        vatId: process.env.COMPANY_VAT_ID || '',
      },
      previewCatalog: PREVIEW_CATALOG,
      previewCatalogGeneratedAt: new Date().toISOString(),
    },
  },
  nitro: {
    preset: 'static',
    prerender: {
      crawlLinks: false,
      routes: prerenderRoutes,
    },
  },
})
