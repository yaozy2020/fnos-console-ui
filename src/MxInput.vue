<script setup lang="ts">
import { ref } from 'vue'
/**
 * MxInput —— 文本输入。
 * 触控设备上抬高到 44px 并把字号提到 16px，避免 iOS 聚焦时自动缩放页面。
 */
withDefaults(defineProps<{
  modelValue?: string | number
  type?: string
  placeholder?: string
  disabled?: boolean
  readonly?: boolean
  invalid?: boolean
  id?: string
  describedBy?: string
  inputmode?: 'none' | 'text' | 'tel' | 'url' | 'email' | 'numeric' | 'decimal' | 'search'
  autocomplete?: string
}>(), {
  modelValue: '',
  type: 'text',
})

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const control = ref<HTMLInputElement | null>(null)
defineExpose({ focus: () => control.value?.focus() })

function onInput(event: Event) {
  emit('update:modelValue', (event.target as HTMLInputElement).value)
}
</script>

<template>
  <input
    ref="control"
    class="mx-input"
    :class="{ 'is-invalid': invalid }"
    :type="type"
    :value="modelValue"
    :placeholder="placeholder"
    :disabled="disabled"
    :readonly="readonly"
    :id="id"
    :aria-describedby="describedBy"
    :aria-invalid="invalid || undefined"
    :inputmode="inputmode"
    :autocomplete="autocomplete"
    @input="onInput"
  />
</template>

<style scoped>
.mx-input {
  inline-size: 100%;
  min-block-size: 40px;
  padding-inline: var(--sp-3);
  border: 1px solid var(--card-border);
  border-radius: var(--r-sm);
  background: var(--card-bg);
  color: var(--text-main);
  font: inherit;
  font-size: var(--fs-subtitle);
  transition:
    border-color var(--dur-fast) var(--ease-out),
    box-shadow var(--dur-fast) var(--ease-out);
}
.mx-input::placeholder {
  color: var(--text-muted);
}
.mx-input:hover:not(:disabled) {
  border-color: var(--primary-border);
}
.mx-input:focus-visible {
  border-color: var(--primary);
  outline: 2px solid var(--primary);
  outline-offset: 1px;
}
.mx-input.is-invalid {
  border-color: var(--danger);
}
.mx-input:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}
@media (pointer: coarse) {
  .mx-input {
    min-block-size: 44px;
    font-size: 16px;
  }
}

/* fnos：白底细描边，描边保持 3:1 以便辨认控件边界 */
html[data-ui-style="fnos"] .mx-input {
  border-color: var(--input-border);
  border-radius: var(--r-sm);
}
</style>
