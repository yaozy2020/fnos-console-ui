// 生成 demo/theme.css：node tools/gen-demo-theme.mjs
// demo 用的中性占位调色板，覆盖 tokens.contract.json 里 required 的全部 token（深浅两套）。
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const contract = JSON.parse(readFileSync(join(root, 'tokens.contract.json'), 'utf8'))

const light = {
  '--bg': '#f3f4f6',
  '--card-bg': '#ffffff',
  '--card-border': '#e5e7eb',
  '--card-hover': '#f9fafb',
  '--card-shadow': '0 1px 2px rgba(15, 23, 42, 0.06), 0 8px 24px rgba(15, 23, 42, 0.06)',
  '--card-shadow-sm': '0 1px 2px rgba(15, 23, 42, 0.05)',
  '--control-shadow': '0 1px 2px rgba(15, 23, 42, 0.08)',
  '--divider': '#e5e7eb',
  '--hairline': 'rgba(15, 23, 42, 0.08)',
  '--text-main': '#111827',
  '--text-sub': '#374151',
  '--text-muted': '#6b7280',
  '--primary': '#2563eb',
  '--primary-fill': '#2563eb',
  '--primary-hover': '#1d4ed8',
  '--primary-border': '#1d4ed8',
  '--primary-soft': 'rgba(37, 99, 235, 0.12)',
  '--primary-text': '#1d4ed8',
  '--on-danger': '#ffffff',
  '--danger': '#dc2626',
  '--danger-bg': 'rgba(220, 38, 38, 0.1)',
  '--danger-border': 'rgba(220, 38, 38, 0.35)',
  '--danger-fill': '#dc2626',
  '--danger-text': '#b91c1c',
  '--success': '#16a34a',
  '--success-bg': 'rgba(22, 163, 74, 0.1)',
  '--warning': '#d97706',
  '--warning-bg': 'rgba(217, 119, 6, 0.1)',
  '--warning-border': 'rgba(217, 119, 6, 0.35)',
  '--token-bg': '#f3f4f6',
  '--nav-hover-bg': 'rgba(15, 23, 42, 0.06)',
  '--sidebar-bg': '#ffffff',
  '--tabbar-bg': '#ffffff',
  '--toast-bg': '#111827',
  '--overlay': 'rgba(15, 23, 42, 0.45)',
  '--scrollbar-thumb': 'rgba(15, 23, 42, 0.25)',
  '--shadow-pop': '0 10px 30px rgba(15, 23, 42, 0.16)',
  '--shadow-modal': '0 24px 60px rgba(15, 23, 42, 0.28)',
  '--brand-icon-bg': '#2563eb',
  '--brand-icon-border': 'rgba(255, 255, 255, 0.2)',
  '--icon-highlight': 'inset 0 1px 0 rgba(255, 255, 255, 0.14)',
  '--terminal-bg': '#0f172a',
  '--terminal-border': '#1e293b',
  '--terminal-text': '#e2e8f0',
  '--terminal-inset-shadow': 'inset 0 2px 10px rgba(0, 0, 0, 0.24)',
  '--log-terminal-bg': 'var(--terminal-bg)',
  '--log-terminal-border': 'var(--terminal-border)',
  '--log-terminal-text': 'var(--terminal-text)',
  '--log-info': '#38bdf8',
  '--log-warn': '#fbbf24',
  '--log-error': '#f87171',
  '--log-success': '#4ade80',
  '--miuix-switch-off': 'rgba(0, 0, 0, 0.16)',
  '--miuix-switch-knob': '#ffffff',
  '--miuix-switch-knob-shadow': '0 1px 3px rgba(0, 0, 0, 0.18)',
  '--glass-tint': 'rgba(255, 255, 255, 0.72)',
  '--glass-stroke': 'rgba(255, 255, 255, 0.5)',
  '--glass-blur': '20px',
  '--on-primary': '#ffffff',
  '--control-border': '#dfe3e8',
  '--input-border': '#8a94a2',
  '--switch-off': '#e5e6eb',
  '--switch-knob': '#ffffff',
  '--switch-knob-shadow': '0 1px 3px rgba(0, 0, 0, 0.2)',
}

