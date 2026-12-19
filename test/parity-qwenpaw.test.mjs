// 行为对照：共享层实现与 QwenPaw 现有实现对同一输入必须给出相同结果。
// QwenPaw 的实现已随 1.8.0 验证，这里只比对纯函数，不碰 DOM 副作用。
import test from 'node:test'
import assert from 'node:assert/strict'
import * as sharedTheme from '../src/theme.ts'
import * as sharedI18n from '../src/i18n.ts'

const QWENPAW = '/vol2/1000/下载/qwenpaw/QwenPaw-for-fnOS/web/src'
const qTheme = await import(`${QWENPAW}/theme.ts`)
const qI18n = await import(`${QWENPAW}/i18n.ts`)
const zh = (await import(`${QWENPAW}/locales/zh-CN.ts`)).zhCN
const en = (await import(`${QWENPAW}/locales/en.ts`)).en

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial))
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)) },
    removeItem: (key) => { map.delete(key) },
  }
}

const THEME_INPUTS = [undefined, null, '', 'system', 'light', 'dark', 'bogus', 42, {}]
const STYLE_INPUTS = [undefined, null, '', 'default', 'miuix', 'fnos', 'unknown', 7]
const LOCALE_INPUTS = [
  undefined, null, '', 'zh', 'zh-CN', 'zh-Hans-CN', 'ZH-cn', 'en', 'en-GB', 'EN-us', 'fr-FR', 'ja', 42,
]

test('对照: 主题模式解析结果一致', () => {
  for (const value of THEME_INPUTS) {
    assert.equal(sharedTheme.parseThemeMode(value), qTheme.parseThemeMode(value), `parseThemeMode(${String(value)})`)
  }
})

test('对照: Miuix 风格在两边解析一致', () => {
  assert.equal(sharedTheme.parseUiStyle('miuix'), qTheme.parseUiStyle('miuix'))
})

test('对照: 风格枚举已统一为 miuix / fnos 两值', () => {
  // 共享层与 QwenPaw 都只保留 Miuix 与飞牛原生两种风格。
  // QwenPaw 接入共享层时把旧的 default 迁到 fnos，两边语义现已一致。
  for (const value of STYLE_INPUTS) {
    assert.equal(
      sharedTheme.parseUiStyle(value),
      qTheme.parseUiStyle(value),
      `parseUiStyle(${String(value)})`,
    )
  }
  assert.equal(sharedTheme.parseUiStyle('fnos'), 'fnos')
  assert.equal(sharedTheme.parseUiStyle('miuix'), 'miuix')
})

test('对照: 主题解析与下一切换结果一致', () => {
  for (const mode of ['system', 'light', 'dark']) {
    for (const dark of [true, false]) {
      assert.equal(sharedTheme.resolveTheme(mode, dark), qTheme.resolveTheme(mode, dark))
      assert.equal(sharedTheme.nextThemeMode(mode, dark), qTheme.nextThemeMode(mode, dark))
    }
  }
})

test('对照: 深浅色读写结果一致', () => {
  for (const mode of ['system', 'light', 'dark']) {
    const a = memoryStorage()
    const b = memoryStorage()
    sharedTheme.writeThemeMode(mode, a, 'k')
    qTheme.writeThemeMode(mode, b)
    assert.deepEqual(a.getItem('k'), b.getItem('qwenpaw_theme_v2'))
  }
})

test('对照: Miuix 风格落盘结果一致', () => {
  const a = memoryStorage()
  const b = memoryStorage()
  sharedTheme.writeUiStyle('miuix', a, 'k')
  qTheme.writeUiStyle('miuix', b)
  assert.deepEqual(a.getItem('k'), b.getItem('qwenpaw_ui_style_v1'))
})

