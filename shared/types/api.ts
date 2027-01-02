export type Locale = 'cs' | 'en'
export type CountryCode = 'CZ' | 'SK'
export type DeliveryMethod = 'packeta_box' | 'packeta_branch' | 'packeta_address'
export type OrderStatus =
  | 'awaiting_payment'
  | 'paid'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'returned'
  | 'refunded'
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded'
export type ShipmentStatus =
  | 'not_created'
  | 'pending'
  | 'created'
  | 'submitted'
  | 'ready_for_pickup'
  | 'out_for_delivery'
  | 'delivered'
  | 'returning'
  | 'returned'
  | 'cancelled'
  | 'error'
export type ArtifactStatus = 'pending' | 'ready' | 'failed'
export type EmailStatus = 'queued' | 'sending' | 'sent' | 'failed'
export type ActorType = 'customer' | 'admin' | 'system' | 'packeta'

export type Money = { amountMinor: number, currency: 'CZK' }

export type AddressInput = {
  street: string
  houseNumber: string
  addressLine2?: string
  city: string
  postalCode: string
  countryCode: CountryCode
}

export type CustomerInput = {
  email: string
  phone: string
  firstName: string
  lastName: string
  companyName?: string
  companyId?: string
  vatId?: string
}

export type CartItemInput = { variantId: string, quantity: number }

export type EmailType =
  | 'order_confirmation'
  | 'payment_received'
  | 'shipment_shipped'
  | 'shipment_ready_for_pickup'
  | 'shipment_delivered'
  | 'order_cancelled'
  | 'order_refunded'
  | 'tracking_link'

export type DeliveryInput = {
  method: DeliveryMethod
  countryCode: CountryCode
  pointId?: string
  address?: AddressInput
}

export type PricedItem = {
  variantId: string
  productId: string
  modelId: string
  colourId: string
  name: string
  modelLabel: string
  colourLabel: string
  swatch: string
  quantity: number
  unitList: Money
  unitCurrent: Money
  lineTotal: Money
}

export type PriceBreakdown = {
  subtotal: Money
  shipping: Money
  vat: Money
  total: Money
  vatRateBps: number
  vatPayer: boolean
}

export type ApiError = {
  error: {
    code: string
    message: string
    fields?: Record<string, string[]>
    requestId: string
  }
}

export type ListResponse<T> = { items: T[], nextCursor: string | null }

export type CatalogResponse = {
  products: Array<{
    id: string
    slug: 'alcantara-macbook-sticker'
    name: string
    description: string
    variants: Array<{
      id: string
      modelId: string
      modelLabel: string
      colourId: string
      colourLabel: string
      swatch: string
      available: boolean
      maxQuantity: number
      unitList: Money
      unitCurrent: Money
      weightGrams: number
    }>
  }>
  deliveryMethods: Array<{
    id: DeliveryMethod
    label: string
    countries: CountryCode[]
    priceByCountry: Partial<Record<CountryCode, Money>>
  }>
  limits: { maxQuantityPerVariant: 10, maxTotalItems: 20 }
}

export type QuoteRequest = {
  locale: Locale
  items: CartItemInput[]
  delivery?: DeliveryInput
}

export type QuoteWarning = { code: 'price_changed' | 'availability_changed' | 'feed_stale' }

export type QuoteResponse = {
  quoteId: string
  expiresAt: string
  items: PricedItem[]
  subtotal: Money
  delivery: null | {
    method: DeliveryMethod
    label: string
    destinationLabel: string
  }
  totals: PriceBreakdown | null
  warnings: QuoteWarning[]
}

export type PacketaPoint = {
  id: string
  kind: 'box' | 'branch'
  name: string
  street: string
  city: string
  postalCode: string
  countryCode: CountryCode
  latitude: number
  longitude: number
  distanceMeters?: number
  openingHours: Record<string, string>
  wheelchairAccessible: boolean | null
  maxWeightGrams: number | null
  url: string | null
}

export type PacketaPointsResponse = ListResponse<PacketaPoint> & {
  cache: { syncedAt: string, stale: boolean }
}

export type CreateOrderRequest = {
  locale: Locale
  items: CartItemInput[]
  customer: CustomerInput
  billingAddress: AddressInput
  delivery: DeliveryInput
  paymentMethod: 'placeholder'
  termsAccepted: true
  termsVersion: string
  privacyVersion: string
}

export type CreateOrderResponse = {
  orderNumber: string
  status: 'awaiting_payment'
  paymentStatus: 'pending'
  totals: PriceBreakdown
  manageUrl: string
  accessToken: string | null
  createdAt: string
}

export type OrderAccessRequest = { orderNumber: string, accessToken: string }
export type OrderAccessResponse = { orderNumber: string, expiresAt: string }

export type CustomerOrderResponse = {
  orderNumber: string
  locale: Locale
  status: OrderStatus
  paymentStatus: PaymentStatus
  createdAt: string
  items: PricedItem[]
  totals: PriceBreakdown
  delivery: {
    method: DeliveryMethod
    destinationLabel: string
    address?: AddressInput
    point?: {
      id: string
      name: string
      street: string
      city: string
      postalCode: string
    }
  }
  paymentInstructions: string | null
  invoice: null | {
    number: string
    issuedAt: string
    artifactStatus: ArtifactStatus
    htmlUrl: string
    pdfUrl: string | null
  }
  timeline: Array<{
    id: string
    code: string
    occurredAt: string
    label: string
  }>
}

