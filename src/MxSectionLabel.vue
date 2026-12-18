<script setup lang="ts">
/**
 * MxSectionLabel —— 分组小标题。用于把同一张卡内的内容切成几组。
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
  margin-block-start: var(--sp-1);
  padding-block-start: var(--sp-3);
  border-block-start: 1px solid var(--hairline);
  color: var(--text-muted);
  font-size: var(--fs-xs);
  font-weight: 600;
  letter-spacing: 0.03em;
}
</style>
