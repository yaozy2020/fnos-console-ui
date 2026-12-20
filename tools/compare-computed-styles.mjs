#!/usr/bin/env node
/**
 * 计算样式对比：改造前后的控制台页面在每个「主题 × 风格 × 视口」组合下，
 * 逐元素比对全部计算样式与盒模型，列出差异。
 *
 * 共享层的验收标准是「差异必须为 0」。逐个测试用例试错看不到全貌，
 * 这个工具一次性给出完整差异清单。
 *
 * 用法：node tools/compare-computed-styles.mjs <基准HTML> <对照HTML> [输出JSON]
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { chromium } from 'playwright'

const [baselineHtml, candidateHtml, outputJson] = process.argv.slice(2)
if (!baselineHtml || !candidateHtml) {
  console.error('用法：node tools/compare-computed-styles.mjs <基准HTML> <对照HTML> [输出JSON]')
  process.exit(1)
}

/** 静态资源目录：多文件构建的 index.html 会引用同目录下的 assets/。 */
const ASSET_DIR = process.env.COMPARE_ASSET_DIR || ''

const ORIGIN = process.env.COMPARE_ORIGIN || 'http://qwenpaw.test'
const PREFIX = process.env.COMPARE_PREFIX || '/app/qwenpaw/'
const STYLE_KEY = process.env.COMPARE_STYLE_KEY || 'qwenpaw_ui_style_v1'
const THEME_KEY = process.env.COMPARE_THEME_KEY || 'qwenpaw_theme_v2'
/** API 替身的分组前缀：QwenPaw 用 qp，KimiCode 用 kc。 */
const API_SCOPE = process.env.COMPARE_API_SCOPE || 'qp'

/** 组合矩阵：两套风格 × 深浅主题 × 三个视口。 */
const COMBINATIONS = []
for (const uiStyle of ['fnos', 'miuix']) {
  for (const theme of ['light', 'dark']) {
    for (const [name, width, height] of [['desktop', 1440, 900], ['tablet', 768, 1024], ['mobile', 390, 844]]) {
      COMBINATIONS.push({ uiStyle, theme, name, width, height })
    }
  }
}

/* 控制台页面依赖后端数据；用最小替身让页面进入可渲染的稳定态。 */
/* 两个消费方的 API 结构不同：QwenPaw 用 status/versions/install 等，
   KimiCode 用 status/providers/models/project/web-access 等。
   键是 API 路径去掉 /api/ 前缀后的部分。 */
const ROUTES = {
  /* KimiCode */
  'kc/status': {
    owner: { uid: 0, username: 'admin' },
    current_user: { uid: 0, username: 'admin' },
    authenticated: true,
    service: 'running',
    project: { path: '/vol1/1000/demo', writable: true, authorized: true },
    projects: [{ path: '/vol1/1000/demo', writable: true, authorized: true }],
    kimi_version: '2.10.1',
    engine_installed: true,
    error: null,
    native_web: true,
    web_source: 'native',
    workspace_available: true,
    workspace_message: null,
    setup_completed: true,
    startup: 'follow',
  },
  'kc/providers': { providers: [] },
  'kc/models': { models: [] },
  'kc/project': { project_dirs: ['/vol1/1000/demo'] },
  'kc/web-access': { enabled: false, port: 0, listening_port: null, auth_enabled: false, password_configured: false, error: null },
  'kc/logs': { lines: [] },
  'kc/service/startup': { startup: 'follow' },
  'kc/auth/device': { status: 'idle', expires_in: null },
  /* QwenPaw */
  'qp/status': { success: true, installed: true, running: true, version: '2.3.0', pid: 1234, service_port: 8000, uptime: 3600, cpu: 12.5, mem_kb: 104857600, degraded: false, autostart_paused: false },
  'qp/versions': { success: true, latest_stable: '2.3.0', recommended_version: '2.3.0', versions: [{ version: '2.3.0', is_beta: false }, { version: '2.4.0b1', is_beta: true }] },
  'qp/install': { success: true, upgrading: false, running: false, seq: 0, instance: 'worker-a', phase: 'idle' },
  'qp/logs': { success: true, lines: ['服务日志第一行', '服务日志第二行'] },
  'qp/proxy': { success: true, port: 43126, public: false },
}