export type TrackOrderRequest = { orderNumber: string, email: string }

export type RecoverOrderRequest = { orderNumber: string, email: string, locale: Locale }
export type RecoverOrderResponse = { accepted: true }

export type CreateClaimRequest = {
  orderNumber: string
  email: string
  description: string
  locale: Locale
}
export type CreateClaimResponse = { claimId: string, createdAt: string }

export type HealthResponse = { status: 'ok', version: string, time: string }

export type AdminGoogleAuthRequest = { accessToken: string }
export type AdminSessionResponse = {
  admin: { email: string, name: string }
  csrfToken: string
  expiresAt: string
}

export type AdminOrderListItem = {
  id: string
  orderNumber: string
  createdAt: string
  status: OrderStatus
  paymentStatus: PaymentStatus
  customerName: string
  customerEmail: string
  total: Money
  deliveryMethod: DeliveryMethod
  shipmentStatus: string
  emailHealth: 'none' | 'queued' | 'sent' | 'failed'
  version: number
}

export type AdminOrderListResponse = ListResponse<AdminOrderListItem>

export type AdminOrderDetail = Omit<CustomerOrderResponse, 'delivery' | 'invoice'> & {
  id: string
  version: number
  customer: CustomerInput
  billingAddress: AddressInput
  delivery: CustomerOrderResponse['delivery'] & {
    countryCode: CountryCode
    homeCarrier: null | { id: string, name: string }
  }
  paymentProvider: 'placeholder'
  paymentReference: string | null
  paidAt: string | null
  refundedAt: string | null
  legalConsent: {
    termsVersion: string
    privacyVersion: string
    acceptedAt: string
  }
  invoice: CustomerOrderResponse['invoice']
  shipment: {
    status: ShipmentStatus
    creationAttempt: number
    packetaPacketId: string | null
    barcode: string | null
    courierNumber: string | null
    storedUntil: string | null
    lastSyncedAt: string | null
    safeError: string | null
    labelUrl: string | null
  }
  notes: Array<{ id: string, adminEmail: string, body: string, createdAt: string }>
  emails: Array<{
    id: string
    type: EmailType
    status: EmailStatus
    toEmail: string
    subject: string
    attemptCount: number
    sentAt: string | null
    safeError: string | null
  }>
  audit: Array<{
    id: string
    actorType: ActorType
    actorId: string | null
    eventType: string
    data: Record<string, unknown>
    createdAt: string
  }>
}

export type VersionedOrderRequest = { version: number }
export type MarkPaidRequest = VersionedOrderRequest & {
  paidAt?: string
  paymentReference?: string
}
export type CreatePacketRequest = VersionedOrderRequest
export type SyncPacketRequest = VersionedOrderRequest
export type MarkShippedRequest = VersionedOrderRequest & { shippedAt?: string }
export type CancelOrderRequest = VersionedOrderRequest & { reason: string }
export type RefundOrderRequest = VersionedOrderRequest & {
  refundedAt?: string
  paymentReference?: string
  reason: string
}
export type RevokeOrderAccessRequest = VersionedOrderRequest
export type CreateOrderNoteRequest = VersionedOrderRequest & { body: string }
export type ResendOrderEmailRequest = { type: EmailType }
export type RefreshPacketaRequest = Record<string, never>

export type ReconcilePacketRequest =
  | {
      version: number
      outcome: 'found'
      packetaPacketId: string
      barcode: string
      courierNumber?: string
      verificationNote: string
    }
  | {
      version: number
      outcome: 'not_found'
      verificationNote: string
    }

export type AdminEmailPreview = {
  id: string
  orderId: string
  type: EmailType
  status: EmailStatus
  toEmail: string
  fromEmail: string
  subject: string
  textBody: string
  htmlBody: string
  attemptCount: number
  sentAt: string | null
  safeError: string | null
  manualResend: boolean
}

export type InvoiceSupplierSnapshot = {
  legalName: string
  companyId: string
  address: string
  email: string
  vatId: string | null
  nonVatPayerWording: string | null
}

export type InvoiceLineSnapshot = {
  kind: 'product' | 'shipping'
  description: string
  quantity: number
  unitGrossMinor: number
  lineGrossMinor: number
  lineNetMinor: number
  lineVatMinor: number
  vatRateBps: number
  sortOrder: number
}

export type InvoiceSnapshot = {
  id: string
  orderId: string
  orderNumber: string
  number: string
  locale: Locale
  issuedAt: string
  taxableSupplyDate: string
  supplier: InvoiceSupplierSnapshot
  customer: CustomerInput
  billingAddress: AddressInput
  delivery: AdminOrderDetail['delivery']
  items: InvoiceLineSnapshot[]
  currency: 'CZK'
  subtotalMinor: number
  shippingMinor: number
  vatMinor: number
  totalMinor: number
  vatRateBps: number
  vatPayer: boolean
  paymentReference: string | null
  artifactStatus: ArtifactStatus
}
