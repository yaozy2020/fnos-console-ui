// 共享层单元测试：node --test test/
// 行为以 QwenPaw-for-fnOS 已验证的实现为准（web/test/themeAndI18n.test.mjs），
// 抽到共享层后两边必须保持一致。
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  nextThemeMode,
  parseThemeMode,
  parseUiStyle,
  readThemeMode,
  readUiStyle,
  resolveTheme,
  writeThemeMode,
  writeUiStyle,
  createTheme,
} from '../src/theme.ts'
import {
  detectBrowserLocale,
  formatMessage,
  normalizeLocale,
  readLocaleMode,
  readStoredLocale,
  resolveInitialLocale,
  writeStoredLocale,
  createI18n,
} from '../src/i18n.ts'

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial))
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)) },
    removeItem: (key) => { map.delete(key) },
  }
}

const blocked = {
  getItem() { throw new Error('blocked') },
  setItem() { throw new Error('blocked') },
  removeItem() { throw new Error('blocked') },
}

const KEYS = { theme: 'app.theme', uiStyle: 'app.style' }
const DICT = {
  'zh-CN': { greeting: '你好 {name}', only: '仅中文' },
  en: { greeting: 'Hello {name}', only: 'Chinese only' },
}
const CODES = { service_started: 'backend.service_started' }

test('theme: 默认跟随系统，解析规则与 QwenPaw 一致', () => {
  const storage = memoryStorage()
  assert.equal(readThemeMode(storage, KEYS.theme), 'system')
  assert.equal(parseThemeMode('invalid'), 'system')
  assert.equal(resolveTheme('system', false), 'light')
  assert.equal(resolveTheme('system', true), 'dark')
  assert.equal(resolveTheme('light', true), 'light')
  assert.equal(resolveTheme('dark', false), 'dark')
})

test('theme: 页头开关在当前解析结果上直接翻转，不经过 system', () => {
  assert.equal(nextThemeMode('system', false), 'dark')
  assert.equal(nextThemeMode('dark', false), 'light')
  assert.equal(nextThemeMode('light', false), 'dark')
  assert.equal(nextThemeMode('system', true), 'light')
  assert.equal(nextThemeMode('light', true), 'dark')
  assert.equal(nextThemeMode('dark', true), 'light')
})

test('theme: 手动选择持久化，跟随系统时清除存储', () => {
  const storage = memoryStorage()
  writeThemeMode('dark', storage, KEYS.theme)
  assert.equal(storage.getItem(KEYS.theme), 'dark')
  assert.equal(readThemeMode(storage, KEYS.theme), 'dark')

  writeThemeMode('system', storage, KEYS.theme)
  assert.equal(storage.getItem(KEYS.theme), null)
  assert.equal(readThemeMode(storage, KEYS.theme), 'system')

  assert.equal(readThemeMode(blocked, KEYS.theme), 'system')
  assert.doesNotThrow(() => writeThemeMode('dark', blocked, KEYS.theme))
})

test('theme: 风格默认 default，可持久化 miuix', () => {
  const storage = memoryStorage()
  assert.equal(readUiStyle(storage, KEYS.uiStyle), 'default')
  assert.equal(parseUiStyle('miuix'), 'miuix')
  assert.equal(parseUiStyle('unknown'), 'default')

  writeUiStyle('miuix', storage, KEYS.uiStyle)
  assert.equal(storage.getItem(KEYS.uiStyle), 'miuix')
  assert.equal(readUiStyle(storage, KEYS.uiStyle), 'miuix')

  writeUiStyle('default', storage, KEYS.uiStyle)
  assert.equal(storage.getItem(KEYS.uiStyle), null)
  assert.equal(readUiStyle(storage, KEYS.uiStyle), 'default')

  assert.equal(readUiStyle(blocked, KEYS.uiStyle), 'default')
  assert.doesNotThrow(() => writeUiStyle('miuix', blocked, KEYS.uiStyle))
})

test('theme: 飞牛原生风格可持久化，未知值安全回落', () => {
  const storage = memoryStorage()
  assert.equal(parseUiStyle('fnos'), 'fnos')
  writeUiStyle('fnos', storage, KEYS.uiStyle)
  assert.equal(storage.getItem(KEYS.uiStyle), 'fnos')
  assert.equal(readUiStyle(storage, KEYS.uiStyle), 'fnos')
  // 未知值回落到默认风格，不能让界面进入无样式状态
  assert.equal(parseUiStyle('unknown'), 'default')
  assert.equal(parseUiStyle(''), 'default')
  assert.equal(parseUiStyle(null), 'default')
})

