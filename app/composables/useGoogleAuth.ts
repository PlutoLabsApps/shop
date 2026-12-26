export interface GoogleProfile {
  sub: string
  email: string
  email_verified?: boolean
  name?: string
  given_name?: string
  family_name?: string
  picture?: string
}

export interface GoogleAddress {
  formattedValue?: string
  type?: string
  streetAddress?: string
  extendedAddress?: string
  city?: string
  region?: string
  postalCode?: string
  country?: string
  countryCode?: string
}

export interface GooglePhoneNumber {
  value?: string
  canonicalForm?: string
  type?: string
}

export interface GoogleSession {
  accessToken: string
  expiresAt: number
  profile: GoogleProfile
  addresses?: GoogleAddress[]
  phoneNumbers?: GooglePhoneNumber[]
}

const STORAGE_KEY = 'plutolabs.google.session'
const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client'
const USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo'
const PEOPLE_ME_URL = 'https://people.googleapis.com/v1/people/me?personFields=addresses,phoneNumbers'
const SCOPES = [
  'openid',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
  'https://www.googleapis.com/auth/user.addresses.read',
  'https://www.googleapis.com/auth/user.phonenumbers.read',
].join(' ')

let gisScriptPromise: Promise<void> | null = null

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

  function restoreSession() {
    if (!import.meta.client || session.value) return
    const stored = readStoredSession()
    if (stored) session.value = stored
  }

  function clearSessionStorage() {
    if (!import.meta.client) return
    try {
      sessionStorage.removeItem(STORAGE_KEY)
    } catch {
      // sessionStorage may be unavailable in strict privacy modes
    }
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

              let addresses: GoogleAddress[] | undefined
              let phoneNumbers: GooglePhoneNumber[] | undefined
              try {
                const peopleResponse = await fetch(PEOPLE_ME_URL, {
                  headers: { Authorization: `Bearer ${response.access_token}` },
                })
                if (peopleResponse.ok) {
                  const people = await peopleResponse.json() as {
                    addresses?: GoogleAddress[]
                    phoneNumbers?: GooglePhoneNumber[]
                  }
                  addresses = people.addresses
                  phoneNumbers = people.phoneNumbers
                }
              } catch {
                // phone/address prefill is optional; profile sign-in still succeeds
              }

              const expiresInSeconds = Number(response.expires_in || 3600)
              finish(() => resolve({
                accessToken: response.access_token,
                expiresAt: Date.now() + Math.max(60, expiresInSeconds - 60) * 1000,
                profile,
                addresses,
                phoneNumbers,
              }))
            } catch {
              finish(() => reject(new Error('We signed in to Google, but could not read your basic profile. Please try again.')))
            }
          },
          error_callback: (errorResponse) => {
            finish(() => reject(new Error(friendlyGoogleError(errorResponse?.type || 'popup_closed'))))
          },
        })

        tokenClient.requestAccessToken()
      })

      session.value = sessionResult
      try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(sessionResult))
      } catch {
        // keep session in memory if storage is unavailable
      }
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
    clearSessionStorage()
    googleError.value = null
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
    const current = session.value
    const profile = current?.profile
    if (!profile) return {}
    const nameParts = (profile.name || '').trim().split(/\s+/).filter(Boolean)
    const fields: Record<string, string> = {
      email: profile.email || '',
      firstName: profile.given_name || nameParts[0] || '',
      lastName: profile.family_name || (nameParts.length > 1 ? nameParts.slice(1).join(' ') : ''),
    }

    const addresses = current.addresses || []
    const address = addresses.find(a => a.type === 'home' && (a.streetAddress || a.formattedValue))
      || addresses.find(a => a.streetAddress || a.formattedValue)
    if (address) {
      const formattedLines = (address.formattedValue || '').split('\n').map(line => line.trim()).filter(Boolean)
      const street = address.streetAddress || formattedLines[0] || ''
      fields.addressLine1 = street
      if (address.extendedAddress) fields.addressLine2 = address.extendedAddress
      if (address.city) fields.city = address.city
      if (address.postalCode) fields.postalCode = address.postalCode
      if (address.country || address.countryCode) fields.country = address.country || address.countryCode || ''
    }

    const phones = current.phoneNumbers || []
    const phone = phones.find(p => p.type === 'mobile' && (p.value || p.canonicalForm))
      || phones.find(p => p.value || p.canonicalForm)
    if (phone) fields.phone = phone.value || phone.canonicalForm || ''

    return fields
  }

  return {
    session,
    googleLoading,
    googleError,
    isSignedIn,
    displayName,
    firstName,
    restoreSession,
    loginWithGoogle,
    logoutGoogle,
    profileToShippingFields,
  }
}
