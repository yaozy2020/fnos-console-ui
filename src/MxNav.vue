<script setup lang="ts">
/**
 * MxNav —— 分区导航。
 * mode=auto：≥769px 为竖向侧栏，≤768px 为底部标签栏（miuix 风格下为悬浮胶囊），与 css/base.css 的断点一致。
 * 键盘：方向键在项间移动并选中（roving tabindex）。
 * 窄屏用 shortLabel 缩短文案；此时按钮的 accessible name 固定为完整 label。
 * 项带 href 时渲染为 <a>（保留原生链接语义与修饰键行为）；select 事件把原始事件交给消费方，
 * 由消费方决定是否 preventDefault（例如自己接管 hash 路由）。
 */
import { ref } from 'vue'

export interface MxNavItem {
  id: string
  label: string
  /** 窄屏标签栏使用的短文案，缺省时复用 label */
  shortLabel?: string
  badge?: string | number
  /** 传了就渲染为 <a href>，否则是 <button type="button"> */
  href?: string
  /** 透传到链接/按钮上的额外属性（例如 data-section），供消费方脚本与测试定位 */
  attrs?: Record<string, string>
}

const props = withDefaults(defineProps<{
  items: MxNavItem[]
  modelValue?: string
  ariaLabel?: string
  mode?: 'auto' | 'bar' | 'rail'
}>(), {
  ariaLabel: '主导航',
  mode: 'auto',
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
  select: [id: string, event: MouseEvent | KeyboardEvent]
}>()

const links = ref<HTMLElement[]>([])

function isActive(id: string): boolean {
  return id === props.modelValue
}

function isTabbable(id: string, index: number): boolean {
  return isActive(id) || (props.modelValue === undefined && index === 0)
}

function name(item: MxNavItem): string {
  return item.badge === undefined ? item.label : `${item.label}（${item.badge}）`
}

function select(id: string, event: MouseEvent | KeyboardEvent) {
  emit('update:modelValue', id)
  emit('select', id, event)
}

function setLink(el: unknown, index: number) {
  if (el instanceof HTMLElement) links.value[index] = el
}

function onKeydown(event: KeyboardEvent, index: number) {
  const forward = event.key === 'ArrowRight' || event.key === 'ArrowDown'
  const backward = event.key === 'ArrowLeft' || event.key === 'ArrowUp'
  if (!forward && !backward) return
  event.preventDefault()
  const total = props.items.length
  if (total === 0) return
  const next = (index + (forward ? 1 : -1) + total) % total
  const item = props.items[next]
  if (!item) return
  select(item.id, event)
  links.value[next]?.focus()
}
</script>

<template>
  <nav class="mx-nav" :class="`mx-nav--${mode}`" :aria-label="ariaLabel">
    <div v-if="$slots.brand" class="mx-nav__brand">
      <slot name="brand" />
    </div>
    <ul class="mx-nav__list">
      <li v-for="(item, index) in items" :key="item.id" class="mx-nav__item">
        <component
          :is="item.href ? 'a' : 'button'"
          :ref="(el: unknown) => setLink(el, index)"
          :type="item.href ? undefined : 'button'"
          :href="item.href"
          v-bind="item.attrs"
          class="mx-nav__link"
          :class="{ 'is-active': isActive(item.id) }"
          :aria-current="isActive(item.id) ? 'page' : undefined"
          :aria-label="item.shortLabel ? name(item) : undefined"
          :tabindex="isTabbable(item.id, index) ? 0 : -1"
          @click="select(item.id, $event)"
          @keydown="onKeydown($event, index)"
        >
          <slot name="icon" :item="item" />
          <span v-if="item.shortLabel" class="mx-nav__label mx-nav__label--full">{{ item.label }}</span>
          <span v-if="item.shortLabel" class="mx-nav__label mx-nav__label--short">{{ item.shortLabel }}</span>
          <span v-else class="mx-nav__label">{{ item.label }}</span>
          <span v-if="item.badge !== undefined" class="mx-nav__badge">{{ item.badge }}</span>
        </component>
      </li>
    </ul>
  </nav>
</template>

<style scoped>
.mx-nav {
  display: flex;
  flex-direction: column;
  align-self: start;
  min-inline-size: 0;
  border: 1px solid var(--hairline);
  border-radius: var(--r-md);
  background: var(--sidebar-bg);
  -webkit-backdrop-filter: blur(22px) saturate(160%);
  backdrop-filter: blur(22px) saturate(160%);
  box-shadow: var(--card-highlight), var(--card-shadow);
}
.mx-nav__brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 16px var(--sp-3) 14px;
  border-block-end: 1px solid var(--divider);
  text-align: center;
}
.mx-nav__list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px;
  list-style: none;
}
.mx-nav__link {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: flex-start;
  gap: 9px;
  inline-size: 100%;
  min-block-size: 36px;
  padding-inline: 11px;
  border: 1px solid transparent;
  border-radius: var(--r-xs);
  background: transparent;
  color: var(--text-sub);
  font: inherit;
  font-size: var(--fs-subtitle);
  font-weight: 500;
  text-align: start;
  cursor: pointer;
  transition:
    color var(--dur-fast) var(--ease-out),
    background-color var(--dur-fast) var(--ease-out);
}
.mx-nav__link :deep(svg) {
  flex: none;
  inline-size: 17px;
  block-size: 17px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.mx-nav__link:hover {
  background: var(--nav-hover-bg);
  color: var(--text-main);
}
.mx-nav__link.is-active {
  background: var(--primary-soft);
  color: var(--primary-text);
  font-weight: 600;
}
.mx-nav__link:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}
.mx-nav__label--short {
  display: none;
}
.mx-nav__badge {
  margin-inline-start: auto;
  padding-inline: 6px;
  border-radius: var(--r-full);
  background: var(--primary-soft);
  color: var(--primary-text);
  font-size: var(--fs-caption);
  line-height: 1.5;
}

