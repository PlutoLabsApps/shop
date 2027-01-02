import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { LEGAL_VERSIONS } from './shared/content/legalVersions'
import { BASE_SECURITY_HEADERS, contentSecurityPolicy } from './shared/content/securityHeaders'
import { listGalleryImages } from './scripts/gallery.mjs'

const PRERENDER_ROUTES = [
  ['/', 'app/pages/index.vue'],
  ['/cart', 'app/pages/cart.vue'],
  ['/terms', 'app/pages/terms.vue'],
  ['/privacy-policy', 'app/pages/privacy-policy.vue'],
  ['/reklamace', 'app/pages/reklamace.vue'],
  ['/en/reklamace', 'app/pages/en/reklamace.vue'],
  ['/en', 'app/pages/en/index.vue'],
  ['/en/cart', 'app/pages/en/cart.vue'],
  ['/en/terms', 'app/pages/en/terms.vue'],
  ['/en/privacy-policy', 'app/pages/en/privacy-policy.vue'],
] as const

const prerenderRoutes = PRERENDER_ROUTES.filter(([, file]) => existsSync(file)).map(([route]) => route)

const publicSeller = {
  legalName: process.env.COMPANY_LEGAL_NAME || '',
  companyId: process.env.COMPANY_ID || '',
  address: process.env.COMPANY_ADDRESS || '',
  email: process.env.COMPANY_EMAIL || '',
  vatId: process.env.COMPANY_VAT_ID || '',
}

export default defineNuxtConfig({
  compatibilityDate: '2025-12-01',
  ssr: true,
  devtools: { enabled: false },
  experimental: {
    viewTransition: true,
    prerenderErrorPages: true,
  },
  app: {
    baseURL: '/',
    viewTransition: true,
    head: {
      htmlAttrs: { lang: 'cs', style: 'color-scheme: only light; background-color: #ffffff;' },
      title: 'Samolepka alcantara-like pro MacBook | Sololit',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'theme-color', content: '#ffffff' },
        { name: 'color-scheme', content: 'only light' },
        { name: 'description', content: 'Samolepka alcantara-like pro MacBook — interaktivní 3D konfigurátor.' },
      ],
      link: [{ rel: 'icon', type: 'image/png', href: '/favicon.png' }],
    },
  },
  css: ['~/assets/css/main.css'],
  runtimeConfig: {
    appOrigin: process.env.APP_ORIGIN || '',
    appEnv: process.env.APP_ENV || 'development',
    databasePath: process.env.DATABASE_PATH || '',
    storagePath: process.env.STORAGE_PATH || '',
    sessionSecret: process.env.SESSION_SECRET || '',
    sessionPreviousSecret: process.env.SESSION_PREVIOUS_SECRET || '',
    adminEmails: process.env.ADMIN_EMAILS || '',
    trustProxy: process.env.TRUST_PROXY || '',
    companyVatPayer: process.env.COMPANY_VAT_PAYER || 'false',
    vatRateBps: process.env.VAT_RATE_BPS || '2100',
    shippingCountries: process.env.SHIPPING_COUNTRIES || 'CZ,SK',
    shippingRatesJson: process.env.SHIPPING_RATES_JSON || '',
    packetaFeedApiKey: process.env.PACKETA_FEED_API_KEY || '',
    packetaApiPassword: process.env.PACKETA_API_PASSWORD || '',
    packetaApiUrl: process.env.PACKETA_API_URL || '',
    packetaSenderIndication: process.env.PACKETA_SENDER_INDICATION || '',
    packetaHomeCarrierIdsJson: process.env.PACKETA_HOME_CARRIER_IDS_JSON || '',
    packetaDefaultWeightGrams: process.env.PACKETA_DEFAULT_WEIGHT_GRAMS || '100',
    packetaParcelDimensionsMmJson: process.env.PACKETA_PARCEL_DIMENSIONS_MM_JSON || '',
    packetaLabelFormat: process.env.PACKETA_LABEL_FORMAT || '',
    packetaFeedSeasonalHourly: process.env.PACKETA_FEED_SEASONAL_HOURLY || 'false',
    smtpHost: process.env.SMTP_HOST || '',
    smtpPort: process.env.SMTP_PORT || '',
    smtpSecure: process.env.SMTP_SECURE || 'false',
    smtpUser: process.env.SMTP_USER || '',
    smtpPassword: process.env.SMTP_PASSWORD || '',
    mailFrom: process.env.MAIL_FROM || '',
    mailReplyTo: process.env.MAIL_REPLY_TO || '',
    paymentInstructionsCs: process.env.PAYMENT_INSTRUCTIONS_CS || '',
    paymentInstructionsEn: process.env.PAYMENT_INSTRUCTIONS_EN || '',
    termsVersion: process.env.TERMS_VERSION || LEGAL_VERSIONS.terms,
    privacyVersion: process.env.PRIVACY_VERSION || LEGAL_VERSIONS.privacy,
    paymentProvider: process.env.PAYMENT_PROVIDER || 'placeholder',
    checkoutEnabled: process.env.CHECKOUT_ENABLED || 'false',
    public: {
      googleClientId: process.env.NUXT_PUBLIC_GOOGLE_CLIENT_ID || '',
      siteUrl: process.env.NUXT_PUBLIC_SITE_URL || '',
      preview: false,
      galleryImages: listGalleryImages(resolve(process.cwd(), 'public/images')),
      legalVersions: LEGAL_VERSIONS,
      seller: publicSeller,
    },
  },
  nitro: {
    preset: 'node-server',
    errorHandler: './server/utils/errorHandler',
    routeRules: {
      '/**': { headers: { ...BASE_SECURITY_HEADERS, 'Content-Security-Policy': contentSecurityPolicy() } },
      '/admin/login': { headers: { ...BASE_SECURITY_HEADERS, 'Content-Security-Policy': contentSecurityPolicy('admin') } },
      '/checkout': { headers: { ...BASE_SECURITY_HEADERS, 'Content-Security-Policy': contentSecurityPolicy('checkout') } },
      '/en/checkout': { headers: { ...BASE_SECURITY_HEADERS, 'Content-Security-Policy': contentSecurityPolicy('checkout') } },
      '/api/admin/**': { headers: { 'Cache-Control': 'no-store' } },
      '/api/orders': { headers: { 'Cache-Control': 'no-store' } },
      '/api/public/**': { headers: { 'Cache-Control': 'no-store' } },
      '/api/public/orders/**': { headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } },
      '/admin/**': { headers: { 'Cache-Control': 'no-store' } },
      '/orders/**': { headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } },
      '/en/orders/**': { headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } },
    },
    prerender: {
      crawlLinks: false,
      routes: prerenderRoutes,
    },
  },
})
