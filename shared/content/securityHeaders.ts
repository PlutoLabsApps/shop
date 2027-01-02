export function contentSecurityPolicy(googleMode: 'checkout' | 'admin' | null = 'checkout'): string {
  const googleEnabled = googleMode !== null
  const googleCheckout = googleMode === 'checkout'
  const googleConnections = googleEnabled
    ? ` https://accounts.google.com https://openidconnect.googleapis.com/v1/userinfo https://oauth2.googleapis.com/tokeninfo${googleCheckout ? ' https://people.googleapis.com/v1/people/me' : ''}`
    : ''
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${googleEnabled ? ' https://accounts.google.com/gsi/client' : ''}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob:${googleCheckout ? ' https://*.googleusercontent.com' : ''}`,
    "font-src 'self' data:",
    `connect-src 'self' blob:${googleConnections}`,
    googleEnabled ? 'frame-src https://accounts.google.com' : "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "worker-src 'self' blob:",
  ].join('; ')
}

export const BASE_SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), payment=(), usb=(), geolocation=(self)',
} as const
