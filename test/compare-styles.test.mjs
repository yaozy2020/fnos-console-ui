import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const fixture = `<script>
const root = document.documentElement
root.dataset.uiStyle = localStorage.getItem('fixture.style') || 'miuix'
root.dataset.theme = localStorage.getItem('fixture.theme') || 'light'
</script>
<nav class="section-nav"><a href="#overview" data-section="overview">Home</a></nav>
<section id="overview"><p>first</p><p>last</p></section>`

test('样式门禁验证实际主题、同类首项、非零退出和空页面', (t) => {
  const dir = mkdtempSync(join(import.meta.dirname, '../.work-compare-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const before = join(dir, 'before.html')
  const after = join(dir, 'after.html')
  const report = join(dir, 'diff.json')
  const compare = (html) => {
    writeFileSync(after, html)
    return spawnSync(process.execPath, [join(import.meta.dirname, '../tools/compare-computed-styles.mjs'), before, after, report], {
      encoding: 'utf8', env: { ...process.env, COMPARE_STYLE_KEY: 'fixture.style', COMPARE_THEME_KEY: 'fixture.theme' },
    })
  }
  writeFileSync(before, fixture)
  const changed = compare(`<style>[data-ui-style="fnos"][data-theme="dark"] p:first-child { color: red }</style>${fixture}`)
  assert.equal(changed.status, 1, changed.stderr || changed.stdout)
  const results = JSON.parse(readFileSync(report))
  assert.equal(results.length, 12)
  for (const { combo, diffs } of results) {
    assert.equal(diffs.length, combo.startsWith('fnos/dark/') ? 1 : 0, combo)
    if (diffs.length) assert.ok(diffs[0].changed.some(({ property }) => property === 'color'))
  }
  const same = compare(fixture)
  assert.equal(same.status, 0, same.stderr || same.stdout)
  const wrong = compare(fixture.replace('fixture.theme', 'unknown'))
  assert.match(wrong.stderr, /theme/)
  assert.notEqual(wrong.status, 0)
  const blank = compare('<body></body>')
  assert.notEqual(blank.status, 0)
  assert.match(blank.stderr, /overview/)
})
