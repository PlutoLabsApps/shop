import type { CustomerOrderResponse, Locale, OrderAccessResponse, RecoverOrderResponse, TrackOrderRequest } from '../../shared/types/api'

function errorCode(caught: unknown, fallback: string): string {
  const candidate = caught as {
    data?: { code?: string, error?: { code?: string } }
    status?: number
    statusCode?: number
  }
  if (candidate?.data?.error?.code) return candidate.data.error.code
  if (candidate?.data?.code) return candidate.data.code
  if (candidate?.status === 429 || candidate?.statusCode === 429) return 'rate_limited'
  return fallback
}

export function useOrderAccess() {
  const { isPreview } = usePreview()
  const order = useState<CustomerOrderResponse | null>('customer-order', () => null)
  const pending = useState('customer-order-pending', () => false)
  const error = useState<string | null>('customer-order-error', () => null)
  const accessExpiresAt = useState<string | null>('customer-order-expiry', () => null)
  const recoveryPending = useState('customer-recovery-pending', () => false)
  const logoutPending = useState('customer-logout-pending', () => false)

  async function exchange(orderNumber: string, token: string): Promise<void> {
    if (isPreview.value) throw new Error('preview_unavailable')
    try {
      const response = await $fetch<OrderAccessResponse>('/api/public/orders/access', {
        method: 'POST',
        body: { orderNumber, accessToken: token },
      })
      accessExpiresAt.value = response.expiresAt
      error.value = null
    } catch (caught) {
      throw new Error(errorCode(caught, 'access_denied'))
    }
  }

  async function load(orderNumber: string): Promise<CustomerOrderResponse> {
    order.value = null
    error.value = null
    if (isPreview.value) {
      error.value = 'preview_unavailable'
      throw new Error('preview_unavailable')
    }
    pending.value = true
    try {
      const response = await $fetch<CustomerOrderResponse>(`/api/public/orders/${encodeURIComponent(orderNumber)}`)
      order.value = response
      return response
    } catch (caught) {
      const code = errorCode(caught, 'network_error')
      error.value = code
      throw new Error(code)
    } finally {
      pending.value = false
    }
  }

  async function track(input: TrackOrderRequest): Promise<CustomerOrderResponse> {
    order.value = null
    error.value = null
    if (isPreview.value) {
      error.value = 'preview_unavailable'
      throw new Error('preview_unavailable')
    }
    pending.value = true
    try {
      const response = await $fetch<CustomerOrderResponse>('/api/public/orders/track', {
        method: 'POST',
        body: input,
      })
      order.value = response
      return response
    } catch (caught) {
      const code = errorCode(caught, 'network_error')
      error.value = code
      throw new Error(code)
    } finally {
      pending.value = false
    }
  }

  async function recover(input: { orderNumber: string, email: string, locale: Locale }): Promise<{ accepted: true }> {
    if (isPreview.value) throw new Error('preview_unavailable')
    recoveryPending.value = true
    error.value = null
    try {
      return await $fetch<RecoverOrderResponse>('/api/public/orders/recover', {
        method: 'POST',
        body: input,
      })
    } catch (caught) {
      const code = errorCode(caught, 'network_error')
      error.value = code
      throw new Error(code)
    } finally {
      recoveryPending.value = false
    }
  }

  async function logout(): Promise<void> {
    if (isPreview.value) throw new Error('preview_unavailable')
    logoutPending.value = true
    error.value = null
    try {
      await $fetch('/api/public/orders/logout', { method: 'POST' })
      order.value = null
      accessExpiresAt.value = null
    } catch (caught) {
      const code = errorCode(caught, 'network_error')
      error.value = code
      throw new Error(code)
    } finally {
      logoutPending.value = false
    }
  }

  return {
    order,
    pending,
    error,
    accessExpiresAt,
    recoveryPending,
    logoutPending,
    exchange,
    load,
    track,
    recover,
    logout,
  }
}
