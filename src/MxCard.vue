<script setup lang="ts">
/**
 * MxCard —— 内容卡片。三个部件：标题行、行、卡内说明。
 *
 * 卡片是分组内容的外壳。标题行给出这个分组在讲什么，
 * 卡内说明用一句话交代这个分组的边界条件或影响范围。
 */
withDefaults(defineProps<{
  title?: string
  /** 标题下的说明。 */
  desc?: string
  /** 标题行图标：SVG path 的 d 属性；需要任意节点时用 icon 槽。 */
  icon?: string
  as?: string
}>(), {
  as: 'section',
  desc: undefined,
  icon: undefined,
})
</script>

<template>
  <component :is="as" class="mx-card">
    <div v-if="title || desc || icon || $slots.header || $slots.actions" class="mx-card__head">
      <span v-if="icon || $slots.icon" class="mx-card__icon" aria-hidden="true">
        <slot name="icon">
          <svg v-if="icon" viewBox="0 0 24 24" aria-hidden="true"><path :d="icon" /></svg>
        </slot>
      </span>
      <div class="mx-card__titles">
        <slot name="header">
          <h2 v-if="title" class="mx-card__title">{{ title }}</h2>
          <p v-if="desc" class="mx-card__desc">{{ desc }}</p>
        </slot>
      </div>
      <div v-if="$slots.actions" class="mx-card__actions">
        <slot name="actions" />
      </div>
    </div>
    <div class="mx-card__body">
      <slot />
    </div>
    <p v-if="$slots.note" class="mx-card__note">
      <slot name="note" />
    </p>
    <footer v-if="$slots.footer" class="mx-card__foot">
      <slot name="footer" />
    </footer>
  </component>
</template>

<style scoped>
.mx-card {
  display: flex;
  flex-direction: column;
  min-inline-size: 0;
  border: 1px solid var(--card-border);
  border-radius: var(--card-radius);
  background: var(--card-bg);
  box-shadow: var(--card-shadow-sm);
  overflow: hidden;
}
.mx-card__head {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  padding: var(--sp-3) var(--pad-row);
  border-block-end: 1px solid var(--hairline);
}
.mx-card__icon {
  display: inline-flex;
  flex: none;
  inline-size: 16px;
  block-size: 16px;
  color: var(--text-muted);
}
.mx-card__icon :deep(svg) {
  inline-size: 16px;
  block-size: 16px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.mx-card__titles {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-inline-size: 0;
}
.mx-card__title {
  font-size: var(--fs-subtitle);
  font-weight: 700;
  line-height: 1.35;
  color: var(--text-main);
}
.mx-card__desc {
  font-size: var(--fs-caption);
  line-height: 1.5;
  color: var(--text-muted);
}
.mx-card__actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--sp-2);
}
.mx-card__body {
  display: flex;
  flex-direction: column;
  min-inline-size: 0;
}
.mx-card__note {
  padding: var(--sp-3) var(--pad-row);
  font-size: var(--fs-caption);
  line-height: 1.5;
  color: var(--text-muted);
}
.mx-card__foot {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  padding: var(--sp-3) var(--pad-row);
  border-block-start: 1px solid var(--hairline);
}

/* fnos：白底细线卡片、不用阴影；头部保留一条分隔线，底部操作区不画线 */
html[data-ui-style="fnos"] .mx-card {
  border-color: var(--card-border);
  box-shadow: none;
}
html[data-ui-style="fnos"] .mx-card__head {
  padding: var(--card-padding-block) var(--card-padding-inline) var(--sp-3);
  border-block-end-color: var(--divider);
}
html[data-ui-style="fnos"] .mx-card__icon {
  color: var(--text-sub);
}
html[data-ui-style="fnos"] .mx-card__title {
  font-size: var(--card-title-size);
  font-weight: 600;
}
html[data-ui-style="fnos"] .mx-card__body {
  padding: var(--sp-3) var(--card-padding-inline) var(--card-padding-block);
}
html[data-ui-style="fnos"] .mx-card__note {
  padding: 0 var(--card-padding-inline) var(--card-padding-block);
}
html[data-ui-style="fnos"] .mx-card__foot {
  padding: 0 var(--card-padding-inline) var(--card-padding-block);
  border-block-start: 0;
}
@media (max-width: 768px) {
  html[data-ui-style="fnos"] .mx-card {
    border-color: transparent;
    border-radius: var(--r-lg);
  }
}
</style>
