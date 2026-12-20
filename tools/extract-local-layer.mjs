#!/usr/bin/env node
/**
 * 从消费方样式表抽出「共享层没有覆盖」的声明，生成项目本地层。
 *
 * 共享层 css/*.css 是骨架的唯一来源。消费方样式表里凡是共享层已经
 * 提供等价结果的声明都应删除，只保留本项目独有的结构差异。
 *
 * 判定按「层叠后的最终值」比较，而不是逐条声明比较：
 *   · 同一选择器在消费方可能有多条规则，后者覆盖前者；
 *   · 同一选择器可能被共享层的多条规则命中（html,body 与 body 都命中 body）；
 *   · 媒体查询上下文不同，同一选择器在不同视口下最终值也不同。
 * 逐条比对会把这些情况判错 —— 例如把移动端的 body 内边距当成顶层覆盖，
 * 把本地层里的一条顶层声明排到共享层的移动端规则之前，行为就变了。
 *
 * 判定单位是「上下文 + 单个选择器 + 属性」：分别算出消费方与共享层
 * 在该单位上的最终值，不同才需要写进本地层。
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
 * 共享层有意改进、消费方不必再自己写死这些声明。
 * 键是「选择器|属性」。
 *
 * 这些共享层版本换成了契约 token 或更好的实现，消费方保留旧写法
 * 会把改进盖掉：例如 .btn-danger 的文字色要用 --on-danger，
 * 而不是自己写 --danger-text。
 */
const SHARED_TAKES_OVER = new Set([
  '.btn-primary|color',
  '.btn-primary:hover:not(:disabled)|color',
  '.btn-danger|background',
  '.btn-danger|color',
  '.btn-danger:hover:not(:disabled)|color',
  '.brand-icon|box-shadow',
  '.terminal-body|box-shadow',
  '.upgrade-terminal-body|box-shadow',
  '.authorization-surface|background',
  '.authorization-surface-bar|border-bottom',
  '.authorization-surface-frame|background',
])

/** 规则的 at-rule 上下文键（媒体查询等）。 */
function contextKey(rule) {
  const chain = []
  let node = rule.parent
  while (node && node.type !== 'root') {
    if (node.type === 'atrule') chain.unshift(`${node.name} ${node.params ?? ''}`.trim())
    node = node.parent
  }
  return chain.join('&')
}

/** 规则的 at-rule 链（从外到内）。 */
function atRuleChain(rule) {
  const chain = []
  let node = rule.parent
  while (node && node.type !== 'root') {
    if (node.type === 'atrule') chain.unshift(node)
    node = node.parent
  }
  return chain
}

/**
 * 收集每条规则声明的属性，按「上下文|选择器」归组。
 * 组内多条规则按出现顺序记录，后者在层叠中胜出。
 */
function collect(ast) {
  const map = new Map()
  ast.walkRules((rule) => {
    const decls = {}
    rule.nodes.forEach((node) => {
      if (node.type === 'decl') decls[node.prop] = node.value
    })
    if (!Object.keys(decls).length) return
    const context = contextKey(rule)
    for (const selector of rule.selectors) {
      const key = `${context}|${selector.trim()}`
      if (!map.has(key)) map.set(key, [])
      map.get(key).push({ rule, selector: selector.trim(), decls })
    }
  })
  return map
}

/** 组内某属性的最终值（层叠结果）。 */
function finalValue(entries, property) {
  let value
  for (const entry of entries) {
    if (property in entry.decls) value = entry.decls[property]
  }
  return value
}

const argv = process.argv.slice(2)
const sharedLast = argv.includes('--shared-last')
const [input, output] = argv.filter((a) => !a.startsWith('--'))
if (!input || !output) {
  console.error('用法：node tools/extract-local-layer.mjs <消费方样式表> <输出路径>')
  process.exit(1)
}

const sharedMap = new Map()
for (const file of SHARED) {
  const ast = postcss.parse(readFileSync(resolve(root, file), 'utf8'), { from: file })
  for (const [key, entries] of collect(ast)) {
    if (!sharedMap.has(key)) sharedMap.set(key, [])
    sharedMap.get(key).push(...entries)
  }
}

