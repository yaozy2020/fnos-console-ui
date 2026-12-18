<script setup lang="ts">
/**
 * MxInfoRow —— 键值信息行。用于设置分组内展示"名称 + 当前值"。
 * label 与 value 是纯展示关系；需要点击时由消费方用 as="button" 自行绑定事件。
 */
withDefaults(defineProps<{
  label: string
  value?: string
  hint?: string
  as?: string
}>(), {
  as: 'div',
})
</script>

<template>
  <component :is="as" class="mx-info-row">
    <span class="mx-info-row__label">
      {{ label }}
      <small v-if="hint" class="mx-info-row__hint">{{ hint }}</small>
    </span>
    <span class="mx-info-row__value"><slot>{{ value }}</slot></span>
  </component>
</template>

<style scoped>
.mx-info-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-2);
  padding-block: var(--sp-2);
  border-block-end: 1px solid var(--hairline);
  font-size: var(--fs-md);
}
.mx-info-row:last-child {
  border-block-end: 0;
}
.mx-info-row__label {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--sp-2);
  color: var(--text-sub);
  min-inline-size: 0;
}
.mx-info-row__hint {
  color: var(--text-muted);
  font-size: var(--fs-xs);
}
.mx-info-row__value {
  color: var(--text-main);
  font-weight: 500;
  text-align: end;
  min-inline-size: 0;
  overflow-wrap: anywhere;
}
</style>
