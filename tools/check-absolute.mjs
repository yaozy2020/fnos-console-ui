#!/usr/bin/env node
// 消费方成品的绝对标准检查（与基线对比无关）：
//   1. 根节点主题属性与 color-scheme 跟随所选主题
//   2. 首帧（入口脚本执行前）已定题
//   3. 文本对比度 ≥ 4.5:1（大字 ≥ 3:1），禁用控件除外
//   4. 粗指针下可交互控件命中区 ≥ 44px（输入控件按关联 label 的较大者计）
//   5. 无横向溢出、无脚本错误、无缺失资源
//   6. 成品 CSS 里每条 -webkit-backdrop-filter 之后都有同值的标准声明
// 用法：node tools/check-absolute.mjs <dist/index.html> [--scope kc|qp] [--full] [--json <文件>]
// 环境变量：COMPARE_CHROMIUM / COMPARE_PREFIX / COMPARE_STYLE_KEY / COMPARE_THEME_KEY / COMPARE_API_SCOPE / COMPARE_ORIGIN
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { chromium } from 'playwright'
import postcss from 'postcss'

const args = process.argv.slice(2)
const distHtml = args.find((arg) => !arg.startsWith('--'))
if (!distHtml || !existsSync(distHtml)) {
  console.error('用法：node tools/check-absolute.mjs <dist/index.html> [--scope kc|qp] [--full] [--json <文件>]')
  process.exit(2)
}
const flag = (name) => args.includes(name)
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined)
const scope = option('--scope') ?? process.env.COMPARE_API_SCOPE ?? 'qp'
if (scope !== 'kc' && scope !== 'qp') {
  console.error(`未知 API 分组 ${scope}`)
  process.exit(2)
}
const prefix = process.env.COMPARE_PREFIX || (scope === 'kc' ? '/app/kimicode/' : '/app/qwenpaw/')
const styleKey = process.env.COMPARE_STYLE_KEY || (scope === 'kc' ? 'kimicode.uistyle' : 'qwenpaw_ui_style_v1')
const themeKey = process.env.COMPARE_THEME_KEY || (scope === 'kc' ? 'kimicode.theme' : 'qwenpaw_theme_v2')
const origin = process.env.COMPARE_ORIGIN || `http://${scope}.test`
const sections = scope === 'kc'
  ? ['overview', 'configuration', 'authorization', 'providers', 'plugins', 'logs']
  : ['overview', 'configuration', 'authorization', 'logs']
const viewports = flag('--full')
  ? [['desktop', 1440, 900, false], ['tablet', 768, 1024, false], ['mobile', 390, 844, true], ['narrow', 320, 640, true]]
  : [['desktop', 1440, 900, false], ['mobile', 390, 844, true]]
const instant = Date.UTC(2026, 0, 1, 12)

