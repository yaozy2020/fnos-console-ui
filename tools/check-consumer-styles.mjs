#!/usr/bin/env node
// 消费方样式所有权检查：
//   1. 除 styles/theme.css 外，消费方样式（CSS 与 .vue 的 <style>）不得出现颜色字面量
//   2. var(--x, 回退值) 里的 --x 必须在消费方或共享层有定义，否则回退值就是硬编码
// 用法：node tools/check-consumer-styles.mjs <消费方 web/src 目录> [--shared <共享层根目录>] [--json <文件>]
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import postcss from 'postcss'

const args = process.argv.slice(2)
const sourceDir = args.find((arg) => !arg.startsWith('--'))
if (!sourceDir || !existsSync(sourceDir)) {
  console.error('用法：node tools/check-consumer-styles.mjs <消费方 web/src 目录> [--shared <共享层根目录>] [--json <文件>]')
  process.exit(2)
}
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined)
const sharedRoot = resolve(option('--shared') ?? fileURLToPath(new URL('../', import.meta.url)))
const COLOR_LITERAL = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|\b(?:white|black|red|blue|green|gray|grey|orange|yellow)\b/
const STYLE_BLOCK = /<style[^>]*>([\s\S]*?)<\/style>/g

function walk(dir, filter, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) walk(path, filter, out)
    else if (filter(path)) out.push(path)
  }
  return out
}

// 返回 [{ file, css }]：CSS 文件整篇，Vue 文件逐个 <style> 块
function styleSources(root) {
  const sources = []
  for (const file of walk(root, (path) => path.endsWith('.css'))) {
    sources.push({ file, css: readFileSync(file, 'utf8') })
  }
  for (const file of walk(root, (path) => path.endsWith('.vue'))) {
    const text = readFileSync(file, 'utf8')
    for (const [, css] of text.matchAll(STYLE_BLOCK)) sources.push({ file, css })
  }
  return sources
}

function definedTokens(sources) {
  const defined = new Set()
  for (const { css } of sources) {
    postcss.parse(css).walkDecls((decl) => { if (decl.prop.startsWith('--')) defined.add(decl.prop) })
  }
  return defined
}

const sharedDefined = definedTokens(styleSources(sharedRoot).filter(({ file }) => /[\\/](css|src)[\\/]/.test(file)))
const own = styleSources(resolve(sourceDir))
const ownDefined = definedTokens(own)
const problems = []

for (const { file, css } of own) {
  const label = relative(resolve(sourceDir), file)
  const isTheme = /[\\/]styles[\\/]theme\.css$/.test(file)
  postcss.parse(css, { from: label }).walkDecls((decl) => {
    // 先去掉自定义属性名本身：--health-orange-bg 里的 orange 不是颜色字面量。
    const probe = decl.value.replace(/--[\w-]+/g, '')
    if (!isTheme && !decl.value.includes('url(') && COLOR_LITERAL.test(probe)) {
      problems.push(`${label}:${decl.source.start.line} 颜色字面量 ${decl.parent.selector ?? ''} { ${decl.prop}: ${decl.value} }`)
    }
    for (const [, token, fallback] of decl.value.matchAll(/var\(\s*(--[\w-]+)\s*,\s*([^)]*)\)/g)) {
      if (ownDefined.has(token) || sharedDefined.has(token)) continue
      problems.push(`${label}:${decl.source.start.line} ${token} 未在消费方或共享层定义，回退值「${fallback.trim()}」是硬编码`)
    }
  })
}

const json = option('--json')
if (json) writeFileSync(json, JSON.stringify({ source: sourceDir, shared: sharedRoot, problems }, null, 1))
for (const problem of problems.slice(0, 60)) console.error(`  ! ${problem}`)
if (problems.length > 60) console.error(`  … 另有 ${problems.length - 60} 条`)
console.log(`${sourceDir}: ${problems.length} 个问题（检查 ${own.length} 个样式来源，共享层定义 ${sharedDefined.size} 个 token）`)
process.exitCode = problems.length ? 1 : 0
