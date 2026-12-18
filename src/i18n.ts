import { ref } from 'vue'

/**
 * 共享多语言模块。
 *
 * 词典由消费方提供（每个应用一套），语言检测、存储、插值与回退规则由本模块负责。
 * 存储键由消费方传入，避免两个应用共用同一个键而互相覆盖。
 */
export type Locale = 'zh-CN' | 'en'
export type LocaleMode = 'system' | Locale

export type MessageDictionary = Record<string, string>

export interface LocaleOptions {
  /** 可用语言；默认 zh-CN 与 en。 */
  locales?: readonly Locale[]
  /** 首选语言；未指定时用列表第一项。 */
  fallback?: Locale
  /** 存储键；不传则不持久化。 */
  storageKey?: string
  /** 词典，按语言索引。 */
  dictionaries: Partial<Record<Locale, MessageDictionary>>
  /** 后端错误码到文案键的映射。 */
  backendCodes?: Readonly<Record<string, string>>
  /** 覆盖存储实现；不传则用 window.localStorage。 */
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null
}

export function normalizeLocale(value: unknown): Locale | null {
  if (typeof value !== 'string') return null
  const lower = value.trim().toLowerCase()
  if (!lower) return null
  if (lower.startsWith('zh')) return 'zh-CN'
  if (lower.startsWith('en')) return 'en'
  return null
}

export function detectBrowserLocale(
  languages?: readonly string[] | null,
  language?: string | null,
): Locale {
  const candidates: string[] = []
  if (languages) {
    for (const item of languages) candidates.push(item)
  }
  if (language) candidates.push(language)
  for (const item of candidates) {
    const matched = normalizeLocale(item)
    if (matched) return matched
  }
  return 'zh-CN'
}

export function readStoredLocale(
  storage?: Pick<Storage, 'getItem'> | null,
  key?: string,
): Locale | null {
  if (!storage || !key) return null
  try {
    return normalizeLocale(storage.getItem(key) ?? null)
  } catch {
    return null
  }
}

export function writeStoredLocale(
  locale: Locale | null,
  storage?: Pick<Storage, 'setItem' | 'removeItem'> | null,
  key?: string,
): void {
  if (!storage || !key) return
  try {
    if (locale === null) storage.removeItem(key)
    else storage.setItem(key, locale)
  } catch {
    /* Storage may be blocked; keep the choice in memory for this page. */
  }
}

export function readLocaleMode(
  storage?: Pick<Storage, 'getItem'> | null,
  key?: string,
): LocaleMode {
  return readStoredLocale(storage, key) ?? 'system'
}

export function resolveInitialLocale(
  storage?: Pick<Storage, 'getItem'> | null,
  languages?: readonly string[] | null,
  language?: string | null,
  key?: string,
): Locale {
  return readStoredLocale(storage, key) ?? detectBrowserLocale(languages, language)
}

export function formatMessage(
  template: string,
  params?: Record<string, string | number>,
): string {
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match,
  )
}

function safeStorage(): Storage | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function browserDetectedLocale(): Locale {
  return detectBrowserLocale(
    typeof navigator !== 'undefined' ? navigator.languages : null,
    typeof navigator !== 'undefined' ? navigator.language : null,
  )
}

/**
 * 建立一个语言控制器。消费方在应用入口调用一次，拿到状态与翻译函数。
 */
export function createI18n(options: LocaleOptions) {
  const locales = options.locales ?? (['zh-CN', 'en'] as const)
  const fallback = options.fallback ?? locales[0] ?? 'zh-CN'
  const dictionaries = options.dictionaries
  const storage = options.storage !== undefined ? options.storage : safeStorage()

  function initialLocaleState(): { mode: LocaleMode; locale: Locale } {
    if (typeof window === 'undefined') return { mode: 'system', locale: fallback }
    const stored = readStoredLocale(storage, options.storageKey)
    return stored ? { mode: stored, locale: stored } : { mode: 'system', locale: browserDetectedLocale() }
  }

  const initial = initialLocaleState()
  const localeMode = ref<LocaleMode>(initial.mode)
  const currentLocale = ref<Locale>(initial.locale)

  function syncDocumentLocale(
    locale: Locale = currentLocale.value,
    mode: LocaleMode = localeMode.value,
  ): void {
    if (typeof document === 'undefined') return
    document.documentElement.lang = locale
    document.documentElement.dataset.localeMode = mode
  }

  function setLocaleMode(mode: LocaleMode, persist = true): Locale {
    localeMode.value = mode
    const resolved: Locale = mode === 'system' ? browserDetectedLocale() : mode
    currentLocale.value = resolved
    if (persist) {
      writeStoredLocale(mode === 'system' ? null : mode, storage, options.storageKey)
    }
    syncDocumentLocale(resolved, mode)
    return resolved
  }

  function toggleLocale(): Locale {
    const next: Locale = currentLocale.value === 'zh-CN' ? 'en' : 'zh-CN'
    return setLocaleMode(next, true)
  }

  function syncLocaleFromStorage(): void {
    if (typeof window === 'undefined') return
    const stored = readStoredLocale(storage, options.storageKey)
    localeMode.value = stored ?? 'system'
    currentLocale.value = stored ?? browserDetectedLocale()
    syncDocumentLocale(currentLocale.value, localeMode.value)
  }

  function syncLocaleFromSystem(): void {
    if (localeMode.value !== 'system') return
    currentLocale.value = browserDetectedLocale()
    syncDocumentLocale(currentLocale.value, localeMode.value)
  }

  /** 翻译当前语言。键不存在时回退到首选语言的文案。 */
  function t(key: string, params?: Record<string, string | number>): string {
    const dict = dictionaries[currentLocale.value] ?? {}
    const base = dictionaries[fallback] ?? {}
    const template = dict[key] ?? base[key] ?? key
    return formatMessage(template, params)
  }

  /** 翻译指定语言。用于不需要跟随当前语言的场景（如后端消息）。 */
  function tFor(
    locale: Locale,
    key: string,
    params?: Record<string, string | number>,
  ): string {
    const dict = dictionaries[locale] ?? dictionaries[fallback] ?? {}
    return formatMessage(dict[key] ?? dictionaries[fallback]?.[key] ?? key, params)
  }

  /**
   * 把后端返回的错误码映射到本地文案。
   * 未登记的码返回调用方给出的兜底文案。
   */
  function localizeBackendMessage(
    code: unknown,
    fallback?: string,
    locale: Locale = currentLocale.value,
  ): string {
    const codes = options.backendCodes
    if (codes && typeof code === 'string') {
      const key = codes[code]
      if (key !== undefined) return tFor(locale, key)
    }
    return fallback || ''
  }

  return {
    localeMode,
    currentLocale,
    setLocaleMode,
    toggleLocale,
    syncLocaleFromStorage,
    syncLocaleFromSystem,
    syncDocumentLocale,
    t,
    tFor,
    localizeBackendMessage,
  }
}

export type I18nController = ReturnType<typeof createI18n>
