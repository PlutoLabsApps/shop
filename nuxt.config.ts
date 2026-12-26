export default defineNuxtConfig({
  compatibilityDate: '2025-12-01',
  ssr: false,
  devtools: { enabled: false },
  app: {
    baseURL: '/',
    head: {
      htmlAttrs: { lang: 'en' },
      title: 'Sololit Panel — Interactive 3D',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'theme-color', content: '#ffffff' },
        { name: 'description', content: 'An interactive 3D MacBook and Alcantara product viewer.' },
      ],
      link: [
        { rel: 'icon', type: 'image/png', href: '/favicon.png' },
      ],
    },
  },
  css: ['~/assets/css/main.css'],
  runtimeConfig: {
    public: {
      googleClientId: process.env.NUXT_PUBLIC_GOOGLE_CLIENT_ID
        || '697321451492-25tdbd5sgr69q5bmvbcsrtcv9skdjqlt.apps.googleusercontent.com',
    },
  },
  nitro: {
    prerender: {
      crawlLinks: false,
      routes: ['/', '/checkout', '/login', '/privacy-policy'],
    },
  },
})
