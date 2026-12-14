<script setup>
import { computed, onMounted, ref } from 'vue'
import { MagnifyingGlassIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import MatchText from './MatchText.vue'

const props = defineProps({ chat: Object, activeId: Number })
const query = defineModel({ type: String })
const emit = defineEmits(['close', 'choose'])
const search = ref(null)
const roomId = computed(() => props.chat.roomStore.selectedRoomId)
const results = computed(() => {
  const keyword = query.value.trim().toLowerCase()
  if (!keyword) return []
  const hits = []
  for (const m of props.chat.currentMessages) {
    if (m.is_recalled) continue
    const text = [m.content, ...(m.attachments || []).map(file => file.original_name)].filter(Boolean).join(' · ')
    const pos = text.toLowerCase().indexOf(keyword)
    if (pos < 0) continue
    const start = Math.max(0, pos - 10)
    hits.push({ message: m, text: (start ? '…' : '') + text.slice(start, pos + keyword.length + 55) })
  }
  return hits.reverse()
})
onMounted(() => search.value.focus())
</script>
<template>
  <aside class="search-panel" aria-label="查找消息">
    <header><h2>查找消息</h2><button class="icon" aria-label="关闭查找" @click="emit('close')"><XMarkIcon /></button></header>
    <div class="find">
      <MagnifyingGlassIcon />
      <input ref="search" v-model="query" type="search" maxlength="100" placeholder="搜索内容或文件名" aria-label="搜索内容或文件名"
        @keydown.enter="!$event.isComposing && results.length && emit('choose', results[0].message.id)">
    </div>
    <p role="status">已加载的消息{{ query.trim() ? ' · ' + results.length + ' 条结果' : '' }}</p>
    <div class="hits">
      <button v-for="{ message, text } in results" :key="message.id" class="hit" :aria-current="activeId === message.id" @click="emit('choose', message.id)">
        <span class="split"><strong class="truncate">{{ chat.getSenderLabel(message) }}</strong><time>{{ chat.formatTime(message.created_at) }}</time></span>
        <span class="excerpt"><MatchText :query="query" :text="text" /></span>
      </button>
      <p v-if="query.trim() && !results.length">没有找到匹配的消息</p>
      <p v-if="chat.currentRoomError" role="alert">{{ chat.currentRoomError }}</p>
      <button v-if="chat.messageStore.hasOlder[roomId]" class="text-action" :disabled="chat.messageStore.olderLoading[roomId]" @click="chat.handleLoadOlder">
        {{ chat.messageStore.olderLoading[roomId] ? '正在加载…' : '加载更早的消息' }}
      </button>
    </div>
  </aside>
</template>
<style scoped>
.search-panel { padding: 0 18px; width: clamp(296px, 23vw, 350px); display: flex; flex-direction: column; background: var(--side); border-left: 1px solid var(--line); }
header { min-height: var(--head); display: flex; align-items: center; justify-content: space-between; }
h2 { font-size: 19px; }
.find { flex-shrink: 0; }
p { color: var(--muted); padding-block: 16px; font-size: 14px; }
.hits { overflow-y: auto; margin-inline: -8px; padding-inline: 3px; }
.hit { width: 100%; padding: 13px 10px; text-align: left; border-bottom: 1px solid var(--line); }
.hit:hover { background: var(--soft); }
.hit[aria-current=true] { background: var(--active); border-radius: 10px; }
time { color: var(--muted); font-size: 12px; }
.excerpt { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; margin-top: 4px; }
.text-action { min-height: 48px; width: 100%; }
@media (max-width: 1110px) {
  .search-panel { position: absolute; z-index: 8; inset: 0 0 0 auto; width: min(100%, 410px); box-shadow: var(--shadow); padding-block: env(safe-area-inset-top) env(safe-area-inset-bottom); }
}
@media (max-width: 760px) { .search-panel { width: 100%; } }
</style>
