#!/usr/bin/env node
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { chromium } from 'playwright'
import { checkShell } from './check-shell.mjs'
import { checkPreferences, checkTouchDialog } from './check-preferences.mjs'

const [baselineHtml, candidateHtml, outputJson] = process.argv.slice(2)
if (!baselineHtml || !candidateHtml) {
  console.error('用法：node tools/compare-computed-styles.mjs <基准HTML> <对照HTML> [输出JSON]')
  process.exit(1)
}

const origin = process.env.COMPARE_ORIGIN || 'http://qwenpaw.test'
const prefix = process.env.COMPARE_PREFIX || '/app/qwenpaw/'
const styleKey = process.env.COMPARE_STYLE_KEY || 'qwenpaw_ui_style_v1'
const themeKey = process.env.COMPARE_THEME_KEY || 'qwenpaw_theme_v2'
const scope = process.env.COMPARE_API_SCOPE || 'qp'
const viewports = [['desktop', 1440, 900], ['tablet', 768, 1024], ['mobile', 390, 844]]
const instant = Date.UTC(2026, 0, 1, 12)
const routes = {
  'kc/status': {
    owner: { uid: 0, username: 'admin' }, current_user: { uid: 0, username: 'admin' },
    authenticated: true, service: 'running',
    project: { path: '/vol1/1000/demo', writable: true, authorized: true },
    projects: [{ path: '/vol1/1000/demo', writable: true, authorized: true }],
    kimi_version: '2.10.1', engine_installed: true, error: null, native_web: true,
    web_source: 'native', workspace_available: true, workspace_message: null,
    setup_completed: true, startup: 'follow',
  },
  'kc/providers': { code: 0, data: { items: [] } },
  'kc/models': { code: 0, data: { items: [] } },
  'kc/project': { project_dirs: ['/vol1/1000/demo'] },
  'kc/web-access': { enabled: false, port: 5494, allow_external: false, listening_port: null, auth_enabled: false, password_configured: false, error: null },
  'kc/logs': { lines: [] },
  'kc/service/startup': { startup: 'follow' },
  'kc/auth/device': { status: 'idle', expires_in: null },
  'qp/status': {
    success: true, installed: true, running: true, version: '2.3.0', pid: 1234,
    port: 8000, startAt: instant / 1000 - 3600, cpu: 12.5, memKB: 1048576,
    authEnabled: true, authStatus: 'protected', install: { running: false }, autostartPaused: false,
  },
  'qp/kernel/versions': { success: true, latest_stable: '2.3.0', recommended_version: '2.3.0', versions: [{ version: '2.3.0', is_beta: false }, { version: '2.4.0b1', is_beta: true }] },
  'qp/kernel/install-status': { success: true, upgrading: false, running: false, seq: 0, instance: 'worker-a', phase: 'idle' },
  'qp/logs': { success: true, lines: ['服务日志第一行', '服务日志第二行'] },
  'qp/web-proxy/port': { success: true, port: 43126, public: false },
}
if (!routes[`${scope}/status`]) throw new Error(`未知 API 分组 ${scope}`)

async function capture(browser, file, combo, check) {
  const html = readFileSync(file, 'utf8')
  const context = await browser.newContext({
    viewport: { width: combo.width, height: combo.height }, deviceScaleFactor: 1,
    locale: 'zh-CN', colorScheme: 'light', serviceWorkers: 'block', hasTouch: combo.name === 'touch',
  })
  const errors = []
  try {
    if (scope === 'qp') await context.addCookies([{ name: 'qwenpaw_csrf', value: 'test-token', url: origin }])
    const page = await context.newPage()
    page.setDefaultTimeout(5000)
    page.on('pageerror', (error) => errors.push(error.message))
    await page.clock.setFixedTime(instant)
    await page.addInitScript(({ uiStyle, theme, styleKey, themeKey }) => {
      localStorage.setItem(styleKey, uiStyle)
      localStorage.setItem(themeKey, theme)
    }, { ...combo, styleKey, themeKey })
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url())
      if (url.origin === origin) {
        if (url.pathname === prefix) return route.fulfill({ contentType: 'text/html', body: html })
        const apiPath = url.pathname.split('/api/')[1]
        if (apiPath) {
          const payload = routes[`${scope}/${apiPath}`] ?? routes[`${scope}/${apiPath.split('/')[0]}`]
          return route.fulfill({ json: payload ?? { success: true } })
        }
        if (url.pathname.startsWith(prefix) || url.pathname.startsWith('/assets/')) {
          const relative = url.pathname.startsWith(prefix) ? url.pathname.slice(prefix.length) : url.pathname.slice(1)
          const asset = join(dirname(file), relative)
          if (relative && existsSync(asset)) return route.fulfill({ path: asset })
        }
      }
      errors.push(`资源加载失败: ${url.origin}${url.pathname}`)
      return route.abort()
    })
    await page.goto(origin + prefix)
    await page.locator('section#overview').waitFor({ state: 'visible' })
    await page.locator('.section-nav > a[data-section]').first().waitFor({ state: 'visible' })
    await page.evaluate(async () => {
      await document.fonts.ready
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      for (const animation of document.getAnimations()) {
        if (Number.isFinite(animation.effect?.getComputedTiming().endTime)) animation.finish()
      }
    })
    const actual = await page.evaluate(() => ({ ...document.documentElement.dataset }))
    if (actual.uiStyle !== combo.uiStyle || actual.theme !== combo.theme) {
      throw new Error(`data-ui-style / data-theme 预期 ${combo.uiStyle}/${combo.theme}，实际 ${actual.uiStyle}/${actual.theme}`)
    }
    if (combo.name === 'touch') {
      await checkTouchDialog(page)
      if (errors.length) throw new Error(errors.join('; '))
      return
    }
    const snapshot = await page.evaluate(snapshotStyles)
    if (contract) {
      if (check) await page.locator('.section-nav [data-section="overview"][aria-current="page"]').waitFor()
      snapshot.push(...await checkPreferences(page, { scope, styleKey, themeKey }, combo, snapshotStyles, check))
    }
    if (errors.length) throw new Error(errors.join('; '))
    return snapshot
  } catch (error) {
    throw new Error(`${file} ${combo.uiStyle}/${combo.theme}/${combo.name}: ${[...errors, error.message].join('; ')}`)
  } finally {
    await context.close()
  }
}

