import { sessionToShippingFields } from '../utils/googlePrefill'
import type { GoogleAddress, GooglePhoneNumber, GoogleProfile } from '../utils/googlePrefill'

export interface GoogleSession {
  accessToken: string
  expiresAt: number
  profile: GoogleProfile
  grantedScopes?: string[]
  addresses?: GoogleAddress[]
  phoneNumbers?: GooglePhoneNumber[]
  peopleLoaded?: boolean
}

const STORAGE_KEY = 'plutolabs.google.session'
const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client'
const USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo'
const TOKENINFO_URL = 'https://oauth2.googleapis.com/tokeninfo'
const PEOPLE_ME_URL = 'https://people.googleapis.com/v1/people/me?personFields=addresses,phoneNumbers'
const ADDRESS_SCOPE = 'https://www.googleapis.com/auth/user.addresses.read'
const PHONE_SCOPE = 'https://www.googleapis.com/auth/user.phonenumbers.read'
const SCOPES = [
  'openid',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
  ADDRESS_SCOPE,
  PHONE_SCOPE,
].join(' ')

let gisScriptPromise: Promise<void> | null = null
let peopleRefreshPromise: Promise<void> | null = null

function loadGisScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('Google sign-in is only available in the browser.'))
  if (window.google?.accounts?.oauth2) return Promise.resolve()
  if (gisScriptPromise) return gisScriptPromise

  gisScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${GIS_SCRIPT_URL}"]`)
    const script = existing || document.createElement('script')
    const timer = window.setTimeout(() => {
      gisScriptPromise = null
      reject(new Error('Google sign-in took too long to load. Check your connection and try again.'))
    }, 20000)

    const onLoad = () => {
      window.clearTimeout(timer)
      if (window.google?.accounts?.oauth2) resolve()
      else {
        gisScriptPromise = null
        reject(new Error('Google sign-in library did not initialize correctly.'))
      }
    }
    const onError = () => {
      window.clearTimeout(timer)
      gisScriptPromise = null
      reject(new Error('Could not load Google sign-in. Please check your connection or ad blocker and try again.'))
    }

    script.addEventListener('load', onLoad, { once: true })
    script.addEventListener('error', onError, { once: true })
    if (!existing) {
      script.src = GIS_SCRIPT_URL
      script.async = true
      script.defer = true
      document.head.appendChild(script)
    }
  })

  return gisScriptPromise
}

function readStoredSession(): GoogleSession | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as GoogleSession
    if (!parsed?.accessToken || !parsed?.profile?.email || parsed.expiresAt <= Date.now()) {
      sessionStorage.removeItem(STORAGE_KEY)
      return null
    }
    return parsed
  } catch {
    return null
  }
}

async function resolveGrantedScopes(accessToken: string, scopeString?: string): Promise<string[] | null> {
  if (scopeString && scopeString.trim()) return scopeString.trim().split(/\s+/)
  try {
    const res = await fetch(`${TOKENINFO_URL}?access_token=${encodeURIComponent(accessToken)}`)
    if (res.ok) {
      const data = await res.json() as { scope?: string }
      if (data.scope) return data.scope.split(/\s+/)
    }
  } catch {
    // fall back to attempting People API directly if tokeninfo is unreachable
  }
  return null
}

interface PeopleDetails {
  addresses: GoogleAddress[]
  phoneNumbers: GooglePhoneNumber[]
}

