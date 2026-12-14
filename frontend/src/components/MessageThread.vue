<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import {
  ArrowDownIcon, ArrowDownTrayIcon, ArrowUturnLeftIcon, DocumentTextIcon, EllipsisHorizontalIcon,
} from '@heroicons/vue/24/outline'
import Avatar from './Avatar.vue'
import MatchText from './MatchText.vue'

const props = defineProps({ chat: Object, scrollRef: Function, query: String })
defineEmits(['reply'])
const list = ref(null)
const actions = ref(null)
const origin = ref(null)
const roomId = computed(() => props.chat.roomStore.selectedRoomId)
const messages = computed(() => props.chat.currentMessages)
const dayFormat = new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' })
const rows = computed(() => {
  let priorDay, prior
  return messages.value.map(message => {
    const iso = message.created_at
    const when = new Date(/(Z|[+-]\d\d:\d\d)$/.test(iso) ? iso : iso + 'Z')
    const day = when.toDateString()
    const divider = day === priorDay || Number.isNaN(when.getTime()) ? '' : dayFormat.format(when)
    const grouped = !!prior && !divider && prior.sender_id === message.sender_id && !message.is_recalled &&
      !prior.is_recalled && when - prior.when < 120000
    priorDay = day
    prior = { sender_id: message.sender_id, is_recalled: message.is_recalled, when }
    return { message, grouped, divider, mine: props.chat.isMine(message), time: props.chat.formatTime(iso) }
  })
})

