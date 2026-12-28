// MxToasts 横向滑动关闭：大幅滑出移除、小幅回弹、鼠标不触发、拖动期间暂停自动关闭。
// Vite 构建小型挂载页 + Playwright 派发指针事件；夹具落在 .work-toast/（已 gitignore），结束即清理。
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import http from 'node:http'

const require = createRequire(import.meta.url)
const root = path.resolve(import.meta.dirname, '..')
const fixtureDir = path.join(root, '.work-toast')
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
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>toast fixture</title></head>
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
  fs.writeFileSync(path.join(fixtureDir, 'src', 'main.ts'), `import { createApp, h } from 'vue'
import { MxToasts, useToast as rootToast } from 'fnos-console-ui'
import { useToast } from 'fnos-console-ui/toast'

const { push, toasts } = useToast()
;(window as any).__sameQueue = rootToast().toasts === toasts
;(window as any).__push = (input: Record<string, unknown>) => push(input as any)

createApp({
  render() {
    return h('div', [h(MxToasts)])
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

function fire(page, type, x, onWindow, pointerType = 'touch') {
  return page.evaluate(({ type, x, onWindow, pointerType }) => {
    const target = document.querySelector('.mx-toast')
    const event = new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: 9,
      pointerType,
      isPrimary: true,
      clientX: x,
      clientY: 40,
    })
    ;(onWindow ? window : target).dispatchEvent(event)
  }, { type, x, onWindow, pointerType })
}

async function swipe(page, from, to, pointerType = 'touch') {
  await fire(page, 'pointerdown', from, false, pointerType)
  await page.waitForTimeout(60)
  await fire(page, 'pointermove', (from + to) / 2, true, pointerType)
  await page.waitForTimeout(60)
  await fire(page, 'pointermove', to, true, pointerType)
  await page.waitForTimeout(60)
  await fire(page, 'pointerup', to, true, pointerType)
}

async function pushToast(page, timeout = 0) {
  await page.evaluate((timeout) => window.__push({ message: '已保存', timeout }), timeout)
  await page.waitForSelector('.mx-toast', { timeout: 5000 })
}

test('MxToasts 横向滑动：大幅滑出移除、小幅回弹、鼠标不触发、拖动期间暂停自动关闭', async () => {
  assert.ok(fs.existsSync(path.join(fixtureDist, 'index.html')), '夹具构建产物缺失')
  const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 390, height: 844 }, hasTouch: true })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`)
  assert.equal(await page.evaluate(() => window.__sameQueue), true, '根入口与子路径应共享队列')
  await pushToast(page)

  // 横向手势归组件，纵向滚动仍交给浏览器
  assert.equal(
    await page.locator('.mx-toast').evaluate((el) => getComputedStyle(el).touchAction),
    'pan-y',
    '提示条应只接管横向手势',
  )

  // 1) 小幅滑动：回弹，提示条仍在
  await swipe(page, 100, 130)
  await page.waitForTimeout(300)
  assert.equal(await page.locator('.mx-toast').count(), 1, '小幅滑动应回弹并保留')

  // 2) 大幅右滑：顺着方向滑出后移除
  await swipe(page, 100, 330)
  await page.waitForTimeout(450)
  assert.equal(await page.locator('.mx-toast').count(), 0, '大幅滑动应移除提示条')

  // 3) 鼠标拖动不触发
  await pushToast(page)
  await swipe(page, 100, 330, 'mouse')
  await page.waitForTimeout(400)
  assert.equal(await page.locator('.mx-toast').count(), 1, '鼠标拖动不应移除提示条')
  await page.evaluate(() => document.querySelector('.mx-toast__close')?.dispatchEvent(new MouseEvent('click', { bubbles: true })))
  await page.waitForTimeout(100)
  assert.equal(await page.locator('.mx-toast').count(), 0, '关闭按钮仍可用')

  // 4) 拖动期间暂停自动关闭：按住不放，提示条不会在手指下消失
  await pushToast(page, 200)
  await fire(page, 'pointerdown', 100, false)
  await page.waitForTimeout(500)
  assert.equal(await page.locator('.mx-toast').count(), 1, '按住期间不应自动关闭')
  await fire(page, 'pointerup', 110, true)
  await page.waitForTimeout(400)
  assert.equal(await page.locator('.mx-toast').count(), 0, '松手后按剩余时间关闭')

  assert.deepEqual(errors, [], '页面脚本错误')
  await page.close()
})
