// 共享层自检：node tools/check.mjs [--locales-dir <path>]
// 守卫本仓库对外承诺的八条不变量：
//   1. css/*.css 与 src/*.vue 的样式不含任何颜色字面量（颜色只能来自主题文件提供的 var(--*)）
//   2. !important 只允许出现在 css/base.css 的 [hidden] 与 @media (prefers-reduced-motion) 里
//   3. 风格层（css/miuix.css、css/fnos.css）的每条规则都以各自的 html[data-ui-style="…"] 门控
//   4. 共享层（CSS + 组件）引用但未定义的 token 必须与 tokens.contract.json 完全一致（不多不少）；
//      带兜底值的 var(--x, fallback) 视为组件自持，不进契约
//   5. package.json 的 exports / files 指向的文件真实存在
//   6. 组件导出面与 src/*.vue 一一对应（少导出或多导出的组件都会被发现）
//   7. 词典键对齐（条件检查）：共享层本身不带业务词典，仅当存在 src/locales/{zh-CN,en}.ts
//      或显式传入 --locales-dir / CHECK_LOCALES_DIR 时执行；只存在单边或显式目录缺失则报错，
//      默认仓库下不存在时显式报告 skipped，不静默忽略
//   8. 两套风格层（css/miuix.css、css/fnos.css）不得声明同名选择器，避免切换风格时同时命中
//   9. 每条标准 backdrop-filter 声明之前必须紧邻同值的 -webkit-backdrop-filter：部分 CSS 压缩器
//      （Lightning CSS）把两者当同一属性、只保留靠后的一条，标准声明写在前面会被裁掉
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import postcss from 'postcss'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const problems = []
const warnings = []

let explicitLocalesDir = process.env.CHECK_LOCALES_DIR?.trim() || ''
for (let i = 2; i < process.argv.length; i += 1) {
  const arg = process.argv[i]
  if (arg === '--locales-dir') {
    const next = process.argv[i + 1]
    if (!next || next.startsWith('--') || !next.trim()) {
      console.error('错误: --locales-dir 缺少目录路径参数（用法: --locales-dir <path> 或 --locales-dir=<path>）')
      process.exit(1)
    }
    explicitLocalesDir = next.trim()
    i += 1
  } else if (arg.startsWith('--locales-dir=')) {
    const value = arg.slice('--locales-dir='.length).trim()
    if (!value) {
      console.error('错误: --locales-dir 缺少目录路径参数（用法: --locales-dir <path> 或 --locales-dir=<path>）')
      process.exit(1)
    }
    explicitLocalesDir = value
  }
}

