import type { Locale, Money } from '../../shared/types/api'

export function formatMoney(money: Money, locale: Locale): string {
  return new Intl.NumberFormat(locale === 'cs' ? 'cs-CZ' : 'en-CZ', {
    style: 'currency',
    currency: money.currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.floor(money.amountMinor / 100))
}