const source = readFileSync(resolve(root, input), 'utf8')
const ast = postcss.parse(source, { from: input })
const consumerMap = collect(ast)

/* 共享层出现过的选择器集合（不分 at-rule 上下文）：--shared-last 用它判断
   消费方声明是否原本就被共享层覆盖。 */
const sharedHasSelectorAnywhere = new Map()
for (const [key, entries] of sharedMap) {
  for (const entry of entries) {
    if (!sharedHasSelectorAnywhere.has(entry.selector)) sharedHasSelectorAnywhere.set(entry.selector, new Set())
    const props = new Set(Object.keys(entry.decls))
    if (props.has('gap')) { props.add('row-gap'); props.add('column-gap') }
    for (const prop of props) sharedHasSelectorAnywhere.get(entry.selector).add(prop)
  }
}

/**
 * 逐「上下文|选择器」判定：消费方与共享层的最终值不同才需要保留。
 * 需要保留时写消费方的最终值 —— 那是消费方原本呈现的样子。
 */
const keepByRule = new Map()
let compared = 0
for (const [key, entries] of consumerMap) {
  const sharedEntries = sharedMap.get(key) ?? []
  const sharedProps = new Set()
  for (const entry of sharedEntries) for (const prop of Object.keys(entry.decls)) sharedProps.add(prop)

  for (const entry of entries) {
    for (const [prop, value] of Object.entries(entry.decls)) {
      compared += 1
      const anywhere = sharedHasSelectorAnywhere.get(entry.selector)
      if (sharedLast && anywhere && anywhere.has(prop)) {
        /* 共享层在某个上下文里声明过这个属性。消费方原本排在共享层之前，
           同特异性的规则靠顺序决胜，共享层赢；迁移到本地层后不能让消费方
           突然翻盘。 */
        continue
      }
      if (!sharedProps.has(prop)) {
        /* 共享层完全没有这个属性，消费方必须自己写。 */
        mark(keepByRule, entry, prop, value)
        continue
      }
      const consumerFinal = finalValue(entries, prop)
      const sharedFinal = finalValue(sharedEntries, prop)
      if (consumerFinal === sharedFinal) continue
      if (sharedLast) continue
      if (SHARED_TAKES_OVER.has(`${entry.selector}|${prop}`)) continue
      mark(keepByRule, entry, prop, consumerFinal)
    }
  }
}

function mark(map, entry, prop, value) {
  if (!map.has(entry.rule)) map.set(entry.rule, { selectors: new Set(), decls: new Map() })
  const record = map.get(entry.rule)
  record.selectors.add(entry.selector)
  record.decls.set(prop, value)
}

/* 主题 token 块由消费方的主题文件承担，不进本地层。 */
const THEME_SELECTORS = new Set([':root', ':root,html[data-theme="dark"]', 'html[data-theme="light"]'])

const out = postcss.root()
out.append(postcss.comment({
  text: '本地层：只放本项目独有的结构差异。\n共享层已提供等价结果的声明在抽取时删除；颜色一律来自主题层的 var(--*)。',
}))

/** 找到（或创建）与给定 at-rule 链对应的容器。 */
function containerFor(chain) {
  let container = out
  for (const atRule of chain) {
    const params = atRule.params ?? ''
    let next = container.nodes.find(
      (node) => node.type === 'atrule' && node.name === atRule.name && (node.params ?? '') === params,
    )
    if (!next) {
      next = postcss.atRule({ name: atRule.name, params })
      container.append(next)
    }
    container = next
  }
  return container
}

let kept = 0
ast.walkRules((rule) => {
  const record = keepByRule.get(rule)
  if (!record) return
  const selector = [...record.selectors].join(',')
  if (THEME_SELECTORS.has(selector)) return
  const clone = postcss.rule({ selector })
  for (const [prop, value] of record.decls) clone.append(postcss.decl({ prop, value }))
  containerFor(atRuleChain(rule)).append(clone)
  kept += 1
})

writeFileSync(resolve(root, output), out.toString())
console.log(`比对 ${compared} 处声明，保留 ${kept} 条本地规则`)