const CSS_FILES = ['css/base.css', 'css/miuix.css', 'css/fnos.css']
/** 风格层必须整体门控在自己的 data-ui-style 上，避免两套风格同时命中。 */
const STYLE_LAYERS = new Map([
  ['css/miuix.css', 'miuix'],
  ['css/fnos.css', 'fnos'],
])
const COMPONENT_DIR = 'src'
const COLOR_LITERAL = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|\b(?:white|black|red|blue|green|gray|grey|orange|yellow)\b/
const IMPORTANT_ALLOWED_SELECTORS = new Set(['[hidden]'])
const STYLE_BLOCK = /<style[^>]*>([\s\S]*?)<\/style>/g
const VAR_REF = /var\(\s*(--[a-zA-Z0-9-]+)\s*(,)?/g

const referenced = new Set()
const defined = new Set()
const componentReferenced = new Set()
const componentLocal = new Set()

function collectTokens(value, target, local) {
  for (const m of value.matchAll(VAR_REF)) {
    target.add(m[1])
    if (local && m[2]) local.add(m[1])
  }
}

for (const rel of CSS_FILES) {
  const file = join(root, rel)
  if (!existsSync(file)) {
    problems.push(`${rel}: 文件不存在`)
    continue
  }
  const css = readFileSync(file, 'utf8')
  const ast = postcss.parse(css, { from: rel })

  ast.walkDecls((decl) => {
    collectTokens(decl.value, referenced, null)
    if (decl.prop.startsWith('--')) defined.add(decl.prop)
    // 1. 颜色字面量（url(data:...) 里的图标不算）
    if (!decl.value.includes('url(') && COLOR_LITERAL.test(decl.value)) {
      problems.push(`${rel}: 颜色字面量 ${decl.parent.selector} { ${decl.prop}: ${decl.value} }`)
    }
    // 2. !important 白名单
    if (decl.important) {
      let inReducedMotion = false
      for (let node = decl.parent; node; node = node.parent) {
        if (node.type === 'atrule' && node.name === 'media' && /prefers-reduced-motion/.test(node.params)) inReducedMotion = true
      }
      const selector = decl.parent.type === 'rule' ? decl.parent.selector : ''
      if (!inReducedMotion && !IMPORTANT_ALLOWED_SELECTORS.has(selector)) {
        problems.push(`${rel}: 不该出现的 !important —— ${selector} { ${decl.prop} }`)
      }
    }
  })

  // 3. 风格层必须整体门控
  const styleName = STYLE_LAYERS.get(rel)
  if (styleName) {
    ast.walkRules((rule) => {
      if (!rule.selector.includes(`data-ui-style="${styleName}"`)) {
        problems.push(`${rel}: 规则未门控 —— ${rule.selector}`)
      }
    })
  }
}

// 组件样式：同样不允许颜色字面量与 !important
const componentDir = join(root, COMPONENT_DIR)
const componentFiles = existsSync(componentDir)
  ? readdirSync(componentDir).filter((name) => name.endsWith('.vue')).sort()
  : []
for (const name of componentFiles) {
  const rel = `${COMPONENT_DIR}/${name}`
  const source = readFileSync(join(root, rel), 'utf8')
  for (const block of source.matchAll(STYLE_BLOCK)) {
    const ast = postcss.parse(block[1], { from: rel })
    ast.walkDecls((decl) => {
      collectTokens(decl.value, componentReferenced, componentLocal)
      if (decl.prop.startsWith('--')) defined.add(decl.prop)
      if (!decl.value.includes('url(') && COLOR_LITERAL.test(decl.value)) {
        problems.push(`${rel}: 颜色字面量 ${decl.parent.selector} { ${decl.prop}: ${decl.value} }`)
      }
      if (decl.important) {
        problems.push(`${rel}: 组件样式不应使用 !important —— ${decl.parent.selector} { ${decl.prop} }`)
      }
    })
  }
}

// 4. token 契约
const contractPath = join(root, 'tokens.contract.json')
const needed = new Set(
  [...referenced, ...componentReferenced].filter((token) => !defined.has(token) && !componentLocal.has(token)),
)
if (!existsSync(contractPath)) {
  problems.push('tokens.contract.json: 文件不存在')
} else {
  const contract = JSON.parse(readFileSync(contractPath, 'utf8'))
  const declared = new Set([...contract.required, ...contract.optional])
  for (const token of needed) {
    if (!declared.has(token)) problems.push(`tokens.contract.json: 缺少共享层引用的 ${token}`)
  }
  for (const token of declared) {
    if (!needed.has(token)) problems.push(`tokens.contract.json: ${token} 已不再被共享层引用`)
  }
  for (const token of contract.optional) {
    if (contract.notes?.[token]) warnings.push(`${token}: ${contract.notes[token]}`)
  }
}

// 5. package.json 指向的文件必须存在
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
for (const [name, target] of Object.entries(pkg.exports ?? {})) {
  // 条件导出（types/default）要逐个核对，避免只查到一个分支。
  const targets = typeof target === 'string' ? [target] : Object.values(target ?? {});
  for (const one of targets) {
    if (!existsSync(join(root, one))) problems.push(`package.json exports ${name} -> ${one} 不存在`)
  }
}
for (const entry of pkg.files ?? []) {
  if (!existsSync(join(root, entry))) problems.push(`package.json files: ${entry} 不存在`)
}

// 6. 组件导出面必须覆盖全部组件文件
const indexSource = readFileSync(join(root, 'src/index.ts'), 'utf8')
const exported = new Set(
  [...indexSource.matchAll(/export \{ default as (\w+) \} from '\.\/([\w.]+)'/g)].map((m) => m[1]),
)
for (const name of componentFiles) {
  const component = name.replace(/\.vue$/, '')
  if (!exported.has(component)) {
    problems.push(`src/index.ts: 组件 ${component} 没有导出`)
  }
}
for (const name of exported) {
  if (!componentFiles.includes(`${name}.vue`)) {
    problems.push(`src/index.ts: 导出了不存在的组件 ${name}`)
  }
}

// 7. 词典键对齐（条件检查）：两个语言的键必须一一对应。
//    共享层本身不带业务文案，默认检查 src/locales；消费方可通过 --locales-dir 或 CHECK_LOCALES_DIR 指定目录。
const DICT_NAMES = ['zh-CN.ts', 'en.ts']
const localesDir = explicitLocalesDir ? resolve(explicitLocalesDir) : join(root, 'src/locales')
const presentDicts = DICT_NAMES.filter((name) => existsSync(join(localesDir, name)))
let localesStatus = 'skipped (共享层无本地词典 src/locales/{zh-CN,en}.ts；消费方可传 --locales-dir 或 CHECK_LOCALES_DIR)'
if (presentDicts.length === DICT_NAMES.length) {
  const keySets = DICT_NAMES.map((name) => {
    const source = readFileSync(join(localesDir, name), 'utf8')
    return new Set([...source.matchAll(/^\s*"([^"]+)":\s*"/gm)].map((m) => m[1]))
  })
  const [first, ...rest] = keySets
  for (const [index, other] of rest.entries()) {
    const missing = [...first].filter((key) => !other.has(key))
    const extra = [...other].filter((key) => !first.has(key))
    const label = join(localesDir, DICT_NAMES[index + 1])
    if (missing.length) {
      problems.push(`${label}: 缺少 ${missing.length} 个键（${missing.slice(0, 3).join(', ')}）`)
    }
    if (extra.length) {
      problems.push(`${label}: 多出 ${extra.length} 个键（${extra.slice(0, 3).join(', ')}）`)
    }
  }
  localesStatus = `checked (${localesDir})`
} else if (explicitLocalesDir) {
  const missingFiles = DICT_NAMES.filter((name) => !existsSync(join(localesDir, name)))
  problems.push(`locales 目录 ${localesDir} 缺少词典文件: ${missingFiles.join(', ')}`)
  localesStatus = `missing (${localesDir})`
} else if (presentDicts.length > 0) {
  const missingFiles = DICT_NAMES.filter((name) => !existsSync(join(localesDir, name)))
  problems.push(`src/locales 词典不完整，缺少: ${missingFiles.join(', ')}`)
  localesStatus = `incomplete (${localesDir})`
}

