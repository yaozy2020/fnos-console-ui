<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { copyText } from 'fnos-console-ui/clipboard'

const props = defineProps<{
  title: string
  version: string
  closeLabel: string
  summary?: string
  linksLabel: string
  links: readonly { title: string; href: string }[]
  newWindowLabel?: string
  faqTitle: string
  questions: readonly { key: string; question: string; answer: string }[]
  feedback: { label: string; value: string; copy: string; copied: string; failed: string }
  ids: { dialog: string; title: string; faq: string; version?: string; close?: string }
}>()

const dialog = ref<HTMLDialogElement>()
const number = ref<HTMLElement>()
const status = ref<'copied' | 'failed'>()
let attempt = 0
let timer: ReturnType<typeof setTimeout> | undefined

function reset() {
  attempt++
  clearTimeout(timer)
  status.value = undefined
}

function open() {
  const el = dialog.value
  if (!el || el.open) return
  reset()
  el.showModal()
  el.scrollTop = 0
}

function close() {
  dialog.value?.close()
}

function copySelection() {
  try {
    const selection = window.getSelection()
    if (!selection || !number.value) return false
    selection.selectAllChildren(number.value)
    if (!document.execCommand('copy')) return false
    selection.removeAllRanges()
    return true
  } catch {
    return false
  }
}

async function copy() {
  reset()
  const ticket = attempt
  const value = props.feedback.value
  const result = await copyText(value)
  if (attempt !== ticket || !dialog.value?.open || value !== props.feedback.value) return
  if (result.status === 'copied' || copySelection()) {
    status.value = 'copied'
    timer = setTimeout(reset, 3000)
  } else {
    status.value = 'failed'
  }
}

onBeforeUnmount(reset)
defineExpose({ open, close })
</script>

<template>
  <dialog ref="dialog" :id="ids.dialog" class="about-dialog" :aria-labelledby="ids.title" @close="!dialog?.open && reset()">
    <div class="about-header">
      <div class="about-title-row">
        <div class="about-title-group">
          <h2 :id="ids.title">{{ title }}</h2>
          <span v-if="version" :id="ids.version" class="about-version">{{ version }}</span>
        </div>
        <button type="button" autofocus class="btn-outline icon-button about-close-btn" :id="ids.close" :title="closeLabel" :aria-label="closeLabel" @click="close">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>
      <p v-if="summary">{{ summary }}</p>
    </div>
    <slot name="runtime" />
    <div class="about-links" role="group" :aria-label="linksLabel">
      <a v-for="link in links" :key="link.href" :href="link.href" target="_blank" rel="noopener noreferrer">
        <strong>{{ link.title }}<span v-if="newWindowLabel" class="sr-only">{{ newWindowLabel }}</span></strong>
        <span>{{ link.href.replace(/^https?:\/\//, '') }}</span>
      </a>
    </div>
    <section class="faq" :aria-labelledby="ids.faq">
      <h3 :id="ids.faq">{{ faqTitle }}</h3>
      <div class="feedback-group">
        {{ feedback.label }}<span>
          <strong ref="number">{{ feedback.value }}</strong>
          <button type="button" class="copy-group" :class="{ copied: status === 'copied' }" :title="feedback.copy" :aria-label="feedback.copy" @click="copy">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path v-if="status === 'copied'" d="m4 12 5 5L20 6" />
              <g v-else>
                <rect x="8" y="8" width="13" height="13" rx="2" />
                <path d="M5 16a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2" />
              </g>
            </svg>
          </button>
        </span>
      </div>
      <p role="status" class="feedback-copy-status" :class="{ failed: status === 'failed' }">{{ status ? feedback[status] : '' }}</p>
      <details v-for="item in questions" :key="item.key">
        <summary>{{ item.question }}</summary>
        <p>{{ item.answer }}</p>
      </details>
    </section>
    <form method="dialog" class="about-actions">
      <button type="submit" class="btn-primary">{{ closeLabel }}</button>
    </form>
  </dialog>
</template>

<style scoped>
@media (pointer: coarse) {
  html[data-ui-style] .about-dialog button {
    min-width: 44px;
    min-height: 44px;
  }
}
</style>
