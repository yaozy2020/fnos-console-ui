<script setup lang="ts">
/**
 * MxSectionLabel —— 分组小标题。用于把同一张卡内的内容切成几组。
 *
 * 与卡外组标题的区别：卡外组标题由消费方自己排版，
 * 这个组件用于卡内的小节标题，因此自带上分隔线。
 * 只负责标题与分隔，不承载交互。
 */
defineProps<{
  label: string
}>()
</script>

<template>
  <p class="mx-section-label">{{ label }}</p>
</template>

<style scoped>
.mx-section-label {
  margin-block-start: 0;
  padding: var(--sp-3) var(--pad-row);
  border-block-start: 1px solid var(--hairline);
  color: var(--text-muted);
  font-size: var(--fs-footnote1);
  font-weight: 400;
  line-height: 1.4;
}
.mx-section-label:first-child {
  border-block-start: 0;
}

/* fnos：分组标题在卡片外，深色加粗，不带分隔线 */
html[data-ui-style="fnos"] .mx-section-label {
  margin-block: var(--sp-4) var(--sp-2);
  padding: 0;
  border-block-start: 0;
  color: var(--text-main);
  font-size: var(--fs-body1);
  font-weight: 600;
}
html[data-ui-style="fnos"] .mx-section-label:first-child {
  margin-block-start: 0;
}
</style>