test('theme: 控制器按消费方提供的键读写，两个应用互不覆盖', () => {
  const a = createTheme({ keys: { theme: 'appA.theme', uiStyle: 'appA.style' }, storage: memoryStorage() })
  const b = createTheme({ keys: { theme: 'appB.theme', uiStyle: 'appB.style' }, storage: memoryStorage() })
  a.setThemeMode('dark')
  b.setThemeMode('light')
  assert.equal(a.themeMode.value, 'dark')
  assert.equal(b.themeMode.value, 'light')
  a.setUiStyle('miuix')
  assert.equal(a.uiStyle.value, 'miuix')
  assert.equal(b.uiStyle.value, 'default')
})

test('theme: 旧键只读一次，不影响当前键', () => {
  const storage = memoryStorage({ 'legacy.theme': 'dark' })
  const controller = createTheme({
    keys: { theme: 'app.theme', uiStyle: 'app.style', legacyTheme: 'legacy.theme' },
    storage,
  })
  assert.equal(controller.themeMode.value, 'dark')
  assert.equal(storage.getItem('app.theme'), null)
})

test('i18n: 语言检测、存储优先级与插值', () => {
  assert.equal(normalizeLocale('zh-Hans-CN'), 'zh-CN')
  assert.equal(normalizeLocale('en-GB'), 'en')
  assert.equal(normalizeLocale('fr-FR'), null)

  assert.equal(detectBrowserLocale(['en-US', 'zh-CN'], 'zh-CN'), 'en')
  assert.equal(detectBrowserLocale(['ja-JP', 'zh-TW'], 'en-US'), 'zh-CN')
  assert.equal(detectBrowserLocale([], 'fr-FR'), 'zh-CN')

  const storage = memoryStorage()
  assert.equal(readLocaleMode(storage, 'app.locale'), 'system')
  assert.equal(resolveInitialLocale(storage, ['en-US'], 'en-US'), 'en')
  writeStoredLocale('zh-CN', storage, 'app.locale')
  assert.equal(storage.getItem('app.locale'), 'zh-CN')
  assert.equal(readLocaleMode(storage, 'app.locale'), 'zh-CN')
  assert.equal(readStoredLocale(storage, 'app.locale'), 'zh-CN')
  assert.equal(resolveInitialLocale(storage, ['en-US'], 'en-US', 'app.locale'), 'zh-CN')
  writeStoredLocale(null, storage, 'app.locale')
  assert.equal(readLocaleMode(storage, 'app.locale'), 'system')
  assert.equal(readStoredLocale(storage, 'app.locale'), null)

  assert.equal(formatMessage('v{version} ({count})', { version: '2.3.0', count: 3 }), 'v2.3.0 (3)')
})

test('i18n: 缺失键回退到首选语言', () => {
  const i18n = createI18n({ dictionaries: DICT, storageKey: 'app.locale' })
  assert.equal(i18n.tFor('zh-CN', 'greeting', { name: '小明' }), '你好 小明')
  assert.equal(i18n.tFor('en', 'greeting', { name: 'Ada' }), 'Hello Ada')
  // 英文词典缺少的键回退到中文
  assert.equal(i18n.tFor('en', 'only'), 'Chinese only')
  // 完全不存在的键返回键本身，不抛错
  assert.equal(i18n.tFor('en', 'missing.key'), 'missing.key')
})

test('i18n: 后端错误码映射，未登记的码返回兜底文案', () => {
  const i18n = createI18n({
    dictionaries: {
      'zh-CN': { 'backend.service_started': 'QwenPaw 已启动' },
      en: { 'backend.service_started': 'QwenPaw started' },
    },
    backendCodes: CODES,
  })
  assert.equal(i18n.localizeBackendMessage('service_started', 'fallback', 'en'), 'QwenPaw started')
  assert.equal(i18n.localizeBackendMessage('service_started', 'fallback', 'zh-CN'), 'QwenPaw 已启动')
  assert.equal(i18n.localizeBackendMessage('unknown_code', 'custom detail', 'en'), 'custom detail')
  assert.equal(i18n.localizeBackendMessage(undefined, 'raw error', 'en'), 'raw error')
})
