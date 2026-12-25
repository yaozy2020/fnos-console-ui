<script setup lang="ts">
/**
 * MxInfoRow —— 键值行。行的槽位顺序固定：
 * 图标 → 状态点 → 标题 + 二级说明 → 标签/值 → 行内操作。
 *
 * 定稿约束：二级说明（hint）必填 —— 只有标题的行读起来像占位符，
 * 用户不知道这个值意味着什么。标签（tag）承载状态，不要把状态混进值里。
 */
withDefaults(defineProps<{
  label: string
  value?: string
  /** 二级说明。说明这个值是什么、影响什么。 */
  hint?: string
  /** 行首图标：SVG path 的 d 属性；需要任意节点时用 icon 槽。链接行必填，普通键值行可选。 */
  icon?: string
  /** 状态点：ok / bad / warn / off。 */
  state?: 'ok' | 'bad' | 'warn' | 'off'
  /** 状态标签。承载「已授权」「可读写」这类状态。 */
  tag?: string
  /** 行内操作（开关、下拉、按钮）。 */
  as?: string
}>(), {
  as: 'div',
  hint: undefined,
  icon: undefined,
  state: undefined,
  tag: undefined,
})
</script>

<template>
  <component :is="as" class="mx-info-row">
    <span v-if="icon" class="mx-info-row__icon" aria-hidden="true">
      <slot name="icon">
        <svg v-if="icon" viewBox="0 0 24 24" aria-hidden="true"><path :d="icon" /></svg>
      </slot>
    </span>
    <span v-if="state" class="mx-info-row__dot" :data-state="state" aria-hidden="true" />
    <span class="mx-info-row__text">
      <b class="mx-info-row__label">{{ label }}</b>
      <small v-if="hint" class="mx-info-row__hint">{{ hint }}</small>
    </span>
    <span v-if="tag" class="mx-info-row__tag">
      <slot name="tag">{{ tag }}</slot>
    </span>
    <span class="mx-info-row__value"><slot>{{ value }}</slot></span>
    <span v-if="$slots.action" class="mx-info-row__action">
      <slot name="action" />
    </span>
  </component>
</template>

<style scoped>
.mx-info-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sp-2);
  min-block-size: var(--row-h);
  padding-block: var(--sp-2);
  border-block-end: 1px solid var(--hairline);
}
.mx-info-row:last-child {
  border-block-end: 0;
}
.mx-info-row__icon {
  display: inline-flex;
  flex: none;
  inline-size: 18px;
  block-size: 18px;
  color: var(--text-muted);
}
.mx-info-row__icon :deep(svg) {
  inline-size: 18px;
  block-size: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.mx-info-row__dot {
  inline-size: 7px;
  block-size: 7px;
  border-radius: 50%;
  flex: none;
  background: var(--text-muted);
}
.mx-info-row__dot[data-state="ok"] {
  background: var(--success);
}
.mx-info-row__dot[data-state="bad"] {
  background: var(--danger-text);
}
.mx-info-row__dot[data-state="warn"] {
  background: var(--warning);
}
.mx-info-row__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-inline-size: 0;
}
.mx-info-row__label {
  font-size: var(--fs-subtitle);
  font-weight: 700;
  color: var(--text-main);
}
.mx-info-row__hint {
  font-size: var(--fs-caption);
  color: var(--text-muted);
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.mx-info-row__tag {
  flex: none;
}
.mx-info-row__value {
  flex: none;
  color: var(--text-sub);
  font-size: var(--fs-footnote1);
  text-align: end;
  min-inline-size: 0;
  overflow-wrap: anywhere;
}
.mx-info-row__action {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--sp-2);
}

/* fnos：行内不画分隔线，靠行高与留白分组；数值用无衬线等宽数字 */
html[data-ui-style="fnos"] .mx-info-row {
  min-block-size: var(--row-h);
  padding-block: 10px;
  border-block-end: 0;
}
html[data-ui-style="fnos"] .mx-info-row__label {
  font-weight: 500;
}
html[data-ui-style="fnos"] .mx-info-row__value {
  color: var(--text-main);
  font-variant-numeric: tabular-nums;
}
</style>
