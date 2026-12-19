<script setup lang="ts">
/**
 * MxDialog —— 对话框。桌面端居中弹窗，窄屏为底部抽屉。
 * 行为：焦点陷阱、Esc 关闭（closeOnEsc）、背景点击关闭（closeOnBackdrop）、背景滚动锁定、关闭后归还焦点。
 */
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { nextId } from './id'

const props = withDefaults(defineProps<{
  open?: boolean
  title?: string
  desc?: string
  size?: 'md' | 'lg'
  closeOnBackdrop?: boolean
  closeOnEsc?: boolean
  hideClose?: boolean
  ariaLabel?: string
  /** 关闭后保留 DOM（v-show 隐藏）并带上 active 类，便于外部按 class 断言开关状态。 */
  keepMounted?: boolean
  /** 追加到面板上的属性（消费方需要自定义 aria-labelledby / aria-describedby 时使用）。 */
  panelAttrs?: Record<string, string>
}>(), {
  open: false,
  size: 'md',
  closeOnBackdrop: true,
  closeOnEsc: true,
  hideClose: false,
  keepMounted: false,
})

defineOptions({ inheritAttrs: false })

const emit = defineEmits<{ 'update:open': [value: boolean] }>()

const panel = ref<HTMLElement | null>(null)
const titleId = nextId('mx-dialog-title')
const descId = nextId('mx-dialog-desc')
let restoreFocus: HTMLElement | null = null
let locked = false

function close() {
  emit('update:open', false)
}

function focusables(): HTMLElement[] {
  const root = panel.value
  if (!root) return []
  const selector =
    'a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex]:not([tabindex="-1"])'
  return Array.from(root.querySelectorAll<HTMLElement>(selector)).filter(
    (el) => el.getClientRects().length > 0,
  )
}

function onKeydown(event: KeyboardEvent) {
  if (!props.open) return
  if (event.key === 'Escape') {
    event.stopPropagation()
    if (props.closeOnEsc) close()
    return
  }
  if (event.key !== 'Tab') return
  const items = focusables()
  if (items.length === 0) {
    event.preventDefault()
    panel.value?.focus()
    return
  }
  const first = items[0]
  const last = items[items.length - 1]
  if (!first || !last) {
    event.preventDefault()
    panel.value?.focus()
    return
  }
  const active = document.activeElement as HTMLElement | null
  const inside = !!active && !!panel.value?.contains(active)
  if (event.shiftKey && (!inside || active === first)) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && (!inside || active === last)) {
    event.preventDefault()
    first.focus()
  }
}