const routes = {
  'kc/status': {
    owner: { uid: 0, username: 'admin' }, current_user: { uid: 0, username: 'admin' },
    authenticated: true, service: 'running', project: null,
    projects: [{ path: '/vol1/1000/demo', writable: true, authorized: true }, { path: '/vol1/1000/other', writable: false, authorized: true }],
    kimi_version: '2.10.1', engine_installed: true, error: null, native_web: true,
    web_source: 'native', workspace_available: true, workspace_message: null,
    setup_completed: true, startup: 'follow', extension_instance: 'inst1',
    metrics: { pid: 4321, mem_kb: 1048576, uptime_s: 3725, cpu_ticks: 12345, clk_tck: 100 },
    health: { level: 'slow', stage: 'response', target: 'healthz', reason: 'probe_timeout', duration_seconds: 95, failures: 2, http_status: 504, probe_ms: 3000, transient_failed: true },
  },
  'kc/providers': { code: 0, data: { items: [] } },
  'kc/models': { code: 0, data: { items: [] } },
  'kc/project': { project_dirs: ['/vol1/1000/demo'] },
  'kc/web-access': { enabled: false, port: 5494, allow_external: false, listening_port: null, auth_enabled: false, password_configured: false, error: null },
  'kc/logs': { lines: ['2026-01-01 12:00:00 服务已启动', '2026-01-01 12:00:01 错误：无法连接上游服务', '2026-01-01 12:00:02 警告：重试第 2 次'] },
  'kc/service/startup': { startup: 'follow' },
  'kc/auth/device': { status: 'idle', expires_in: null },
  'kc/engines/environment': {
    host: [{ id: 'node', name: 'Node.js', available: true, path: '/usr/bin/node', version: '24.16.0', reason: null }],
    sandbox: [{ id: 'node', name: 'Node.js', available: true, path: '/vol1/@appcenter/nodejs_v24/bin/node', version: '24.16.0', reason: null }],
    sandbox_status: 'verified',
    node_installer: { available: true, path: '/vol1/@appcenter/nodejs_v24/bin/node', version: '24.16.0', reason: null },
  },
  'kc/engines/catalog': { items: [{ id: '2.10.2-node-npmjs', version: '2.10.2', source: 'official', runtime: 'node', adaptation: 'fnos-worktree-v1', download_source: 'npmjs', adapter_revision: 3, recommended_revision: 3 }] },
  // 至少两个版本：非当前版本才会渲染切换、移除按钮，命中区与对比度才覆盖得到。
  'kc/engines': { items: [{ id: '2.10.1-node-npmjs', version: '2.10.1', source: 'official', runtime: 'node', adaptation: 'fnos-worktree-v1', download_source: 'npmjs', adapter_revision: 3, recommended_revision: 3, executor_timeout_ms: 15000 }, { id: '2.10.0-node-npmjs', version: '2.10.0', source: 'official', runtime: 'node', adaptation: 'fnos-worktree-v1', download_source: 'npmmirror', adapter_revision: 2, recommended_revision: 3 }], total: 2, current: '2.10.1-node-npmjs', downloading: null },
  'kc/extensions/inst1/plugins/marketplace': { code: 0, data: { entries: [{ id: 'demo-plugin', display_name: 'Demo Plugin', short_description: '示例插件', version: '1.2.0', sha256sum: 'a'.repeat(64), update_available: false }] } },
  'kc/extensions/inst1/plugins': { code: 0, data: { plugins: [{ id: 'demo-plugin', display_name: 'Demo Plugin', short_description: '示例插件', version: '1.2.0', enabled: true, managed: false, skill_count: 1, mcp_server_count: 1, sha256sum: 'a'.repeat(64), installed: { version: '1.2.0' }, update_available: false }] } },
  'kc/extensions/inst1/mcp/servers': { code: 0, data: [{ name: 'demo-mcp', mutable: true, config: { transport: 'http', enabled: true } }] },
  'qp/status': {
    success: true, installed: true, running: true, version: '2.3.0', pid: 1234,
    port: 8000, startAt: instant / 1000 - 3600, cpu: 12.5, memKB: 1048576,
    authEnabled: true, authStatus: 'protected', install: { running: false }, autostartPaused: false,
  },
  'qp/kernel/versions': { success: true, latest_stable: '2.3.0', recommended_version: '2.3.0', adapted_versions: ['2.3.0'], versions: [{ version: '2.3.0', is_beta: false }, { version: '2.4.0b1', is_beta: true }] },
  'qp/kernel/install-status': { success: true, upgrading: false, running: false, seq: 0, instance: 'worker-a', phase: 'idle' },
  'qp/kernel/environment': { success: true, venv: true, tools: [{ name: 'python', source: 'venv', status: 'ready', version: '3.12.0' }] },
  'qp/logs': { success: true, logs: ['2026-01-01 12:00:00 服务已启动', '2026-01-01 12:00:01 错误：无法连接上游服务'] },
  'qp/web-proxy/port': { success: true, port: 43126, public: false },
  'qp/port': { success: true, port: 8000 },
  'qp/port/check': { success: true, ok: true, valid: true, port: 8000 },
  'qp/mirror': { success: true, mirror: 'https://pypi.org/simple' },
  'qp/console-addon': { success: true, revision: 'r1', selection: 'official', version: '2.3.0', current: 'official', next: 'official', pending_restart: false, unavailable: null, reason: null, official_missing: false },
  'qp/settings/status': { success: true, seq: 1, instance: 'worker-a', running: true },
  'qp/authorized-dirs/available': { success: true, paths: ['/vol1/1000/demo'], startup: [], confirm_startup: false, issues: [] },
  'qp/authorized-dirs/check': { success: true, path: '/vol1/1000/demo', readable: true, writable: true },
  'qp/workspace/project-directory/dirs': { project_dirs: [{ path: '/vol1/1000/demo', label: '演示项目' }] },
}

