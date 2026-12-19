<script setup lang="ts">
/**
 * MxToasts —— 提示条容器。在应用根部挂载一次，配合 useToast() 命令式调用。
 */
import { useToast } from './toast'

const { toasts, dismiss } = useToast()
</script>

<template>
  <div class="mx-toasts" role="status" aria-live="polite">
    <div v-for="toast in toasts" :key="toast.id" class="mx-toast" :class="`mx-toast--${toast.tone}`">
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
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  overflow-wrap: anywhere;
  pointer-events: auto;
  animation: mx-toast-in var(--dur-med) var(--ease-out);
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
  color: var(--primary);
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
  }
}
</style>
