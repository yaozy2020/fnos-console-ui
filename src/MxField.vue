<script setup lang="ts">
/**
 * MxField —— 表单字段外壳：标签 + 控件 + 提示/错误。
 * 通过作用域插槽把 id / describedBy / invalid 交给控件，控件侧无需自己拼 aria 关联。
 */
import { computed } from 'vue'
import { nextId } from './id'

const props = withDefaults(defineProps<{
  label?: string
  hint?: string
  error?: string
  required?: boolean
  id?: string
}>(), {
  required: false,
})

const controlId = props.id ?? nextId('mx-field')
const hintId = `${controlId}-hint`
const errorId = `${controlId}-error`
const describedBy = computed(() => (props.error ? errorId : props.hint ? hintId : undefined))
</script>

<template>
  <div class="mx-field" :class="{ 'is-invalid': !!error }">
    <label v-if="label" class="mx-field__label" :for="controlId">
      {{ label }}<span v-if="required" class="mx-field__required" aria-hidden="true">*</span>
    </label>
    <div class="mx-field__control">
      <slot :id="controlId" :describedBy="describedBy" :invalid="!!error" />
    </div>
    <p v-if="error" :id="errorId" class="mx-field__message mx-field__message--error" role="alert">{{ error }}</p>
    <p v-else-if="hint" :id="hintId" class="mx-field__message">{{ hint }}</p>
  </div>
</template>

<style scoped>
.mx-field {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
  min-inline-size: 0;
}
.mx-field__label {
  font-size: var(--fs-footnote1);
  font-weight: 500;
  color: var(--text-sub);
}
.mx-field__required {
  margin-inline-start: 2px;
  color: var(--danger);
}
.mx-field__control {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2);
  min-inline-size: 0;
}
.mx-field__message {
  font-size: var(--fs-caption);
  line-height: 1.5;
  color: var(--text-muted);
}
.mx-field__message--error {
  color: var(--danger-text);
}
</style>
