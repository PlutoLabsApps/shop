import type { Locale } from '../../../shared/types/api'
import { termsCs } from './terms.cs'
import { termsEn } from './terms.en'
import { privacyCs } from './privacy.cs'
import { privacyEn } from './privacy.en'

export type LegalDocument = {
  version: string
  title: string
  description: string
  sections: Array<{
    id: string
    heading: string
    paragraphs: string[]
    bullets?: string[]
  }>
}

export type LegalSeller = {
  legalName: string
  companyId: string
  address: string
  email: string
}

const documents: Record<Locale, Record<'terms' | 'privacy', LegalDocument>> = {
  cs: { terms: termsCs, privacy: privacyCs },
  en: { terms: termsEn, privacy: privacyEn },
}

export function getLegalDocument(kind: 'terms' | 'privacy', locale: Locale): LegalDocument {
  return documents[locale][kind]
}

export function presentLegalDocument(document: LegalDocument, seller: LegalSeller): LegalDocument {
  const present = (text: string) => text.replace(/\{\{(legalName|companyId|address|email)\}\}/g, (_, key: keyof LegalSeller) => seller[key])
  return {
    ...document,
    sections: document.sections.map((section) => ({
      ...section,
      paragraphs: section.paragraphs.map(present),
      ...(section.bullets ? { bullets: section.bullets.map(present) } : {}),
    })),
  }
}
