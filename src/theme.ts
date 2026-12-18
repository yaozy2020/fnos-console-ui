import { computed, ref } from 'vue'

/**
 * 共享主题模块：深浅色 + 风格双轨。
 *
 * 消费方只提供品牌色板与风格开关，主题状态的读写由本模块负责。
 * 存储键由消费方传入，避免两个应用共用同一个键而互相覆盖。
 */
export type Theme = 'light' | 'dark'
export type ThemeMode = 'system' | Theme
/** 界面风格：默认风格 / Miuix 风格 / 飞牛原生风格。 */
export type UiStyle = 'default' | 'miuix' | 'fnos'

export interface ThemeStorageKeys {
  /** 深浅色偏好。 */
  theme: string
  /** 风格选择（默认风格 / Miuix 风格）。 */
  uiStyle: string
  /** 旧版本的深浅色键，读取时兼容、写入时不再使用。 */
  legacyTheme?: string
}

export interface ThemeOptions {
  /** 存储键；不传则不持久化，只在本次会话内生效。 */
  keys?: ThemeStorageKeys
  /** 初始风格。 */
  initialStyle?: UiStyle
  /** 跟随系统时使用的匹配查询。 */
  mediaQuery?: string
  /** 主题色，用于 meta[name=theme-color]。 */
  themeColor?: (theme: Theme, style: UiStyle) => string
  /** 覆盖存储实现；不传则用 window.localStorage。 */
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null
}

export function parseThemeMode(value: unknown): ThemeMode {
  return value === 'light' || value === 'dark' ? value : 'system'
}

export function parseUiStyle(value: unknown): UiStyle {
  return value === 'miuix' || value === 'fnos' ? value : 'default'
}

export function readThemeMode(storage?: Pick<Storage, 'getItem'> | null, key?: string): ThemeMode {
  if (!storage || !key) return 'system'
  try {
    return parseThemeMode(storage.getItem(key))
  } catch {
    return 'system'
  }
}

export function writeThemeMode(
  mode: ThemeMode,
  storage?: Pick<Storage, 'setItem' | 'removeItem'> | null,
  key?: string,
): void {
  if (!storage || !key) return
  try {
    if (mode === 'system') storage.removeItem(key)
    else storage.setItem(key, mode)
  } catch {
    /* Storage may be blocked; keep the choice in memory for this page. */
  }
}

export function readUiStyle(storage?: Pick<Storage, 'getItem'> | null, key?: string): UiStyle {
  if (!storage || !key) return 'default'
  try {
    return parseUiStyle(storage.getItem(key))
  } catch {
    return 'default'
  }
}

export function writeUiStyle(
  style: UiStyle,
  storage?: Pick<Storage, 'setItem' | 'removeItem'> | null,
  key?: string,
): void {
  if (!storage || !key) return
  try {
    if (style === 'default') storage.removeItem(key)
    else storage.setItem(key, style)
  } catch {
    /* Storage may be blocked; keep the choice in memory for this session. */
  }
}

export function resolveTheme(mode: ThemeMode, systemDark: boolean): Theme {
  return mode === 'system' ? (systemDark ? 'dark' : 'light') : mode
}

/**
 * 页头开关在当前解析结果上直接翻转；回到"跟随系统"由设置页负责。
 */
export function nextThemeMode(mode: ThemeMode, systemDark: boolean): Theme {
  return resolveTheme(mode, systemDark) === 'dark' ? 'light' : 'dark'
}

function safeStorage(): Storage | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function detectSystemDark(mediaQuery: string): boolean {
  try {
    return typeof window !== 'undefined' && !!window.matchMedia?.(mediaQuery).matches
  } catch {
    return false
  }
}

const DEFAULT_MEDIA = '(prefers-color-scheme: dark)'

/**
 * 初始深浅色模式：当前键优先，其次旧键，最后跟随系统。
 */
function initialThemeMode(
  storage: Pick<Storage, 'getItem'> | null,
  keys?: ThemeStorageKeys,
  legacy?: ThemeMode | null,
): ThemeMode {
  if (!storage) return 'system'
  const current = readThemeMode(storage, keys?.theme)
  if (current !== 'system') return current
  return legacy ?? 'system'
}

