<script setup lang="ts">
/**
 * MxSelect —— 下拉选择。
 * 用原生 <select> 承载：键盘与移动端系统选择器都是原生体验，只做外观统一。
 */
withDefaults(defineProps<{
  modelValue?: string | number
  options: Array<{ value: string | number; label: string; disabled?: boolean }>
  placeholder?: string
  disabled?: boolean
  invalid?: boolean
  id?: string
  describedBy?: string
}>(), {
  modelValue: '',
})

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

function onChange(event: Event) {
  emit('update:modelValue', (event.target as HTMLSelectElement).value)
}
</script>

<template>
  <div class="mx-select" :class="{ 'is-invalid': invalid }">
    <select
      class="mx-select__control"
      :value="modelValue"
      :disabled="disabled"
      :id="id"
      :aria-describedby="describedBy"
      :aria-invalid="invalid || undefined"
      @change="onChange"
    >
      <option v-if="placeholder" value="" disabled>{{ placeholder }}</option>
      <option v-for="option in options" :key="String(option.value)" :value="option.value" :disabled="option.disabled">
        {{ option.label }}
      </option>
    </select>
    <span class="mx-select__arrow" aria-hidden="true" />
  </div>
</template>

<style scoped>
.mx-select {
  position: relative;
  display: flex;
  align-items: center;
  min-inline-size: 0;
}
.mx-select__control {
  inline-size: 100%;
  min-block-size: 40px;
  padding-inline: var(--sp-3) calc(var(--sp-3) + 20px);
  border: 1px solid var(--card-border);
  border-radius: var(--r-sm);
  background: var(--card-bg);
  color: var(--text-main);
  font: inherit;
  font-size: var(--fs-subtitle);
  appearance: none;
  cursor: pointer;
  transition:
    border-color var(--dur-fast) var(--ease-out),
    box-shadow var(--dur-fast) var(--ease-out);
}
.mx-select__control:hover:not(:disabled) {
  border-color: var(--primary-border);
}
.mx-select__control:focus-visible {
  border-color: var(--primary);
  outline: 2px solid var(--primary);
  outline-offset: 1px;
}
.mx-select.is-invalid .mx-select__control {
  border-color: var(--danger);
}
.mx-select__control:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}
.mx-select__arrow {
  position: absolute;
  inset-inline-end: var(--sp-3);
  inline-size: 8px;
  block-size: 8px;
  border-inline-end: 2px solid var(--text-muted);
  border-block-end: 2px solid var(--text-muted);
  transform: translateY(-2px) rotate(45deg);
  pointer-events: none;
}
@media (pointer: coarse) {
  .mx-select__control {
    min-block-size: 44px;
    font-size: 16px;
  }
}

/* fnos：白底细描边，描边保持 3:1 以便辨认控件边界 */
html[data-ui-style="fnos"] .mx-select__control {
  border-color: var(--input-border);
  border-radius: var(--r-sm);
}
</style>
