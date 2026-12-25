<script setup lang="ts">
/**
 * MxLogList —— 日志行列表。逐行渲染，按级别着色，支持关键字高亮。
 * 消费方传入已分好级别的行，日志获取、过滤与滚动跟随仍由消费方负责。
 */
withDefaults(defineProps<{
  lines: MxLogLine[]
  /** 关键字；命中片段会被标出。 */
  keyword?: string
  emptyText?: string
}>(), {
  keyword: '',
  emptyText: '暂无记录',
})

function splitByKeyword(text: string, keyword: string): { text: string; hit: boolean }[] {
  if (!keyword) return [{ text, hit: false }]
  const parts: { text: string; hit: boolean }[] = []
  const lower = text.toLowerCase()
  const needle = keyword.toLowerCase()
  let cursor = 0
  for (;;) {
    const at = lower.indexOf(needle, cursor)
    if (at < 0) break
    if (at > cursor) parts.push({ text: text.slice(cursor, at), hit: false })
    parts.push({ text: text.slice(at, at + keyword.length), hit: true })
    cursor = at + keyword.length
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor), hit: false })
  return parts
}
</script>

<script lang="ts">
export interface MxLogLine {
  time?: string
  text: string
  level?: 'info' | 'warn' | 'error' | 'success'
}
</script>

<template>
  <div class="mx-log">
    <p v-if="!lines.length" class="mx-log__empty">{{ emptyText }}</p>
    <ol v-else class="mx-log__list">
      <li
        v-for="(line, index) in lines"
        :key="index"
        class="mx-log__line"
        :class="`mx-log__line--${line.level ?? 'info'}`"
      >
        <time v-if="line.time" class="mx-log__time">{{ line.time }}</time>
        <span class="mx-log__text">
          <template v-if="keyword">
            <template v-for="(part, partIndex) in splitByKeyword(line.text, keyword)" :key="partIndex">
              <mark v-if="part.hit" class="mx-log__hit">{{ part.text }}</mark>
              <template v-else>{{ part.text }}</template>
            </template>
          </template>
          <template v-else>{{ line.text }}</template>
        </span>
      </li>
    </ol>
  </div>
</template>

<style scoped>
.mx-log {
  border: 1px solid var(--hairline);
  border-radius: var(--r-sm);
  background: var(--token-bg);
}
.mx-log__empty {
  padding: var(--sp-4);
  color: var(--text-muted);
  font-size: var(--fs-footnote1);
  text-align: center;
}
.mx-log__list {
  list-style: none;
  margin: 0;
  padding: var(--sp-2) var(--sp-3);
  max-block-size: 28rem;
  overflow-y: auto;
}
.mx-log__line {
  display: flex;
  align-items: baseline;
  gap: var(--sp-3);
  padding-block: 3px;
  font-family: var(--mono);
  font-size: var(--fs-footnote1);
  line-height: 1.6;
  overflow-wrap: anywhere;
}
.mx-log__time {
  flex: none;
  color: var(--text-muted);
}
.mx-log__text {
  min-inline-size: 0;
}
.mx-log__line--info {
  color: var(--log-info);
}
.mx-log__line--warn {
  color: var(--log-warn);
}
.mx-log__line--error {
  color: var(--log-error);
  font-weight: 600;
}
.mx-log__line--success {
  color: var(--log-success);
  font-weight: 600;
}
.mx-log__hit {
  padding: 0 2px;
  border-radius: 3px;
  background: var(--warning-bg);
  color: inherit;
  box-shadow: inset 0 0 0 1px var(--warning-border);
}

/* fnos：日志块用卡片底色与细线 */
html[data-ui-style="fnos"] .mx-log {
  border-color: var(--card-border);
  border-radius: 10px;
  background: var(--card-bg);
}
</style>
