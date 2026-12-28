<script setup lang="ts" generic="T extends string">
defineProps<{
  name: string
  label: string
  options: readonly { value: T; label: string; description?: string }[]
  active: T
  buttons?: { groupId: string; labelId: string }
}>()
const emit = defineEmits<{ select: [value: T] }>()
</script>

<template>
  <div v-if="buttons" class="info-row">
    <span class="info-label" :id="buttons.labelId">{{ label }}</span>
    <div class="log-level-group" :id="buttons.groupId" role="group" :aria-labelledby="buttons.labelId">
      <button v-for="option in options" :key="option.value" type="button" class="btn-outline btn-xs log-level-btn"
        v-bind="{ [`data-${name}-option`]: option.value }" :aria-pressed="active === option.value"
        @click="emit('select', option.value)">{{ option.label }}</button>
    </div>
  </div>
  <fieldset v-else class="theme-options" :class="{ 'theme-options-two': options.length === 2 }">
    <legend>{{ label }}</legend>
    <label v-for="option in options" :key="option.value" class="theme-option" :class="{ 'is-selected': active === option.value }">
      <input type="radio" :name="name" :value="option.value" :checked="active === option.value" @change="emit('select', option.value)" />
      <span><strong>{{ option.label }}</strong><small v-if="option.description">{{ option.description }}</small></span>
    </label>
  </fieldset>
</template>
