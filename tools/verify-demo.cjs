// 组件预览页的浏览器验证：检查渲染、交互与移动端尺寸。
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')

function loadPlaywright() {
  const custom = process.env.PLAYWRIGHT_MODULE?.trim()
  if (custom) {
    try {
      return require(custom)
    } catch (error) {
      console.error(`无法加载 PLAYWRIGHT_MODULE=${custom}: ${error.message}`)
      process.exit(1)
    }
  }
  for (const name of ['playwright', 'playwright-core']) {
    try {
      return require(name)
    } catch {
      // Try next candidate
    }
  }
  console.error('未找到 playwright 或 playwright-core：请先运行 npm install，或通过 PLAYWRIGHT_MODULE 指定模块路径。')
  process.exit(1)
}

async function launchChromium(chromium) {
  const explicit = (process.env.CHROMIUM_PATH || process.env.COMPARE_CHROMIUM || '').trim()
  if (explicit) {
    if (!fs.existsSync(explicit)) {
      throw new Error(`指定的 Chromium 可执行文件不存在: ${explicit}（请检查 CHROMIUM_PATH / COMPARE_CHROMIUM）`)
    }
    return chromium.launch({ executablePath: explicit, args: ['--no-sandbox'] })
  }
  try {
    return await chromium.launch({ args: ['--no-sandbox'] })
  } catch (defaultError) {
    const candidates = ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome']
    let lastError = defaultError
    for (const candidate of candidates) {
      if (!fs.existsSync(candidate)) continue
      try {
        return await chromium.launch({ executablePath: candidate, args: ['--no-sandbox'] })
      } catch (err) {
        lastError = err
      }
    }
    throw new Error(
      `无法启动 Chromium（Playwright 默认浏览器与系统 Chromium 均不可用）：${lastError.message}\n` +
      '请运行 npx playwright install chromium，或通过 CHROMIUM_PATH 指定可执行文件路径。',
      { cause: lastError },
    )
  }
}

const { chromium } = loadPlaywright()
const root = path.resolve(__dirname, '..')
const dist = path.join(root, 'dist-demo')
if (!fs.existsSync(path.join(dist, 'components.html'))) {
  console.error(`预览产物不存在: ${path.join(dist, 'components.html')}，请先运行 npm run build:demo。`)
  process.exit(1)
}
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' }

// file:// 下 ES module 会被 CORS 拦截，因此用本地静态服务提供预览产物。
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent((req.url ?? '/').split('?')[0])
  const file = path.resolve(dist, '.' + (rel === '/' ? '/components.html' : rel))
  if (!file.startsWith(dist + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404).end('not found')
    return
  }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' })
  fs.createReadStream(file).pipe(res)
})

