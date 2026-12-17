<script setup lang="ts">
/**
 * MxSpinner —— 载入指示。颜色跟随 currentColor，尺寸由 size 决定。
 * 传 label 时作为状态播报；不传则对读屏隐藏（按钮内联使用时由按钮的 aria-busy 表达）。
 */
withDefaults(defineProps<{
  size?: number
  label?: string
}>(), {
  size: 16,
  label: '',
})
</script>

<template>
  <span
    class="mx-spinner"
    :style="{ '--mx-spinner-size': `${size}px` }"
    :role="label ? 'status' : undefined"
    :aria-label="label || undefined"
    :aria-hidden="label ? undefined : 'true'"
  >
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle class="mx-spinner__track" cx="12" cy="12" r="9" />
      <path class="mx-spinner__arc" d="M12 3a9 9 0 0 1 9 9" />
    </svg>
  </span>
</template>

<style scoped>
.mx-spinner {
  display: inline-flex;
  flex: none;
  inline-size: var(--mx-spinner-size, 16px);
  block-size: var(--mx-spinner-size, 16px);
  color: currentColor;
}
.mx-spinner svg {
  inline-size: 100%;
  block-size: 100%;
  animation: mx-spinner-rotate 0.8s linear infinite;
}
.mx-spinner__track {
  fill: none;
  stroke: currentColor;
  stroke-width: 2.5;
  opacity: 0.25;
}
.mx-spinner__arc {
  fill: none;
  stroke: currentColor;
  stroke-width: 2.5;
  stroke-linecap: round;
}
@keyframes mx-spinner-rotate {
  to {
    transform: rotate(360deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .mx-spinner svg {
    animation-duration: 1.6s;
  }
}
</style>