test('对照: 语言归一化与浏览器检测一致', () => {
  for (const value of LOCALE_INPUTS) {
    assert.equal(sharedI18n.normalizeLocale(value), qI18n.normalizeLocale(value), `normalizeLocale(${String(value)})`)
  }
  const languageSets = [
    [['en-US', 'zh-CN'], 'zh-CN'],
    [['ja-JP', 'zh-TW'], 'en-US'],
    [[], 'fr-FR'],
    [null, null],
    [['zh'], 'zh'],
  ]
  for (const [languages, language] of languageSets) {
    assert.equal(
      sharedI18n.detectBrowserLocale(languages, language),
      qI18n.detectBrowserLocale(languages, language),
    )
  }
})

test('对照: 消息插值结果一致', () => {
  const cases = [
    ['v{version} ({count})', { version: '2.3.0', count: 3 }],
    ['{missing}', { other: 'x' }],
    ['no placeholder', {}],
    ['{a}{b}', { a: '1', b: '2' }],
  ]
  for (const [template, params] of cases) {
    assert.equal(sharedI18n.formatMessage(template, params), qI18n.formatMessage(template, params))
  }
})

test('对照: 语言存储与初始解析一致', () => {
  const a = memoryStorage()
  const b = memoryStorage()
  sharedI18n.writeStoredLocale('en', a, 'k')
  qI18n.writeStoredLocale('en', b)
  assert.deepEqual(a.getItem('k'), b.getItem('qwenpaw_locale_v1'))
  assert.equal(sharedI18n.readStoredLocale(a, 'k'), qI18n.readStoredLocale(b))
  assert.equal(sharedI18n.readLocaleMode(a, 'k'), qI18n.readLocaleMode(b))
  assert.equal(
    sharedI18n.resolveInitialLocale(a, ['en-US'], 'en-US', 'k'),
    qI18n.resolveInitialLocale(b, ['en-US'], 'en-US'),
  )
})

test('对照: 后端错误码映射结果一致', () => {
  const codes = [
    'service_started', 'port_in_use', 'csrf_refreshed',
    'native_auth_adopted_restart_required', 'unknown_code',
  ]
  const qCodes = {
    operation_in_progress: 'backend.operation_in_progress',
    recovery_pending: 'backend.recovery_pending',
    install_busy: 'backend.install_busy',
    kernel_not_installed: 'backend.kernel_not_installed',
    service_started: 'backend.service_started',
    service_already_running: 'backend.service_already_running',
    service_stopped: 'backend.service_stopped',
    service_restarted: 'backend.service_restarted',
    logs_cleared: 'backend.logs_cleared',
    install_started: 'backend.install_started',
    kernel_uninstalled: 'backend.kernel_uninstalled',
    native_auth_uninitialized: 'backend.native_auth_uninitialized',
    native_auth_mismatch: 'backend.native_auth_mismatch',
    native_auth_unconfirmed: 'backend.native_auth_unconfirmed',
    native_auth_no_ack: 'backend.native_auth_no_ack',
    mirror_saved: 'backend.mirror_saved',
    port_in_use: 'backend.port_in_use',
    web_proxy_disabled: 'backend.web_proxy_disabled',
    web_proxy_auth_required: 'backend.web_proxy_auth_required',
    web_proxy_auth_unavailable: 'backend.web_proxy_auth_unavailable',
    web_proxy_port_changed: 'backend.web_proxy_port_changed',
    csrf_refreshed: 'backend.csrf_refreshed',
    native_auth_adopted_restart_required: 'backend.native_auth_adopted_restart_required',
  }
  const shared = sharedI18n.createI18n({
    dictionaries: { 'zh-CN': zh, en },
    backendCodes: qCodes,
  })
  for (const code of codes) {
    for (const locale of ['zh-CN', 'en']) {
      assert.equal(
        shared.localizeBackendMessage(code, 'fallback', locale),
        qI18n.localizeBackendMessage(code, 'fallback', locale),
        `${code}/${locale}`,
      )
    }
  }
  assert.equal(shared.localizeBackendMessage(undefined, 'raw', 'en'), 'raw')
})
