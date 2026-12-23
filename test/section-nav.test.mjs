// MxSectionNav 实际组件夹具：Vite 构建小型挂载页 + Playwright 验证渲染与事件。
// 浏览器或构建前置缺失时明确失败（不当通过）；夹具落在 .work-test/（已被 .gitignore 忽略），结束即清理。
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import http from 'node:http'

const require = createRequire(import.meta.url)
const root = path.resolve(import.meta.dirname, '..')
const fixtureDir = path.join(root, '.work-test', 'section-nav')
const fixtureDist = path.join(fixtureDir, 'dist')

const items = [
  { id: 'overview', href: '#overview', label: '总览', icon: 'overview' },
  { id: 'configuration', href: '#configuration', label: '配置配置配置', shortLabel: '配置', icon: 'configuration' },
  { id: 'authorization', href: '#authorization', label: '授权', icon: 'authorization' },
  { id: 'logs', href: '#logs', label: '日志', icon: 'logs' },
]

function writeFixture() {
  fs.rmSync(fixtureDir, { recursive: true, force: true })
  fs.mkdirSync(path.join(fixtureDir, 'src'), { recursive: true })
  fs.writeFileSync(path.join(fixtureDir, 'index.html'), `<!doctype html>
<html><head><meta charset="utf-8"><title>section-nav fixture</title></head>
<body><div id="app"></div><div id="app-override"></div><script type="module" src="/src/main.ts"></script></body></html>
`)
  fs.writeFileSync(path.join(fixtureDir, 'vite.config.ts'), `import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  root: __dirname,
  plugins: [vue()],
  build: { outDir: 'dist' },
})
`)
  fs.writeFileSync(path.join(fixtureDir, 'src', 'main.ts'), `import { createApp, h, ref } from 'vue'
import { MxSectionNav } from '../../../src/index'
import type { SectionNavItem } from '../../../src/navigation'

const items = ${JSON.stringify(items)} as const satisfies readonly SectionNavItem[]
const active = ref<string | null>('overview')
const events: Array<{ id: string; defaultPrevented: boolean; currentTarget: string; button: number }> = []
const overrideHits: string[] = []
;(window as unknown as Record<string, unknown>).__events = events
;(window as unknown as Record<string, unknown>).__overrideHits = overrideHits

function onSelect(id: string, event: MouseEvent) {
  events.push({
    id,
    defaultPrevented: event.defaultPrevented,
    currentTarget: (event.currentTarget as Element | null)?.tagName ?? '',
    button: event.button,
  })
}

createApp({
  render() {
    return h(MxSectionNav, { items, active: active.value, navLabel: '分区导航', onSelect }, {
      brand: () => [
        h('span', { class: 'fixture-brand-icon', 'aria-hidden': 'true' }, 'B'),
        h('span', { class: 'fixture-brand-name' }, 'FIXTURE'),
      ],
    })
  },
}).mount('#app')

createApp({
  render() {
    return h(MxSectionNav, { items, active: null, navLabel: '分区导航', onSelect }, {
      icon: ({ item }: { item: SectionNavItem }) => {
        overrideHits.push(item.id)
        return h('svg', { viewBox: '0 0 24 24', class: 'fixture-icon', 'aria-hidden': 'true' }, [
          h('circle', { cx: 12, cy: 12, r: 6 }),
        ])
      },
    })
  },
}).mount('#app-override')
`)
}

function loadPlaywright() {
  try {
    return require('playwright')
  } catch {
    console.error('未找到 playwright 模块：请先 npm install。')
    process.exit(1)
  }
}

async function launchChromium(chromium) {
  const explicit = (process.env.CHROMIUM_PATH || process.env.COMPARE_CHROMIUM || '').trim()
  if (explicit) return chromium.launch({ executablePath: explicit, args: ['--no-sandbox'] })
  try {
    return await chromium.launch({ args: ['--no-sandbox'] })
  } catch (defaultError) {
    const candidates = ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome']
    let lastError = defaultError
    for (const candidate of candidates) {
      if (!fs.existsSync(candidate)) continue
      try {
        return await chromium.launch({ executablePath: candidate, args: ['--no-sandbox'] })
      } catch (err) { lastError = err }
    }
    throw new Error(`无法启动 Chromium：${lastError.message}`, { cause: lastError })
  }
}

let server
let browser

