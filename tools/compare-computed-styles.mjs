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
import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'

const [baselineHtml, candidateHtml, outputJson] = process.argv.slice(2)
if (!baselineHtml || !candidateHtml) {
  console.error('用法：node tools/compare-computed-styles.mjs <基准HTML> <对照HTML> [输出JSON]')
  process.exit(1)
}

const ORIGIN = 'http://qwenpaw.test'
const PREFIX = '/app/qwenpaw/'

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
const ROUTES = {
  'status': { success: true, installed: true, running: true, version: '2.3.0', pid: 1234, service_port: 8000, uptime: 3600, cpu: 12.5, mem_kb: 104857600, degraded: false, autostart_paused: false },
  'versions': { success: true, latest_stable: '2.3.0', recommended_version: '2.3.0', versions: [{ version: '2.3.0', is_beta: false }, { version: '2.4.0b1', is_beta: true }] },
  'install': { success: true, upgrading: false, running: false, seq: 0, instance: 'worker-a', phase: 'idle' },
  'logs': { success: true, lines: ['服务日志第一行', '服务日志第二行'] },
  'proxy': { success: true, port: 43126, public: false },
}

async function capture(browser, html, combo) {
  const context = await browser.newContext({ viewport: { width: combo.width, height: combo.height }, deviceScaleFactor: 1 })
  await context.addCookies([{ name: 'qwenpaw_csrf', value: 'test-token', url: ORIGIN }])
  const page = await context.newPage()
  await page.addInitScript(({ uiStyle, theme }) => {
    localStorage.setItem('qwenpaw_ui_style_v1', uiStyle)
    localStorage.setItem('qwenpaw_theme_v2', theme)
  }, { uiStyle: combo.uiStyle, theme: combo.theme })
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (url.pathname === PREFIX) return route.fulfill({ contentType: 'text/html', body: html })
    for (const [name, payload] of Object.entries(ROUTES)) {
      if (url.pathname.includes(`/api/${name}`)) {
        return route.fulfill({ json: payload })
      }
    }
    if (url.pathname.includes('/api/')) {
      return route.fulfill({ json: { success: true } })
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

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] })
const report = []
for (const combo of COMBINATIONS) {
  const before = await capture(browser, readFileSync(baselineHtml, 'utf8'), combo)
  const after = await capture(browser, readFileSync(candidateHtml, 'utf8'), combo)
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
