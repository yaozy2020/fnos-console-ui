<script setup lang="ts">
/**
 * MxBadge —— 状态徽标。用于给一个短状态词上色，成功 / 警告 / 危险 / 中性。
 * 徽标只表达状态，不承载可点击动作。
 */
withDefaults(defineProps<{
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'primary'
}>(), {
  tone: 'neutral',
})
</script>

<template>
  <span class="mx-badge" :class="`mx-badge--${tone}`">
    <span v-if="$slots.dot" class="mx-badge__dot" aria-hidden="true" />
    <slot />
  </span>
</template>

<style scoped>
.mx-badge {
  display: inline-flex;
  align-items: center;
  gap: var(--sp-1);
  padding: 2px var(--sp-2);
  border-radius: var(--r-full);
  background: var(--token-bg);
  color: var(--text-sub);
  font-size: var(--fs-caption);
  font-weight: 600;
  line-height: 1.6;
  white-space: nowrap;
}
.mx-badge__dot {
  inline-size: 6px;
  block-size: 6px;
  border-radius: 50%;
  background: currentColor;
  flex: none;
}
.mx-badge--success {
  background: var(--success-bg);
  color: var(--success);
}
.mx-badge--warning {
  background: var(--warning-bg);
  color: var(--warning);
}
.mx-badge--danger {
  background: var(--danger-bg);
  color: var(--danger-text);
}
.mx-badge--primary {
  background: var(--primary-soft);
  color: var(--primary-text);
}

/* fnos：浅底胶囊，字重不用加粗 */
html[data-ui-style="fnos"] .mx-badge {
  font-weight: 500;
}
</style>