before(async () => {
  writeFixture()
  try {
    execFileSync(process.execPath, [path.join(root, 'node_modules', 'vite', 'bin', 'vite.js'), 'build', '--config', path.join(fixtureDir, 'vite.config.ts')], { cwd: root, stdio: 'pipe' })
  } catch (error) {
    throw new Error(`夹具构建失败: ${(error.stderr ?? '').toString()}
${(error.stdout ?? '').toString()}`)
  }
  const { chromium } = loadPlaywright()
  browser = await launchChromium(chromium)
  server = http.createServer((req, res) => {
    const rel = decodeURIComponent((req.url ?? '/').split('?')[0])
    const file = path.resolve(fixtureDist, '.' + (rel === '/' ? '/index.html' : rel))
    if (!file.startsWith(fixtureDist + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404).end('not found')
      return
    }
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }
    res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' })
    fs.createReadStream(file).pipe(res)
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
})

after(async () => {
  if (browser) await browser.close()
  if (server) server.close()
  fs.rmSync(path.join(root, '.work-test'), { recursive: true, force: true })
})

test('MxSectionNav 渲染与事件契约', async () => {
  assert.ok(fs.existsSync(path.join(fixtureDist, 'index.html')), '夹具构建产物缺失')
  const page = await browser.newPage({ locale: 'zh-CN' })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`)
  await page.waitForSelector('nav#mobileSectionNav.section-nav', { timeout: 5000 })

  // DOM 骨架：nav#mobileSectionNav.section-nav → .rail-brand → 直接子 a
  const navs = page.locator('nav#mobileSectionNav.section-nav')
  assert.equal(await navs.count(), 2, '两个挂载点应各渲染一个 nav')
  const first = navs.first()
  assert.equal(await first.getAttribute('aria-label'), '分区导航')

  const brand = first.locator(':scope > .rail-brand')
  assert.equal(await brand.count(), 1, '品牌槽应在 rail-brand 内')
  assert.ok(await brand.locator('.fixture-brand-name').isVisible(), '品牌槽内容缺失')

  const links = first.locator(':scope > a')
  assert.equal(await links.count(), items.length, '直接子 a 数量应等于 items')
  for (const item of items) {
    const a = first.locator(`:scope > a[data-section="${item.id}"]`)
    assert.equal(await a.getAttribute('href'), item.href, `${item.id} href 原样保留`)
  }

  // 选中态：仅 active 项有 aria-current，active 不匹配则无选中
  assert.equal(await first.locator('a[aria-current="page"]').count(), 1)
  assert.equal(await first.locator('a[aria-current="page"]').getAttribute('data-section'), 'overview')

  // 短标签项：desktop/mobile 双 span + 链接 aria-label=完整 label
  const conf = first.locator('a[data-section="configuration"]')
  assert.equal(await conf.getAttribute('aria-label'), '配置配置配置')
  assert.equal(await conf.locator('span.desktop-nav-label').innerText(), '配置配置配置')
  assert.equal(await conf.locator('span.mobile-nav-label').innerText(), '配置')

  // 无短标签项：单一无类名 span、链接无 aria-label
  const overview = first.locator('a[data-section="overview"]')
  assert.equal(await overview.getAttribute('aria-label'), null)
  const plainSpans = overview.locator(':scope > span:not([class])')
  assert.equal(await plainSpans.count(), 1, '无 shortLabel 时应只有一个无类名 span')
  assert.equal(await plainSpans.innerText(), '总览')

  // 默认图标：四枚 SVG 均为 viewBox 0 0 24 24 + aria-hidden
  assert.equal(await first.locator('a > svg[viewBox="0 0 24 24"][aria-hidden="true"]').count(), items.length)

  // 图标槽覆盖：整枚替换、无包裹元素
  const override = navs.nth(1)
  assert.equal(await override.locator('a > svg.fixture-icon').count(), items.length, '图标槽应整枚替换')
  assert.equal(await override.locator('.fixture-icon svg').count(), 0, '图标槽不得加包裹元素')
  assert.equal(await override.locator('a > svg[viewBox="0 0 24 24"]:not(.fixture-icon)').count(), 0)

  // select 事件：同步转交原事件，不 preventDefault、currentTarget 为原 a
  await page.evaluate(() => { window.__events.length = 0 })
  await first.locator('a[data-section="logs"]').click()
  await page.waitForFunction(() => window.__events.length > 0)
  const clicked = await page.evaluate(() => window.__events.at(-1))
  assert.deepEqual(clicked, { id: 'logs', defaultPrevented: false, currentTarget: 'A', button: 0 })

  // 组件无内部选中更新：点击后 aria-current 仍只在原 active 项
  assert.equal(await first.locator('a[aria-current="page"]').count(), 1)
  assert.equal(await first.locator('a[aria-current="page"]').getAttribute('data-section'), 'overview')

  // 组件不过滤修饰点击（过滤是消费端职责）
  await page.evaluate(() => { window.__events.length = 0 })
  await first.locator('a[data-section="authorization"]').click({ modifiers: ['Control'] })
  await page.waitForFunction(() => window.__events.length > 0)
  const modified = await page.evaluate(() => window.__events.at(-1))
  assert.equal(modified.id, 'authorization')
  assert.equal(modified.defaultPrevented, false)

  // Enter 原生 click：链接可聚焦，Enter 触发原生 click（不另造 KeyboardEvent）
  await page.evaluate(() => { window.__events.length = 0 })
  await first.locator('a[data-section="logs"]').focus()
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => window.__events.length > 0)
  const viaEnter = await page.evaluate(() => window.__events.at(-1))
  assert.equal(viaEnter.id, 'logs')
  assert.equal(viaEnter.button, 0)

  assert.deepEqual(errors, [], '页面脚本错误')
  await page.close()
})
