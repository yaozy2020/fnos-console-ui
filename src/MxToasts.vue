<script setup lang="ts">
/**
 * MxToasts —— 提示条容器。在应用根部挂载一次，配合 useToast() 命令式调用。
 *
 * 窄屏手势：横向拖动提示条可以关闭它。拖动期间暂停自动关闭，松手不够远则回弹；
 * 超过阈值则顺着拖动方向滑出再移除，退场方向与拖动方向一致。
 */
import { reactive, ref } from 'vue'
import { useToast } from './toast'

const { toasts, dismiss, hold, release } = useToast()

const offsets = reactive<Record<number, number>>({})
const draggingId = ref<number | null>(null)
let activeId: number | null = null
let pointerId: number | null = null
let startX = 0
let startAt = 0

function stop(): void {
  if (activeId !== null) release(activeId)
  activeId = null
  pointerId = null
  draggingId.value = null
  window.removeEventListener('pointermove', onPointerMove)
  window.removeEventListener('pointerup', onPointerUp)
  window.removeEventListener('pointercancel', onPointerCancel)
}

function onPointerDown(event: PointerEvent, id: number): void {
  if (event.pointerType === 'mouse' || activeId !== null) return
  activeId = id
  pointerId = event.pointerId
  startX = event.clientX
  startAt = Date.now()
  draggingId.value = id
  hold(id)
  window.addEventListener('pointermove', onPointerMove, { passive: true })
  window.addEventListener('pointerup', onPointerUp, { passive: true })
  window.addEventListener('pointercancel', onPointerCancel, { passive: true })
}

function onPointerMove(event: PointerEvent): void {
  if (activeId === null || event.pointerId !== pointerId) return
  offsets[activeId] = event.clientX - startX
}

function onPointerCancel(event: PointerEvent): void {
  if (activeId === null || event.pointerId !== pointerId) return
  const id = activeId
  stop()
  offsets[id] = 0
}

function onPointerUp(event: PointerEvent): void {
  if (activeId === null || event.pointerId !== pointerId) return
  const id = activeId
  const delta = event.clientX - startX
  const velocity = Math.abs(delta) / Math.max(1, Date.now() - startAt)
  const element = event.target instanceof Element ? event.target.closest('.mx-toast') : null
  const width = element?.getBoundingClientRect().width ?? 320
  stop()
  // 距离够大直接关；快速滑动要同时有最小位移，避免手指轻抖误关
  if (Math.abs(delta) > Math.max(72, width * 0.4) || (Math.abs(delta) > 24 && velocity > 0.6)) {
    offsets[id] = (delta >= 0 ? 1 : -1) * (width + 48)
    window.setTimeout(() => {
      delete offsets[id]
      dismiss(id)
    }, 180)
    return
  }
  offsets[id] = 0
}

function toastStyle(id: number): Record<string, string> | undefined {
  const offset = offsets[id]
  return offset === undefined || offset === 0 ? undefined : { transform: `translateX(${offset}px)` }
}
</script>

<template>
  <div class="mx-toasts" role="status" aria-live="polite">
    <div
      v-for="toast in toasts"
      :key="toast.id"
      class="mx-toast"
      :class="[`mx-toast--${toast.tone}`, { 'is-dragging': draggingId === toast.id }]"
      :style="toastStyle(toast.id)"
      @pointerdown="onPointerDown($event, toast.id)"
    >
      <span class="mx-toast__message">{{ toast.message }}</span>
      <button
        v-if="toast.action"
        type="button"
        class="mx-toast__action"
        @click="toast.action.run(); dismiss(toast.id)"
      >
        {{ toast.action.label }}
      </button>
      <button type="button" class="mx-toast__close" aria-label="关闭提示" @click="dismiss(toast.id)">×</button>
    </div>
  </div>
</template>

<style scoped>
.mx-toasts {
  position: fixed;
  inset-block-start: calc(var(--sp-5) + env(safe-area-inset-top, 0px));
  inset-inline: 0;
  z-index: var(--mx-z-toast, 6100);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--sp-2);
  padding-inline: var(--sp-3);
  pointer-events: none;
}
.mx-toast {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  max-inline-size: min(100%, 520px);
  padding-block: 11px;
  padding-inline: var(--sp-5);
  border: 1px solid var(--card-border);
  border-radius: var(--r-full);
  background: var(--toast-bg);
  color: var(--text-main);
  font-size: var(--fs-subtitle);
  font-weight: 500;
  box-shadow: var(--card-highlight), var(--shadow-pop);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  overflow-wrap: anywhere;
  pointer-events: auto;
  /* 横向手势归组件，纵向滚动仍交给浏览器 */
  touch-action: pan-y;
  animation: mx-toast-in var(--dur-med) var(--ease-out);
  transition: transform var(--dur-med) var(--ease-out);
}
.mx-toast.is-dragging {
  transition: none;
}
.mx-toast--success {
  border-color: var(--success);
}
.mx-toast--warning {
  border-color: var(--warning-border);
}
.mx-toast--danger {
  border-color: var(--danger);
}
.mx-toast__message {
  min-inline-size: 0;
}
.mx-toast__action,
.mx-toast__close {
  flex: none;
  border: 0;
  border-radius: var(--r-sm);
  background: transparent;
  color: var(--primary-text);
  font: inherit;
  font-size: var(--fs-footnote1);
  cursor: pointer;
}
.mx-toast__close {
  color: var(--text-muted);
  font-size: var(--fs-title4);
  line-height: 1;
}
.mx-toast__action:focus-visible,
.mx-toast__close:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}
@keyframes mx-toast-in {
  from {
    opacity: 0;
    transform: translateY(-12px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}
@media (pointer: coarse) {
  .mx-toast__action,
  .mx-toast__close {
    min-inline-size: 44px;
    min-block-size: 44px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .mx-toast {
    animation: none;
    transition: none;
  }
}
/* 系统开启"减少透明度"时去掉背景模糊，底色保持不透明 */
@media (prefers-reduced-transparency: reduce) {
  .mx-toast {
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
}

/* fnos：Toast 用小圆角 */
html[data-ui-style="fnos"] .mx-toast {
  border-radius: var(--r-sm);
}
</style>
