import type { AdminSessionResponse } from '../../shared/types/api'

const GOOGLE_SCRIPT_URL = 'https://accounts.google.com/gsi/client'
const ADMIN_SCOPES = 'openid email profile'
let googleScript: Promise<void> | null = null

function loadGoogleScript(): Promise<void> {
  if (!import.meta.client) return Promise.reject(new Error('google_unavailable'))
  if (window.google?.accounts?.oauth2) return Promise.resolve()
  if (googleScript) return googleScript
  googleScript = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${GOOGLE_SCRIPT_URL}"]`)
    const script = existing ?? document.createElement('script')
    const timeout = window.setTimeout(() => {
      googleScript = null
      reject(new Error('google_unavailable'))
    }, 20_000)
    script.addEventListener('load', () => {
      window.clearTimeout(timeout)
      if (window.google?.accounts?.oauth2) resolve()
      else reject(new Error('google_unavailable'))
    }, { once: true })
    script.addEventListener('error', () => {
      window.clearTimeout(timeout)
      googleScript = null
      reject(new Error('google_unavailable'))
    }, { once: true })
    if (!existing) {
      script.src = GOOGLE_SCRIPT_URL
      script.async = true
      script.defer = true
      document.head.appendChild(script)
    }
  })
  return googleScript
}

export function adminErrorCode(error: unknown): string {
  if (!error || typeof error !== 'object') return 'internal_error'
  const value = error as { data?: { code?: string, error?: { code?: string } }, statusCode?: number }
  return value.data?.error?.code ?? value.data?.code ?? (value.statusCode === 401 ? 'admin_unauthorized' : 'internal_error')
}

export function useAdminAuth() {
  const session = useState<AdminSessionResponse | null>('admin-session', () => null)
  const loading = useState('admin-auth-loading', () => false)
  const initialized = useState('admin-auth-initialized', () => false)
  const error = useState<string | null>('admin-auth-error', () => null)

  async function loadSession(force = false): Promise<AdminSessionResponse | null> {
    if (initialized.value && !force) return session.value
    loading.value = true
    error.value = null
    try {
      session.value = await $fetch<AdminSessionResponse>('/api/admin/session')
      return session.value
    } catch (cause) {
      session.value = null
      if (adminErrorCode(cause) !== 'admin_unauthorized') error.value = adminErrorCode(cause)
      return null
    } finally {
      initialized.value = true
      loading.value = false
    }
  }

  async function authenticate(accessToken: string): Promise<AdminSessionResponse> {
    loading.value = true
    error.value = null
    try {
      session.value = await $fetch<AdminSessionResponse>('/api/admin/auth/google', {
        method: 'POST',
        body: { accessToken },
      })
      initialized.value = true
      return session.value
    } catch (cause) {
      session.value = null
      error.value = adminErrorCode(cause)
      throw cause
    } finally {
      loading.value = false
    }
  }

  async function signInWithGoogle(): Promise<AdminSessionResponse> {
    if (!import.meta.client) throw new Error('google_unavailable')
    const clientId = useRuntimeConfig().public.googleClientId
    if (!clientId) throw new Error('google_unavailable')
    await loadGoogleScript()
    const oauth2 = window.google?.accounts?.oauth2
    if (!oauth2) throw new Error('google_unavailable')
    const accessToken = await new Promise<string>((resolve, reject) => {
      const tokenClient = oauth2.initTokenClient({
        client_id: clientId,
        scope: ADMIN_SCOPES,
        callback: (response) => {
          if (response.error || !response.access_token) reject(new Error(response.error || 'google_unavailable'))
          else resolve(response.access_token)
        },
        error_callback: () => reject(new Error('google_unavailable')),
      })
      tokenClient.requestAccessToken({ prompt: 'consent' })
    })
    return await authenticate(accessToken)
  }

  async function signOut(): Promise<void> {
    if (!session.value) return
    loading.value = true
    error.value = null
    try {
      await $fetch('/api/admin/auth/logout', {
        method: 'POST',
        headers: { 'X-CSRF-Token': session.value.csrfToken },
      })
      session.value = null
      initialized.value = true
      await navigateTo('/admin/login')
    } catch (cause) {
      error.value = adminErrorCode(cause)
      throw cause
    } finally {
      loading.value = false
    }
  }

  function csrfHeaders(): Record<string, string> {
    if (!session.value?.csrfToken) throw new Error('admin_unauthorized')
    return { 'X-CSRF-Token': session.value.csrfToken }
  }

  async function requireSession(): Promise<AdminSessionResponse | null> {
    const current = await loadSession()
    if (!current && import.meta.client) await navigateTo('/admin/login')
    return current
  }

  return { session, loading, initialized, error, loadSession, signInWithGoogle, signOut, csrfHeaders, requireSession }
}
