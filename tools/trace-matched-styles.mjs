#!/usr/bin/env node
/**
 * 找出某个元素上「基线与对照」的计算样式差异由哪条规则造成。
 *
 * 逐个用例试错看不到全貌；浏览器的 matched styles 能直接指出
 * 每条命中规则来自哪个样式表的哪一行。
 *
 * 用法：node tools/trace-matched-styles.mjs <基线HTML> <对照HTML> <选择器>
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { chromium } from 'playwright'

const [baselineHtml, candidateHtml, selector] = process.argv.slice(2)
if (!baselineHtml || !candidateHtml || !selector) {
  console.error('用法：node tools/trace-matched-styles.mjs <基线HTML> <对照HTML> <选择器>')
  process.exit(1)
}

const ORIGIN = process.env.COMPARE_ORIGIN || 'http://qwenpaw.test'
const PREFIX = process.env.COMPARE_PREFIX || '/app/qwenpaw/'
const STYLE_KEY = process.env.COMPARE_STYLE_KEY || 'qwenpaw_ui_style_v1'
const THEME_KEY = process.env.COMPARE_THEME_KEY || 'qwenpaw_theme_v2'
const API_SCOPE = process.env.COMPARE_API_SCOPE || 'qp'

const ROUTES = {
  'kc/status': {
    owner: { uid: 0, username: 'admin' }, current_user: { uid: 0, username: 'admin' },
    authenticated: true, service: 'running',
    project: { path: '/vol1/1000/demo', writable: true, authorized: true },
    projects: [{ path: '/vol1/1000/demo', writable: true, authorized: true }],
    kimi_version: '2.10.1', engine_installed: true, error: null, native_web: true,
    web_source: 'native', workspace_available: true, workspace_message: null,
    setup_completed: true, startup: 'follow',
  },
  'kc/providers': { providers: [] },
  'kc/models': { models: [] },
  'kc/project': { project_dirs: ['/vol1/1000/demo'] },
  'kc/web-access': { enabled: false, port: 0, listening_port: null, auth_enabled: false, password_configured: false, error: null },
  'kc/logs': { lines: [] },
  'kc/service/startup': { startup: 'follow' },
  'kc/auth/device': { status: 'idle', expires_in: null },
  'qp/status': { success: true, installed: true, running: true, version: '2.3.0', pid: 1234, service_port: 8000, uptime: 3600, cpu: 12.5, mem_kb: 104857600, degraded: false, autostart_paused: false },
  'qp/versions': { success: true, latest_stable: '2.3.0', recommended_version: '2.3.0', versions: [{ version: '2.3.0', is_beta: false }, { version: '2.4.0b1', is_beta: true }] },
  'qp/install': { success: true, upgrading: false, running: false, seq: 0, instance: 'worker-a', phase: 'idle' },
  'qp/logs': { success: true, lines: ['服务日志第一行'] },
  'qp/proxy': { success: true, port: 43126, public: false },
}

async function trace(browser, html, assetDir, label) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()
  await page.addInitScript(({ uiStyle, theme, STYLE_KEY, THEME_KEY }) => {
    localStorage.setItem(STYLE_KEY, uiStyle)
    localStorage.setItem(THEME_KEY, theme)
  }, { uiStyle: 'miuix', theme: 'light', STYLE_KEY, THEME_KEY })
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (url.pathname === PREFIX) return route.fulfill({ contentType: 'text/html', body: html })
    const apiPath = url.pathname.split('/api/')[1]
    if (apiPath) {
      const payload = ROUTES[`${API_SCOPE}/${apiPath}`] ?? ROUTES[`${API_SCOPE}/${apiPath.split('/')[0]}`] ?? { success: true }
      return route.fulfill({ json: payload })
    }
    const segments = url.pathname.split('/').filter(Boolean)
    const relative = segments.slice(PREFIX.split('/').filter(Boolean).length).join('/')
    const file = `${assetDir}/${relative}`
    if (assetDir && relative && existsSync(file)) {
      const type = file.endsWith('.css') ? 'text/css' : 'text/javascript'
      return route.fulfill({ contentType: type, body: readFileSync(file) })
    }
    return route.fulfill({ contentType: 'text/html', body: '<html><body></body></html>' })
  })
  await page.goto(ORIGIN + PREFIX)
  await page.waitForTimeout(1500)

  const client = await page.context().newCDPSession(page)
  await client.send('DOM.enable')
  await client.send('CSS.enable')
  const { root } = await client.send('DOM.getDocument')
  const { nodeId } = await client.send('DOM.querySelector', { nodeId: root.nodeId, selector })
  if (!nodeId) {
    console.log(`${label}: 找不到 ${selector}`)
    await context.close()
    return
  }
  const matched = await client.send('CSS.getMatchedStylesForNode', { nodeId })
  const rules = []
  for (const entry of matched.matchedCSSRules ?? []) {
    const rule = entry.rule
    const style = rule.style.cssProperties.filter((p) => p.name && p.value).map((p) => `${p.name}:${p.value}${p.important ? ' !important' : ''}`)
    if (!style.length) continue
    const origin = rule.origin
    rules.push({
      selector: rule.selectorList.text,
      style: style.join('; '),
      origin: origin === 'regular' ? 'author' : origin,
      href: entry.styleSheetId,
    })
  }
  console.log(`\n=== ${label}: ${selector} ===`)
  for (const rule of rules) console.log(`  ${rule.selector} { ${rule.style} }`)
  await context.close()
}

/* 浏览器可执行文件：环境变量优先，其次 Playwright 自带的下载。
   本机 Playwright 版本与已下载的浏览器未必匹配，指定系统 chromium 更稳。 */
const launchOptions = { headless: true, args: ['--no-sandbox'] }
if (process.env.COMPARE_CHROMIUM) launchOptions.executablePath = process.env.COMPARE_CHROMIUM
const browser = await chromium.launch(launchOptions)
await trace(browser, readFileSync(baselineHtml, 'utf8'), dirname(baselineHtml), '基线')
await trace(browser, readFileSync(candidateHtml, 'utf8'), dirname(candidateHtml), '对照')
await browser.close()
