import { existsSync } from 'node:fs'
import { LEGAL_VERSIONS } from './shared/content/legalVersions'

const PRERENDER_ROUTES = [
  ['/', 'app/pages/index.vue'],
  ['/cart', 'app/pages/cart.vue'],
  ['/checkout', 'app/pages/checkout.vue'],
  ['/terms', 'app/pages/terms.vue'],
  ['/privacy-policy', 'app/pages/privacy-policy.vue'],
  ['/en', 'app/pages/en/index.vue'],
  ['/en/cart', 'app/pages/en/cart.vue'],
  ['/en/checkout', 'app/pages/en/checkout.vue'],
  ['/en/terms', 'app/pages/en/terms.vue'],
  ['/en/privacy-policy', 'app/pages/en/privacy-policy.vue'],
] as const

const prerenderRoutes = PRERENDER_ROUTES.filter(([, file]) => existsSync(file)).map(([route]) => route)
import { PREVIEW_CATALOG } from './shared/content/catalogSeed'

export default defineNuxtConfig({
  compatibilityDate: '2025-12-01',
  ssr: false,
  devtools: { enabled: false },
  app: {
    baseURL: '/',
    head: {
      htmlAttrs: { lang: 'cs' },
      title: 'Sololit Panel — Interactive 3D Preview',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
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