function attach(el) {
  list.value = el
  props.scrollRef(el)
}
watch(list, (el, _, cleanup) => {
  if (!el || typeof ResizeObserver === 'undefined') return
  const observer = new ResizeObserver(() => {
    if (props.chat.isNearBottom && el.clientHeight && !origin.value) el.scrollTop = el.scrollHeight
  })
  observer.observe(el)
  cleanup(() => observer.disconnect())
})
watch(roomId, () => { actions.value = origin.value = null })
watch(() => props.chat.sending, pending => { if (pending) origin.value = null })
function remember() {
  const el = list.value
  if (!el || origin.value) return
  const top = el.getBoundingClientRect().top
  const first = [...el.querySelectorAll('[data-message-id]')].find(row => row.getBoundingClientRect().bottom > top)
  if (first) origin.value = { id: first.dataset.messageId, offset: first.getBoundingClientRect().top - top }
}
async function locate(id) {
  remember()
  await props.chat.locateMessage(id)
}
async function restore() {
  const el = list.value
  const row = el?.querySelector('[data-message-id="' + origin.value?.id + '"]')
  if (row) el.scrollTop += row.getBoundingClientRect().top - el.getBoundingClientRect().top - origin.value.offset
  origin.value = null
  await nextTick()
  props.chat.handleMessageScroll()
}
function latest() {
  origin.value = null
  props.chat.handleScrollToBottom()
}
function toggle(id) { actions.value = actions.value === id ? null : id }
function dismiss(event) {
  if (!event.target.closest('.message-tools')) actions.value = null
}
function escape(event) {
  if (event.key === 'Escape' && actions.value) {
    event.preventDefault()
    actions.value = null
  }
}
watch(actions, (value, _, cleanup) => {
  if (!value) return
  document.addEventListener('pointerdown', dismiss)
  document.addEventListener('keydown', escape, true)
  cleanup(() => {
    document.removeEventListener('pointerdown', dismiss)
    document.removeEventListener('keydown', escape, true)
  })
})
let hold
function startHold(event, id) {
  if (event.pointerType === 'touch' && !event.target.closest('a, button'))
    hold = setTimeout(() => { actions.value = id }, 500)
}
function cancelHold() { clearTimeout(hold) }
onBeforeUnmount(cancelHold)
defineExpose({ locate })
</script>
<template>
  <section class="message-area" aria-label="聊天记录">
    <div v-if="!messages.length" class="no-data">
      {{ chat.isCurrentRoomLoading ? '正在加载消息…' : chat.currentRoomError || '还没有消息，打个招呼吧' }}
      <button v-if="chat.currentRoomError" class="text-action" @click="chat.loadCurrentRoomMessages">重新加载</button>
    </div>
    <div v-else :ref="attach" class="message-scroll" @scroll="chat.handleMessageScroll">
      <div class="stream">
        <div class="history">
          <button v-if="chat.messageStore.hasOlder[roomId]" :disabled="chat.messageStore.olderLoading[roomId]" @click="chat.handleLoadOlder">
            {{ chat.messageStore.olderLoading[roomId] ? '正在加载…' : '查看更早消息' }}
          </button>
          <p v-if="chat.currentRoomError" role="alert">{{ chat.currentRoomError }} <button class="text-action" @click="chat.loadCurrentRoomMessages">重试</button></p>
        </div>
        <template v-for="{ message: m, grouped, divider, mine, time } in rows" :key="m.id">
          <div v-if="divider" class="day"><span>{{ divider }}</span></div>
          <article class="message-row" :class="{ mine, grouped, selected: chat.activeJumpMessageId === m.id, opened: actions === m.id }"
            :data-message-id="m.id" @pointerdown="startHold($event, m.id)" @pointerup="cancelHold" @pointercancel="cancelHold" @pointermove="cancelHold">
            <Avatar v-if="!mine && !grouped" :name="chat.getSenderLabel(m)" :demo="chat.authStore.demoMode" />
            <div class="message-body">
              <div v-if="!grouped" class="meta"><strong class="truncate">{{ chat.getSenderLabel(m) }}</strong><time>{{ time }}</time></div>
              <div class="bubble" :class="{ recalled: m.is_recalled }" :title="time">
                <template v-if="m.is_recalled">该消息已被撤回</template>
                <template v-else>
                  <button v-if="m.reply_to_message_id" class="quote truncate" title="查看原消息" @click="locate(m.reply_to_message_id)">
                    <b>{{ chat.getReplyPreviewTitle(m) }}</b> {{ chat.getReplyPreviewContent(m) }}
                  </button>
                  <p v-if="m.content" class="body-text"><MatchText v-if="query" :text="m.content" :query="query" /><template v-else>{{ m.content }}</template></p>
                  <a v-for="file in chat.getMessageAttachments(m)" :key="file.upload_id || file.id" :href="file.file_url" target="_blank"
                    rel="noopener noreferrer" @click.prevent="chat.openAttachment(file)">
                    <img v-if="file.attachment_type === 'image'" class="image-attachment-preview" :src="file.file_url" :alt="file.original_name"
                      loading="lazy" @load="chat.handleImageLoad" @error="chat.handleImageError(file)">
                    <span v-else class="file-card">
                      <DocumentTextIcon />
                      <span class="file-text"><b class="truncate"><MatchText :query="query" :text="file.original_name" /></b><small>{{ chat.formatFileSize(file.file_size) }}</small></span>
                      <ArrowDownTrayIcon />
                    </span>
                  </a>
                  <span v-if="!m.content && !m.attachments?.length">暂无可显示的内容</span>
                </template>
              </div>
              <div v-if="chat.canReplyMessage(m)" class="message-tools">
                <button class="more icon" :aria-label="'消息操作 ' + time" :aria-expanded="actions === m.id" @click="toggle(m.id)"><EllipsisHorizontalIcon /></button>
                <div class="commands">
                  <button class="reply-btn" @click="actions = null; $emit('reply', m)"><ArrowUturnLeftIcon />回复</button>
                  <button v-if="chat.canRecallMessage(m)" class="recall-btn" :disabled="!!chat.recallingMessageId" @click="actions = null; chat.handleRecallMessage(m)">撤回</button>
                </div>
              </div>
            </div>
          </article>
        </template>
      </div>
    </div>
    <div v-if="chat.showScrollToBottom || origin" class="jump">
      <button v-if="origin" @click="restore"><ArrowUturnLeftIcon />返回原处</button>
      <button v-if="chat.showScrollToBottom" @click="latest"><ArrowDownIcon />{{ chat.hasUnreadIncoming ? '有新消息' : '回到最新' }}</button>
    </div>
  </section>