function snapshotStyles(selector) {
  const properties = [
    'display', 'position', 'top', 'right', 'bottom', 'left', 'width', 'height',
    'margin', 'padding', 'border', 'border-radius', 'background-color', 'color',
    'font-size', 'font-weight', 'line-height', 'letter-spacing', 'text-align',
    'flex-direction', 'flex-wrap', 'align-items', 'justify-content', 'gap',
    'grid-template-columns', 'overflow', 'box-shadow', 'opacity', 'visibility',
    'min-height', 'max-height', 'min-width', 'max-width', 'z-index', 'transform',
  ]
  const counts = new Map()
  const root = selector ? document.querySelector(selector) : document.body
  const elements = root.querySelectorAll('*')
  return Array.from(selector ? [root, ...elements] : elements, (element) => {
    const base = `${element.localName}#${element.id}.${element.getAttribute('class') || ''}`
    const ordinal = (counts.get(base) || 0) + 1
    counts.set(base, ordinal)
    const style = getComputedStyle(element)
    const computed = Object.fromEntries(properties.map(name => [name, style.getPropertyValue(name)]))
    const { x, y, width, height } = element.getBoundingClientRect()
    return [`${base} [${ordinal}]`, { computed, rect: { x, y, width, height } }]
  })
}

function compare(before, after) {
  const remaining = new Map(after)
  const diffs = []
  for (const [selector, node] of before) {
    const other = remaining.get(selector)
    if (!other) {
      diffs.push({ selector, kind: 'missing', detail: '对照里没有这个元素' })
      continue
    }
    remaining.delete(selector)
    const changed = []
    for (const [property, value] of Object.entries(node.computed)) {
      if (other.computed[property] !== value) changed.push({ property, before: value, after: other.computed[property] })
    }
    for (const [key, value] of Object.entries(node.rect)) {
      if (Math.abs(value - other.rect[key]) > 0.5) changed.push({ property: `rect.${key}`, before: value, after: other.rect[key] })
    }
    if (changed.length) diffs.push({ selector, kind: 'changed', changed })
  }
  for (const selector of remaining.keys()) diffs.push({ selector, kind: 'extra', detail: '基准里没有这个元素' })
  return diffs
}

const browser = await chromium.launch({
  headless: true, args: ['--no-sandbox'],
  executablePath: process.env.COMPARE_CHROMIUM || process.env.CHROMIUM_PATH || process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
})
const report = []
const contract = process.env.COMPARE_CONTRACT && JSON.parse(readFileSync(process.env.COMPARE_CONTRACT, 'utf8'))
const problems = new Set()
async function checkContract(page, combo) {
  const missing = await page.evaluate(required => {
    const style = getComputedStyle(document.documentElement)
    return required.filter(token => !style.getPropertyValue(token).trim())
  }, contract.required)
  if (missing.length) problems.add(`${combo.uiStyle}/${combo.theme} 缺少 token: ${missing.join(', ')}`)
  await checkShell(page, scope, combo)
}
try {
  for (const uiStyle of ['fnos', 'miuix']) {
    if (contract) {
      await capture(browser, candidateHtml, { uiStyle, theme: 'light', name: 'touch', width: 320, height: 640 })
      console.log(`${uiStyle}/touch: 320px 弹窗焦点和触控区通过`)
    }
    for (const theme of ['light', 'dark']) {
      for (const [name, width, height] of viewports) {
        const combo = { uiStyle, theme, name, width, height }
        const before = await capture(browser, baselineHtml, combo)
        const after = await capture(browser, candidateHtml, combo, contract && checkContract)
        const diffs = compare(before, after)
        const label = `${uiStyle}/${theme}/${name}`
        report.push({ combo: label, diffs })
        console.log(`${label}: ${diffs.length} 处差异`)
      }
    }
  }
} finally {
  await browser.close()
}
if (outputJson) writeFileSync(outputJson, JSON.stringify(report, null, 2))
const total = report.reduce((sum, item) => sum + item.diffs.length, 0)
console.log(`合计 ${total} 处差异`)
for (const problem of problems) console.error(problem)
if (total || problems.size) process.exitCode = 1