;(async () => {
  const browser = await launchChromium(chromium)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const url = `http://127.0.0.1:${server.address().port}/components.html`
  try {
    const page = await browser.newPage({ locale: 'zh-CN' })
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.goto(url)
    await page.waitForSelector('.mx-card', { timeout: 5000 })

    const counts = await page.evaluate(() => ({
      card: document.querySelectorAll('.mx-card').length,
      button: document.querySelectorAll('.mx-btn').length,
      badge: document.querySelectorAll('.mx-badge').length,
      notice: document.querySelectorAll('.mx-notice').length,
      infoRow: document.querySelectorAll('.mx-info-row').length,
      status: document.querySelectorAll('.mx-status').length,
      log: document.querySelectorAll('.mx-log__line').length,
      switch: document.querySelectorAll('.mx-switch').length,
      nav: document.querySelectorAll('.mx-nav button, .mx-nav a').length,
    }))
    console.log('rendered', JSON.stringify(counts))
    assert.ok(counts.card >= 8, 'cards missing')
    assert.ok(counts.badge >= 5, 'badges missing')
    assert.ok(counts.notice >= 3, 'notices missing')
    assert.ok(counts.infoRow >= 3, 'info rows missing')
    assert.ok(counts.status >= 1, 'status missing')
    assert.ok(counts.log === 4, 'log lines missing')
    assert.ok(counts.switch === 2, 'switches missing')

    // 开关：键盘可达并改变状态
    await page.locator('.mx-switch').first().focus()
    const before = await page.locator('.mx-switch').first().getAttribute('aria-checked')
    await page.keyboard.press('Space')
    const after = await page.locator('.mx-switch').first().getAttribute('aria-checked')
    assert.notEqual(before, after, 'switch did not toggle')

    // 提示条
    await page.locator('button:has-text("提示条")').click()
    await page.waitForSelector('.mx-toast', { timeout: 3000 })
    console.log('toast', await page.locator('.mx-toast__message').innerText())

    // 对话框：焦点陷阱与 Esc 关闭
    await page.locator('button:has-text("对话框")').click()
    await page.waitForSelector('.mx-dialog__panel', { timeout: 3000 })
    await page.keyboard.press('Escape')
    await page.waitForSelector('.mx-dialog__panel', { state: 'hidden', timeout: 3000 })

    // 确认弹窗：初始焦点落在取消键，Esc 不关闭
    await page.locator('button:has-text("确认弹窗")').click()
    await page.waitForSelector('.mx-dialog__panel', { timeout: 3000 })
    const focused = await page.evaluate(() => document.activeElement?.className ?? '')
    console.log('confirm initial focus:', focused)
    assert.ok(focused.includes('mx-confirm__cancel'), 'focus not on cancel')
    await page.keyboard.press('Escape')
    assert.equal(await page.locator('.mx-dialog__panel').isVisible(), true, 'confirm closed by Esc')
    const dangerConfirm = page.locator('.mx-confirm__ok--danger')
    await dangerConfirm.hover()
    assert.equal(await dangerConfirm.evaluate(el => getComputedStyle(el).filter), 'brightness(0.94)')
    await dangerConfirm.click()
    await page.waitForSelector('.mx-dialog__panel', { state: 'hidden', timeout: 3000 })

    // 移动端：Miuix 风格下按钮表面 38px、命中区 44px
    await page.setViewportSize({ width: 375, height: 812 })
    await page.waitForTimeout(200)
    const sizes = await page.evaluate(() => {
      const out = {}
      for (const el of document.querySelectorAll('.mx-btn')) {
        const r = el.getBoundingClientRect()
        const s = getComputedStyle(el)
        const key = el.classList.contains('mx-btn--sm') || el.classList.contains('mx-btn--xs') ? 'small' : 'normal'
        const surface = r.height - parseFloat(s.borderTopWidth) - parseFloat(s.borderBottomWidth)
        out[key] = out[key] || []
        out[key].push({ height: r.height, surface, minWidth: r.width })
      }
      return out
    })
    console.log('mobile sizes', JSON.stringify(sizes))
    for (const list of Object.values(sizes)) {
      for (const item of list) {
        assert.ok(item.height >= 44, `tap target ${item.height} < 44`)
      }
    }
    assert.ok(sizes.normal.every((i) => i.surface <= 38), 'primary surface too tall')

    await page.screenshot({ path: path.join(root, 'demo/shot-mobile.png'), fullPage: false })
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.waitForTimeout(200)
    await page.screenshot({ path: path.join(root, 'demo/shot-desktop.png'), fullPage: false })

    // 深色
    await page.evaluate(() => { document.documentElement.dataset.theme = 'dark' })
    await page.waitForTimeout(200)
    await page.screenshot({ path: path.join(root, 'demo/shot-dark.png'), fullPage: false })

    // 飞牛原生风格：结构差异生效，且与 Miuix 风格不同时命中
    await page.evaluate(() => {
      document.documentElement.dataset.theme = 'light'
      document.documentElement.dataset.uiStyle = 'fnos'
    })
    await page.waitForTimeout(200)
    const fnos = await page.evaluate(() => {
      const card = document.querySelector('.mx-card')
      const nav = document.querySelector('.mx-nav')
      const style = (el) => (el ? getComputedStyle(el) : null)
      return {
        cardRadius: style(card)?.borderRadius,
        cardShadow: style(card)?.boxShadow,
        navRadius: style(nav)?.borderRadius,
      }
    })
    console.log('fnos style', JSON.stringify(fnos))
    assert.ok(fnos.cardRadius && fnos.cardRadius !== '22px', 'fnos card radius not applied')
    await page.screenshot({ path: path.join(root, 'demo/shot-fnos.png'), fullPage: false })

    assert.deepEqual(errors, [], 'page errors')
    console.log('OK')
  } finally {
    await browser.close()
    server.close()
  }
})().catch((e) => { console.error(e); process.exitCode = 1 })
