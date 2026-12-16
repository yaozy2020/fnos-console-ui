// 共享层自检：node tools/check.mjs
// 守卫本仓库对外承诺的四条不变量：
//   1. css/*.css 不含任何颜色字面量（颜色只能来自消费方主题文件提供的 var(--*)）
//   2. !important 只允许出现在 [hidden] 与 @media (prefers-reduced-motion) 里
//   3. css/miuix.css 的每条规则都以 html[data-ui-style="miuix"] 门控
//   4. 共享层引用但未定义的 token 必须与 tokens.contract.json 完全一致（不多不少）
//   5. package.json 的 exports / files 指向的文件真实存在
import { readFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import postcss from 'postcss'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const problems = []
const warnings = []

const CSS_FILES = ['css/base.css', 'css/miuix.css']
const COLOR_LITERAL = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|\b(?:white|black|red|blue|green|gray|grey|orange|yellow)\b/
const IMPORTANT_ALLOWED_SELECTORS = new Set(['[hidden]'])

const referenced = new Set()
const defined = new Set()

for (const rel of CSS_FILES) {
  const file = join(root, rel)
  if (!existsSync(file)) {
    problems.push(`${rel}: 文件不存在`)
    continue
  }
  const css = readFileSync(file, 'utf8')
  const ast = postcss.parse(css, { from: rel })

  ast.walkDecls((decl) => {
    for (const m of decl.value.matchAll(/var\((--[a-zA-Z0-9-]+)/g)) referenced.add(m[1])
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

  // 3. miuix 层必须整体门控
  if (rel.endsWith('miuix.css')) {
    ast.walkRules((rule) => {
      if (!/data-ui-style="miuix"/.test(rule.selector)) {
        problems.push(`${rel}: 规则未门控 —— ${rule.selector}`)
      }
    })
  }
}

// 4. token 契约
const contractPath = join(root, 'tokens.contract.json')
if (!existsSync(contractPath)) {
  problems.push('tokens.contract.json: 文件不存在')
} else {
  const contract = JSON.parse(readFileSync(contractPath, 'utf8'))
  const declared = new Set([...contract.required, ...contract.optional])
  const needed = new Set([...referenced].filter((t) => !defined.has(t)))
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
  if (!existsSync(join(root, target))) problems.push(`package.json exports ${name} -> ${target} 不存在`)
}
for (const entry of pkg.files ?? []) {
  if (!existsSync(join(root, entry))) problems.push(`package.json files: ${entry} 不存在`)
}

console.log(`checked: ${CSS_FILES.join(', ')}`)
console.log(`tokens: ${defined.size} defined in shared, ${referenced.size - defined.size} required from theme`)
for (const w of warnings) console.log(`  ~ ${w}`)
if (problems.length) {
  console.log(`\n${problems.length} problem(s):`)
  for (const p of problems) console.log(`  ! ${p}`)
  process.exit(1)
}
console.log('OK')
