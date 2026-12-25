// MxDialog 窄屏抽屉手势：下滑关闭、小幅回弹、鼠标不触发。
// Vite 构建小型挂载页 + Playwright 派发指针事件；夹具落在 .work-dialog/（已 gitignore），结束即清理。
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import http from 'node:http'

const require = createRequire(import.meta.url)
const root = path.resolve(import.meta.dirname, '..')
const fixtureDir = path.join(root, '.work-dialog')
const fixtureDist = path.join(fixtureDir, 'dist')

let server
let browser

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

function writeFixture() {
  fs.rmSync(fixtureDir, { recursive: true, force: true })
  fs.mkdirSync(path.join(fixtureDir, 'src'), { recursive: true })
  fs.writeFileSync(path.join(fixtureDir, 'index.html'), `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>dialog fixture</title></head>
<body><div id="app"></div><script type="module" src="/src/main.ts"></script></body></html>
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
import { MxDialog } from '../../src/index'

const open = ref(true)
const events: boolean[] = []
;(window as any).__open = true
;(window as any).__events = events
;(window as any).__setOpen = (value: boolean) => { open.value = value; (window as any).__open = value }

createApp({
  render() {
    return h(MxDialog, {
      open: open.value,
      title: '确认操作',
      'onUpdate:open': (value: boolean) => { open.value = value; events.push(value); (window as any).__open = value },
    }, { default: () => h('p', '抽屉内容') })
  },
}).mount('#app')
`)
}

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
  fs.rmSync(fixtureDir, { recursive: true, force: true })
})

// 按真实节奏派发：按下、两次移动、松手之间留间隔，速度阈值才有意义。
async function drag(page, from, to, pointerType = 'touch') {
  const fire = (type, y, onWindow) => page.evaluate(({ type, y, onWindow, pointerType }) => {
    const target = document.querySelector('.mx-dialog__grabber')
    const event = new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: 7,
      pointerType,
      isPrimary: true,
      clientX: 195,
      clientY: y,
    })
    ;(onWindow ? window : target).dispatchEvent(event)
  }, { type, y, onWindow, pointerType })
  await fire('pointerdown', from, false)
  await page.waitForTimeout(60)
  await fire('pointermove', (from + to) / 2, true)
  await page.waitForTimeout(60)
  await fire('pointermove', to, true)
  await page.waitForTimeout(60)
  await fire('pointerup', to, true)
}

test('MxDialog 窄屏抽屉：小幅下滑回弹、大幅下滑关闭、鼠标不触发', async () => {
  assert.ok(fs.existsSync(path.join(fixtureDist, 'index.html')), '夹具构建产物缺失')
  const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 390, height: 844 }, hasTouch: true })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`)
  await page.waitForSelector('.mx-dialog__panel', { timeout: 5000 })

  // 拖动只从 grabber / 标题区起手：grabber 禁用浏览器默认手势
  assert.equal(
    await page.locator('.mx-dialog__grabber').evaluate((el) => getComputedStyle(el).touchAction),
    'none',
    'grabber 应禁用默认触摸手势',
  )

  // 1) 小幅下滑：回弹，保持打开
  await drag(page, 120, 160)
  await page.waitForTimeout(300)
  assert.equal(await page.evaluate(() => window.__open), true, '小幅下滑应回弹并保持打开')
  assert.equal(await page.locator('.mx-dialog__panel').count(), 1, '面板仍在')

  // 2) 大幅下滑：关闭并卸载
  await drag(page, 120, 340)
  await page.waitForTimeout(450)
  assert.equal(await page.evaluate(() => window.__open), false, '大幅下滑应关闭')
  assert.equal(await page.locator('.mx-dialog').count(), 0, '关闭后卸载')

  // 3) 重新打开后，鼠标拖动不关闭
  await page.evaluate(() => window.__setOpen(true))
  await page.waitForSelector('.mx-dialog__panel', { timeout: 5000 })
  await drag(page, 120, 340, 'mouse')
  await page.waitForTimeout(400)
  assert.equal(await page.evaluate(() => window.__open), true, '鼠标拖动不应关闭抽屉')

  assert.deepEqual(errors, [], '页面脚本错误')
  await page.close()
})