watch(() => props.open, async (open) => {
  if (open) {
    restoreFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    document.addEventListener('keydown', onKeydown, true)
    if (!locked) {
      document.documentElement.style.overflow = 'hidden'
      locked = true
    }
    await nextTick()
    const items = focusables()
    // 初始焦点：优先显式标注，其次跳过关闭按钮（避免一打开就落在"关闭"上）
    const preferred =
      items.find((el) => el.hasAttribute('data-mx-autofocus')) ??
      items.find((el) => !el.classList.contains('mx-dialog__close')) ??
      items[0]
    if (preferred) preferred.focus()
    else panel.value?.focus()
  } else {
    document.removeEventListener('keydown', onKeydown, true)
    if (locked) {
      document.documentElement.style.overflow = ''
      locked = false
    }
    restoreFocus?.focus()
    restoreFocus = null
  }
}, { immediate: true })

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown, true)
  if (locked) {
    document.documentElement.style.overflow = ''
    locked = false
  }
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="keepMounted || open"
      v-show="open"
      class="mx-dialog"
      :class="[`mx-dialog--${size}`, { active: open }]"
      v-bind="$attrs"
    >
      <div class="mx-dialog__backdrop" @click="closeOnBackdrop && close()" />
      <div
        ref="panel"
        class="mx-dialog__panel"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="title ? titleId : undefined"
        :aria-describedby="desc ? descId : undefined"
        :aria-label="title ? undefined : ariaLabel"
        tabindex="-1"
        v-bind="panelAttrs"
      >
        <span class="mx-dialog__grabber" aria-hidden="true" />
        <div v-if="title || !hideClose || $slots.head" class="mx-dialog__head">
          <slot name="head">
            <h2 v-if="title" :id="titleId" class="mx-dialog__title">{{ title }}</h2>
            <button v-if="!hideClose" type="button" class="mx-dialog__close" aria-label="关闭" @click="close">×</button>
          </slot>
        </div>
        <div class="mx-dialog__body">
          <p v-if="desc" :id="descId" class="mx-dialog__desc">{{ desc }}</p>
          <slot />
        </div>
        <footer v-if="$slots.actions" class="mx-dialog__actions">
          <slot name="actions" />
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.mx-dialog {
  position: fixed;
  inset: 0;
  z-index: var(--mx-z-dialog, 6000);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--sp-4);
}
.mx-dialog__backdrop {
  position: absolute;
  inset: 0;
  background: var(--overlay);
}
.mx-dialog__panel {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
  inline-size: min(100%, 480px);
  max-block-size: min(85vh, 720px);
  padding: var(--sp-5);
  border: 1px solid var(--card-border);
  border-radius: var(--r-lg);
  background: var(--card-bg);
  box-shadow: var(--shadow-modal);
  overflow: auto;
  animation: mx-dialog-in var(--dur-med) var(--ease-out);
}
.mx-dialog--lg .mx-dialog__panel {
  inline-size: min(100%, 680px);
}
.mx-dialog__grabber {
  display: none;
}
.mx-dialog__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--sp-3);
}
.mx-dialog__title {
  font-size: var(--fs-title3);
  font-weight: 600;
  line-height: 1.35;
}
.mx-dialog__close {
  flex: none;
  min-inline-size: 32px;
  min-block-size: 32px;
  border: 0;
  border-radius: var(--r-sm);
  background: transparent;
  color: var(--text-muted);
  font-size: var(--fs-title3);
  line-height: 1;
  cursor: pointer;
}
.mx-dialog__close:hover {
  background: var(--card-hover);
  color: var(--text-main);
}
.mx-dialog__close:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}
.mx-dialog__body {
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
  min-inline-size: 0;
}
.mx-dialog__desc {
  font-size: var(--fs-footnote1);
  line-height: 1.6;
  color: var(--text-muted);
}
.mx-dialog__actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--sp-2);
  padding-block-start: var(--sp-3);
  border-block-start: 1px solid var(--hairline);
}
@keyframes mx-dialog-in {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.98);
  }
  to {
    opacity: 1;
    transform: none;
  }
}
@media (max-width: 640px) {
  .mx-dialog {
    align-items: flex-end;
    padding: 0;
  }
  .mx-dialog__panel {
    inline-size: 100%;
    max-block-size: 88vh;
    padding: var(--sp-4);
    padding-block-end: calc(var(--sp-4) + env(safe-area-inset-bottom, 0px));
    border-inline: 0;
    border-block-end: 0;
    border-start-start-radius: var(--r-lg);
    border-start-end-radius: var(--r-lg);
    animation-name: mx-dialog-sheet-in;
  }
  .mx-dialog__grabber {
    display: block;
    inline-size: 36px;
    block-size: 4px;
    margin-inline: auto;
    border-radius: var(--r-full);
    background: var(--hairline);
  }
  .mx-dialog__actions {
    flex-direction: column-reverse;
    align-items: stretch;
  }
}
@keyframes mx-dialog-sheet-in {
  from {
    transform: translateY(100%);
  }
  to {
    transform: none;
  }
}
@media (pointer: coarse) {
  .mx-dialog__close {
    min-inline-size: 44px;
    min-block-size: 44px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .mx-dialog__panel {
    animation: none;
  }
}
</style>
