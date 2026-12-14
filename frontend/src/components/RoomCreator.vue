<script setup>
import { computed, ref } from 'vue'
import { UserGroupIcon, ChatBubbleLeftIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import api, { errorText } from '../lib/api'
import { useDialog } from '../composables/useDialog'
import Avatar from './Avatar.vue'

const props = defineProps({ group: Boolean, demo: Boolean })
const emit = defineEmits(['room-created'])
const title = props.group ? '新建群聊' : '新建私聊'
const open = ref(false)
const { panelRef } = useDialog(open, close)
const name = ref('')
const description = ref('')
const keyword = ref('')
const selected = ref([])
const results = ref([])
const searching = ref(false)
const searched = ref(false)
const creating = ref(false)
const error = ref('')
const canCreate = computed(() => name.value.trim() && selected.value.length && !creating.value)
let generation = 0

function close() {
  if (creating.value) return
  generation++
  open.value = false
  name.value = description.value = keyword.value = error.value = ''
  selected.value = []
  results.value = []
  searching.value = searched.value = false
}

async function search() {
  if (searching.value || creating.value) return
  if (!keyword.value.trim()) { error.value = '请输入要查找的用户名'; return }
  const current = ++generation
  searching.value = true
  searched.value = false
  error.value = ''
  results.value = []
  try {
    const response = await api.get('/users/search', { params: { keyword: keyword.value.trim(), limit: 12 } })
    if (current === generation) {
      results.value = response.data
      searched.value = true
    }
  } catch (e) {
    if (current === generation) error.value = errorText(e, '搜索失败，请重试')
  } finally {
    if (current === generation) searching.value = false
  }
}

function includes(user) { return selected.value.some(member => member.id === user.id) }
function choose(user) {
  if (!props.group) return create(user)
  selected.value = includes(user) ? selected.value.filter(member => member.id !== user.id) : [...selected.value, user]
}

async function create(user) {
  if (creating.value || (props.group && !canCreate.value)) return
  creating.value = true
  error.value = ''
  try {
    const response = props.group
      ? await api.post('/rooms/group', { name: name.value.trim(), description: description.value.trim() || null, member_user_ids: selected.value.map(member => member.id) })
      : await api.post('/rooms/private', { target_user_id: user.id })
    const roomId = response.data?.room?.id
    if (!roomId) throw new Error('打开会话失败，请重试')
    emit('room-created', roomId)
    creating.value = false
    close()
  } catch (e) {
    error.value = errorText(e, '打开会话失败，请重试')
  } finally { creating.value = false }
}
</script>

<template>
  <button class="menu-item" :aria-label="title" aria-haspopup="dialog" @click="open = true">
    <UserGroupIcon v-if="group" /><ChatBubbleLeftIcon v-else />{{ group ? '创建群聊' : '发起私聊' }}
  </button>
  <Teleport to="body">
    <div v-if="open" class="veil" @click.self="close">
      <section ref="panelRef" class="dialog" :class="{ group }" role="dialog" aria-modal="true" :aria-label="title">
        <header><h2>{{ title }}</h2><button class="icon" :aria-label="'关闭' + title" :disabled="creating" @click="close"><XMarkIcon /></button></header>
        <div class="panel-body">
          <template v-if="group">
            <label for="group-name">群聊名称</label>
            <div class="field"><input id="group-name" v-model="name" maxlength="100" placeholder="例如：周末读书会"></div>
            <details>
              <summary>群聊简介（可选）</summary>
              <textarea v-model="description" aria-label="群聊简介（可选）" maxlength="255" rows="2" placeholder="说说这个群聊的主题"></textarea>
            </details>
            <label for="user-search">添加成员</label>
          </template>
          <div class="search-row">
            <div class="field">
              <input id="user-search" v-model="keyword" :aria-label="group ? '搜索群成员' : '搜索用户'"
                type="search" maxlength="32" :placeholder="demo ? '搜索用户名' : '搜索用户名或手机号'"
                @keydown.enter="!$event.isComposing && search()">
            </div>
            <button class="search-btn" :class="group ? 'secondary' : 'primary'" :disabled="searching || creating" @click="search">搜索</button>
          </div>
          <div v-if="selected.length" class="chips">
            <button v-for="user in selected" :key="user.id" :aria-label="'移除 ' + user.username" :disabled="creating" @click="choose(user)">
              <span class="truncate">{{ user.username }}</span><XMarkIcon />
            </button>
          </div>
          <p v-if="error" class="error" role="alert">{{ error }}</p>
          <p v-else role="status">{{ searching ? '正在搜索…' : searched && !results.length ? '没有找到匹配的用户' : group ? selected.length ? '可以继续添加成员，或直接创建群聊' : '至少选择一位成员' : '选择用户，开始或继续私聊' }}</p>
          <button v-for="user in results" :key="user.id" class="result-item" :aria-pressed="group ? includes(user) : undefined" :disabled="creating" @click="choose(user)">
            <Avatar :name="user.username" :demo="demo" />
            <span class="truncate">{{ user.username }}<small v-if="user.phone">{{ user.phone }}</small></span>
            <strong>{{ group ? includes(user) ? '已选' : '添加' : '私聊' }}</strong>
          </button>
        </div>
        <footer v-if="group">
          <span>已选 {{ selected.length }} 人</span>
          <button class="primary create-group-submit" :disabled="!canCreate" @click="create()">{{ creating ? '正在创建…' : '创建群聊' }}</button>
        </footer>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.dialog { width: min(440px, 100%); }
header, footer { display: flex; justify-content: space-between; align-items: center; padding: 14px 22px; }
header { padding-bottom: 6px; }
h2 { font-size: 20px; }
.panel-body { padding: 12px 24px 24px; overflow-y: auto; overscroll-behavior: contain; }
label { display: block; margin-bottom: 7px; font-weight: 600; }
.search-row, .chips, .chips button, .result-item { display: flex; align-items: center; gap: 10px; }
.field { flex: 1; }
details { margin: 10px 0 19px; }
summary { font-size: 14px; padding-block: 5px; cursor: pointer; color: var(--muted); }
textarea { width: 100%; padding: 10px; border-radius: 10px; border: 1px solid var(--border); font-size: 16px; resize: vertical; }
.chips { flex-wrap: wrap; margin-top: 12px; }
.chips button { max-width: 100%; background: var(--active); border-radius: 14px; font-size: 14px; min-height: 36px; padding: 3px 10px; }
.chips svg { width: 15px; }
p { margin: 12px 0; font-size: 14px; }
p:not(.error), small, footer { color: var(--muted); }
.result-item { width: 100%; padding: 10px 6px; border-top: 1px solid var(--line); text-align: left; }
.result-item:hover { background: var(--subtle); }
small { display: block; }
strong { margin-left: auto; flex-shrink: 0; color: var(--strong); font-size: 14px; }
footer { border-top: 1px solid var(--line); padding-bottom: max(14px, env(safe-area-inset-bottom)); }
@media (max-width: 600px) {
  .dialog { width: 100%; max-height: 92%; border-radius: 20px 20px 0 0; }
  .group { height: 100%; max-height: 100%; border-radius: 0; padding-top: env(safe-area-inset-top); }
  .panel-body { flex: 1; padding-inline: 18px; }
  header, footer { padding-inline: 18px; }
  .chips button { min-height: 44px; }
}
</style>