async function capture(browser, html, combo, assetDir) {
  const context = await browser.newContext({ viewport: { width: combo.width, height: combo.height }, deviceScaleFactor: 1 })
  await context.addCookies([{ name: 'qwenpaw_csrf', value: 'test-token', url: ORIGIN }])
  const page = await context.newPage()
  await page.addInitScript(({ uiStyle, theme, STYLE_KEY, THEME_KEY }) => {
    localStorage.setItem(STYLE_KEY, uiStyle)
    localStorage.setItem(THEME_KEY, theme)
  }, { uiStyle: combo.uiStyle, theme: combo.theme })
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (url.pathname === PREFIX) return route.fulfill({ contentType: 'text/html', body: html })
    const apiPath = url.pathname.split('/api/')[1]
    if (apiPath) {
      const scope = API_SCOPE
      const key = `${scope}/${apiPath}`
      const payload = ROUTES[key] ?? ROUTES[`${scope}/${apiPath.split('/')[0]}`]
      if (payload) return route.fulfill({ json: payload })
      return route.fulfill({ json: { success: true } })
    }
    /* 静态资源放行：多文件构建的 index.html 会引用同目录下的 assets/。
       构建产物目录由 assetDir 指定，缺失时原样放行（单文件构建无需资源）。 */
    if (url.pathname.startsWith('/assets/') || /\.(js|css|png|svg|woff2?)$/.test(url.pathname)) {
      if (!assetDir) return route.continue()
      /* 资源 URL 带应用前缀（如 /app/kimicode/assets/x.js），构建目录里是 assets/x.js。 */
      const segments = url.pathname.split('/').filter(Boolean)
      const relative = segments.slice(PREFIX.split('/').filter(Boolean).length).join('/')
      const file = join(assetDir, relative)
      if (!existsSync(file)) return route.continue()
      const type = file.endsWith('.css') ? 'text/css' : file.endsWith('.js') ? 'text/javascript' : 'application/octet-stream'
      return route.fulfill({ contentType: type, body: readFileSync(file) })
    }
    return route.fulfill({ contentType: 'text/html', body: '<html><body></body></html>' })
  })
  await page.goto(ORIGIN + PREFIX)
  await page.waitForTimeout(1200)
  const snapshot = await page.evaluate(() => {
    const properties = [
      'display', 'position', 'top', 'right', 'bottom', 'left', 'width', 'height',
      'margin', 'padding', 'border', 'border-radius', 'background-color', 'color',
      'font-size', 'font-weight', 'line-height', 'letter-spacing', 'text-align',
      'flex-direction', 'flex-wrap', 'align-items', 'justify-content', 'gap',
      'grid-template-columns', 'overflow', 'box-shadow', 'opacity', 'visibility',
      'min-height', 'max-height', 'min-width', 'max-width', 'z-index', 'transform',
    ]
    const nodes = Array.from(document.body.querySelectorAll('*'))
    return nodes.map((element, index) => {
      const style = getComputedStyle(element)
      const computed = {}
      for (const property of properties) computed[property] = style.getPropertyValue(property)
      const rect = element.getBoundingClientRect()
      return {
        index,
        tag: element.tagName.toLowerCase(),
        id: element.id || '',
        cls: element.getAttribute('class') || '',
        rect: {
          x: Math.round(rect.x * 100) / 100, y: Math.round(rect.y * 100) / 100,
          width: Math.round(rect.width * 100) / 100, height: Math.round(rect.height * 100) / 100,
        },
        computed,
      }
    })
  })
  await context.close()
  return snapshot
}

/* 浏览器可执行文件：环境变量优先，其次 Playwright 自带的下载。
   本机 Playwright 版本与已下载的浏览器未必匹配，指定系统 chromium 更稳。 */
const launchOptions = { headless: true, args: ['--no-sandbox'] }
if (process.env.COMPARE_CHROMIUM) launchOptions.executablePath = process.env.COMPARE_CHROMIUM
const browser = await chromium.launch(launchOptions)
const report = []
for (const combo of COMBINATIONS) {
  const before = await capture(browser, readFileSync(baselineHtml, 'utf8'), combo, dirname(baselineHtml))
  const after = await capture(browser, readFileSync(candidateHtml, 'utf8'), combo, dirname(candidateHtml))
  const key = (node) => `${node.tag}#${node.id}.${node.cls}`
  const beforeMap = new Map(before.map((n) => [key(n), n]))
  const afterMap = new Map(after.map((n) => [key(n), n]))
  const diffs = []
  for (const [selector, node] of beforeMap) {
    const other = afterMap.get(selector)
    if (!other) {
      diffs.push({ selector, kind: 'missing', detail: '对照里没有这个元素' })
      continue
    }
    const changed = []
    for (const [property, value] of Object.entries(node.computed)) {
      if (other.computed[property] !== value) {
        changed.push({ property, before: value, after: other.computed[property] })
      }
    }
    for (const key of ['x', 'y', 'width', 'height']) {
      if (Math.abs(node.rect[key] - other.rect[key]) > 0.5) {
        changed.push({ property: `rect.${key}`, before: node.rect[key], after: other.rect[key] })
      }
    }
    if (changed.length) diffs.push({ selector, kind: 'changed', changed })
  }
  for (const [selector] of afterMap) {
    if (!beforeMap.has(selector)) diffs.push({ selector, kind: 'extra', detail: '基准里没有这个元素' })
  }
  report.push({ combo: `${combo.uiStyle}/${combo.theme}/${combo.name}`, diffs })
  console.log(`${combo.uiStyle}/${combo.theme}/${combo.name}: ${diffs.length} 处差异`)
}

await browser.close()
if (outputJson) writeFileSync(outputJson, JSON.stringify(report, null, 2))
const total = report.reduce((sum, item) => sum + item.diffs.length, 0)
console.log(`\n合计 ${total} 处差异`)
