<script setup>
import { computed } from 'vue'
const props = defineProps({ text: String, query: String })
const parts = computed(() => {
  const term = props.query?.trim()
  if (!term) return [props.text]
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return props.text.split(new RegExp('(' + escaped + ')', 'gi'))
})
</script>
<template>
  <template v-for="(part, i) in parts" :key="i"><mark v-if="i % 2">{{ part }}</mark><template v-else>{{ part }}</template></template>
</template>
<style scoped>
mark { color: #2c1d00; background: #ffd589; border-radius: 3px; }
</style>