async function fetchPeopleDetails(accessToken: string): Promise<PeopleDetails> {
  const response = await fetch(PEOPLE_ME_URL, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (!response.ok) {
    let detail = ''
    try {
      const body = await response.json() as { error?: { message?: string } }
      detail = body?.error?.message || ''
    } catch {
      // ignore non-JSON error body
    }
    console.warn('Google People API request failed', response.status, detail)
    throw new Error(`people_failed_${response.status}`)
  }
  const people = await response.json() as Partial<PeopleDetails>
  return {
    addresses: Array.isArray(people.addresses) ? people.addresses : [],
    phoneNumbers: Array.isArray(people.phoneNumbers) ? people.phoneNumbers : [],
  }
}

function prefillSummaryMessage(session: GoogleSession, grantedScopes: string[] | null): string | null {
  const wantsAddress = !grantedScopes || grantedScopes.includes(ADDRESS_SCOPE)
  const wantsPhone = !grantedScopes || grantedScopes.includes(PHONE_SCOPE)
  if (grantedScopes && !wantsAddress && !wantsPhone) {
    return 'Google did not grant permission to read your address or phone number. Use “Get details from Google” below to approve them, or enter them manually.'
  }
  if (!session.peopleLoaded) return null

  const hasAddress = Boolean(session.addresses?.length)
  const hasPhone = Boolean(session.phoneNumbers?.length)
  if (!hasAddress && !hasPhone) {
    return 'Google did not return a saved address or phone number for this account. Please fill them in below.'
  }
  if (wantsAddress && !hasAddress) {
    return 'Google did not return a saved address for this account. Please complete the address fields below.'
  }
  if (wantsPhone && !hasPhone) {
    return 'Google did not return a phone number for this account. Please enter your phone number below.'
  }
  return null
}

function friendlyGoogleError(code: string): string {
  if (code === 'access_denied') return 'Google sign-in was cancelled or access was denied. You can try again or continue as a guest.'
  if (code === 'popup_closed') return 'The Google sign-in window was closed before sign-in finished.'
  if (code === 'popup_failed_to_open') return 'Your browser blocked the Google sign-in popup. Allow popups for this site and try again.'
  if (code === 'idphint_user_not_logged_in' || code === 'interaction_required') return 'Please sign in to your Google account to continue.'
  return 'Google sign-in could not be completed. Please try again or continue without signing in.'
}

export function useGoogleAuth() {
  const session = useState<GoogleSession | null>('google-session', () => null)
  const googleLoading = useState<boolean>('google-auth-loading', () => false)
  const googleError = useState<string | null>('google-auth-error', () => null)
  const prefillStatus = useState<string | null>('google-prefill-status', () => null)

  function persistSession(value: GoogleSession | null) {
    if (!import.meta.client) return
    try {
      if (value) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(value))
      else sessionStorage.removeItem(STORAGE_KEY)
    } catch {
      // sessionStorage may be unavailable in strict privacy modes
    }
  }

  function restoreSession() {
    if (!import.meta.client || session.value) return
    const stored = readStoredSession()
    if (stored) session.value = stored
  }

  async function loadShippingDetails(current: GoogleSession, grantedScopes: string[] | null): Promise<GoogleSession> {
    const wantsAddress = !grantedScopes || grantedScopes.includes(ADDRESS_SCOPE)
    const wantsPhone = !grantedScopes || grantedScopes.includes(PHONE_SCOPE)
    const base: GoogleSession = { ...current, grantedScopes: grantedScopes || current.grantedScopes }

    if (!wantsAddress && !wantsPhone) {
      const updated = { ...base, peopleLoaded: false }
      prefillStatus.value = prefillSummaryMessage(updated, grantedScopes)
      return updated
    }

    try {
      const details = await fetchPeopleDetails(current.accessToken)
      const updated: GoogleSession = {
        ...base,
        addresses: details.addresses,
        phoneNumbers: details.phoneNumbers,
        peopleLoaded: true,
      }
      prefillStatus.value = prefillSummaryMessage(updated, grantedScopes)
      return updated
    } catch {
      const updated = { ...base, peopleLoaded: false }
      prefillStatus.value = 'Signed in to Google, but we could not read your saved address and phone details. Use “Get details from Google” to retry, or enter them manually.'
      return updated
    }
  }

  async function refreshShippingDetails(force = false): Promise<void> {
    restoreSession()
    const current = session.value
    if (!current || current.expiresAt <= Date.now()) return
    if (!force && (current.peopleLoaded || Array.isArray(current.addresses) || Array.isArray(current.phoneNumbers))) return

    if (peopleRefreshPromise) {
      await peopleRefreshPromise
      return
    }

    const token = current.accessToken
    peopleRefreshPromise = (async () => {
      try {
        const grantedScopes = current.grantedScopes || await resolveGrantedScopes(token)
        const updated = await loadShippingDetails({ ...current, grantedScopes: grantedScopes || undefined }, grantedScopes)
        if (session.value?.accessToken === token) {
          session.value = updated
          persistSession(updated)
        }
      } finally {
        peopleRefreshPromise = null
      }
    })()

    return peopleRefreshPromise
  }

  async function loginWithGoogle(): Promise<GoogleSession | null> {
    restoreSession()
    googleError.value = null
    if (googleLoading.value) return session.value

    const clientId = useRuntimeConfig().public.googleClientId
    if (!clientId) {
      googleError.value = 'Google sign-in is not configured. Please continue without signing in.'
      return null
    }

    googleLoading.value = true
    try {
      await loadGisScript()
      const oauth2 = window.google?.accounts?.oauth2
      if (!oauth2) throw new Error('Google OAuth is unavailable.')

      const sessionResult = await new Promise<GoogleSession>((resolve, reject) => {
        let settled = false
        const finish = (fn: () => void) => {
          if (settled) return
          settled = true
          fn()
        }

        const tokenClient = oauth2.initTokenClient({
          client_id: clientId,
          scope: SCOPES,
          callback: async (response) => {
            if (response.error || !response.access_token) {
              finish(() => reject(new Error(friendlyGoogleError(response.error || 'unknown_error'))))
              return
            }
            try {
              const infoResponse = await fetch(USERINFO_URL, {
                headers: { Authorization: `Bearer ${response.access_token}` },
              })
              if (!infoResponse.ok) throw new Error('userinfo_failed')
              const profile = (await infoResponse.json()) as GoogleProfile
              if (!profile.email) throw new Error('profile_missing_email')

              const expiresInSeconds = Number(response.expires_in || 3600)
              const grantedScopes = await resolveGrantedScopes(response.access_token, response.scope)
              const baseSession: GoogleSession = {
                accessToken: response.access_token,
                expiresAt: Date.now() + Math.max(60, expiresInSeconds - 60) * 1000,
                profile,
                grantedScopes: grantedScopes || undefined,
              }
              const enriched = await loadShippingDetails(baseSession, grantedScopes)
              finish(() => resolve(enriched))
            } catch {
              finish(() => reject(new Error('We signed in to Google, but could not read your basic profile. Please try again.')))
            }
          },
          error_callback: (errorResponse) => {
            finish(() => reject(new Error(friendlyGoogleError(errorResponse?.type || 'popup_closed'))))
          },
        })

        tokenClient.requestAccessToken({ prompt: 'consent' })
      })

      session.value = sessionResult
      persistSession(sessionResult)
      return sessionResult
    } catch (error) {
      googleError.value = error instanceof Error ? error.message : friendlyGoogleError('unknown_error')
      return null
    } finally {
      googleLoading.value = false
    }
  }

  function logoutGoogle() {
    const token = session.value?.accessToken
    session.value = null
    persistSession(null)
    googleError.value = null
    prefillStatus.value = null
    if (token) {
      try {
        window.google?.accounts?.oauth2?.revoke(token)
      } catch {
        // token revocation is best effort
      }
    }
  }

  const isSignedIn = computed(() => Boolean(session.value?.profile?.email))
  const displayName = computed(() => {
    const profile = session.value?.profile
    if (!profile) return ''
    return profile.name || [profile.given_name, profile.family_name].filter(Boolean).join(' ') || profile.email
  })
  const firstName = computed(() => {
    const profile = session.value?.profile
    if (!profile) return ''
    return profile.given_name || (profile.name || '').split(' ')[0] || profile.email.split('@')[0]
  })

  function profileToShippingFields() {
    return sessionToShippingFields(session.value)
  }

  return {
    session,
    googleLoading,
    googleError,
    prefillStatus,
    isSignedIn,
    displayName,
    firstName,
    restoreSession,
    refreshShippingDetails,
    loginWithGoogle,
    logoutGoogle,
    profileToShippingFields,
  }
}
