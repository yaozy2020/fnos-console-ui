<script setup lang="ts">
/**
 * MxStatusHead —— 服务状态行。状态点 + 状态词 + 说明，是概览页的头条信息。
 *
 * 整页只有这一个状态点，其余状态一律用标签或文字表达。
 * state 只影响状态点与状态词取色；具体文案由消费方提供。
 */
withDefaults(defineProps<{
  state: 'running' | 'stopped' | 'degraded' | 'uninstalled' | 'unknown'
  label: string
  desc?: string
}>(), {
  desc: undefined,
})
</script>

<template>
  <div class="mx-status">
    <p class="mx-status__head" :data-state="state">
      <span class="mx-status__dot" aria-hidden="true" />
      <span class="mx-status__label">{{ label }}</span>
    </p>
    <p v-if="desc" class="mx-status__desc">{{ desc }}</p>
    <slot />
  </div>
</template>

<style scoped>
.mx-status {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-inline-size: 0;
  overflow-wrap: anywhere;
}
.mx-status__head {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  color: var(--text-main);
  font-size: var(--fs-title3);
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.3;
}
.mx-status__dot {
  inline-size: 9px;
  block-size: 9px;
  border-radius: 50%;
  background: var(--text-muted);
  flex: none;
}
.mx-status__head[data-state="running"] {
  color: var(--success);
}
.mx-status__head[data-state="stopped"] {
  color: var(--danger-text);
}
.mx-status__head[data-state="degraded"] {
  color: var(--warning);
}
.mx-status__head[data-state="uninstalled"] {
  color: var(--text-sub);
}
.mx-status__head[data-state="running"] .mx-status__dot,
.mx-status__head[data-state="stopped"] .mx-status__dot,
.mx-status__head[data-state="degraded"] .mx-status__dot {
  background: currentColor;
}
.mx-status__head[data-state="running"] .mx-status__dot {
  box-shadow: 0 0 0 5px var(--success-bg);
}
.mx-status__head[data-state="stopped"] .mx-status__dot {
  box-shadow: 0 0 0 5px var(--danger-bg);
}
.mx-status__head[data-state="degraded"] .mx-status__dot {
  box-shadow: 0 0 0 5px var(--warning-bg);
}
.mx-status__desc {
  color: var(--text-sub);
  font-size: var(--fs-footnote1);
  line-height: 1.6;
}

/* fnos：浅语义底横幅，圆点不画光晕 */
html[data-ui-style="fnos"] .mx-status {
  gap: var(--sp-1);
  padding: 12px 14px;
  border-radius: var(--r-md);
  background: var(--token-bg);
}
html[data-ui-style="fnos"] .mx-status:has(.mx-status__head[data-state="running"]) {
  background: var(--success-bg);
}
html[data-ui-style="fnos"] .mx-status:has(.mx-status__head[data-state="stopped"]) {
  background: var(--danger-bg);
}
html[data-ui-style="fnos"] .mx-status:has(.mx-status__head[data-state="degraded"]) {
  background: var(--warning-bg);
}
html[data-ui-style="fnos"] .mx-status__head {
  font-size: var(--fs-title4);
  letter-spacing: 0;
}
html[data-ui-style="fnos"] .mx-status__head[data-state] .mx-status__dot {
  box-shadow: none;
}
html[data-ui-style="fnos"] .mx-status__desc {
  color: var(--text-sub);
}
</style>
