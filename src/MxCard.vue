<script setup lang="ts">
/**
 * MxCard —— 内容卡片。
 * 内边距与圆角跟随 --miuix-card-* token（桌面 22px / 移动 16px 由共享层媒体查询切换）。
 */
withDefaults(defineProps<{
  title?: string
  desc?: string
  as?: string
}>(), {
  as: 'section',
})
</script>

<template>
  <component :is="as" class="mx-card">
    <div v-if="title || desc || $slots.header || $slots.actions" class="mx-card__head">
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
    <footer v-if="$slots.footer" class="mx-card__foot">
      <slot name="footer" />
    </footer>
  </component>
</template>

<style scoped>
.mx-card {
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
  min-inline-size: 0;
  padding-block: var(--miuix-card-padding-block);
  padding-inline: var(--miuix-card-padding-inline);
  border: 1px solid var(--card-border);
  border-radius: var(--miuix-card-radius);
  background: var(--card-bg);
  box-shadow: var(--card-shadow-sm);
}
.mx-card__head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--sp-3);
}
.mx-card__titles {
  display: flex;
  flex-direction: column;
  gap: var(--sp-1);
  min-inline-size: 0;
}
.mx-card__title {
  font-size: var(--fs-lg);
  font-weight: 600;
  line-height: 1.35;
}
.mx-card__desc {
  font-size: var(--fs-sm);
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
  gap: var(--sp-3);
  min-inline-size: 0;
}
.mx-card__foot {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  padding-block-start: var(--sp-3);
  border-block-start: 1px solid var(--hairline);
}
</style>
