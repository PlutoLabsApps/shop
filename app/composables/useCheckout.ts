import { LEGAL_VERSIONS } from '../../shared/content/legalVersions'
import type {
  AddressInput,
  CountryCode,
  CreateOrderRequest,
  CreateOrderResponse,
  CustomerInput,
  DeliveryInput,
  DeliveryMethod,
  QuoteResponse,
  QuoteWarning,
} from '../../shared/types/api'

const CHECKOUT_STORAGE_KEY = 'plutolabs.checkout.v1'
export const CHECKOUT_ACCOUNT_MODE_STORAGE_KEY = 'plutolabs.checkout.accountMode.v1'
export type CheckoutAccountMode = 'google' | 'guest'

export type CheckoutFormState = {
  email: string
  phone: string
  firstName: string
  lastName: string
  companyName: string
  companyId: string
  vatId: string
  billingAddress: AddressInput
  termsAccepted: boolean
}

export type CheckoutDeliveryState = {
  method: DeliveryMethod
  countryCode: CountryCode
  pointId: string
  address: AddressInput
}

type StoredCheckout = {
  version: 1
  form: CheckoutFormState
  delivery: CheckoutDeliveryState
  quote: QuoteResponse | null
  idempotencyKey: string
}

type ApiFailure = {
  code: string
  fields?: Record<string, string[]>
}

export class CheckoutSubmissionError extends Error {
  constructor(readonly code: string) {
    super(code)
    this.name = 'CheckoutSubmissionError'
  }
}

function emptyAddress(countryCode: CountryCode = 'CZ'): AddressInput {
  return {
    street: '',
    houseNumber: '',
    addressLine2: '',
    city: '',
    postalCode: '',
    countryCode,
  }
}

function emptyForm(): CheckoutFormState {
  return {
    email: '',
    phone: '',
    firstName: '',
    lastName: '',
    companyName: '',
    companyId: '',
    vatId: '',
    billingAddress: emptyAddress(),
    termsAccepted: false,
  }
}

