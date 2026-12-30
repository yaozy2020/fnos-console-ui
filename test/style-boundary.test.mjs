import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import postcss from 'postcss'

const root = join(import.meta.dirname, '..')

test('演示主题可按当前契约重新生成且与仓库文件一致', () => {
  execFileSync(process.execPath, ['tools/gen-demo-theme.mjs', '--check'], { cwd: root })
})

test('控制台子入口导出全部组件，触控样式不引入品牌颜色或强制覆盖', () => {
  const dir = join(root, 'src/console')
  const files = readdirSync(dir).filter(name => name.endsWith('.vue')).sort()
  const entry = readFileSync(join(dir, 'index.ts'), 'utf8')
  const names = [...entry.matchAll(/export \{ default as (\w+) \} from '\.\/(\w+)\.vue'/g)].map(([, name, file]) => {
    assert.equal(name, file)
    return `${file}.vue`
  })
  assert.deepEqual(names.sort(), files)
  for (const file of files) {
    const source = readFileSync(join(dir, file), 'utf8')
    for (const [, css] of source.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) {
      postcss.parse(css).walkDecls(decl => {
        assert.ok(!decl.important && !/#[\da-f]{3,8}\b|\b(?:rgb|hsl)a?\(/i.test(decl.value), `${file}: ${decl}`)
      })
    }
  }
})

test('共享样式只依赖布局根、通用控件与主题，不绑定业务面板', () => {
  const errors = []
  const dir = join(root, 'css')
  const contract = JSON.parse(readFileSync(join(root, 'tokens.contract.json'), 'utf8'))
  const available = new Set([...contract.required, ...contract.optional])
  const references = new Set()
  for (const name of readdirSync(dir).filter(name => name.endsWith('.css'))) {
    const ast = postcss.parse(readFileSync(join(dir, name), 'utf8'))
    ast.walkDecls(decl => {
      if (decl.prop.startsWith('--')) available.add(decl.prop)
      for (const [, token] of decl.value.matchAll(/var\(\s*(--[\w-]+)\s*\)/g)) references.add(token)
      if (!['base.css', 'fnos.css', 'miuix.css'].includes(name) &&
          (decl.important || /#[\da-f]{3,8}\b|\b(?:rgb|hsl)a?\(/i.test(decl.value))) {
        errors.push(`${name}:${decl.source.start.line} ${decl}`)
      }
    })
    ast.walkRules(rule => {
      for (const selector of rule.selectors) {
        const ids = selector.match(/#[\w-]+/g) || []
        if (ids.some(id => id !== '#consoleRoot') || /\[data-mobile-(section|panel)|\.(?:engine-row|workspace-row|install-steps|authorized-dir-|authorization-surface|upgrade-|web-entry-|version-picker|log-level-)/.test(selector)) {
          errors.push(`${name}:${rule.source.start.line} ${selector}`)
        }
        const style = name.match(/(fnos|miuix)/)?.[1]
        if (style && !selector.includes(`data-ui-style="${style}"`)) errors.push(`${name}: ${selector} 未门控`)
      }
    })
  }
  for (const token of references) {
    if (!available.has(token)) errors.push(`未定义或未登记的变量：${token}`)
  }
  assert.deepEqual(errors, [])
})
