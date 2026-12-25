<script setup lang="ts">
/**
 * MxToolbar —— 页头工具条。标题 + 说明 + 一组操作。
 *
 * 紧凑窗口折叠大标题、宽屏保持紧凑标题：标题字号由 --fs-title3（宽屏）
 * 与 --fs-title2（紧凑）提供，样式层按视口切换。
 * 窄屏时操作区换行排列，消费方不用为每个断点写一遍布局。
 */
defineProps<{
  title?: string
  /** 标题下的说明文字。 */
  desc?: string
  /** 标题下方的品牌图标：SVG path 的 d 属性；需要任意节点时用 icon 槽。 */
  icon?: string
}>()
</script>

<template>
  <header class="mx-toolbar">
    <div class="mx-toolbar__titles">
      <div v-if="icon || $slots.icon" class="mx-toolbar__icon">
        <slot name="icon">
          <svg v-if="icon" viewBox="0 0 24 24" aria-hidden="true"><path :d="icon" /></svg>
        </slot>
      </div>
      <div class="mx-toolbar__text">
        <h1 v-if="title" class="mx-toolbar__title">{{ title }}</h1>
        <slot name="title" />
        <p v-if="desc" class="mx-toolbar__desc">{{ desc }}</p>
        <slot name="desc" />
      </div>
    </div>
    <div v-if="$slots.actions" class="mx-toolbar__actions">
      <slot name="actions" />
    </div>
  </header>
</template>

<style scoped>
.mx-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--sp-2) var(--sp-3);
}
.mx-toolbar__titles {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sp-2) var(--sp-3);
  min-inline-size: 0;
}
.mx-toolbar__icon {
  display: inline-flex;
  flex: none;
  color: var(--text-sub);
}
.mx-toolbar__icon :deep(svg) {
  inline-size: 20px;
  block-size: 20px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.mx-toolbar__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-inline-size: 0;
}
.mx-toolbar__title {
  font-size: var(--fs-title3);
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.3;
  color: var(--text-main);
}
.mx-toolbar__desc {
  color: var(--text-sub);
  font-size: var(--fs-footnote1);
  line-height: 1.5;
}
.mx-toolbar__actions {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--sp-2);
}
@media (max-width: 768px) {
  .mx-toolbar {
    flex-direction: column;
    align-items: stretch;
  }
  .mx-toolbar__title {
    font-size: var(--fs-title2);
  }
  .mx-toolbar__actions {
    justify-content: flex-start;
  }
}

/* fnos：标题加粗、不加字距 */
html[data-ui-style="fnos"] .mx-toolbar__title {
  font-size: var(--fs-title3);
  letter-spacing: 0;
}
@media (max-width: 768px) {
  html[data-ui-style="fnos"] .mx-toolbar__title {
    font-size: var(--fs-title4);
  }
}
</style>