// 8. 两套风格层不得声明同名选择器，否则切换风格时会同时命中两套规则
const layerSelectors = new Map()
for (const [rel, styleName] of STYLE_LAYERS) {
  const file = join(root, rel)
  if (!existsSync(file)) continue
  const ast = postcss.parse(readFileSync(file, 'utf8'), { from: rel })
  const set = new Set()
  ast.walkRules((rule) => {
    for (const part of rule.selector.split(',')) {
      const key = part.trim().replace(/\s+/g, ' ')
      if (!key) continue
      set.add(key)
    }
  })
  layerSelectors.set(styleName, set)
}
const [styleA, styleB] = [...layerSelectors.keys()]
if (styleA && styleB) {
  const overlap = [...layerSelectors.get(styleA)].filter((s) => layerSelectors.get(styleB).has(s))
  if (overlap.length) {
    problems.push(`风格层 ${styleA} 与 ${styleB} 存在同名选择器（${overlap.length}）：${overlap.slice(0, 3).join(', ')}`)
  }
}

// 9. backdrop-filter 声明顺序：标准声明必须紧跟在同值的前缀声明之后
function checkBackdropOrder(ast, rel) {
  ast.walkRules((rule) => {
    const decls = rule.nodes.filter((node) => node.type === 'decl')
    decls.forEach((decl, index) => {
      if (decl.prop !== 'backdrop-filter') return
      const previous = decls[index - 1]
      if (!previous || previous.prop !== '-webkit-backdrop-filter' || previous.value.trim() !== decl.value.trim()) {
        problems.push(`${rel}: backdrop-filter 必须紧跟在同值 -webkit-backdrop-filter 之后 —— ${rule.selector} { ${decl.prop}: ${decl.value} }`)
      }
    })
  })
}
for (const rel of readdirSync(join(root, 'css')).filter((name) => name.endsWith('.css')).map((name) => `css/${name}`)) {
  checkBackdropOrder(postcss.parse(readFileSync(join(root, rel), 'utf8'), { from: rel }), rel)
}
for (const name of componentFiles) {
  const rel = `${COMPONENT_DIR}/${name}`
  for (const block of readFileSync(join(root, rel), 'utf8').matchAll(STYLE_BLOCK)) {
    checkBackdropOrder(postcss.parse(block[1], { from: rel }), rel)
  }
}

console.log(`checked: ${CSS_FILES.join(', ')}, ${componentFiles.length} component(s), 9 invariants`)
console.log(`tokens: ${defined.size} defined in shared, ${needed.size} required/optional from theme`)
console.log(`locales: ${localesStatus}`)
for (const w of warnings) console.log(`  ~ ${w}`)
if (problems.length) {
  console.log(`\n${problems.length} problem(s):`)
  for (const p of problems) console.log(`  ! ${p}`)
  process.exit(1)
}
console.log('OK')
