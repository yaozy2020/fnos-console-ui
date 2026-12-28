import assert from 'node:assert/strict'
import { join } from 'node:path'

export async function checkPreferences(page, { scope, styleKey, themeKey }, combo, snapshot, exercise) {
  const kimi = scope === 'kc'
  const trigger = page.locator('button[aria-controls="aboutDialog"]')
  const dialog = page.locator('#aboutDialog')
  const name = `${scope}-${combo.uiStyle}-${combo.theme}-${combo.name}`
  const capture = async (label, selector) => {
    await page.locator(selector).waitFor({ state: 'visible' })
    await page.mouse.move(0, 0)
    await page.evaluate(async () => {
      await document.fonts.ready
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      for (const a of document.getAnimations()) if (Number.isFinite(a.effect?.getComputedTiming().endTime)) a.finish()
    })
    if (exercise && process.env.COMPARE_SCREENSHOTS && combo.name === 'mobile' && combo.theme === 'light' && combo.uiStyle === 'miuix') {
      await page.screenshot({ path: join(process.env.COMPARE_SCREENSHOTS, `${name}-${label}.png`) })
    }
    return (await page.evaluate(snapshot, selector)).map(([key, value]) => [`${label}: ${key}`, value])
  }
  await trigger.press('Enter')
  await dialog.waitFor({ state: 'visible' })
  assert.ok(await dialog.evaluate(el => el.matches(':modal') && el.contains(document.activeElement)))
  if (exercise) {
    await checkDialogStart(dialog)
  } else {
    await dialog.locator('.about-close-btn').focus()
    await dialog.evaluate(el => { el.scrollTop = 0 })
  }
  const about = await capture('about', '#aboutDialog[open]')
  assert.equal(await dialog.locator('details').count(), kimi ? 6 : 8)
  assert.equal(await dialog.locator('.about-links a[target="_blank"][rel~="noopener"]').count(), 2)
  if (kimi) assert.match(await dialog.locator('.about-runtime').innerText(), /2\.10\.1/)
  await dialog.locator('summary').first().press('Enter')
  assert.ok(await dialog.locator('details[open] p').isVisible())
  await page.keyboard.press('Escape')
  assert.ok(await trigger.evaluate(el => document.activeElement === el))
  const section = kimi ? 'providers' : 'configuration'
  const settings = page.locator(`.section-nav [data-section="${section}"]`)
  await settings.click()
  const appearance = await capture('appearance', kimi ? '.providers-panel > [aria-labelledby="appearance-title"]' : '.settings-group:has(#themeModeGroup)')
  if (exercise) {
    await page.locator('.section-nav [data-section="overview"]').click()
    await page.locator('section#overview').waitFor({ state: 'visible' })
    await exercise(page, combo)
  }
  if (exercise && combo.name === 'mobile') {
    await settings.click()
    const option = (kind, value) => page.locator(kimi
      ? `.theme-options input[name="${kind === 'locale' ? 'ui-locale' : kind}"][value="${value}"]`
      : `button[data-${kind}-option="${value}"]`)
    const select = async (kind, value) => {
      const control = option(kind, value)
      await control.press('Space')
      if (kimi) assert.ok(await control.isChecked())
      else assert.equal(await control.getAttribute('aria-pressed'), 'true')
    }
    const other = combo.theme === 'light' ? 'dark' : 'light'
    await select('theme', other)
    await page.evaluate(() => {
      window.systemChanged = false
      matchMedia('(prefers-color-scheme: dark)').addEventListener('change', event => {
        window.systemChanged = event.matches
      }, { once: true })
    })
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.waitForFunction(() => window.systemChanged)
    assert.equal(await page.locator('html').getAttribute('data-theme'), other)
    await select('theme', 'system')
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark', '切回跟随系统必须采用最新系统主题')
    const style = combo.uiStyle === 'miuix' ? 'fnos' : 'miuix'
    await select('ui-style', style)
    assert.equal(await page.locator('html').getAttribute('data-ui-style'), style)
    if (style === 'miuix') await checkStorage(page, { themeKey, styleKey })
    await select('locale', 'en')
    await checkFeedback(page, trigger, dialog)
  }
  return [...about, ...appearance]
}

async function checkDialogStart(dialog) {
  assert.ok(await dialog.evaluate(el => {
    const title = el.querySelector('h2').getBoundingClientRect()
    const box = el.getBoundingClientRect()
    return el.scrollTop === 0 && title.top >= box.top && title.bottom <= box.bottom
      && document.activeElement === el.querySelector('.about-close-btn')
  }), '打开关于弹窗时，标题应完整可见且焦点应在顶部关闭按钮')
}

export async function checkTouchDialog(page) {
  await page.locator('button[aria-controls="aboutDialog"]').tap()
  const dialog = page.locator('#aboutDialog[open]')
  await dialog.waitFor()
  const small = await dialog.locator('button').evaluateAll(buttons => buttons
    .filter(el => el.offsetWidth < 44 || el.offsetHeight < 44)
    .map(el => `${el.className}: ${el.offsetWidth}×${el.offsetHeight}`))
  assert.deepEqual(small, [], '触屏上的关于按钮至少需要 44×44px')
  await checkDialogStart(dialog)
  await dialog.locator('.about-close-btn').tap()
  await dialog.waitFor({ state: 'hidden' })
}

async function checkStorage(page, keys) {
  const other = await page.context().newPage()
  try {
    const url = new URL('/', page.url()).href
    await other.route(url, route => route.fulfill({ contentType: 'text/html', body: '<title>Settings</title>' }))
    await other.goto(url)
    await other.evaluate(({ themeKey, styleKey }) => {
      localStorage.setItem(themeKey, 'light')
      localStorage.setItem(styleKey, 'fnos')
    }, keys)
    await page.locator('html[data-theme="light"][data-theme-mode="light"][data-ui-style="fnos"]').waitFor()
    await other.evaluate(() => localStorage.clear())
    await page.locator('html[data-theme="dark"][data-theme-mode="system"][data-ui-style="miuix"]').waitFor()
  } finally {
    await other.close()
  }
}

async function checkFeedback(page, trigger, dialog) {
  await trigger.click()
  const copy = dialog.getByRole('button', { name: 'Copy group number' })
  const status = dialog.locator('.feedback-copy-status[role="status"]')
  await page.evaluate(() => {
    window.copies = []
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText(text) {
        window.copies.push(text)
        if (window.copies.length === 1) return new Promise(resolve => { window.finishCopy = resolve })
        return Promise.resolve()
      },
    } })
  })
  await copy.press('Enter')
  await page.evaluate(() => {
    const modal = document.querySelector('#aboutDialog')
    modal.scrollTop = modal.scrollHeight
    modal.close()
    document.querySelector('button[aria-controls="aboutDialog"]').click()
    window.finishCopy()
  })
  await checkDialogStart(dialog)
  assert.equal(await status.textContent(), '')
  await copy.press('Enter')
  assert.equal(await status.textContent(), 'Group number copied')
  assert.deepEqual(await page.evaluate(() => window.copies), ['464279226', '464279226'])
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined })
    document.execCommand = () => false
  })
  await copy.press('Enter')
  assert.ok(await status.evaluate(el => el.matches('.failed') && el.innerText.length > 0))
  assert.equal(await page.evaluate(() => getSelection().toString()), '464279226', '复制失败后应保留手动选区')
  await dialog.locator('.about-actions button').click()
  assert.ok(await trigger.evaluate(el => document.activeElement === el))
}
