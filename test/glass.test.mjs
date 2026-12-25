// 玻璃材质：默认关闭，data-glass="on" 时只作用于 Miuix 悬浮胶囊底栏与下拉浮层。
// Vite 构建小型挂载页 + Playwright 读计算样式；夹具落在 .work-glass/（已 gitignore），结束即清理。
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import http from 'node:http'

const require = createRequire(import.meta.url)
const root = path.resolve(import.meta.dirname, '..')
const fixtureDir = path.join(root, '.work-glass')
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
<html lang="zh-CN" data-theme="light" data-ui-style="miuix"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>glass fixture</title></head>
<body><div id="app"></div><script type="module" src="/src/main.ts"></script></body></html>
`)
  fs.writeFileSync(path.join(fixtureDir, 'vite.config.ts'), `import { defineConfig } from 'vite'

export default defineConfig({
  root: __dirname,
  build: { outDir: 'dist' },
})
`)
  fs.writeFileSync(path.join(fixtureDir, 'src', 'main.ts'), `import '../../css/base.css'
import '../../css/miuix.css'
import '../../demo/theme.css'

document.getElementById('app')!.innerHTML = \`
  <nav id="mobileSectionNav" class="section-nav" aria-label="分区导航">
    <a href="#a" aria-current="page">概览</a><a href="#b">配置</a>
  </nav>
  <div class="history-dropdown show" id="dd">选项</div>
\`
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

test('玻璃：默认关闭，data-glass="on" 时只作用于胶囊底栏与下拉浮层', async () => {
  assert.ok(fs.existsSync(path.join(fixtureDist, 'index.html')), '夹具构建产物缺失')
  const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 390, height: 844 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`)
  await page.waitForSelector('#mobileSectionNav.section-nav', { timeout: 5000 })

  const styles = () => page.evaluate(() => ({
    nav: getComputedStyle(document.querySelector('#mobileSectionNav')).backgroundColor,
    navBlur: getComputedStyle(document.querySelector('#mobileSectionNav')).backdropFilter,
    dropdown: getComputedStyle(document.querySelector('#dd')).backgroundColor,
    dropdownBlur: getComputedStyle(document.querySelector('#dd')).backdropFilter,
    card: getComputedStyle(document.querySelector('#dd')).borderColor,
  }))

  // 1) 默认关闭：底栏与浮层用不透明表面 token
  const off = await styles()
  assert.equal(off.nav, 'rgb(255, 255, 255)', '默认底栏应是 --tabbar-bg')
  assert.equal(off.dropdown, 'rgb(243, 244, 246)', '默认浮层应是 --token-bg')
  assert.ok(!off.navBlur.includes('blur(20px)'), '默认不应用玻璃模糊')

  // 2) 打开：色层、描边与模糊来自 --glass-*
  await page.evaluate(() => { document.documentElement.dataset.glass = 'on' })
  const on = await styles()
  assert.equal(on.nav, 'rgba(255, 255, 255, 0.72)', '底栏应使用 --glass-tint')
  assert.equal(on.dropdown, 'rgba(255, 255, 255, 0.72)', '浮层应使用 --glass-tint')
  assert.ok(on.navBlur.includes('blur(20px)'), '底栏应使用 --glass-blur')
  assert.ok(on.dropdownBlur.includes('blur(20px)'), '浮层应使用 --glass-blur')
  assert.equal(on.card, 'rgba(255, 255, 255, 0.5)', '描边应使用 --glass-stroke')

  // 3) 静态守卫：减少透明度与不支持模糊时都要回退
  const css = fs.readFileSync(path.join(root, 'css', 'miuix.css'), 'utf8')
  assert.ok(css.includes('@media (prefers-reduced-transparency: reduce)'), '缺少减少透明度回退')
  assert.ok(css.includes('@supports not ((backdrop-filter: blur(1px))'), '缺少不支持模糊回退')
  const guard = css.slice(css.indexOf('@media (prefers-reduced-transparency: reduce)'))
  assert.ok(guard.includes('html[data-ui-style="miuix"][data-glass="on"] .section-nav'), '回退未覆盖底栏')
  assert.ok(guard.includes('html[data-ui-style="miuix"][data-glass="on"] .history-dropdown'), '回退未覆盖浮层')

  assert.deepEqual(errors, [], '页面脚本错误')
  await page.close()
})
