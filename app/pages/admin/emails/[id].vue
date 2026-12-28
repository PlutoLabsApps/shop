<script setup lang="ts">
import type { AdminEmailDetail } from '../../../composables/useAdminOrders'
import { adminErrorCode } from '../../../composables/useAdminAuth'

useHead({ title: 'Email preview — Sololit admin', htmlAttrs: { lang: 'en' }, meta: [{ name: 'robots', content: 'noindex,nofollow,noarchive' }] })
const route = useRoute()
const { session, requireSession, signOut } = useAdminAuth()
const { getEmail } = useAdminOrders()
const { isPreview, generatedAt } = usePreview()
const email = ref<AdminEmailDetail | null>(null)
const error = ref<string | null>(null)

onMounted(async () => {
  if (isPreview.value) return
  if (!await requireSession()) return
  try {
    email.value = await getEmail(String(route.params.id))
  } catch (cause) {
    error.value = adminErrorCode(cause)
  }
})
</script>

<template>
  <main class="admin-page preview-page">
    <header v-if="!isPreview" class="admin-header">
      <NuxtLink v-if="email" :to="`/admin/orders/${email.orderId}`" class="admin-back">← Order {{ email.orderId.slice(0, 8) }}</NuxtLink>
      <NuxtLink v-else to="/admin/orders" class="admin-back">← Order queue</NuxtLink>
      <div class="admin-account"><span>{{ session?.admin.email }}</span><button type="button" class="secondary-button" @click="signOut">Sign out</button></div>
    </header>
    <div v-if="!isPreview" class="admin-content">
      <p class="admin-kicker">Protected content</p>
      <h1 id="page-heading" data-page-heading tabindex="-1">Email preview</h1>
      <p class="admin-intro">HTML is sanitized by the server and displayed in a sandbox without scripts, forms, storage, or same-origin access.</p>
      <p v-if="error" class="admin-error" role="alert">The preview failed ({{ error }}).</p>
      <p v-else-if="!email" role="status">Loading email preview…</p>
      <AdminEmailPreview v-else :email="email" />
    </div>
    <section v-else class="admin-content">
      <h1 id="page-heading" data-page-heading tabindex="-1">Email preview</h1>
      <PreviewNotice :generated-at="generatedAt" />
    </section>
  </main>
</template>

<style scoped>
:global(body:has(.admin-page) .shop-header),:global(body:has(.admin-page) .shop-footer){display:none}
.admin-page{min-height:100dvh;background:var(--soft)}
.admin-header{display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:1rem max(1rem,calc((100% - 70rem)/2));border-bottom:1px solid var(--line);background:var(--paper)}
.admin-back{display:inline-flex;align-items:center;color:var(--ink);text-underline-offset:3px}
.admin-account{display:flex;align-items:center;gap:1rem;font-size:.875rem}
.admin-content{width:min(70rem,calc(100% - 2rem));margin-inline:auto;padding-block:2rem 4rem}
.admin-kicker{margin:0;color:var(--muted);font-size:.75rem;text-transform:uppercase;letter-spacing:.1em}
h1{margin:.35rem 0;font-size:2.5rem;font-weight:300}
.admin-intro{max-width:48rem;margin:1rem 0 2rem;color:var(--muted);line-height:1.7}
.admin-error{padding:1rem;border-left:3px solid var(--danger);background:var(--danger-surface);color:var(--danger)}
@media(max-width:650px){.admin-header{align-items:stretch;flex-direction:column}.admin-account{justify-content:space-between}.admin-account span{overflow-wrap:anywhere}h1{font-size:2rem}}
</style>
