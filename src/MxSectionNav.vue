<script setup lang="ts">
/**
 * MxSectionNav —— 保形分区导航：nav#mobileSectionNav.section-nav
 * → div.rail-brand（有品牌槽时）→ 直接子 a。层叠样式由消费端 CSS 提供，本组件不带 style 块。
 * 不接管选中状态、键盘与路由；select 同步转交原事件，不 preventDefault、不发模型更新。
 */
import MxSectionNavIcon from './MxSectionNavIcon.vue'
import type { SectionNavItem } from './navigation'

defineProps<{
  items: readonly SectionNavItem[]
  active: string | null
  navLabel: string
}>()

const emit = defineEmits<{
  select: [id: string, event: MouseEvent]
}>()
</script>

<template>
  <nav id="mobileSectionNav" class="section-nav" :aria-label="navLabel">
    <div v-if="$slots.brand" class="rail-brand">
      <slot name="brand" />
    </div>
    <a
      v-for="item in items"
      :key="item.id"
      :href="item.href"
      :data-section="item.id"
      :aria-label="item.shortLabel !== undefined ? item.label : undefined"
      :aria-current="active === item.id ? 'page' : undefined"
      @click="emit('select', item.id, $event)"
    >
      <slot name="icon" :item="item">
        <MxSectionNavIcon v-if="item.icon" :icon="item.icon" />
      </slot>
      <template v-if="item.shortLabel !== undefined">
        <span class="desktop-nav-label">{{ item.label }}</span>
        <span class="mobile-nav-label">{{ item.shortLabel }}</span>
      </template>
      <span v-else>{{ item.label }}</span>
    </a>
  </nav>
</template>
