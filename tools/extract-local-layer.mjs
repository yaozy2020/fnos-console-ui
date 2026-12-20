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
 * 消费方原本通常排在共享层之前（改造前 KimiCode 的引入顺序是
 * 「本地 CSS → 共享层」），迁移后必须保持这个层叠语义。同一上下文里
 * 共享层与消费方声明了同一属性时，谁生效由特异性决定：共享层特异性
 * 不低于消费方时，消费方那条声明原本就是死的，抽取时应删除；消费方
 * 特异性更高时它是活的，必须保留。
 *
 * 用法：node tools/extract-local-layer.mjs [--shared-dir <目录>] <消费方样式表>... <输出路径>
 *
 * 消费方样式表可以给多个，按给定的先后顺序合并 —— 多个文件之间的层叠
 * 顺序与它们在页面里的引入顺序一致。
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
  '.brand-icon|box-shadow',
  '.terminal-body|box-shadow',
  '.upgrade-terminal-body|box-shadow',
  '.authorization-surface|background',
  '.authorization-surface-bar|border-bottom',
  '.authorization-surface-frame|background',
])

/**
 * 简写属性展开成长写属性。
 *
 * 判定要比较的是"这个属性最终由谁决定"，简写与长写必须视为同一件事：
 * 消费方写 `padding: 6px 0`、共享层写 `padding-top: 11px`，
 * 若不展开就会判成"共享层没有 padding"，把消费方的声明错当成活的。
 */
const SHORTHAND = {
  padding: ['padding-top', 'padding-right', 'padding-bottom', 'padding-left'],
  margin: ['margin-top', 'margin-right', 'margin-bottom', 'margin-left'],
  'padding-block': ['padding-top', 'padding-bottom'],
  'padding-inline': ['padding-left', 'padding-right'],
  'margin-block': ['margin-top', 'margin-bottom'],
  'margin-inline': ['margin-left', 'margin-right'],
  gap: ['row-gap', 'column-gap'],
  'border-radius': ['border-top-left-radius', 'border-top-right-radius', 'border-bottom-right-radius', 'border-bottom-left-radius'],
  inset: ['top', 'right', 'bottom', 'left'],
  overflow: ['overflow-x', 'overflow-y'],
  'border-width': ['border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width'],
  'border-style': ['border-top-style', 'border-right-style', 'border-bottom-style', 'border-left-style'],
  'border-color': ['border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color'],
  'border-block': ['border-top-width', 'border-bottom-width', 'border-top-style', 'border-bottom-style', 'border-top-color', 'border-bottom-color'],
  'border-inline': ['border-left-width', 'border-right-width', 'border-left-style', 'border-right-style', 'border-left-color', 'border-right-color'],
}

/** 展开简写：返回该声明涉及的全部长写属性。 */
function expandProps(prop) {
  return SHORTHAND[prop] ? [prop, ...SHORTHAND[prop]] : [prop]
}

/**
 * 选择器特异性：id × 10000 + 类/属性/伪类 × 100 + 元素/伪元素。
 * 只算比较需要的量级，不做完整实现（不支持 :is()/:where() 内部计数）。
 */
function specificity(selector) {
  let ids = 0
  let classes = 0
  let types = 0
  const stripped = selector.replace(/\./g, '')
  ids += (stripped.match(/#[\w-]+/g) ?? []).length
  classes += (stripped.match(/\[[^\]]*\]/g) ?? []).length
  classes += (stripped.match(/:(?!:)[a-z-]+/g) ?? []).length
  /* 伪元素算类型 */
  types += (stripped.match(/::[a-z-]+/g) ?? []).length
  const withoutPseudos = stripped.replace(/::?[a-z-]+(\([^)]*\))?/g, '')
  types += (withoutPseudos.match(/\b[a-z][a-z0-9-]*/g) ?? []).length
  return ids * 10000 + classes * 100 + types
}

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
 *
 * 简写声明会展开成长写属性一起记录，这样"消费方写 padding、共享层写
 * padding-top"能被正确比较。展开出来的长写属性标记为 shorthand，
 * 输出时仍写回原来的简写形式。
 */