function resolveRoute(apiPath) {
  const parts = apiPath.split('?')[0].split('/')
  for (let i = parts.length; i > 0; i--) {
    const hit = routes[`${scope}/${parts.slice(0, i).join('/')}`]
    if (hit !== undefined) return hit
  }
  return null
}

async function open(browser, combo, { blockScripts = false } = {}) {
  const html = readFileSync(distHtml, 'utf8')
  const context = await browser.newContext({
    viewport: { width: combo.width, height: combo.height }, deviceScaleFactor: 1,
    locale: 'zh-CN', colorScheme: combo.theme, serviceWorkers: 'block', hasTouch: !!combo.touch,
  })
  const errors = []
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  page.on('pageerror', (error) => errors.push(`脚本错误：${error.message}`))
  if (scope === 'qp') await context.addCookies([{ name: 'qwenpaw_csrf', value: 'test-token', url: origin }])
  await page.clock.setFixedTime(instant)
  await page.addInitScript(({ uiStyle, theme, styleKey, themeKey }) => {
    localStorage.setItem(styleKey, uiStyle)
    localStorage.setItem(themeKey, theme)
  }, { uiStyle: combo.uiStyle, theme: combo.theme, styleKey, themeKey })
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (url.origin !== origin) return route.abort()
    if (url.pathname === prefix || url.pathname === prefix.slice(0, -1)) {
      return route.fulfill({ contentType: 'text/html', body: html })
    }
    const apiPath = url.pathname.split('/api/')[1]
    if (apiPath) {
      if (/stream|events/.test(apiPath)) return route.abort()
      const payload = resolveRoute(apiPath)
      return route.fulfill({ json: payload ?? (scope === 'qp' ? { success: true } : { code: 0, data: {} }) })
    }
    if (url.pathname.startsWith(prefix)) {
      const relative = url.pathname.slice(prefix.length)
      if (blockScripts && /\.m?js$/.test(relative)) return route.abort()
      const asset = join(dirname(distHtml), relative)
      if (relative && existsSync(asset)) return route.fulfill({ path: asset })
    }
    errors.push(`资源缺失：${url.pathname}`)
    return route.abort()
  })
  return { context, page, errors }
}

