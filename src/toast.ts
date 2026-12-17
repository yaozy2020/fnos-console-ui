// 轻量 toast 仓库：单例状态，命令式调用，组件侧只负责渲染。
import { reactive } from 'vue'

export type MxToastTone = 'info' | 'success' | 'warning' | 'danger'

export interface MxToastAction {
  label: string
  run: () => void
}

export interface MxToast {
  id: number
  message: string
  tone: MxToastTone
  timeout: number
  action?: MxToastAction
}

export interface MxToastInput {
  message: string
  tone?: MxToastTone
  /** 毫秒；0 表示不自动关闭 */
  timeout?: number
  action?: MxToastAction
}

const toasts = reactive<MxToast[]>([])
let seq = 0

function dismiss(id: number): void {
  const index = toasts.findIndex((toast) => toast.id === id)
  if (index >= 0) toasts.splice(index, 1)
}

function push(input: MxToastInput): number {
  seq += 1
  const toast: MxToast = {
    id: seq,
    message: input.message,
    tone: input.tone ?? 'info',
    timeout: input.timeout ?? 3200,
    action: input.action,
  }
  toasts.push(toast)
  if (toast.timeout > 0) setTimeout(() => dismiss(toast.id), toast.timeout)
  return toast.id
}

export function useToast() {
  return { toasts, push, dismiss }
}
