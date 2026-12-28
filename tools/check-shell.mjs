import assert from 'node:assert/strict'

export async function checkShell(page, scope, combo) {
  const sections = scope === 'kc'
    ? ['overview', 'configuration', 'authorization', 'providers', 'plugins', 'logs']
    : ['overview', 'configuration', 'authorization', 'logs']
  assert.equal(await page.locator('#consoleRoot').count(), 1, '必须只有一个挂载根')
  assert.equal(await page.locator('nav.section-nav').count(), 1, '桌面与移动共用同一个导航')
  const nav = page.locator('#consoleRoot > nav.section-nav')
  const main = page.locator('#consoleRoot > main#main.main-content')
  assert.ok(await main.isVisible())
  assert.deepEqual(await nav.locator(':scope > a').evaluateAll(links => links.map(a => a.dataset.section)), sections)
  assert.equal(await nav.locator('[aria-current="page"]').getAttribute('data-section'), 'overview')
  if (combo.width <= 768) {
    await checkBar(nav, combo.width)
    if (combo.name === 'mobile') {
      await page.setViewportSize({ width: 320, height: 640 })
      await checkBar(nav, 320)
      await page.setViewportSize({ width: combo.width, height: combo.height })
    }
  }
  const skip = page.locator('#consoleRoot > a.skip[href="#main"]')
  await skip.focus()
  await skip.press('Enter')
  assert.ok(await main.evaluate(el => el === document.activeElement), '跳转链接应聚焦 main')
  for (const section of ['authorization', 'overview']) {
    await nav.locator(`[data-section="${section}"]`).click()
    await page.waitForFunction(({ scope, section }) => {
      const focus = scope === 'kc' ? document.querySelector('main h1') : document.getElementById(section)
      return location.hash === `#${section}` && focus && focus === document.activeElement
        && document.querySelector('.section-nav [aria-current="page"]')?.dataset.section === section
    }, { scope, section })
  }
}

async function checkBar(nav, width) {
  const layout = await nav.evaluate(el => {
    const bar = el.getBoundingClientRect()
    const links = [...el.querySelectorAll('a')].map(a => a.getBoundingClientRect())
    const scroll = document.scrollingElement
    return {
      position: getComputedStyle(el).position,
      padding: parseFloat(getComputedStyle(scroll).scrollPaddingBottom),
      needed: innerHeight - bar.top,
      spare: bar.top - (document.querySelector('main').getBoundingClientRect().bottom - (scroll.scrollHeight - innerHeight - scroll.scrollTop)),
      width: scroll.scrollWidth,
      fits: bar.left >= 0 && bar.right <= innerWidth && bar.bottom <= innerHeight && links.every((box, i) =>
        box.width >= 44 && box.height >= 44 && box.y === links[0].y && box.left >= bar.left && box.right <= bar.right
        && (!i || box.left >= links[i - 1].right)),
    }
  })
  assert.ok(layout.position === 'fixed' && layout.width <= width && layout.fits && layout.padding >= layout.needed && layout.spare >= 8,
    `${width}px 底栏溢出、触控区不足或遮挡内容: ${JSON.stringify(layout)}`)
}
