import type {
  AdminEmailPreview,
  AdminOrderDetail,
  AdminOrderListResponse,
  EmailType,
  OrderStatus,
  ReconcilePacketRequest,
} from '../../shared/types/api'
export type AdminEmailDetail = AdminEmailPreview & {
  attempts: Array<{
    id: string
    attemptNumber: number
    startedAt: string
    finishedAt: string | null
    status: string
    safeError: string | null
  }>
}

export type AdminOrderAction =
  | 'mark-paid'
  | 'create-packet'
  | 'reconcile-packet'
  | 'sync-packet'
  | 'mark-shipped'
  | 'cancel'
  | 'refund'
  | 'revoke-access'

export type AdminActionPayload = {
  paidAt?: string
  paymentReference?: string
  shippedAt?: string
  reason?: string
  refundedAt?: string
  outcome?: ReconcilePacketRequest['outcome']
  packetaPacketId?: string
  barcode?: string
  courierNumber?: string
  verificationNote?: string
}

export function useAdminOrders() {
  const { csrfHeaders } = useAdminAuth()

  async function listOrders(status: OrderStatus | 'exceptions' | null, cursor?: string): Promise<AdminOrderListResponse> {
    return await $fetch<AdminOrderListResponse>('/api/admin/orders', {
      query: { ...(status ? { status } : {}), ...(cursor ? { cursor } : {}), limit: 50 },
    })
  }

  async function getOrder(id: string): Promise<AdminOrderDetail> {
    return await $fetch<AdminOrderDetail>(`/api/admin/orders/${encodeURIComponent(id)}`)
  }

  async function orderAction(id: string, action: AdminOrderAction, version: number, payload: AdminActionPayload = {}): Promise<AdminOrderDetail> {
    return await $fetch<AdminOrderDetail>(`/api/admin/orders/${encodeURIComponent(id)}/actions/${action}`, {
      method: 'POST',
      headers: csrfHeaders(),
      body: { ...payload, version },
    })
  }

  async function addNote(id: string, version: number, body: string): Promise<AdminOrderDetail> {
    return await $fetch<AdminOrderDetail>(`/api/admin/orders/${encodeURIComponent(id)}/notes`, {
      method: 'POST',
      headers: csrfHeaders(),
      body: { version, body },
    })
  }

  async function resendEmail(id: string, version: number, type: EmailType): Promise<AdminOrderDetail> {
    return await $fetch<AdminOrderDetail>(`/api/admin/orders/${encodeURIComponent(id)}/emails`, {
      method: 'POST',
      headers: csrfHeaders(),
      body: { version, type },
    })
  }

  async function getEmail(id: string): Promise<AdminEmailDetail> {
    return await $fetch<AdminEmailDetail>(`/api/admin/emails/${encodeURIComponent(id)}`)
  }

  async function refreshPacketa(): Promise<{ refreshedAt: string }> {
    return await $fetch<{ refreshedAt: string }>('/api/admin/delivery/packeta/refresh', {
      method: 'POST',
      headers: csrfHeaders(),
      body: {},
    })
  }

  return { listOrders, getOrder, orderAction, addNote, resendEmail, getEmail, refreshPacketa }
}

export type { AdminEmailPreview }