function collect(ast) {
  const map = new Map()
  ast.walkRules((rule) => {
    const decls = {}
    rule.nodes.forEach((node) => {
      if (node.type !== 'decl') return
      decls[node.prop] = { value: node.value, shorthand: false, important: Boolean(node.important) }
      for (const long of expandProps(node.prop)) {
        if (long === node.prop) continue
        decls[long] = { value: node.value, shorthand: true, from: node.prop, important: Boolean(node.important) }
      }
    })
    if (!Object.keys(decls).length) return
    const context = contextKey(rule)
    for (const selector of rule.selectors) {
      const key = `${context}|${selector.trim()}`
      if (!map.has(key)) map.set(key, [])
      map.get(key).push({ rule, selector: selector.trim(), decls, spec: specificity(selector.trim()) })
    }
  })
  return map
}

/**
 * 组内某属性的最终值（层叠结果）。
 * 只在同特异性的规则之间按顺序决胜；特异性更高的规则单独处理。
 */
function finalValue(entries, property) {
  let value
  let hasImportant = false
  for (const entry of entries) {
    if (!(property in entry.decls)) continue
    const decl = entry.decls[property]
    /* important 声明不受层叠顺序影响，只看特异性。 */
    if (decl.important && !hasImportant) {
      value = decl.value
      hasImportant = true
    } else if (!hasImportant) {
      value = decl.value
    }
  }
  return value
}

/** 组内声明了该属性的最高特异性。 */
function maxSpec(entries, property) {
  let spec = -1
  for (const entry of entries) {
    if (property in entry.decls && entry.spec > spec) spec = entry.spec
  }
  return spec
}

const argv = process.argv.slice(2)
/**
 * 参照的共享层版本目录。
 *
 * 判定「消费方的声明当时是否生效」必须以消费方当时钉住的那个共享层
 * 版本为准，而不是共享层的最新版本：共享层后来新增的同名选择器
 * （如 .card-title、.btn-sm）在改造前并不存在，抽取时若以最新版为参照，
 * 会把这些原本生效的本地声明当成"会被共享层覆盖"而删掉。
 *
 * 用法：--shared-dir <目录>（内含 css/base.css、css/fnos.css、css/miuix.css）
 */
const sharedDirIndex = argv.indexOf('--shared-dir')
const sharedDir = sharedDirIndex >= 0 ? argv[sharedDirIndex + 1] : null
const positional = argv.filter((a) => !a.startsWith('--') && a !== sharedDir)
const output = positional.pop()
const inputs = positional
if (!inputs.length || !output) {
  console.error('用法：node tools/extract-local-layer.mjs [--shared-dir <目录>] <消费方样式表>... <输出路径>')
  process.exit(1)
}
const sharedRoot = sharedDir ? resolve(root, sharedDir) : root

const sharedMap = new Map()
for (const file of SHARED) {
  const ast = postcss.parse(readFileSync(resolve(sharedRoot, file), 'utf8'), { from: file })
  for (const [key, entries] of collect(ast)) {
    if (!sharedMap.has(key)) sharedMap.set(key, [])
    sharedMap.get(key).push(...entries)
  }
}