// 页面内审计：返回违反项的完整列表，由调用方按组合与分区汇总。
function auditInPage({ touch }) {
  const describe = (el) => {
    const id = el.id ? `#${el.id}` : ''
    const cls = el.getAttribute('class') ? `.${String(el.getAttribute('class')).trim().split(/\s+/).join('.')}` : ''
    return `${el.localName}${id}${cls}`
  }
  const visible = (el) => {
    const s = getComputedStyle(el)
    if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) === 0) return false
    const r = el.getBoundingClientRect()
    return r.width > 1 && r.height > 1
  }
  const parse = (c) => {
    const m = /rgba?\(([^)]+)\)/.exec(c)
    if (!m) return null
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number)
    return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]
  }
  const lum = (rgb) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }
    return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2])
  }
  const ratio = (a, b) => {
    const la = lum(a), lb = lum(b)
    const [hi, lo] = la > lb ? [la, lb] : [lb, la]
    return (hi + 0.05) / (lo + 0.05)
  }
  const blend = (fg, bg) => [0, 1, 2].map((i) => fg[i] * fg[3] + bg[i] * (1 - fg[3]))
  const effectiveBg = (el) => {
    let cur = el
    let acc = null
    while (cur && cur.nodeType === 1) {
      const bg = parse(getComputedStyle(cur).backgroundColor)
      if (bg && bg[3] > 0) {
        acc = acc ? blend(acc, bg) : bg
        if (acc[3] >= 0.999) return acc
      }
      cur = cur.parentElement
    }
    return acc ? blend(acc, [255, 255, 255, 1]) : [255, 255, 255, 1]
  }
  const cumulativeOpacity = (el) => {
    let o = 1
    let cur = el
    while (cur && cur.nodeType === 1) {
      if (getComputedStyle(cur).display === 'none') break
      o *= Number(getComputedStyle(cur).opacity)
      cur = cur.parentElement
    }
    return o
  }
  const contrast = []
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('svg, script, style, noscript, template')) continue
    if (!visible(el)) continue
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 0)) continue
    const r = el.getBoundingClientRect()
    if (r.width < 4 || r.height < 4) continue
    const s = getComputedStyle(el)
    const fg = parse(s.color)
    if (!fg) continue
    const bg = effectiveBg(el)
    const opacity = cumulativeOpacity(el)
    let color = fg[3] < 1 ? blend(fg, bg) : [fg[0], fg[1], fg[2], 1]
    if (opacity < 1) color = blend(color, bg)
    const value = ratio(color.slice(0, 3), bg.slice(0, 3))
    const size = parseFloat(s.fontSize)
    const weight = Number(s.fontWeight) || 400
    const need = size >= 24 || (size >= 18.66 && weight >= 700) ? 3 : 4.5
    if (value + 0.005 < need && !el.closest(':disabled, [aria-disabled="true"]')) {
      contrast.push({
        sel: describe(el), text: el.textContent.trim().replace(/\s+/g, ' ').slice(0, 32),
        ratio: +value.toFixed(2), need, color: s.color, bg: `rgb(${bg.slice(0, 3).map(Math.round).join(',')})`,
      })
    }
  }
  const touchTargets = []
  if (touch) {
    for (const el of document.querySelectorAll('button, a[href], input, select, textarea, summary, [role="button"], [role="switch"]')) {
      if (el.closest('svg') || el.disabled || !visible(el) || el.matches('.skip')) continue
      const r = el.getBoundingClientRect()
      const lab = el.labels && el.labels[0] ? el.labels[0].getBoundingClientRect() : null
      const width = lab ? Math.max(r.width, lab.width) : r.width
      const height = lab ? Math.max(r.height, lab.height) : r.height
      if (width < 43.5 || height < 43.5) {
        touchTargets.push({
          sel: describe(el), w: +width.toFixed(1), h: +height.toFixed(1),
          label: (el.getAttribute('aria-label') || el.textContent.trim() || el.labels?.[0]?.textContent.trim() || '').replace(/\s+/g, ' ').slice(0, 24),
        })
      }
    }
  }
  const vw = document.documentElement.clientWidth
  const overflow = []
  if (document.documentElement.scrollWidth > vw + 1) overflow.push(`页面横向溢出 ${document.documentElement.scrollWidth}px > ${vw}px`)
  const rootStyle = getComputedStyle(document.documentElement)
  return {
    root: {
      theme: document.documentElement.dataset.theme ?? null,
      style: document.documentElement.dataset.uiStyle ?? null,
      colorScheme: rootStyle.colorScheme,
    },
    contrast,
    touchTargets,
    overflow,
  }
}

function checkBuiltCss() {
  const problems = []
  const html = readFileSync(distHtml, 'utf8')
  const sheets = []
  for (const [, href] of html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g)) {
    const relative = href.startsWith(prefix) ? href.slice(prefix.length) : href.replace(/^\//, '')
    const file = join(dirname(distHtml), relative)
    if (existsSync(file)) sheets.push([relative, readFileSync(file, 'utf8')])
    else problems.push(`样式表缺失：${href}`)
  }
  for (const [, css] of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) sheets.push(['index.html', css])
  let prefixed = 0
  for (const [label, css] of sheets) {
    postcss.parse(css, { from: label }).walkRules((rule) => {
      // 同一规则里前缀声明与标准声明必须成对出现；顺序由压缩器决定，浏览器不关心。
      const standard = new Set(rule.nodes.filter((node) => node.type === 'decl' && node.prop === 'backdrop-filter').map((node) => node.value.trim()))
      for (const decl of rule.nodes) {
        if (decl.type !== 'decl' || decl.prop !== '-webkit-backdrop-filter') continue
        prefixed += 1
        if (!standard.has(decl.value.trim())) {
          problems.push(`${label}: ${rule.selector} 的 -webkit-backdrop-filter 缺少同值的标准声明`)
        }
      }
    })
  }
  return { problems, prefixed, sheets: sheets.length }
}

