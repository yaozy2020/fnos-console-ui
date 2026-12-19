#!/usr/bin/env node
/**
 * 从消费方样式表抽出「共享层没有覆盖」的规则，生成项目本地层。
 *
 * 共享层 css/*.css 是骨架的唯一来源。消费方样式表里凡是共享层已经
 * 提供等价声明的规则都应删除，只保留本项目独有的结构差异。
 *
 * 用法：node tools/extract-local-layer.mjs <消费方样式表> <输出路径>
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import postcss from 'postcss'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** 共享层的三个文件构成完整的骨架。 */
const SHARED = ['css/base.css', 'css/miuix.css', 'css/fnos.css']

/**
 * 收集共享层的规则：把分组选择器拆成单个选择器，
 * 同一选择器在多处出现时合并声明（后者胜出，与实际层叠一致）。
 */
function sharedRules() {
  const map = new Map()
  for (const file of SHARED) {
    const ast = postcss.parse(readFileSync(resolve(root, file), 'utf8'), { from: file })
    ast.walkRules((rule) => {
      const decls = {}
      rule.nodes.forEach((node) => {
        if (node.type === 'decl') decls[node.prop] = node.value
      })
      for (const selector of rule.selectors) {
        const key = selector.trim()
        if (!map.has(key)) map.set(key, decls)
        else Object.assign(map.get(key), decls)
      }
    })
  }
  return map
}

/**
 * 该规则里共享层未覆盖的声明。没有未覆盖声明时返回 null（整条可删）。
 * 只保留差异声明而非整条规则：本地层整体排在共享层之后，
 * 整条复制会把共享层后续的改进一起盖掉。
 */
function localDeclarations(rule, shared) {
  const decls = rule.nodes.filter((node) => node.type === 'decl')
  if (!decls.length) return null
  const extra = []
  for (const selector of rule.selectors) {
    const known = shared.get(selector.trim())
    if (!known) {
      /* 选择器整体是本项目独有的，保留全部声明。 */
      return rule.clone()
    }
    for (const decl of decls) {
      if (known[decl.prop] !== decl.value && !extra.some((e) => e.prop === decl.prop)) {
        extra.push(decl.clone())
      }
    }
  }
  if (!extra.length) return null
  const result = postcss.rule({ selector: rule.selectors.join(',') })
  extra.forEach((decl) => result.append(decl))
  return result
}

const [input, output] = process.argv.slice(2)
if (!input || !output) {
  console.error('用法：node tools/extract-local-layer.mjs <消费方样式表> <输出路径>')
  process.exit(1)
}

const shared = sharedRules()
const source = readFileSync(resolve(root, input), 'utf8')
const ast = postcss.parse(source, { from: input })

const kept = []
const dropped = []
ast.walkRules((rule) => {
  const local = localDeclarations(rule, shared)
  if (local) kept.push(local)
  else dropped.push(rule.selectors.join(','))
})

/* 主题 token 块由消费方的主题文件承担，不进本地层。 */
const THEME_SELECTORS = [':root', ':root,html[data-theme="dark"]', 'html[data-theme="light"]']
const localRules = kept.filter((rule) => !THEME_SELECTORS.includes(rule.selectors.join(',')))
const themeRules = kept.filter((rule) => THEME_SELECTORS.includes(rule.selectors.join(',')))

const out = postcss.root()
out.append(postcss.comment({ text: '本地层：只放本项目独有的结构差异。\n共享层已提供等价声明的规则在抽取时删除；颜色一律来自主题层的 var(--*)。' }))
for (const rule of localRules) out.append(rule.clone())

writeFileSync(resolve(root, output), out.toString())
console.log(`保留 ${localRules.length} 条本地规则，删除 ${dropped.length} 条共享层已覆盖的规则`)
if (themeRules.length) {
  console.log(`注意：${themeRules.length} 条主题 token 规则需迁到主题文件（${themeRules.map((r) => r.selectors.join(',')).join(', ')}）`)
}
