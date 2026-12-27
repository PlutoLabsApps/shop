import type { Locale } from '../../shared/types/api'
import { cs, viewerCs } from './cs'
import { en, viewerEn } from './en'

export const messages = { cs, en } as const
export const viewerMessages = { cs: viewerCs, en: viewerEn } as const
export type MessageKey = keyof typeof cs
export type Messages = Record<MessageKey, string>

export function translate(locale: Locale, key: MessageKey): string {
  return messages[locale][key]
}