/* 多份消费方样式表按给定顺序合并，层叠语义与页面引入顺序一致。 */
const consumerMap = new Map()
const asts = []
for (const input of inputs) {
  const source = readFileSync(resolve(root, input), 'utf8')
  const parsed = postcss.parse(source, { from: input })
  asts.push(parsed)
  for (const [key, entries] of collect(parsed)) {
    if (!consumerMap.has(key)) consumerMap.set(key, [])
    consumerMap.get(key).push(...entries)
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

  for (const entry of entries) {
    for (const [prop, info] of Object.entries(entry.decls)) {
      /* 展开出来的长写属性不单独判定：它由简写声明带出来，
         判定结果与简写本身一致。 */
      if (info.shorthand) continue
      compared += 1
      const value = info.value

      if (!sharedEntries.length) {
        /* 共享层在这个上下文里没有同名选择器，消费方必须自己写。 */
        mark(keepByRule, entry, prop, value)
        continue
      }

      /* 共享层在这个上下文里有没有同名选择器声明过这个属性？ */
      let sharedDeclared = false
      let sharedSpec = -1
      let sharedFinal
      for (const sEntry of sharedEntries) {
        if (!(prop in sEntry.decls)) continue
        sharedDeclared = true
        /* 同特异性时排在后面的赢，与浏览器层叠一致。 */
        if (sEntry.spec >= sharedSpec) {
          sharedSpec = sEntry.spec
          sharedFinal = sEntry.decls[prop].value
        }
      }

      if (!sharedDeclared) {
        mark(keepByRule, entry, prop, value)
        continue
      }

      /* 消费方这一组里该属性的最终值与最高特异性。 */
      const consumerFinal = finalValue(entries, prop)
      const consumerSpec = maxSpec(entries, prop)
      /* 消费方用了 !important 而共享层没有：这条声明谁也压不住，必须保留。 */
      const consumerImportant = entries.some(
        (e) => e.decls[prop]?.important && !sharedEntries.some((se) => se.decls[prop]?.important),
      )

      if (SHARED_TAKES_OVER.has(`${entry.selector}|${prop}`)) continue

      if (consumerImportant) {
        mark(keepByRule, entry, prop, consumerFinal)
        continue
      }

      if (sharedSpec >= consumerSpec) {
        /* 共享层的特异性不低于消费方：消费方原本排在共享层之前时，
           这条声明就是死的（被共享层压住），迁移后必须继续是死的。 */
        if (consumerFinal !== sharedFinal) continue
        continue
      }

      /* 消费方特异性更高：这条声明原本就是活的，必须保留。 */
      if (consumerFinal === sharedFinal) continue
      mark(keepByRule, entry, prop, consumerFinal)
    }
  }
}

function mark(map, entry, prop, value) {
  if (!map.has(entry.rule)) map.set(entry.rule, { selectors: new Set(), decls: new Map() })
  const record = map.get(entry.rule)
  record.selectors.add(entry.selector)
  record.decls.set(prop, { value, important: Boolean(entry.decls[prop]?.important) })
}

/* 主题 token 块由消费方的主题文件承担，不进本地层。 */
const THEME_SELECTORS = new Set([':root', ':root,html[data-theme="dark"]', 'html[data-theme="light"]'])

/**
 * 输出：直接在原 AST 上原地改写，保留规则顺序与 at-rule 嵌套。
 *
 * 不能把 media 块里的规则收集到一起再输出 —— 那会改变顶层规则与
 * media 规则的前后关系。两者特异性相同时靠顺序决胜，顺序变了，
 * 同特异性的规则谁生效就变了，页面观感随之改变。
 */
let kept = 0
for (const ast of asts) {
  ast.walkRules((rule) => {
    const record = keepByRule.get(rule)
    if (!record) {
      /* 没被保留的规则整条删除：共享层已提供等价结果。 */
      rule.remove()
      return
    }
    const selector = [...record.selectors].join(',')
    if (THEME_SELECTORS.has(selector)) {
      rule.remove()
      return
    }
    /* 保留原规则在文件中的位置，只替换声明内容。 */
    rule.selectors = [...record.selectors]
    rule.removeAll()
    for (const [prop, info] of record.decls) {
      rule.append(postcss.decl({ prop, value: info.value, important: info.important }))
    }
    kept += 1
  })
  /* 去掉没有被保留任何规则的空 at-rule。 */
  ast.walkAtRules((atRule) => {
    if (atRule.nodes.length === 0) atRule.remove()
  })
}

const out = asts[0]
if (asts.length > 1) {
  for (const ast of asts.slice(1)) {
    out.append(postcss.comment({ text: `/* 合并自 ${ast.source?.input?.file ?? '另一份样式表'} */` }))
    for (const node of ast.nodes) {
      if (node.type === 'comment') continue
      out.append(node.clone())
    }
  }
}
out.prepend(postcss.comment({
  text: '本地层：只放本项目独有的结构差异。\n共享层已提供等价结果的声明在抽取时删除；颜色一律来自主题层的 var(--*)。',
}))

writeFileSync(resolve(root, output), out.toString())
console.log(`比对 ${compared} 处声明，保留 ${kept} 条本地规则`)
