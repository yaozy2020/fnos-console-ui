<script setup lang="ts">
/**
 * MxButton —— Miuix 风格按钮。
 * 变体：primary / secondary / ghost / danger；尺寸 sm / md / lg。
 * 传 href 时渲染为链接（外观一致，保留右键/新标签页打开等原生行为）。
 * square：图标按钮，固定正方形命中区（默认 44px，可用 --mx-square-size 覆盖）。
 * 触控设备上命中区不小于 44px；按压带轻微回弹。
 */
import MxSpinner from './MxSpinner.vue'

withDefaults(defineProps<{
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  type?: 'button' | 'submit' | 'reset'
  loading?: boolean
  block?: boolean
  square?: boolean
  disabled?: boolean
  ariaLabel?: string
  href?: string
  newWindow?: boolean
}>(), {
  variant: 'primary',
  size: 'md',
  type: 'button',
  loading: false,
  block: false,
  square: false,
  disabled: false,
  newWindow: false,
})
</script>

<template>
  <component
    :is="href ? 'a' : 'button'"
    :type="href ? undefined : type"
    :href="href"
    :target="href && newWindow ? '_blank' : undefined"
    :rel="href && newWindow ? 'noopener noreferrer' : undefined"
    class="mx-btn"
    :class="[`mx-btn--${variant}`, `mx-btn--${size}`, { 'is-block': block, 'is-loading': loading, 'is-square': square }]"
    :disabled="href ? undefined : disabled || loading"
    :aria-busy="loading || undefined"
    :aria-label="ariaLabel"
  >
    <MxSpinner v-if="loading" :size="size === 'sm' ? 14 : 16" />
    <span class="mx-btn__content"><slot /></span>
    <span v-if="href && newWindow" class="sr-only">（在新标签页打开）</span>
  </component>
</template>

<style scoped>
.mx-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--sp-2);
  min-block-size: 40px;
  padding-inline: var(--sp-4);
  border: 1px solid transparent;
  border-radius: var(--r-md);
  font: inherit;
  font-size: var(--fs-md);
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  text-decoration: none;
  cursor: pointer;
  user-select: none;
  transition:
    background-color var(--dur-fast) var(--ease-out),
    border-color var(--dur-fast) var(--ease-out),
    color var(--dur-fast) var(--ease-out),
    transform var(--dur-fast) var(--ease-out),
    box-shadow var(--dur-fast) var(--ease-out);
}
.mx-btn--sm {
  min-block-size: 32px;
  padding-inline: var(--sp-3);
  border-radius: var(--r-sm);
  font-size: var(--fs-sm);
}
.mx-btn--lg {
  min-block-size: 48px;
  padding-inline: var(--sp-5);
  border-radius: var(--r-lg);
  font-size: var(--fs-lg);
}
.mx-btn--primary {
  background: var(--primary);
  color: var(--on-primary);
  box-shadow: var(--control-shadow);
}
.mx-btn--primary:hover:not(:disabled) {
  background: var(--primary-hover);
}
.mx-btn--secondary {
  background: var(--card-bg);
  border-color: var(--card-border);
  color: var(--text-main);
}
.mx-btn--secondary:hover:not(:disabled) {
  background: var(--card-hover);
}
.mx-btn--ghost {
  background: transparent;
  color: var(--primary);
}
.mx-btn--ghost:hover:not(:disabled) {
  background: var(--primary-soft);
}
.mx-btn--danger {
  background: var(--danger);
  color: var(--on-danger);
}
.mx-btn--danger:hover:not(:disabled) {
  filter: brightness(0.94);
}
.mx-btn:active:not(:disabled) {
  transform: scale(0.97);
}
.mx-btn:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}
.mx-btn.is-block {
  display: flex;
  inline-size: 100%;
}
.mx-btn.is-square {
  flex: none;
  padding-inline: 0;
  inline-size: var(--mx-square-size, 44px);
  block-size: var(--mx-square-size, 44px);
}
.mx-btn:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}
.mx-btn__content {
  display: inline-flex;
  align-items: center;
  gap: var(--sp-2);
}
.mx-btn.is-loading .mx-btn__content {
  opacity: 0.72;
}
@media (pointer: coarse) {
  .mx-btn,
  .mx-btn--sm {
    min-block-size: 44px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .mx-btn {
    transition-duration: 0.01ms;
  }
  .mx-btn:active:not(:disabled) {
    transform: none;
  }
}
</style>
