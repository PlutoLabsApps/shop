export interface GoogleProfile {
  sub: string
  email: string
  email_verified?: boolean
  name?: string
  given_name?: string
  family_name?: string
  picture?: string
}

export interface GoogleFieldMetadata {
  primary?: boolean
}

export interface GoogleAddress {
  metadata?: GoogleFieldMetadata
  formattedValue?: string
  formattedType?: string
  type?: string
  poBox?: string
  streetAddress?: string
  extendedAddress?: string
  city?: string
  region?: string
  postalCode?: string
  country?: string
  countryCode?: string
}

export interface GooglePhoneNumber {
  metadata?: GoogleFieldMetadata
  value?: string
  canonicalForm?: string
  type?: string
  formattedType?: string
}

export interface GooglePrefillSession {
  profile: GoogleProfile
  addresses?: GoogleAddress[]
  phoneNumbers?: GooglePhoneNumber[]
}

export interface ShippingPrefillFields {
  email: string
  phone: string
  firstName: string
  lastName: string
  addressLine1: string
  addressLine2: string
  city: string
  postalCode: string
  country: string
}

function parsePostalAndCity(line: string): { postalCode?: string, city?: string } {
  const postalFirst = line.match(/^(\d{3}\s?\d{2}|\d{4,6})\s+([^,]+),?$/)
  if (postalFirst) return { postalCode: postalFirst[1]!.trim(), city: postalFirst[2]!.trim() }
  const cityFirst = line.match(/^([^,\d]+?)[,\s]+(\d{4,6})$/)
  if (cityFirst) return { city: cityFirst[1]!.trim(), postalCode: cityFirst[2]!.trim() }
  return {}
}

function addressFromGoogle(address: GoogleAddress, profileName?: string): Partial<ShippingPrefillFields> {
  const result: Partial<ShippingPrefillFields> = {}
  const rawLines = (address.formattedValue || '').split('\n')
  if (rawLines.length <= 1 && rawLines[0]?.includes(',')) {
    rawLines.splice(0, rawLines.length, ...rawLines[0].split(','))
  }
  const nameLower = (profileName || '').trim().toLowerCase()
  const lines = rawLines
    .map(line => line.trim())
    .filter(line => line && (!nameLower || line.toLowerCase() !== nameLower))

  let street = address.streetAddress || ''
  let city = address.city || ''
  let postalCode = address.postalCode || ''
  let country = address.country || address.countryCode || ''
  const remaining = [...lines]

  if (!city || !postalCode) {
    for (let i = 0; i < remaining.length; i++) {
      const line = remaining[i]
      if (line === undefined) continue
      const parsed = parsePostalAndCity(line)
      if (parsed.postalCode || parsed.city) {
        if (!postalCode && parsed.postalCode) postalCode = parsed.postalCode
        if (!city && parsed.city) city = parsed.city
        remaining.splice(i, 1)
        break
      }
    }
  }

  if (!country && remaining.length >= 2) {
    const last = remaining[remaining.length - 1]
    if (last && !/\d/.test(last) && last.toLowerCase() !== city.toLowerCase()) {
      country = last
      remaining.pop()
    }
  }

  if (!street && remaining.length) street = remaining[0]!

  if (street) result.addressLine1 = street
  const line2 = address.extendedAddress || address.poBox
  if (line2) result.addressLine2 = line2
  if (city) result.city = city
  if (postalCode) result.postalCode = postalCode
  if (country) result.country = country
  return result
}

export function sessionToShippingFields(current: GooglePrefillSession | null | undefined): Partial<ShippingPrefillFields> {
  const profile = current?.profile
  if (!profile) return {}

  const fields: Partial<ShippingPrefillFields> = {}
  const nameParts = (profile.name || '').trim().split(/\s+/).filter(Boolean)
  const email = profile.email || ''
  const firstName = profile.given_name || nameParts[0] || ''
  const lastName = profile.family_name || (nameParts.length > 1 ? nameParts.slice(1).join(' ') : '')
  if (email) fields.email = email
  if (firstName) fields.firstName = firstName
  if (lastName) fields.lastName = lastName

  const usableAddresses = (current.addresses || []).filter(a => a.streetAddress || a.formattedValue || a.city || a.poBox)
  const address = usableAddresses.find(a => a.metadata?.primary && a.type === 'home')
    || usableAddresses.find(a => a.metadata?.primary)
    || usableAddresses.find(a => a.type === 'home')
    || usableAddresses[0]
  if (address) Object.assign(fields, addressFromGoogle(address, profile.name))

  const phones = current.phoneNumbers || []
  const nonFax = phones.filter(p => (p.value || p.canonicalForm) && !/fax/i.test(p.type || ''))
  const candidates = nonFax.length ? nonFax : phones.filter(p => p.value || p.canonicalForm)
  const phone = candidates.find(p => p.metadata?.primary && p.type === 'mobile')
    || candidates.find(p => p.type === 'mobile')
    || candidates.find(p => p.metadata?.primary)
    || candidates[0]
  const phoneValue = phone ? (phone.canonicalForm || phone.value || '') : ''
  if (phoneValue) fields.phone = phoneValue

  return fields
}

export function mergePrefillFields<T extends Record<string, string>>(
  current: T,
  previous: Partial<T>,
  incoming: Partial<T>,
): T {
  const merged: Record<string, string> = { ...current }
  for (const [key, value] of Object.entries(incoming)) {
    if (!value) continue
    if (!merged[key] || merged[key] === previous[key]) merged[key] = value
  }
  return merged as T
}
