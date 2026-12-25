<script setup lang="ts">
/**
 * MxNotice —— 页面内提示条（信息 / 警告 / 危险）。
 * 用于影响当前操作的说明或错误，替代页面级横幅。
 * clickable：提示本身可点击时用它承载动作，配合 role="button" 与键盘可达。
 */
withDefaults(defineProps<{
  tone?: 'info' | 'warning' | 'danger'
  size?: 'sm' | 'md'
  clickable?: boolean
  role?: string
}>(), {
  tone: 'info',
  size: 'md',
  clickable: false,
  role: undefined,
})
</script>

<template>
  <div
    class="mx-notice"
    :class="[`mx-notice--${tone}`, `mx-notice--${size}`, { 'is-clickable': clickable }]"
    :role="role ?? (tone === 'info' ? undefined : 'alert')"
    :tabindex="clickable ? 0 : undefined"
  >
    <span v-if="$slots.icon" class="mx-notice__icon"><slot name="icon" /></span>
    <span class="mx-notice__body"><slot /></span>
    <span v-if="$slots.action" class="mx-notice__action"><slot name="action" /></span>
  </div>
</template>

<style scoped>
.mx-notice {
  display: flex;
  align-items: flex-start;
  gap: var(--sp-2);
  padding: var(--sp-3);
  border: 1px solid var(--primary-border);
  border-radius: var(--r-md);
  background: var(--primary-soft);
  color: var(--text-main);
  font-size: var(--fs-subtitle);
  line-height: 1.5;
}
.mx-notice--sm {
  padding: var(--sp-2) var(--sp-3);
  font-size: var(--fs-caption);
}
.mx-notice--warning {
  background: var(--warning-bg);
  border-color: var(--warning-border);
}
.mx-notice--danger {
  background: var(--danger-bg);
  border-color: var(--danger-border);
  color: var(--danger-text);
}
.mx-notice__icon {
  flex: none;
  display: inline-flex;
  color: var(--primary-text);
}
.mx-notice--warning .mx-notice__icon {
  color: var(--warning);
}
.mx-notice--danger .mx-notice__icon {
  color: var(--danger-text);
}
.mx-notice__icon :deep(svg) {
  inline-size: 14px;
  block-size: 14px;
}
.mx-notice__body {
  flex: 1 1 auto;
  min-inline-size: 0;
  overflow-wrap: anywhere;
}
.mx-notice__action {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: var(--sp-1);
}
.mx-notice.is-clickable {
  cursor: pointer;
  transition: border-color var(--dur-fast) var(--ease-out);
}
.mx-notice.is-clickable:hover {
  border-color: var(--primary);
}
.mx-notice:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}

/* fnos：浅底提示条，不画描边 */
html[data-ui-style="fnos"] .mx-notice {
  padding: 10px 12px;
  border-color: transparent;
  border-radius: 10px;
}
html[data-ui-style="fnos"] .mx-notice.is-clickable:hover {
  border-color: transparent;
}
</style>
