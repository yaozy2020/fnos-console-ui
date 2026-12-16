<script setup lang="ts">
/**
 * MxSwitch —— Miuix 风格拨动开关（唯一带行为的组件）。
 *
 * 与 css/miuix.css 里纯 CSS 的 `.toggle-row input[type="checkbox"]` 等价外观，
 * 区别只在于这里用 <button role="switch"> 承载状态：有真正的 v-model、
 * 无障碍语义、键盘可达与弹簧回弹动效。
 *
 * 依赖的 token（由消费方主题文件提供）：--miuix-switch-off / --miuix-switch-knob /
 * --miuix-switch-knob-shadow / --primary；缺失时使用中性兜底值。
 */
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  /** 开关状态，配合 v-model 使用 */
  modelValue?: boolean
  disabled?: boolean
  id?: string
  /** 无可见标签时必须给出 */
  ariaLabel?: string
  ariaDescribedby?: string
}>(), {
  modelValue: false,
  disabled: false,
})

const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()

const checked = computed(() => props.modelValue)

function toggle() {
  if (props.disabled) return
  emit('update:modelValue', !props.modelValue)
}
</script>

<template>
  <button
    type="button"
    role="switch"
    class="mx-switch"
    :id="id"
    :aria-checked="checked ? 'true' : 'false'"
    :aria-label="ariaLabel"
    :aria-describedby="ariaDescribedby"
    :disabled="disabled"
    @click="toggle"
  >
    <span class="mx-switch__knob" aria-hidden="true" />
  </button>
</template>

<style scoped>
.mx-switch {
  position: relative;
  flex: none;
  inline-size: 46px;
  block-size: 26px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: var(--miuix-switch-off, color-mix(in srgb, var(--text-muted, #6b7280) 32%, transparent));
  cursor: pointer;
  transition: background-color 0.2s var(--ease-out, cubic-bezier(0.16, 1, 0.3, 1));
}
.mx-switch[aria-checked="true"] {
  background: var(--primary);
}
.mx-switch__knob {
  position: absolute;
  inset-block-start: 3px;
  inset-inline-start: 3px;
  inline-size: 20px;
  block-size: 20px;
  border-radius: 50%;
  background: var(--miuix-switch-knob, #ffffff);
  box-shadow: var(--miuix-switch-knob-shadow, 0 1px 3px rgba(0, 0, 0, 0.18));
  /* 弹簧回弹：带过冲的缓动曲线，兼容基线浏览器（不用 linear()） */
  transition:
    transform 0.28s cubic-bezier(0.34, 1.56, 0.64, 1),
    inline-size 0.16s var(--ease-out, cubic-bezier(0.16, 1, 0.3, 1));
}
.mx-switch[aria-checked="true"] .mx-switch__knob {
  transform: translateX(20px);
}
/* 按压时滑块拉伸，松开回弹 */
.mx-switch:active:not(:disabled) .mx-switch__knob {
  inline-size: 24px;
}
.mx-switch[aria-checked="true"]:active:not(:disabled) .mx-switch__knob {
  transform: translateX(16px);
}
.mx-switch:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}
.mx-switch:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  .mx-switch,
  .mx-switch__knob {
    transition-duration: 0.01ms;
  }
}
</style>
