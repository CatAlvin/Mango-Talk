<script setup>
import { computed } from 'vue'

const props = defineProps({
  name: { type: String, required: true },
  demo: Boolean,
  group: Boolean,
  roomId: Number,
})
const people = ['林间', '陈予', '许知夏', '周舟', '宋青']
const position = computed(() => {
  if (!props.demo) return null
  const i = props.group
    ? (props.roomId === 1 ? 5 : props.roomId === 3 ? 6 : 7 + props.roomId % 2)
    : people.indexOf(props.name)
  if (i < 0) return null
  return (i % 3) * 50 + '% ' + Math.floor(i / 3) * 50 + '%'
})
</script>

<template>
  <span v-if="position" class="avatar illustrated" :style="{ backgroundPosition: position }" aria-hidden="true"></span>
  <span v-else class="avatar" :class="'tone-' + (name.codePointAt(0) % 4)" aria-hidden="true">{{ Array.from(name)[0]?.toUpperCase() }}</span>
</template>

<style>
.avatar {
  width: var(--size, 44px);
  height: var(--size, 44px);
  display: inline-grid;
  place-items: center;
  border-radius: 50%;
  background-color: #ffe2b4;
  color: #693400;
  font-weight: 650;
  font-size: calc(var(--size, 44px) * .4);
  flex-shrink: 0;
}
.illustrated { background-image: url('/demo/avatars.webp'); background-size: 300% 300%; }
.tone-1 { color: #204e43; background-color: #cae6da; }
.tone-2 { color: #324c72; background-color: #dbe6ff; }
.tone-3 { color: #713c47; background-color: #f4d9da; }
</style>
