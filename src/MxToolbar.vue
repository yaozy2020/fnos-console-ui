<script setup lang="ts">
/**
 * MxToolbar —— 页头工具条。标题 + 一组操作。
 * 窄屏时操作区换行排列，消费方不用为每个断点写一遍布局。
 */
defineProps<{
  title?: string
  /** 标题下的说明文字。 */
  desc?: string
  /** 标题下方的品牌图标。 */
  icon?: string
}>()
</script>

<template>
  <header class="mx-toolbar">
    <div class="mx-toolbar__titles">
      <div v-if="icon || $slots.icon" class="mx-toolbar__icon">
        <slot name="icon">{{ icon }}</slot>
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
}
.mx-toolbar__text {
  display: flex;
  flex-direction: column;
  gap: var(--sp-1);
  min-inline-size: 0;
}
.mx-toolbar__title {
  font-size: var(--fs-2xl);
  font-weight: 600;
  letter-spacing: -0.02em;
  line-height: 1.3;
}
.mx-toolbar__desc {
  color: var(--text-sub);
  font-size: var(--fs-sm);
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
  .mx-toolbar__actions {
    justify-content: flex-start;
  }
}
</style>
