<script setup>
import { computed, defineAsyncComponent, nextTick, onMounted, onBeforeUnmount, reactive, ref, watch } from 'vue'
import {
  ArrowLeftIcon, ArrowPathIcon, ArrowRightStartOnRectangleIcon,
  EllipsisHorizontalIcon, MagnifyingGlassIcon, PencilSquareIcon,
} from '@heroicons/vue/24/outline'
import Avatar from '../components/Avatar.vue'
import ThemeSwitch from '../components/ThemeSwitch.vue'
import MessageThread from '../components/MessageThread.vue'
import Composer from '../components/Composer.vue'
import { useChat } from '../composables/useChat'
import { useDialog } from '../composables/useDialog'
import './chat.css'

const RoomCreator = defineAsyncComponent(() => import('../components/RoomCreator.vue'))
const MessageSearch = defineAsyncComponent(() => import('../components/MessageSearch.vue'))
const services = useChat()
const { messageScrollRef, fileInputRef, sidebarOpen, authStore: auth, roomStore: rooms } = services
const chat = reactive(services)
const bindScroll = el => { messageScrollRef.value = el }
const bindFile = el => { fileInputRef.value = el }
const room = computed(() => rooms.selectedRoom)
const menu = ref('')
const confirmReset = ref(false)
const { panelRef } = useDialog(confirmReset, () => { confirmReset.value = false })
const keyword = ref('')
const searchOpen = ref(false)
const searchQuery = ref('')
const selectedHit = ref(null)
const roomFilter = ref(null)
const searchToggle = ref(null)
const back = ref(null)
const thread = ref(null)
const composer = ref(null)
const compact = window.matchMedia('(max-width: 760px)')
const overlay = window.matchMedia('(max-width: 1110px)')
const mobile = ref(compact.matches)
const floating = ref(overlay.matches)
const showList = computed(() => mobile.value && (sidebarOpen.value || !room.value))
const visibleRooms = computed(() => {
  const term = keyword.value.trim().toLowerCase()
  return rooms.rooms.filter(item => item.display_name.toLowerCase().includes(term))
})
const stillUnread = computed(() => rooms.rooms.some(item => item.unread_count > 0 && item.id !== room.value?.id))
const accountName = computed(() => auth.user?.username || '我')
const dateLabel = new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric' })
function activity(iso) {
  if (!iso) return ''
  const date = new Date(/(Z|[+-]\d\d:\d\d)$/.test(iso) ? iso : iso + 'Z')
  if (Number.isNaN(date.getTime())) return ''
  return date.toDateString() === new Date().toDateString() ? chat.formatTime(iso) : dateLabel.format(date)
}
function changeWidth() {
  mobile.value = compact.matches
  floating.value = overlay.matches
  if (!mobile.value) sidebarOpen.value = false
}
function toggleMenu(id) { menu.value = menu.value === id ? '' : id }
function outside(event) {
  if (!event.target.closest('.popup, .veil')) menu.value = ''
}
async function select(id) {
  menu.value = ''
  sidebarOpen.value = false
  if (room.value?.id !== id) chat.handleSelectRoom(id)
  if (mobile.value) { await nextTick(); back.value?.focus({ preventScroll: true }) }
}
async function created(id) {
  await chat.handleRoomCreated(id)
  keyword.value = ''
  menu.value = ''
  if (mobile.value) back.value?.focus()
}
function closeSearch() {
  searchOpen.value = false
  searchQuery.value = ''
  nextTick(() => searchToggle.value?.focus({ preventScroll: true }))
}
async function goToHit(id) {
  selectedHit.value = id
  if (floating.value) closeSearch()
  await nextTick()
  thread.value?.locate(id)
}
function reply(item) {
  chat.handleReplyMessage(item)
  composer.value?.focus()
}
function keyboard(event) {
  if (event.defaultPrevented || event.isComposing || document.querySelector('[role="dialog"]')) return
  if (event.key === 'Escape') {
    if (menu.value) {
      document.querySelector('.popup > button[aria-expanded="true"]')?.focus()
      menu.value = ''
    } else if (searchOpen.value) closeSearch()
    else if (sidebarOpen.value) select(room.value?.id)
    else if (chat.replyDraft) chat.clearReplyDraft()
    return
  }
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    menu.value = ''
    searchOpen.value = false
    sidebarOpen.value = mobile.value
    nextTick(() => roomFilter.value?.focus())
  }
}
watch(() => rooms.selectedRoomId, () => {
  searchOpen.value = false
  selectedHit.value = null
  searchQuery.value = ''
  menu.value = ''
})
onMounted(() => {
  document.addEventListener('pointerdown', outside)
  document.addEventListener('keydown', keyboard)
  compact.addEventListener?.('change', changeWidth)
  overlay.addEventListener?.('change', changeWidth)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', outside)
  document.removeEventListener('keydown', keyboard)
  compact.removeEventListener?.('change', changeWidth)
  overlay.removeEventListener?.('change', changeWidth)
})
</script>