</template>
<style scoped>
.message-area { min-height: 0; flex: 1; position: relative; }
.no-data { height: 100%; }
.message-scroll { overflow: auto; overflow-anchor: none; overscroll-behavior: contain; height: 100%; padding: 0 var(--pad); }
.stream { max-width: var(--reading); margin-inline: auto; padding: 8px 0 18px; }
.history { text-align: center; font-size: 14px; color: var(--muted); }
.history button { padding: 10px; }
.day { display: flex; gap: 12px; align-items: center; color: var(--muted); font-size: 12px; margin: 15px 6% 20px; }
.day::before, .day::after { content: ''; height: 1px; flex: 1; background: var(--line); }
.day span { padding: 2px 12px; background: var(--soft); border-radius: 12px; }
.message-row { display: flex; align-items: flex-start; gap: 12px; margin-top: 18px; --size: 40px; }
.message-row.mine { justify-content: flex-end; }
.message-row.grouped { margin-top: 5px; }
.grouped:not(.mine) { padding-left: 52px; }
.message-body { position: relative; min-width: 0; max-width: min(74%, 636px); }
.meta { display: flex; gap: 9px; align-items: baseline; font-size: 13px; margin-bottom: 4px; }
.meta strong { font-weight: 600; }
time, small { color: var(--muted); font-size: 12px; }
.mine .meta { justify-content: flex-end; }
.bubble { width: fit-content; max-width: 100%; background: var(--surface); border: 1px solid var(--line); border-radius: 5px 15px 15px; padding: 9px 14px; font-size: 16px; line-height: 1.55; overflow-wrap: anywhere; }
.mine .bubble { margin-left: auto; background: var(--mine); border-color: var(--mine-line); border-radius: 15px 5px 15px 15px; }
.selected .bubble { outline: 2px solid var(--accent); outline-offset: 2px; }
.bubble.recalled { background: none; border: none; color: var(--muted); font-size: 14px; font-style: italic; padding: 2px 0; }
.body-text { white-space: pre-wrap; }
.quote { display: block; max-width: 100%; padding: 1px 0 1px 9px; margin-bottom: 6px; text-align: left; border-left: 3px solid var(--accent); font-size: 14px; color: var(--muted); }
.quote b { color: var(--strong); margin-right: 6px; }
.quote:hover { color: var(--ink); }
.bubble a { display: block; max-width: 100%; }
.bubble a:not(:first-child) { margin-top: 9px; }
.image-attachment-preview { display: block; width: 310px; max-width: 100%; max-height: 320px; aspect-ratio: 16/10; background: var(--soft); border-radius: 9px; object-fit: contain; }
.file-card { display: flex; align-items: center; background: var(--surface); border: 1px solid var(--line); padding: 10px 12px; gap: 12px; border-radius: 10px; min-width: min(280px, 100%); }
.file-card:hover { border-color: var(--border); }
.file-card svg:first-child { color: var(--strong); width: 30px; }
.file-card svg:last-child { margin-left: auto; }
.file-text { min-width: 0; display: flex; flex-direction: column; font-size: 15px; }
.message-tools { position: absolute; left: 100%; bottom: 0; padding-left: 5px; }
.mine .message-tools { right: 100%; left: auto; padding: 0 5px 0 0; }
.more { display: none; }
.commands { display: flex; opacity: 0; pointer-events: none; transition: opacity .12s; }
.message-body:hover .commands, .commands:focus-within { opacity: 1; pointer-events: auto; }
.commands button, .jump button { display: inline-flex; align-items: center; justify-content: center; gap: 5px; border-radius: 10px; font-size: 13px; white-space: nowrap; padding: 8px; min-height: 42px; color: var(--muted); }
.commands svg, .jump svg { width: 17px; }
.commands .recall-btn { color: var(--danger); }
.commands button:hover { background: var(--soft); }
.jump { position: absolute; bottom: 5px; left: 50%; transform: translateX(-50%); display: flex; gap: 8px; }
.jump button { color: var(--ink); padding: 8px 14px; border-radius: 22px; background: var(--surface); border: 1px solid var(--border); box-shadow: var(--shadow); }
@media (min-width: 1360px) and (min-height: 850px) {
  .message-row { --size: 46px; gap: 14px; margin-top: 21px; }
  .grouped:not(.mine) { padding-left: 60px; }
  .bubble { padding: 10px 16px; font-size: 17px; }
  .meta { font-size: 14px; }
  time { font-size: 13px; }
}
@media (max-width: 850px), (hover: none), (pointer: coarse) {
  .more { display: flex; color: var(--muted); }
  .more svg { width: 19px; }
  .commands { display: none; }
  .opened .commands { display: flex; opacity: 1; pointer-events: auto; position: absolute; z-index: 3; right: 0; bottom: 38px; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); box-shadow: var(--shadow); }
  .mine.opened .commands { left: 0; right: auto; }
  .commands button { min-height: 44px; padding-inline: 12px; }
  .message-body { max-width: calc(100% - 102px); }
  .mine .message-body { max-width: calc(100% - 52px); }
}
@media (max-width: 760px) {
  .message-row { --size: 32px; gap: 8px; margin-top: 14px; }
  .grouped:not(.mine) { padding-left: 40px; }
  .stream { padding-bottom: 9px; }
  .message-body { max-width: calc(100% - 89px); }
  .bubble { padding: 8px 11px; }
  .file-card { padding: 8px; gap: 7px; }
  .file-card svg:first-child { width: 24px; }
  .file-text { font-size: 14px; }
  .meta { margin-bottom: 3px; }
}
</style>