function emptyDelivery(): CheckoutDeliveryState {
  return {
    method: 'packeta_box',
    countryCode: 'CZ',
    pointId: '',
    address: emptyAddress(),
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

function storedText(value: unknown, fallback: string, maxLength = 254): string {
  return typeof value === 'string' ? value.slice(0, maxLength) : fallback
}

function storedCountry(value: unknown): CountryCode {
  return value === 'SK' ? 'SK' : 'CZ'
}

function storedMethod(value: unknown): DeliveryMethod {
  return value === 'packeta_branch' || value === 'packeta_address' ? value : 'packeta_box'
}

function restoreAddress(value: unknown): AddressInput {
  const source = isRecord(value) ? value : {}
  return {
    street: storedText(source.street, '', 120),
    houseNumber: storedText(source.houseNumber, '', 24),
    addressLine2: storedText(source.addressLine2, '', 120),
    city: storedText(source.city, '', 100),
    postalCode: storedText(source.postalCode, '', 6),
    countryCode: storedCountry(source.countryCode),
  }
}

function restoreForm(value: unknown): CheckoutFormState {
  const source = isRecord(value) ? value : {}
  return {
    email: storedText(source.email, ''),
    phone: storedText(source.phone, '', 32),
    firstName: storedText(source.firstName, '', 80),
    lastName: storedText(source.lastName, '', 80),
    companyName: storedText(source.companyName, '', 160),
    companyId: storedText(source.companyId, '', 32),
    vatId: storedText(source.vatId, '', 32),
    billingAddress: restoreAddress(source.billingAddress),
    termsAccepted: source.termsAccepted === true,
  }
}

function restoreDelivery(value: unknown): CheckoutDeliveryState {
  const source = isRecord(value) ? value : {}
  const countryCode = storedCountry(source.countryCode)
  return {
    method: storedMethod(source.method),
    countryCode,
    pointId: storedText(source.pointId, '', 64),
    address: { ...restoreAddress(source.address), countryCode },
  }
}

function validStoredQuote(value: unknown): value is QuoteResponse | null {
  if (value === null) return true
  if (!isRecord(value) || !Array.isArray(value.items) || !isRecord(value.subtotal)) return false
  return typeof value.quoteId === 'string' && typeof value.expiresAt === 'string'
}

function normalizedPhone(value: string): string {
  let normalized = value.trim().replace(/[\s().-]/g, '')
  if (normalized.startsWith('00')) normalized = `+${normalized.slice(2)}`
  if (/^\d{9}$/.test(normalized)) normalized = `+420${normalized}`
  return normalized
}

function validPhone(value: string): boolean {
  return /^\+[1-9]\d{7,14}$/.test(normalizedPhone(value))
}

function validPostalCode(value: string): boolean {
  return /^\d{3}\s?\d{2}$/.test(value.trim())
}

function trimAddress(address: AddressInput): AddressInput {
  const addressLine2 = address.addressLine2?.trim()
  return {
    street: address.street.trim(),
    houseNumber: address.houseNumber.trim(),
    ...(addressLine2 ? { addressLine2 } : {}),
    city: address.city.trim(),
    postalCode: address.postalCode.trim(),
    countryCode: address.countryCode,
  }
}

function trimCustomer(form: CheckoutFormState): CustomerInput {
  const companyName = form.companyName.trim()
  const companyId = form.companyId.trim()
  const vatId = form.vatId.trim()
  return {
    email: form.email.trim().toLowerCase(),
    phone: normalizedPhone(form.phone),
    firstName: form.firstName.trim(),
    lastName: form.lastName.trim(),
    ...(companyName ? { companyName } : {}),
    ...(companyId ? { companyId } : {}),
    ...(vatId ? { vatId } : {}),
  }
}

function deliveryInput(delivery: CheckoutDeliveryState): DeliveryInput {
  if (delivery.method === 'packeta_address') {
    return {
      method: delivery.method,
      countryCode: delivery.countryCode,
      address: { ...trimAddress(delivery.address), countryCode: delivery.countryCode },
    }
  }
  return {
    method: delivery.method,
    countryCode: delivery.countryCode,
    pointId: delivery.pointId.trim(),
  }
}

function apiFailure(caught: unknown): ApiFailure {
  const candidate = caught as {
    data?: { code?: string, fields?: Record<string, string[]>, error?: { code?: string, fields?: Record<string, string[]> } }
    status?: number
    statusCode?: number
  }
  const nested = candidate?.data?.error
  const code = nested?.code || candidate?.data?.code
    || (candidate?.status === 429 || candidate?.statusCode === 429 ? 'rate_limited' : 'network_error')
  return { code, ...(nested?.fields || candidate?.data?.fields ? { fields: nested?.fields || candidate?.data?.fields } : {}) }
}

function quoteChanges(previous: QuoteResponse | null, next: QuoteResponse): QuoteWarning['code'][] {
  const changes = new Set<QuoteWarning['code']>(next.warnings.map((warning) => warning.code))
  if (previous) {
    if (previous.items.length !== next.items.length || previous.items.some((oldItem) => {
      const item = next.items.find((candidate) => candidate.variantId === oldItem.variantId)
      return !item || item.quantity !== oldItem.quantity
    })) changes.add('availability_changed')
    if (previous.items.some((oldItem) => {
      const item = next.items.find((candidate) => candidate.variantId === oldItem.variantId)
      return !item || item.unitCurrent.amountMinor !== oldItem.unitCurrent.amountMinor || item.lineTotal.amountMinor !== oldItem.lineTotal.amountMinor
    }) || previous.subtotal.amountMinor !== next.subtotal.amountMinor) changes.add('price_changed')
    if (previous.totals && next.totals && (
      previous.totals.shipping.amountMinor !== next.totals.shipping.amountMinor
      || previous.totals.vat.amountMinor !== next.totals.vat.amountMinor
      || previous.totals.total.amountMinor !== next.totals.total.amountMinor
      || previous.totals.vatPayer !== next.totals.vatPayer
      || previous.totals.vatRateBps !== next.totals.vatRateBps
    )) changes.add('price_changed')
  }
  return Array.from(changes)
}

const fieldIds: Record<string, string> = {
  'customer.email': 'checkout-email',
  'customer.phone': 'checkout-phone',
  'customer.firstName': 'checkout-first-name',
  'customer.lastName': 'checkout-last-name',
  'customer.companyName': 'checkout-company-name',
  'customer.companyId': 'checkout-company-id',
  'customer.vatId': 'checkout-vat-id',
  'billingAddress.street': 'billing-street',
  'billingAddress.houseNumber': 'billing-house-number',
  'billingAddress.addressLine2': 'billing-address-line2',
  'billingAddress.city': 'billing-city',
  'billingAddress.postalCode': 'billing-postal-code',
  'billingAddress.countryCode': 'billing-country',
  'delivery.pointId': 'delivery-point',
  'delivery.address.street': 'delivery-street',
  'delivery.address.houseNumber': 'delivery-house-number',
  'delivery.address.addressLine2': 'delivery-address-line2',
  'delivery.address.city': 'delivery-city',
  'delivery.address.postalCode': 'delivery-postal-code',
  'delivery.address.countryCode': 'delivery-country',
  termsAccepted: 'checkout-terms',
}

let quoteGeneration = 0
let persistenceEnabled = true
let submissionPromise: Promise<CreateOrderResponse> | null = null

export function useCheckout() {
  const { locale } = useLocale()
  const { isPreview } = usePreview()
  const cart = useCart()
  const form = useState<CheckoutFormState>('checkout-form', emptyForm)
  const delivery = useState<CheckoutDeliveryState>('checkout-delivery', emptyDelivery)
  const quote = useState<QuoteResponse | null>('checkout-quote', () => null)
  const idempotencyKey = useState('checkout-idempotency-key', () => '')
  const hydrated = useState('checkout-hydrated', () => false)
  const quotePending = useState('checkout-quote-pending', () => false)
  const quoteError = useState<string | null>('checkout-quote-error', () => null)
  const quoteNotices = useState<QuoteWarning['code'][]>('checkout-quote-notices', () => [])
  const fieldErrors = useState<Record<string, string>>('checkout-field-errors', () => ({}))
  const submitError = useState<string | null>('checkout-submit-error', () => null)
  const submitting = useState('checkout-submitting', () => false)

  function persist(): void {
    if (!import.meta.client || !persistenceEnabled || !hydrated.value) return
    const stored: StoredCheckout = {
      version: 1,
      form: form.value,
      delivery: delivery.value,
      quote: quote.value,
      idempotencyKey: idempotencyKey.value,
    }
    try {
      sessionStorage.setItem(CHECKOUT_STORAGE_KEY, JSON.stringify(stored))
    } catch {}
  }

  function restore(): void {
    if (!import.meta.client) return
    persistenceEnabled = true
    if (!hydrated.value) {
      try {
        const raw = sessionStorage.getItem(CHECKOUT_STORAGE_KEY)
        if (raw) {
          const parsed: unknown = JSON.parse(raw)
          if (!isRecord(parsed) || parsed.version !== 1) throw new Error('invalid_checkout_storage')
          form.value = restoreForm(parsed.form)
          delivery.value = restoreDelivery(parsed.delivery)
          quote.value = validStoredQuote(parsed.quote) ? parsed.quote : null
          idempotencyKey.value = typeof parsed.idempotencyKey === 'string' && /^[A-Za-z0-9_-]{22,128}$/.test(parsed.idempotencyKey)
            ? parsed.idempotencyKey
            : ''
        }
      } catch {
        form.value = emptyForm()
        delivery.value = emptyDelivery()
        quote.value = null
        idempotencyKey.value = ''
        try {
          sessionStorage.removeItem(CHECKOUT_STORAGE_KEY)
        } catch {}
      }
      hydrated.value = true
    }
    watch([form, delivery, quote, idempotencyKey], persist, { deep: true })
    persist()
  }

  function clearFieldError(fieldId: string): void {
    if (!fieldErrors.value[fieldId]) return
    const next = { ...fieldErrors.value }
    delete next[fieldId]
    fieldErrors.value = next
  }

  function clearErrors(): void {
    fieldErrors.value = {}
    submitError.value = null
    quoteError.value = null
  }

  function setError(fieldId: string, code: string): void {
    fieldErrors.value = { ...fieldErrors.value, [fieldId]: code }
  }

  function validateContact(): boolean {
    clearErrors()
    if (!form.value.email.trim()) setError('checkout-email', 'required')
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.value.email.trim())) setError('checkout-email', 'email')
    if (!form.value.phone.trim()) setError('checkout-phone', 'required')
    else if (!validPhone(form.value.phone)) setError('checkout-phone', 'phone')
    for (const [value, fieldId] of [
      [form.value.firstName, 'checkout-first-name'],
      [form.value.lastName, 'checkout-last-name'],
      [form.value.billingAddress.street, 'billing-street'],
      [form.value.billingAddress.houseNumber, 'billing-house-number'],
      [form.value.billingAddress.city, 'billing-city'],
      [form.value.billingAddress.postalCode, 'billing-postal-code'],
    ] as const) {
      if (!value.trim()) setError(fieldId, 'required')
    }
    if (form.value.billingAddress.postalCode.trim() && !validPostalCode(form.value.billingAddress.postalCode)) {
      setError('billing-postal-code', 'postalCode')
    }
    return Object.keys(fieldErrors.value).length === 0
  }

  function validateDelivery(): boolean {
    clearErrors()
    if (delivery.value.method !== 'packeta_address') {
      if (!delivery.value.pointId.trim()) setError('delivery-point', 'point')
      return Object.keys(fieldErrors.value).length === 0
    }
    for (const [value, fieldId] of [
      [delivery.value.address.street, 'delivery-street'],
      [delivery.value.address.houseNumber, 'delivery-house-number'],
      [delivery.value.address.city, 'delivery-city'],
      [delivery.value.address.postalCode, 'delivery-postal-code'],
    ] as const) {
      if (!value.trim()) setError(fieldId, 'required')
    }
    if (delivery.value.address.postalCode.trim() && !validPostalCode(delivery.value.address.postalCode)) {
      setError('delivery-postal-code', 'postalCode')
    }
    return Object.keys(fieldErrors.value).length === 0
  }

  function validateTerms(): boolean {
    clearErrors()
    if (!form.value.termsAccepted) setError('checkout-terms', 'terms')
    return Object.keys(fieldErrors.value).length === 0
  }

  function copyHomeToBilling(): void {
    form.value = {
      ...form.value,
      billingAddress: {
        ...delivery.value.address,
        countryCode: delivery.value.countryCode,
      },
    }
  }

  async function refreshQuote(input?: DeliveryInput): Promise<void> {
    if (!import.meta.client || isPreview.value || !cart.items.value.length) {
      quote.value = null
      quoteError.value = isPreview.value ? 'preview_unavailable' : null
      return
    }
    const requestGeneration = ++quoteGeneration
    const requestedLocale = locale.value
    const previous = quote.value
    quotePending.value = true
    quoteError.value = null
    try {
      const next = await $fetch<QuoteResponse>('/api/cart/quote', {
        method: 'POST',
        body: {
          locale: requestedLocale,
          items: cart.items.value.map((item) => ({ ...item })),
          ...(input ? { delivery: input } : {}),
        },
      })
      if (requestGeneration !== quoteGeneration) return
      quoteNotices.value = quoteChanges(previous, next)
      quote.value = next
    } catch (caught) {
      if (requestGeneration !== quoteGeneration) return
      quoteError.value = apiFailure(caught).code
    } finally {
      if (requestGeneration === quoteGeneration) quotePending.value = false
    }
  }

  function ensureIdempotencyKey(): string {
    if (idempotencyKey.value) return idempotencyKey.value
    const random = new Uint8Array(16)
    crypto.getRandomValues(random)
    idempotencyKey.value = Array.from(random, (value) => value.toString(16).padStart(2, '0')).join('')
    return idempotencyKey.value
  }

  function applyServerFields(fields?: Record<string, string[]>): void {
    if (!fields) return
    for (const path of Object.keys(fields)) {
      const normalizedPath = path.replace(/\[(\d+)\]/g, '.$1').replace(/^body\./, '')
      const fieldId = fieldIds[normalizedPath]
      if (fieldId) setError(fieldId, 'invalid')
    }
  }

  async function performSubmit(): Promise<CreateOrderResponse> {
    submitError.value = null
    fieldErrors.value = {}
    if (isPreview.value) {
      submitError.value = 'preview_unavailable'
      throw new CheckoutSubmissionError('preview_unavailable')
    }
    if (!form.value.termsAccepted) {
      setError('checkout-terms', 'terms')
      submitError.value = 'validation_failed'
      throw new CheckoutSubmissionError('validation_failed')
    }
    if (!cart.items.value.length) {
      submitError.value = 'validation_failed'
      throw new CheckoutSubmissionError('validation_failed')
    }

    submitting.value = true
    try {
      await refreshQuote(deliveryInput(delivery.value))
      if (quoteError.value || !quote.value?.totals) {
        const code = quoteError.value || 'delivery_unavailable'
        submitError.value = code
        throw new CheckoutSubmissionError(code)
      }
      if (quoteNotices.value.includes('price_changed') || quoteNotices.value.includes('availability_changed')) {
        submitError.value = 'quote_changed'
        throw new CheckoutSubmissionError('quote_changed')
      }

      const request: CreateOrderRequest = {
        locale: locale.value,
        items: cart.items.value.map((item) => ({ ...item })),
        customer: trimCustomer(form.value),
        billingAddress: trimAddress(form.value.billingAddress),
        delivery: deliveryInput(delivery.value),
        paymentMethod: 'placeholder',
        termsAccepted: true,
        termsVersion: LEGAL_VERSIONS.terms,
        privacyVersion: LEGAL_VERSIONS.privacy,
      }
      try {
        const key = ensureIdempotencyKey()
        persist()
        return await $fetch<CreateOrderResponse>('/api/orders', {
          method: 'POST',
          headers: { 'Idempotency-Key': key },
          body: request,
        })
      } catch (caught) {
        const failure = apiFailure(caught)
        submitError.value = failure.code
        applyServerFields(failure.fields)
        throw new CheckoutSubmissionError(failure.code)
      }
    } finally {
      submitting.value = false
    }
  }

  function submit(): Promise<CreateOrderResponse> {
    if (submissionPromise) return submissionPromise
    submissionPromise = performSubmit().finally(() => {
      submissionPromise = null
    })
    return submissionPromise
  }

  function resetAfterPurchase(): void {
    cart.clear()
    persistenceEnabled = false
    try {
      sessionStorage.removeItem(CHECKOUT_STORAGE_KEY)
      sessionStorage.removeItem(CHECKOUT_ACCOUNT_MODE_STORAGE_KEY)
    } catch {}
    useState<CheckoutAccountMode | null>('checkout-account-mode', () => null).value = null
    form.value = emptyForm()
    delivery.value = emptyDelivery()
    quote.value = null
    quoteNotices.value = []
    quoteError.value = null
    fieldErrors.value = {}
    submitError.value = null
    idempotencyKey.value = ''
  }

  return {
    form,
    delivery,
    quote,
    idempotencyKey,
    hydrated,
    quotePending,
    quoteError,
    quoteNotices,
    fieldErrors,
    submitError,
    submitting,
    restore,
    clearFieldError,
    clearErrors,
    validateContact,
    validateDelivery,
    validateTerms,
    copyHomeToBilling,
    deliveryInput: () => deliveryInput(delivery.value),
    refreshQuote,
    submit,
    resetAfterPurchase,
  }
}
