export function contentSecurityPolicy(googleLogin = false): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${googleLogin ? ' https://accounts.google.com/gsi/client' : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src 'self' blob:${googleLogin ? ' https://accounts.google.com https://openidconnect.googleapis.com https://oauth2.googleapis.com https://people.googleapis.com' : ''}`,
    googleLogin ? 'frame-src https://accounts.google.com' : "frame-src 'none'",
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
