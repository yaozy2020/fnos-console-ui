<script setup lang="ts">
/**
 * MxConfirmDialog —— 危险或不可逆操作的确认弹窗。
 * 焦点默认落在取消按钮；确认动作由消费方在 #confirm 插槽里绑定。
 * 打开期间不允许关闭（closeOnEsc / closeOnBackdrop 默认关闭），避免误触。
 */
import MxDialog from './MxDialog.vue'

withDefaults(defineProps<{
  open?: boolean
  title: string
  desc?: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'default' | 'danger'
}>(), {
  open: false,
  confirmLabel: '确认',
  cancelLabel: '取消',
  tone: 'default',
})

const emit = defineEmits<{
  'update:open': [value: boolean]
  'confirm': []
  'cancel': []
}>()

function cancel() {
  emit('cancel')
  emit('update:open', false)
}
</script>

<template>
  <MxDialog
    :open="open"
    :title="title"
    :desc="desc"
    :close-on-esc="false"
    :close-on-backdrop="false"
    @update:open="emit('update:open', $event)"
  >
    <slot />
    <template #actions>
      <slot name="actions">
        <button type="button" class="mx-confirm__cancel" data-mx-autofocus @click="cancel">
          {{ cancelLabel }}
        </button>
        <button
          type="button"
          class="mx-confirm__ok"
          :class="{ 'mx-confirm__ok--danger': tone === 'danger' }"
          @click="emit('confirm')"
        >
          {{ confirmLabel }}
        </button>
      </slot>
    </template>
  </MxDialog>
</template>

<style scoped>
.mx-confirm__cancel,
.mx-confirm__ok {
  min-block-size: 40px;
  padding-inline: var(--sp-4);
  border-radius: var(--r-md);
  font: inherit;
  font-size: var(--fs-subtitle);
  font-weight: 500;
  cursor: pointer;
  transition:
    background-color var(--dur-fast) var(--ease-out),
    transform var(--dur-fast) var(--ease-out);
}
.mx-confirm__cancel {
  background: var(--token-bg);
  color: var(--text-main);
}
.mx-confirm__ok {
  background: var(--primary-fill);
  color: var(--on-primary);
}
.mx-confirm__ok--danger {
  background: var(--danger-fill);
  color: var(--on-danger);
}
.mx-confirm__cancel:hover {
  background: var(--card-hover);
}
.mx-confirm__ok:hover:not(.mx-confirm__ok--danger) {
  filter: brightness(1.08);
}
.mx-confirm__ok--danger:hover {
  filter: brightness(0.94);
}
.mx-confirm__cancel:active,
.mx-confirm__ok:active {
  transform: scale(0.97);
}
.mx-confirm__cancel:focus-visible,
.mx-confirm__ok:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}
@media (pointer: coarse) {
  .mx-confirm__cancel,
  .mx-confirm__ok {
    min-block-size: 44px;
  }
}
/* Miuix 风格：弹窗按钮表面 38px，命中区 44px */
html[data-ui-style="miuix"] .mx-confirm__cancel,
html[data-ui-style="miuix"] .mx-confirm__ok {
  min-block-size: 44px;
  border-block: 3px solid transparent;
  background-clip: padding-box;
  border-radius: 16px;
}
@media (prefers-reduced-motion: reduce) {
  .mx-confirm__cancel,
  .mx-confirm__ok {
    transition-duration: 0.01ms;
  }
  .mx-confirm__cancel:active,
  .mx-confirm__ok:active {
    transform: none;
  }
}

/* fnos：小圆角；取消按钮走描边 */
html[data-ui-style="fnos"] .mx-confirm__cancel,
html[data-ui-style="fnos"] .mx-confirm__ok {
  border-radius: var(--r-sm);
}
html[data-ui-style="fnos"] .mx-confirm__cancel {
  background: var(--card-bg);
  border: 1px solid var(--control-border);
}
html[data-ui-style="fnos"] .mx-confirm__cancel:hover {
  border-color: var(--text-muted);
}
</style>
