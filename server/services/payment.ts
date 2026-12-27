export interface PaymentProvider {
  readonly id: 'placeholder'
  createOrderPayment(input: {
    orderId: string
    amountMinor: number
    currency: 'CZK'
  }): Promise<{ status: 'pending', providerReference: null }>
}

export const placeholderPayment: PaymentProvider = {
  id: 'placeholder',
  async createOrderPayment(input) {
    if (!input.orderId || !Number.isSafeInteger(input.amountMinor) || input.amountMinor < 0 || input.currency !== 'CZK') {
      throw new Error('invalid_payment_input')
    }
    return { status: 'pending', providerReference: null }
  },
}