const problems = []
const report = { dist: distHtml, scope, combos: [] }
const note = (combo, section, kind, detail) => problems.push(`${combo}${section ? `/${section}` : ''} ${kind}：${detail}`)

const css = checkBuiltCss()
report.builtCss = { sheets: css.sheets, prefixedDeclarations: css.prefixed, problems: css.problems }
for (const problem of css.problems) problems.push(`成品 CSS ${problem}`)

const browser = await chromium.launch({
  headless: true, args: ['--no-sandbox'],
  executablePath: process.env.COMPARE_CHROMIUM || process.env.CHROMIUM_PATH || process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
})
try {
  for (const uiStyle of ['miuix', 'fnos']) {
    for (const theme of ['light', 'dark']) {
      const label = `${uiStyle}/${theme}`
      const entry = { combo: label, firstPaint: null, sections: {} }
      // 首帧：入口脚本被拦截时，根节点必须已经带上主题与风格。
      {
        const combo = { uiStyle, theme, width: 1280, height: 800 }
        const { context, page } = await open(browser, combo, { blockScripts: true })
        try {
          await page.goto(origin + prefix, { waitUntil: 'commit' })
          await page.waitForTimeout(300)
          const early = await page.evaluate(() => ({
            theme: document.documentElement.dataset.theme ?? null,
            style: document.documentElement.dataset.uiStyle ?? null,
            bodyBg: getComputedStyle(document.body).backgroundColor,
          }))
          entry.firstPaint = early
          if (early.theme !== theme || early.style !== uiStyle) {
            note(label, '', '首帧未定题', `data-theme=${early.theme} data-ui-style=${early.style}，body 背景 ${early.bodyBg}`)
          }
        } catch (error) {
          note(label, '', '首帧检查失败', error.message.split('\n')[0])
        } finally {
          await context.close()
        }
      }
      for (const [name, width, height, touch] of viewports) {
        const combo = { uiStyle, theme, name, width, height, touch }
        const viewLabel = `${label}/${name}`
        const { context, page, errors } = await open(browser, combo)
        try {
          await page.goto(origin + prefix)
          await page.locator('.main-content').first().waitFor({ state: 'visible' })
          for (const section of sections) {
            if (section !== sections[0]) {
              const link = page.locator(`.section-nav a[data-section="${section}"]`).first()
              if (await link.count()) { await link.click(); await page.waitForTimeout(400) }
            }
            await page.evaluate(async () => {
              await document.fonts.ready
              await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
            })
            const audit = await page.evaluate(auditInPage, { touch })
            entry.sections[`${name}/${section}`] = audit
            if (audit.root.theme !== theme || audit.root.style !== uiStyle) {
              note(viewLabel, section, '主题属性不符', JSON.stringify(audit.root))
            }
            if (audit.root.colorScheme !== theme) {
              note(viewLabel, section, 'color-scheme 未随主题', `期望 ${theme}，实际 ${audit.root.colorScheme}`)
            }
            for (const item of audit.contrast) {
              note(viewLabel, section, '对比度不足', `${item.ratio}:1（需 ${item.need}）${item.sel}「${item.text}」${item.color} on ${item.bg}`)
            }
            for (const item of audit.touchTargets) {
              note(viewLabel, section, '触控命中区不足', `${item.w}×${item.h} ${item.sel}「${item.label}」`)
            }
            for (const item of audit.overflow) note(viewLabel, section, '横向溢出', item)
          }
          for (const error of errors) note(viewLabel, '', '页面错误', error)
        } catch (error) {
          note(viewLabel, '', '检查中断', error.message.split('\n')[0])
        } finally {
          await context.close()
        }
      }
      report.combos.push(entry)
    }
  }
} finally {
  await browser.close()
}

report.problems = problems
const json = option('--json')
if (json) writeFileSync(json, JSON.stringify(report, null, 1))
const shown = problems.slice(0, 60)
for (const problem of shown) console.error(`  ! ${problem}`)
if (problems.length > shown.length) console.error(`  … 另有 ${problems.length - shown.length} 条`)
console.log(`${distHtml}: ${problems.length} 个问题（成品 CSS ${css.sheets} 张，${css.prefixed} 条前缀模糊声明）`)
process.exitCode = problems.length ? 1 : 0