const dark = {
  '--bg': '#111318',
  '--card-bg': '#1b1e24',
  '--card-border': '#2a2f38',
  '--card-hover': '#22262e',
  '--card-shadow': '0 1px 2px rgba(0, 0, 0, 0.4), 0 8px 24px rgba(0, 0, 0, 0.35)',
  '--card-shadow-sm': '0 1px 2px rgba(0, 0, 0, 0.35)',
  '--control-shadow': '0 1px 2px rgba(0, 0, 0, 0.45)',
  '--divider': '#2a2f38',
  '--hairline': 'rgba(255, 255, 255, 0.08)',
  '--text-main': '#f3f4f6',
  '--text-sub': '#d1d5db',
  '--text-muted': '#9ca3af',
  '--primary': '#60a5fa',
  '--primary-fill': '#60a5fa',
  '--primary-hover': '#93c5fd',
  '--primary-border': '#3b82f6',
  '--primary-soft': 'rgba(96, 165, 250, 0.18)',
  '--primary-text': '#93c5fd',
  '--on-danger': '#ffffff',
  '--danger': '#f87171',
  '--danger-bg': 'rgba(248, 113, 113, 0.16)',
  '--danger-border': 'rgba(248, 113, 113, 0.4)',
  '--danger-fill': '#dc2626',
  '--danger-text': '#fca5a5',
  '--success': '#4ade80',
  '--success-bg': 'rgba(74, 222, 128, 0.14)',
  '--warning': '#fbbf24',
  '--warning-bg': 'rgba(251, 191, 36, 0.14)',
  '--warning-border': 'rgba(251, 191, 36, 0.4)',
  '--token-bg': '#22262e',
  '--nav-hover-bg': 'rgba(255, 255, 255, 0.08)',
  '--sidebar-bg': '#1b1e24',
  '--tabbar-bg': '#1b1e24',
  '--toast-bg': '#0b0d11',
  '--overlay': 'rgba(0, 0, 0, 0.6)',
  '--scrollbar-thumb': 'rgba(255, 255, 255, 0.25)',
  '--shadow-pop': '0 10px 30px rgba(0, 0, 0, 0.5)',
  '--shadow-modal': '0 24px 60px rgba(0, 0, 0, 0.6)',
  '--brand-icon-bg': '#2563eb',
  '--brand-icon-border': 'rgba(255, 255, 255, 0.2)',
  '--icon-highlight': 'inset 0 1px 0 rgba(255, 255, 255, 0.14)',
  '--terminal-bg': '#0b0d11',
  '--terminal-border': '#22262e',
  '--terminal-text': '#e2e8f0',
  '--terminal-inset-shadow': 'inset 0 2px 10px rgba(0, 0, 0, 0.24)',
  '--log-terminal-bg': 'var(--terminal-bg)',
  '--log-terminal-border': 'var(--terminal-border)',
  '--log-terminal-text': 'var(--terminal-text)',
  '--log-info': '#38bdf8',
  '--log-warn': '#fbbf24',
  '--log-error': '#f87171',
  '--log-success': '#4ade80',
  '--miuix-switch-off': 'rgba(255, 255, 255, 0.18)',
  '--miuix-switch-knob': '#ffffff',
  '--miuix-switch-knob-shadow': '0 1px 3px rgba(0, 0, 0, 0.18)',
  '--glass-tint': 'rgba(27, 30, 36, 0.72)',
  '--glass-stroke': 'rgba(255, 255, 255, 0.12)',
  '--glass-blur': '20px',
  '--on-primary': '#0b1220',
  '--control-border': 'rgba(255, 255, 255, 0.16)',
  '--input-border': 'rgba(255, 255, 255, 0.36)',
  '--switch-off': 'rgba(255, 255, 255, 0.22)',
  '--switch-knob': '#ffffff',
  '--switch-knob-shadow': '0 1px 3px rgba(0, 0, 0, 0.4)',
}

const missing = contract.required.filter((t) => !(t in light) || !(t in dark))
if (missing.length) {
  console.error(`缺少 token: ${missing.join(', ')}`)
  process.exit(1)
}
const allowed = new Set(contract.required)
const extra = [...Object.keys(light), ...Object.keys(dark)].filter((t) => !allowed.has(t))
if (extra.length) {
  console.error(`多余的 token: ${[...new Set(extra)].join(', ')}`)
  process.exit(1)
}

const block = (selector, values, comment) =>
  `/* ${comment} */\n${selector} {\n${Object.entries(values).map(([k, v]) => `  ${k}: ${v};`).join('\n')}\n}\n`

const css = `/* demo 专用占位主题：中性灰阶 + 单一强调色，仅用于预览共享层，不代表任何项目的品牌调色板。
   真实项目的主题文件见各项目 web/src/styles/theme.css。 */

${block(':root', light, '浅色（默认）')}
${block('html[data-theme="dark"]', dark, '深色')}`

const output = join(root, 'demo/theme.css')
if (process.argv.includes('--check')) {
  if (readFileSync(output, 'utf8') !== css) {
    console.error('demo/theme.css 与生成器不一致，请运行 node tools/gen-demo-theme.mjs')
    process.exit(1)
  }
} else {
  writeFileSync(output, css)
}
console.log(`demo/theme.css: ${contract.required.length} token × 2 套主题`)
