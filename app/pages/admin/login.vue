<script setup lang="ts">
import { adminErrorCode } from '../../composables/useAdminAuth'

useHead({ title: 'Admin sign in — Sololit', htmlAttrs: { lang: 'en' }, meta: [{ name: 'robots', content: 'noindex,nofollow,noarchive' }] })
const { session, loading, error, loadSession, signInWithGoogle } = useAdminAuth()
const { isPreview, generatedAt } = usePreview()
const localError = ref<string | null>(null)
const status = ref<HTMLElement | null>(null)

onMounted(async () => {
  if (isPreview.value) return
  if (await loadSession()) await navigateTo('/admin/orders', { replace: true })
})

async function signIn(): Promise<void> {
  localError.value = null
  try {
    await signInWithGoogle()
    await navigateTo('/admin/orders', { replace: true })
  } catch (cause) {
    localError.value = adminErrorCode(cause)
    await nextTick()
    status.value?.focus()
  }
}
</script>

<template>
  <main class="admin-page login-page">
    <section class="login-card" aria-labelledby="page-heading">
      <p class="admin-kicker">Restricted operations</p>
      <h1 id="page-heading" data-page-heading tabindex="-1">Shop administration</h1>
      <p class="admin-intro">Sign in with an allowlisted Google account. The server verifies identity before creating an admin session.</p>
      <button v-if="!isPreview" type="button" class="primary-button" :disabled="loading" @click="signIn">
        {{ loading ? 'Verifying account…' : 'Sign in with Google' }}
      </button>
      <PreviewNotice v-else :generated-at="generatedAt" />
      <p class="privacy-note">Only basic profile and email access is requested. No Google token is retained by the shop.</p>
      <p
        v-if="localError || error"
        ref="status"
        class="login-error"
        role="alert"
        tabindex="-1"
      >Sign-in failed ({{ localError || error }}). Use an allowlisted account and try again.</p>
      <p v-if="session" class="login-status" role="status">Signed in as {{ session.admin.email }}. Opening orders…</p>
    </section>
  </main>
</template>

<style scoped>
:global(body:has(.admin-page) .shop-header),:global(body:has(.admin-page) .shop-footer){display:none}
.admin-page{display:grid;place-items:center;min-height:100dvh;padding:2rem 1rem;background:var(--soft)}
.login-card{width:min(100%,32rem);padding:2rem;border:1px solid var(--line);border-radius:var(--control-radius);background:var(--paper)}
.admin-kicker{margin:0 0 1rem;color:var(--muted);font-size:.75rem;text-transform:uppercase;letter-spacing:.1em}
h1{margin:0;font-size:2.25rem;font-weight:300;line-height:1.15}
.admin-intro{margin:1.5rem 0;color:var(--muted);line-height:1.7}
.login-card .primary-button{width:100%}
.privacy-note,.login-status{color:var(--muted);font-size:.875rem;line-height:1.6}
.login-error{padding:1rem;border-left:3px solid var(--danger);background:var(--danger-surface);color:var(--danger);line-height:1.5}
</style>
