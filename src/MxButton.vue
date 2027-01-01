<script setup lang="ts">
/**
 * MxButton —— Miuix 风格按钮。
 * 变体：primary / secondary / ghost / danger / danger-ghost；尺寸 xs / sm / md / lg。
 * 传 href 时渲染为链接（外观一致，保留右键/新标签页打开等原生行为）。
 * square：图标按钮，固定正方形命中区（默认 44px，可用 --mx-square-size 覆盖）。
 * pressed：选中态（分段控件、筛选项），配合 aria-pressed 使用。
 * 触控设备上命中区不小于 44px；按压带轻微回弹。
 */
import MxSpinner from './MxSpinner.vue'

withDefaults(defineProps<{
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-ghost'
  size?: 'xs' | 'sm' | 'md' | 'lg'
  type?: 'button' | 'submit' | 'reset'
  loading?: boolean
  block?: boolean
  square?: boolean
  pressed?: boolean
  disabled?: boolean
  ariaLabel?: string
  href?: string
  newWindow?: boolean
  /** newWindow 为 true 时读屏补充提示，默认中文，英文界面传入翻译 */
  newWindowLabel?: string
}>(), {
  variant: 'primary',
  size: 'md',
  type: 'button',
  loading: false,
  block: false,
  square: false,
  pressed: false,
  disabled: false,
  newWindow: false,
  newWindowLabel: '（在新标签页打开）',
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
    :class="[`mx-btn--${variant}`, `mx-btn--${size}`, { 'is-block': block, 'is-loading': loading, 'is-square': square, 'is-pressed': pressed }]"
    :disabled="href ? undefined : disabled || loading"
    :aria-busy="loading || undefined"
    :aria-label="ariaLabel"
  >
    <MxSpinner v-if="loading" :size="size === 'xs' || size === 'sm' ? 14 : 16" />
    <span class="mx-btn__content"><slot /></span>
    <span v-if="href && newWindow" class="sr-only">{{ newWindowLabel }}</span>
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
  font-size: var(--fs-subtitle);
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
.mx-btn--xs {
  min-block-size: 28px;
  gap: var(--sp-1);
  padding-inline: 10px;
  border-radius: var(--r-xs);
  font-size: var(--fs-footnote1);
}
.mx-btn--sm {
  min-block-size: 32px;
  padding-inline: var(--sp-3);
  border-radius: var(--r-sm);
  font-size: var(--fs-footnote1);
}
.mx-btn--lg {
  min-block-size: 48px;
  padding-inline: var(--sp-5);
  border-radius: var(--r-lg);
  font-size: var(--fs-title4);
}
.mx-btn--primary {
  background: var(--primary-fill);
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
  color: var(--primary-text);
}
.mx-btn--ghost:hover:not(:disabled) {
  background: var(--primary-soft);
}
.mx-btn--danger {
  background: var(--danger-fill);
  color: var(--on-danger);
}
.mx-btn--danger:hover:not(:disabled) {
  filter: brightness(0.94);
}
.mx-btn--danger-ghost {
  background: transparent;
  border-color: var(--danger-border);
  color: var(--danger-text);
}
.mx-btn--danger-ghost:hover:not(:disabled) {
  background: var(--danger-bg);
  color: var(--danger-text);
  border-color: var(--danger-border);
}
.mx-btn.is-pressed {
  background: var(--primary-soft);
  border-color: transparent;
  color: var(--primary-text);
  font-weight: 600;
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
  /* 整行按钮在极窄容器里允许换行，避免长文案把布局撑宽 */
  white-space: normal;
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
/* 窄屏与触控设备：命中区高度不小于 44px（消费方仍可用 id 规则按需收紧）。
   不设 min-inline-size：窄容器里的小按钮会被撑宽，把同一行的标题挤成竖排。
   Miuix 风格下把可见高度与命中区分开——表面 38px（小操作 32px），命中区仍是 44px，
   沿用 KimiCode-for-fnOS 1.3.0 已验证的移动端做法。 */
@media (max-width: 768px) {
  .mx-btn,
  .mx-btn--xs,
  .mx-btn--sm {
    min-block-size: 44px;
  }
}
@media (pointer: coarse) {
  .mx-btn,
  .mx-btn--xs,
  .mx-btn--sm {
    min-block-size: 44px;
  }
}
html[data-ui-style="miuix"] .mx-btn {
  border-radius: 16px;
}
/* Miuix 风格：表面高度与命中区分开。
   盒高 44px，用透明边框占位——主按钮表面 38px，小按钮表面 32px，
   命中区始终 44px。沿用 KimiCode-for-fnOS 1.3.0 已验证的移动端做法。 */
html[data-ui-style="miuix"] .mx-btn--md,
html[data-ui-style="miuix"] .mx-btn--lg {
  min-block-size: 44px;
  border-block: 3px solid transparent;
  background-clip: padding-box;
}
html[data-ui-style="miuix"] .mx-btn--sm,
html[data-ui-style="miuix"] .mx-btn--xs {
  min-block-size: 44px;
  border-block: 6px solid transparent;
  background-clip: padding-box;
}
@media (max-width: 768px) {
  html[data-ui-style="miuix"] .mx-btn--md,
  html[data-ui-style="miuix"] .mx-btn--lg {
    padding-inline: var(--sp-4);
  }
  html[data-ui-style="miuix"] .mx-btn--sm {
    padding-inline: 10px;
  }
  html[data-ui-style="miuix"] .mx-btn--xs {
    padding-inline: var(--sp-2);
  }
}
@media (pointer: coarse) {
  html[data-ui-style="miuix"] .mx-btn--md,
  html[data-ui-style="miuix"] .mx-btn--lg {
    padding-inline: var(--sp-4);
  }
  html[data-ui-style="miuix"] .mx-btn--sm {
    padding-inline: 10px;
  }
  html[data-ui-style="miuix"] .mx-btn--xs {
    padding-inline: var(--sp-2);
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

/* fnos：8px 小圆角，描边为主 */
html[data-ui-style="fnos"] .mx-btn,
html[data-ui-style="fnos"] .mx-btn--xs,
html[data-ui-style="fnos"] .mx-btn--sm,
html[data-ui-style="fnos"] .mx-btn--lg {
  border-radius: var(--r-sm);
}
html[data-ui-style="fnos"] .mx-btn--secondary {
  border-color: var(--control-border);
}
html[data-ui-style="fnos"] .mx-btn--secondary:hover:not(:disabled) {
  border-color: var(--text-muted);
}
html[data-ui-style="fnos"] .mx-btn.is-pressed {
  background: var(--primary-fill);
  color: var(--on-primary);
}
</style>
