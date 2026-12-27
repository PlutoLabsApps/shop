<script setup lang="ts">
import type { AdminOrderListItem, OrderStatus } from '../../../../shared/types/api'
import { adminErrorCode } from '../../../composables/useAdminAuth'

useHead({ title: 'Orders — Sololit admin', htmlAttrs: { lang: 'en' }, meta: [{ name: 'robots', content: 'noindex,nofollow,noarchive' }] })
const { session, loading: authLoading, requireSession, signOut } = useAdminAuth()
const { listOrders, refreshPacketa } = useAdminOrders()
const { isPreview, generatedAt } = usePreview()
const items = ref<AdminOrderListItem[]>([])
const activeStatus = ref<OrderStatus | 'exceptions' | null>(null)
const nextCursor = ref<string | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
const notice = ref('')

async function load(append = false): Promise<void> {
  loading.value = true
  error.value = null
  try {
    const response = await listOrders(activeStatus.value, append ? nextCursor.value ?? undefined : undefined)
    const existing = new Set(append ? items.value.map((item) => item.id) : [])
    items.value = append ? [...items.value, ...response.items.filter((item) => !existing.has(item.id))] : response.items
    nextCursor.value = response.nextCursor
  } catch (cause) {
    error.value = adminErrorCode(cause)
  } finally {
    loading.value = false
  }
}

async function filter(status: OrderStatus | 'exceptions' | null): Promise<void> {
  activeStatus.value = status
  nextCursor.value = null
  await load()
}

async function refreshFeeds(): Promise<void> {
  error.value = null
  notice.value = ''
  loading.value = true
  try {
    const result = await refreshPacketa()
    notice.value = `Packeta feeds refreshed at ${new Date(result.refreshedAt).toLocaleString('en-CZ')}.`
  } catch (cause) {
    error.value = adminErrorCode(cause)
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  if (isPreview.value) return
  if (await requireSession()) await load()
})
</script>

<template>
  <main class="admin-page orders-page">
    <header v-if="!isPreview" class="admin-header">
      <NuxtLink to="/admin/orders" class="admin-brand">Sololit administration</NuxtLink>
      <div class="admin-account">
        <span>{{ session?.admin.email || 'Checking session…' }}</span>
        <button type="button" class="secondary-button" :disabled="authLoading" @click="signOut">Sign out</button>
      </div>
    </header>
    <div v-if="!isPreview" class="admin-content">
      <div class="page-title-row">
        <div>
          <p class="admin-kicker">Operations</p>
          <h1 id="page-heading" data-page-heading tabindex="-1">Orders</h1>
          <p>Newest orders first. Select a status to filter the queue.</p>
        </div>
        <button type="button" class="secondary-button" :disabled="loading" @click="refreshFeeds">Refresh Packeta feeds</button>
      </div>
      <p v-if="notice" class="admin-notice" role="status">{{ notice }}</p>
      <p v-if="error" class="admin-error" role="alert">The request failed ({{ error }}). Review the order state and retry.</p>
      <AdminOrderQueue
        :items="items"
        :active-status="activeStatus"
        :next-cursor="nextCursor"
        :loading="loading"
        @filter="filter"
        @more="load(true)"
      />
    </div>
    <section v-else class="admin-content">
      <h1 id="page-heading" data-page-heading tabindex="-1">Orders</h1>
      <PreviewNotice :generated-at="generatedAt" />
    </section>
  </main>
</template>

<style scoped>
:global(body:has(.admin-page) .shop-header),:global(body:has(.admin-page) .shop-footer){display:none}
.admin-page{min-height:100dvh;background:var(--soft)}
.admin-header{display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:1rem max(1rem,calc((100% - 90rem)/2));border-bottom:1px solid var(--line);background:var(--paper)}
.admin-brand{color:var(--ink);font-weight:400;text-decoration:none}
.admin-account{display:flex;align-items:center;gap:1rem;font-size:.875rem}
.admin-account .secondary-button{min-height:2.75rem}
.admin-content{width:min(90rem,calc(100% - 2rem));margin-inline:auto;padding-block:2rem 4rem}
.page-title-row{display:flex;align-items:end;justify-content:space-between;gap:2rem;margin-bottom:2rem}
.admin-kicker{margin:0;color:var(--muted);font-size:.75rem;text-transform:uppercase;letter-spacing:.1em}
h1{margin:.35rem 0;font-size:2.5rem;font-weight:300}
.page-title-row p:last-child{margin:.5rem 0 0;color:var(--muted)}
.admin-error{padding:1rem;border-left:3px solid var(--danger);background:var(--danger-surface);color:var(--danger)}
.admin-notice{padding:1rem;border-left:3px solid var(--success);background:var(--success-surface);color:var(--success)}
@media(max-width:700px){.admin-header,.page-title-row{align-items:stretch;flex-direction:column}.admin-account{justify-content:space-between;gap:.5rem}.admin-account span{overflow-wrap:anywhere}.page-title-row{gap:1rem}}
</style>
