<script setup lang="ts">
/**
 * MxEmpty —— 空状态：图标 + 标题 + 说明 + 可选操作。
 */
withDefaults(defineProps<{
  title?: string
  desc?: string
}>(), {})
</script>

<template>
  <div class="mx-empty">
    <div v-if="$slots.icon" class="mx-empty__icon">
      <slot name="icon" />
    </div>
    <p class="mx-empty__title">{{ title }}</p>
    <p v-if="desc" class="mx-empty__desc">{{ desc }}</p>
    <div v-if="$slots.action" class="mx-empty__action">
      <slot name="action" />
    </div>
  </div>
</template>

<style scoped>
.mx-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--sp-2);
  padding-block: var(--sp-6);
  padding-inline: var(--sp-4);
  text-align: center;
}
.mx-empty__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
}
.mx-empty__title {
  font-size: var(--fs-md);
  font-weight: 500;
  color: var(--text-main);
}
.mx-empty__desc {
  max-inline-size: 42ch;
  font-size: var(--fs-sm);
  line-height: 1.6;
  color: var(--text-muted);
}
.mx-empty__action {
  margin-block-start: var(--sp-2);
}
</style>