<template>
  <div class="chat-page" :class="{ 'list-open': showList }">
    <aside class="sidebar" aria-label="会话列表" :inert="searchOpen && floating">
      <header class="side-top">
        <div class="brand"><img :src="'/mango.webp'" alt="">Mango Talk</div>
        <div class="popup">
          <button class="icon" aria-label="新建会话" title="新建会话" :aria-expanded="menu === 'new'" @click="toggleMenu('new')"><PencilSquareIcon /></button>
          <div v-if="menu === 'new'" class="popover">
            <RoomCreator :demo="auth.demoMode" @room-created="created" />
            <RoomCreator group :demo="auth.demoMode" @room-created="created" />
          </div>
        </div>
      </header>
      <label class="find room-filter">
        <MagnifyingGlassIcon />
        <input ref="roomFilter" v-model="keyword" type="search" placeholder="搜索会话" aria-label="搜索会话">
      </label>
      <nav class="room-list">
        <div v-if="rooms.error" class="no-data" role="alert">{{ rooms.error }} <button class="text-action" @click="chat.handleRefreshRooms">重新加载</button></div>
        <div v-else-if="!visibleRooms.length" class="no-data">
          {{ rooms.loading ? '正在加载会话…' : rooms.rooms.length ? '没有匹配的会话' : '还没有会话' }}
          <button v-if="!rooms.loading && !rooms.rooms.length" class="text-action" @click="toggleMenu('new')">新建会话</button>
        </div>
        <button v-for="item in visibleRooms" :key="item.id" class="room-item"
          :aria-current="item.id === room?.id ? 'true' : undefined" @click="select(item.id)">
          <Avatar :name="item.display_name" :demo="auth.demoMode" :group="item.type === 'group'" :room-id="item.id" />
          <span class="room-data">
            <span class="split"><strong class="truncate">{{ item.display_name }}</strong><time>{{ activity(item.last_activity_at) }}</time></span>
            <span class="split preview">
              <span v-if="item.id !== room?.id && chat.draftPreview(item.id)" class="truncate"><b>草稿</b> {{ chat.draftPreview(item.id) }}</span>
              <span v-else class="truncate">{{ chat.previewText(item.last_message) }}</span>
              <small v-if="item.unread_count" class="unread">{{ item.unread_count > 99 ? '99+' : item.unread_count }}</small>
            </span>
          </span>
        </button>
      </nav>
      <div class="popup account">
        <button class="account-trigger" aria-label="个人菜单" :aria-expanded="menu === 'account'" @click="toggleMenu('account')">
          <Avatar :name="accountName" :demo="auth.demoMode" />
          <span class="room-data"><strong class="truncate">{{ accountName }}</strong><small v-if="auth.demoMode">演示空间</small></span>
          <EllipsisHorizontalIcon />
        </button>
        <div v-if="menu === 'account'" class="popover">
          <div class="split appearance">外观 <ThemeSwitch /></div>
          <button class="menu-item" @click="menu = ''; chat.handleRefreshRooms()"><ArrowPathIcon />刷新会话</button>
          <button v-if="auth.demoMode" class="menu-item" @click="confirmReset = true"><ArrowPathIcon />重置演示</button>
          <button class="menu-item leave" @click="chat.handleLogout"><ArrowRightStartOnRectangleIcon />{{ auth.demoMode ? '退出演示' : '退出登录' }}</button>
        </div>
      </div>
    </aside>
    <main v-if="room" class="chat-main" :inert="searchOpen && floating">
      <header class="chat-header">
        <button ref="back" class="icon back" aria-label="打开会话列表" @click="sidebarOpen = true">
          <ArrowLeftIcon /><i v-if="stillUnread"></i>
        </button>
        <Avatar :name="room.display_name" :demo="auth.demoMode" :group="room.type === 'group'" :room-id="room.id" />
        <div class="room-data">
          <h1 class="truncate">{{ room.display_name }}</h1>
          <small class="truncate">
            {{ room.type === 'group' ? room.member_count + ' 位成员' : '私聊' }}
            <span v-if="auth.demoMode" class="mobile-demo"> · 演示空间</span>
            <span v-else-if="chat.wsStatus !== 'connected'"> · {{ chat.wsStatusText }}</span>
          </small>
        </div>
        <button class="icon" ref="searchToggle" title="查找消息" aria-label="查找消息" :aria-expanded="searchOpen"
          @click="searchOpen ? closeSearch() : searchOpen = true"><MagnifyingGlassIcon /></button>
        <div class="popup">
          <button class="icon" title="会话详情" aria-label="会话详情" :aria-expanded="menu === 'info'" @click="toggleMenu('info')"><EllipsisHorizontalIcon /></button>
          <div v-if="menu === 'info'" class="popover info">
            <strong>{{ room.display_name }}</strong>
            <p v-if="room.type === 'group'">群聊 · {{ room.member_count }} 位成员 · 我是{{ chat.roleLabel(room.my_role) }}</p>
            <p v-if="room.description">{{ room.description }}</p>
            <p>{{ chat.wsStatusText }}</p>
            <button class="menu-item" @click="menu = ''; searchOpen = true"><MagnifyingGlassIcon />查找消息</button>
            <button class="menu-item" @click="menu = ''; chat.loadCurrentRoomMessages()"><ArrowPathIcon />刷新消息</button>
          </div>
        </div>
      </header>
      <MessageThread ref="thread" :chat="chat" :scroll-ref="bindScroll" :query="searchQuery" @reply="reply" />
      <Composer ref="composer" :chat="chat" :file-ref="bindFile" />
    </main>
    <main v-else class="chat-main no-data">
      <img :src="'/mango.webp'" width="62" alt="">
      {{ rooms.loading ? '正在加载会话…' : '选择一个会话，开始交流' }}
    </main>
    <MessageSearch v-if="room && searchOpen" v-model="searchQuery" :chat="chat" :active-id="selectedHit" @close="closeSearch" @choose="goToHit" />
    <div v-if="confirmReset" class="veil" @click.self="confirmReset = false">
      <section ref="panelRef" class="dialog reset" role="dialog" aria-modal="true" aria-label="重置演示">
        <h2>重置演示空间？</h2>
        <p>将清除本机添加的演示消息、附件和会话，恢复最初的示例。</p>
        <div>
          <button class="secondary" @click="confirmReset = false">取消</button>
          <button class="primary" @click="confirmReset = false; menu = ''; keyword = ''; chat.handleResetDemo()">确认重置</button>
        </div>
      </section>
    </div>
  </div>
</template>
