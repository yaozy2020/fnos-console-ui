<script setup lang="ts">
/**
 * MxSectionNavIcon —— 分区导航四枚共用 SVG 图标的唯一实现。
 * 根节点直接是 svg：保持 viewBox、aria-hidden 与全部图元，无外壳/类名/样式。
 * K 的 providers 图标不纳入内置集合，由消费端本地槽返回。
 */
import type { SectionNavIconName } from './navigation'

defineProps<{ icon: SectionNavIconName }>()
</script>

<template>
  <svg v-if="icon === 'overview'" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>
  <svg v-else-if="icon === 'configuration'" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h5m4 0h7M4 17h10m4 0h2" /><circle cx="11" cy="7" r="2" /><circle cx="16" cy="17" r="2" /></svg>
  <svg v-else-if="icon === 'authorization'" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 8 3v6c0 4-4 7.5-8 9-4-1.5-8-5-8-9V6z" /><path d="m8.5 12 2.5 2.5 4.5-5" /></svg>
  <svg v-else viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8m-8 4h5" /></svg>
</template>