/**
 * 建立一个主题控制器。消费方在应用入口调用一次，拿到状态与操作方法。
 */
export function createTheme(options: ThemeOptions = {}) {
  const keys = options.keys
  const mediaQuery = options.mediaQuery ?? DEFAULT_MEDIA
  const storage = options.storage !== undefined ? options.storage : safeStorage()

  // 读取旧键一次，之后不再写回；旧键由消费方自行清理。
  let legacy: ThemeMode | null = null
  if (keys?.legacyTheme && storage) {
    try {
      const raw = storage.getItem(keys.legacyTheme)
      if (raw === 'light' || raw === 'dark') legacy = raw
    } catch {
      legacy = null
    }
  }

  const themeMode = ref<ThemeMode>(initialThemeMode(storage, keys, legacy))
  const systemDark = ref<boolean>(detectSystemDark(mediaQuery))
  const currentTheme = computed<Theme>(() => resolveTheme(themeMode.value, systemDark.value))
  const uiStyle = ref<UiStyle>(
    storage ? readUiStyle(storage, keys?.uiStyle) : (options.initialStyle ?? 'default'),
  )

  function syncDocumentTheme(
    resolved: Theme = currentTheme.value,
    mode: ThemeMode = themeMode.value,
    style: UiStyle = uiStyle.value,
  ): void {
    if (typeof document === 'undefined') return
    document.documentElement.dataset.theme = resolved
    document.documentElement.dataset.themeMode = mode
    document.documentElement.dataset.uiStyle = style
    const color = options.themeColor?.(resolved, style)
    if (color) {
      const meta = document.querySelector('meta[name="theme-color"]')
      if (meta) meta.setAttribute('content', color)
    }
  }

  function setThemeMode(mode: ThemeMode, persist = true): Theme {
    const normalized = parseThemeMode(mode)
    themeMode.value = normalized
    if (persist) writeThemeMode(normalized, storage, keys?.theme)
    const resolved = resolveTheme(normalized, systemDark.value)
    syncDocumentTheme(resolved, normalized, uiStyle.value)
    return resolved
  }

  function toggleTheme(persist = true): Theme {
    return setThemeMode(nextThemeMode(themeMode.value, systemDark.value), persist)
  }

  function syncThemeFromStorage(): Theme {
    if (typeof window === 'undefined') return currentTheme.value
    themeMode.value = readThemeMode(storage, keys?.theme)
    syncDocumentTheme(currentTheme.value, themeMode.value, uiStyle.value)
    return currentTheme.value
  }

  function syncThemeFromSystem(isDark: boolean): Theme {
    systemDark.value = isDark
    syncDocumentTheme(currentTheme.value, themeMode.value, uiStyle.value)
    return currentTheme.value
  }

  function setUiStyle(style: UiStyle, persist = true): UiStyle {
    const normalized = parseUiStyle(style)
    uiStyle.value = normalized
    if (persist) writeUiStyle(normalized, storage, keys?.uiStyle)
    syncDocumentTheme(currentTheme.value, themeMode.value, normalized)
    return normalized
  }

  function syncUiStyleFromStorage(): UiStyle {
    if (typeof window === 'undefined') return uiStyle.value
    const stored = readUiStyle(storage, keys?.uiStyle)
    uiStyle.value = stored
    syncDocumentTheme(currentTheme.value, themeMode.value, stored)
    return stored
  }

  /** 订阅系统深浅色变化。返回取消订阅函数。 */
  function watchSystemTheme(onChange: (isDark: boolean) => void): () => void {
    if (typeof window === 'undefined' || !window.matchMedia) return () => {}
    const media = window.matchMedia(mediaQuery)
    const listener = (event: MediaQueryListEvent) => onChange(event.matches)
    media.addEventListener('change', listener)
    return () => media.removeEventListener('change', listener)
  }

  return {
    themeMode,
    systemDark,
    currentTheme,
    uiStyle,
    setThemeMode,
    toggleTheme,
    syncThemeFromStorage,
    syncThemeFromSystem,
    setUiStyle,
    syncUiStyleFromStorage,
    syncDocumentTheme,
    watchSystemTheme,
  }
}

export type ThemeController = ReturnType<typeof createTheme>
