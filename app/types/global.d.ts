export {}

declare global {
  interface ViewerMessages {
    locale: string
    canvasLabel: string
    viewUnavailable: string
    webglError: string
    textureError: string
    contextError: string
    applying: string
    removing: string
    separating: string
    assembling: string
    autoRotation: string
    applied: string
    layersSeparated: string
    freeOrbit: string
    microfibres: string
    rotateStart: string
    rotateStop: string
    rotateTitle: string
    hintApplied: string
    hintSeparated: string
    hintAssembled: string
    materialApplied: string
    materialStandalone: string
    preparing: string
    separatingFirst: string
    modelError: string
    preparingProduct: string
    building: string
    layoutCache: string
    layoutError: string
    alternateLayoutError: string
    finishError: string
    dimensionsApplied: string
    dimensionsStandalone: string
    off: string
    colours: Record<string, string>
    finishes: Record<string, string>
    views: Record<string, string>
    models: Record<string, string>
  }

  interface Window {
    __viewer?: {
      getStats?: () => {
        alcantaraColor?: string
        layout?: string
        layoutLabel?: string
        rotating?: boolean
        [key: string]: unknown
      }
      setSuspended?: (value?: boolean) => void
      setLocale?: (messages: ViewerMessages) => void
      setReducedMotion?: (reduced: boolean) => void
      refit?: () => void
      setAlcantaraColour?: (colour: string) => void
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
