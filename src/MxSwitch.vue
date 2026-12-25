<script setup lang="ts">
/**
 * MxSwitch —— Miuix 风格拨动开关。
 *
 * 用 <button role="switch"> 承载状态：真正的 v-model、无障碍语义、键盘可达与弹簧回弹。
 * 外观与 css/miuix.css 里纯 CSS 的 `.toggle-row input[type="checkbox"]` 保持同一控件语言。
 *
 * 默认风格用基础 token（--card-hover / --card-bg / --card-shadow），miuix 风格下改用
 * --miuix-switch-off / --miuix-switch-knob / --miuix-switch-knob-shadow（均由消费方主题提供）。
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
  border-radius: var(--r-full);
  background: var(--card-hover);
  cursor: pointer;
  transition: background-color var(--dur-med) var(--ease-out);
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
  background: var(--card-bg);
  box-shadow: var(--card-shadow);
  /* 弹簧回弹：带过冲的缓动曲线，兼容基线浏览器（不用 linear()） */
  transition:
    transform 0.28s cubic-bezier(0.34, 1.56, 0.64, 1),
    inline-size var(--dur-fast) var(--ease-out);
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
/* miuix 风格的开关配色 */
html[data-ui-style="miuix"] .mx-switch {
  background: var(--miuix-switch-off);
}
html[data-ui-style="miuix"] .mx-switch[aria-checked="true"] {
  background: var(--primary);
}
html[data-ui-style="miuix"] .mx-switch__knob {
  background: var(--miuix-switch-knob);
  box-shadow: var(--miuix-switch-knob-shadow);
}
/* 触控命中区扩展到 44px 高，不改变视觉尺寸 */
@media (pointer: coarse) {
  .mx-switch::before {
    content: "";
    position: absolute;
    inset-block: -9px;
    inset-inline: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .mx-switch,
  .mx-switch__knob {
    transition-duration: 0.01ms;
  }
}

/* fnos：iOS 式拨杆，44×24，按压不拉伸 */
html[data-ui-style="fnos"] .mx-switch {
  inline-size: 44px;
  block-size: 24px;
  background: var(--switch-off);
}
html[data-ui-style="fnos"] .mx-switch[aria-checked="true"] {
  background: var(--primary);
}
html[data-ui-style="fnos"] .mx-switch__knob {
  inset-block-start: 2px;
  inset-inline-start: 2px;
  inline-size: 20px;
  block-size: 20px;
  background: var(--switch-knob);
  box-shadow: var(--switch-knob-shadow);
}
html[data-ui-style="fnos"] .mx-switch:active:not(:disabled) .mx-switch__knob {
  inline-size: 20px;
}
html[data-ui-style="fnos"] .mx-switch[aria-checked="true"] .mx-switch__knob,
html[data-ui-style="fnos"] .mx-switch[aria-checked="true"]:active:not(:disabled) .mx-switch__knob {
  transform: translateX(20px);
}
</style>
