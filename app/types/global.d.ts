export {}

declare global {
  interface Window {
    __viewer?: {
      getStats?: () => {
        alcantaraColor?: string
        layout?: string
        layoutLabel?: string
        [key: string]: unknown
      }
      setSuspended?: (value?: boolean) => void
    }
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string
            scope: string
            callback: (response: {
              access_token?: string
              expires_in?: string | number
              scope?: string
              error?: string
              error_description?: string
            }) => void
            error_callback?: (error: { type?: string, message?: string }) => void
          }) => { requestAccessToken: (overrides?: { prompt?: string, login_hint?: string }) => void }
          revoke: (token: string) => void
        }
      }
    }
  }
}