/* 系统开启"减少透明度"时去掉背景模糊 */
@media (prefers-reduced-transparency: reduce) {
  .mx-nav {
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
}

/* miuix：悬浮胶囊侧栏 */
html[data-ui-style="miuix"] .mx-nav {
  gap: 4px;
  border-color: transparent;
  border-radius: var(--nav-radius);
  -webkit-backdrop-filter: blur(25px) saturate(160%);
  backdrop-filter: blur(25px) saturate(160%);
}
html[data-ui-style="miuix"] .mx-nav__list {
  gap: 4px;
  padding: var(--nav-padding, var(--sp-3));
}
html[data-ui-style="miuix"] .mx-nav__link {
  min-block-size: 44px;
  padding-inline: 14px;
  border-radius: var(--r-sm);
}

/* 窄屏：底部标签栏 */
@media (max-width: 768px) {
  .mx-nav--auto,
  .mx-nav--bar {
    position: fixed;
    inset-inline: 0;
    inset-block-end: 0;
    z-index: 5000;
    gap: 0;
    padding: 5px max(6px, env(safe-area-inset-right, 0px)) calc(5px + env(safe-area-inset-bottom, 0px))
      max(6px, env(safe-area-inset-left, 0px));
    border-width: 1px 0 0;
    border-radius: 0;
    background: var(--tabbar-bg);
    -webkit-backdrop-filter: blur(24px) saturate(180%);
    backdrop-filter: blur(24px) saturate(180%);
    box-shadow: none;
  }
  .mx-nav--auto .mx-nav__brand,
  .mx-nav--bar .mx-nav__brand {
    display: none;
  }
  .mx-nav--auto .mx-nav__list,
  .mx-nav--bar .mx-nav__list {
    flex-direction: row;
    gap: 0;
    padding: 0;
  }
  .mx-nav--auto .mx-nav__item,
  .mx-nav--bar .mx-nav__item {
    flex: 1 1 0;
    min-inline-size: 0;
  }
  .mx-nav--auto .mx-nav__link,
  .mx-nav--bar .mx-nav__link {
    flex-direction: column;
    justify-content: center;
    gap: 3px;
    min-block-size: 48px;
    padding: 2px var(--sp-1);
    border: 0;
    border-radius: 10px;
    background: transparent;
    color: var(--text-muted);
    font-size: var(--fs-caption);
    font-weight: 500;
    line-height: 1.25;
    text-align: center;
  }
  .mx-nav--auto .mx-nav__link :deep(svg),
  .mx-nav--bar .mx-nav__link :deep(svg) {
    inline-size: 22px;
    block-size: 22px;
    stroke-width: 1.75;
  }
  .mx-nav--auto .mx-nav__link:hover,
  .mx-nav--bar .mx-nav__link:hover {
    background: transparent;
    color: var(--text-sub);
  }
  .mx-nav--auto .mx-nav__link.is-active,
  .mx-nav--bar .mx-nav__link.is-active {
    background: transparent;
    color: var(--primary-text);
    font-weight: 600;
  }
  .mx-nav--auto .mx-nav__label--full,
  .mx-nav--bar .mx-nav__label--full {
    display: none;
  }
  .mx-nav--auto .mx-nav__label--short,
  .mx-nav--bar .mx-nav__label--short {
    display: inline;
  }
  .mx-nav__badge {
    display: none;
  }
  /* miuix 标志性悬浮胶囊底栏 (FloatingNavigationBar) */
  html[data-ui-style="miuix"] .mx-nav--auto,
  html[data-ui-style="miuix"] .mx-nav--bar {
    inset-inline-start: max(var(--nav-inset), env(safe-area-inset-left, 0px));
    inset-inline-end: max(var(--nav-inset), env(safe-area-inset-right, 0px));
    inset-block-end: calc(var(--nav-inset) + env(safe-area-inset-bottom, 0px));
    padding: var(--nav-padding, var(--sp-1));
    border: 1px solid var(--hairline);
    border-radius: var(--nav-radius);
    box-shadow: var(--shadow-pop);
  }
  html[data-ui-style="miuix"] .mx-nav--auto .mx-nav__link,
  html[data-ui-style="miuix"] .mx-nav--bar .mx-nav__link {
    min-block-size: 52px;
    padding: 5px 2px 4px;
    gap: 4px;
    border-radius: var(--nav-radius);
    color: var(--text-sub);
    font-size: 12px;
    line-height: 1.2;
    white-space: nowrap;
  }
  html[data-ui-style="miuix"] .mx-nav--auto .mx-nav__link.is-active,
  html[data-ui-style="miuix"] .mx-nav--bar .mx-nav__link.is-active {
    background: var(--primary-soft);
    box-shadow: inset 0 0 0 1px var(--primary-border);
    color: var(--text-main);
  }
}

@media (min-width: 769px) {
  .mx-nav--auto {
    position: sticky;
    inset-block-start: var(--sp-5);
  }
}

/* 模糊不支持时的不透明降级 */
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .mx-nav {
    background: var(--card-bg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .mx-nav__link {
    transition-duration: 0.01ms;
  }
}

/* fnos：贴左通高侧栏，选中项浅主色底 + 主色文字；窄屏为贴边白底栏 */
html[data-ui-style="fnos"] .mx-nav {
  border-color: transparent;
  border-radius: 0;
  background: var(--sidebar-bg);
  box-shadow: none;
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
}
html[data-ui-style="fnos"] .mx-nav__brand {
  flex-direction: row;
  justify-content: flex-start;
  gap: 10px;
  padding: var(--sp-2) var(--sp-2) var(--sp-4);
  border-block-end: 0;
  text-align: start;
}
html[data-ui-style="fnos"] .mx-nav__list {
  gap: 2px;
  padding: var(--sp-3);
}
html[data-ui-style="fnos"] .mx-nav__link {
  min-block-size: 40px;
  border-radius: var(--r-sm);
}
@media (min-width: 769px) {
  html[data-ui-style="fnos"] .mx-nav--auto {
    inset-block-start: 0;
    min-block-size: 100dvh;
    border-inline-end: 1px solid var(--card-border);
  }
}
@media (max-width: 768px) {
  html[data-ui-style="fnos"] .mx-nav--auto,
  html[data-ui-style="fnos"] .mx-nav--bar {
    padding: var(--sp-1) max(4px, env(safe-area-inset-right, 0px)) calc(var(--sp-1) + env(safe-area-inset-bottom, 0px)) max(4px, env(safe-area-inset-left, 0px));
    border-width: 1px 0 0;
    border-color: var(--card-border);
    background: var(--tabbar-bg);
    box-shadow: none;
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
  html[data-ui-style="fnos"] .mx-nav--auto .mx-nav__link,
  html[data-ui-style="fnos"] .mx-nav--bar .mx-nav__link {
    min-block-size: 52px;
    padding: var(--sp-1) 2px;
    gap: 2px;
    border-radius: 0;
  }
  html[data-ui-style="fnos"] .mx-nav--auto .mx-nav__link :deep(svg),
  html[data-ui-style="fnos"] .mx-nav--bar .mx-nav__link :deep(svg) {
    inline-size: 24px;
    block-size: 24px;
  }
}
</style>
