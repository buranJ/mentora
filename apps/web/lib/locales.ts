export const MENTORA_DEFAULT_LOCALE = 'ru'

export const SUPPORTED_LOCALES = [
  'en', 'fr', 'de', 'es', 'ar', 'ja', 'pt', 'ru', 'zh', 'hi', 'ko', 'it',
  'tr', 'vi', 'id', 'pl', 'uk', 'nl', 'th', 'bn', 'fa', 'sk',
] as const

export function normalizeLocale(value?: string | null): string {
  const code = String(value || '').split('-')[0].toLowerCase()
  return (SUPPORTED_LOCALES as readonly string[]).includes(code)
    ? code
    : MENTORA_DEFAULT_LOCALE
}

export function resolveMentoraLocale({
  userPreference,
  organizationLocale,
}: {
  userPreference?: string | null
  organizationLocale?: string | null
}): string {
  if (userPreference) return normalizeLocale(userPreference)
  if (organizationLocale) return normalizeLocale(organizationLocale)
  return MENTORA_DEFAULT_LOCALE
}
