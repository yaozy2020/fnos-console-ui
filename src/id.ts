// 组件内部 id 生成器：用于 label/aria-describedby 的关联。
// 不用 Vue 的 useId()，以保持 peerDependencies 里 ^3.4.0 的兼容承诺。
let seq = 0

export function nextId(prefix = 'mx'): string {
  seq += 1
  return `${prefix}-${seq}`
}
