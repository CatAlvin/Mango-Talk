<script setup>
import { ref, watch, nextTick } from 'vue'
import { DocumentTextIcon, PaperClipIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import { PaperAirplaneIcon } from '@heroicons/vue/20/solid'

const props = defineProps({ chat: Object, fileRef: Function })
const input = ref(null)
const thumbnail = ref('')
watch(() => props.chat.stagedFile, (file, _, cleanup) => {
  thumbnail.value = ''
  if (!file || !/^image\/(png|jpeg|webp|gif)$/.test(file.type)) return
  const url = URL.createObjectURL(file)
  thumbnail.value = url
  cleanup(() => URL.revokeObjectURL(url))
})
watch(() => props.chat.draftMessage, async () => {
  await nextTick()
  if (!input.value) return
  input.value.style.height = 'auto'
  input.value.style.height = input.value.scrollHeight + 'px'
})
function focus() { input.value?.focus({ preventScroll: true }) }
defineExpose({ focus })
</script>
<template>
  <footer class="composer">
    <div class="composer-inner">
      <div v-if="chat.sendError || chat.wsStatus !== 'connected' || chat.uploading" class="feedback" role="status">
        <span v-if="chat.sendError" class="error">{{ chat.sendError }}</span>
        <span v-else-if="chat.uploading">正在上传 {{ chat.uploadProgress }}%</span>
        <span v-else>{{ chat.wsStatusText }}</span>
        <template v-if="chat.failedTask">
          <button class="text-action" :disabled="chat.sending || chat.uploading" @click="chat.retryFailedMessage">重试</button>
          <button class="icon" aria-label="关闭发送重试" @click="chat.discardFailedMessage"><XMarkIcon /></button>
        </template>
        <button v-else-if="chat.wsStatus !== 'connected'" class="text-action" @click="chat.handleReconnect">重新连接</button>
        <button v-else-if="chat.sendError" class="icon" aria-label="关闭错误提示" @click="chat.sendError = ''"><XMarkIcon /></button>
      </div>
      <div class="compose-box">
        <div v-if="chat.replyDraft" class="draft-row">
          <span class="truncate"><strong>回复 {{ chat.replyDraft.senderLabel }}</strong>　{{ chat.replyDraft.previewText }}</span>
          <button class="icon" aria-label="取消回复" @click="chat.clearReplyDraft"><XMarkIcon /></button>
        </div>
        <div v-if="chat.stagedFile" class="draft-row file">
          <img v-if="thumbnail" :src="thumbnail" alt="待发送图片"><DocumentTextIcon v-else />
          <span class="truncate">{{ chat.stagedFile.name }}</span>
          <small>{{ chat.formatFileSize(chat.stagedFile.size) }}</small>
          <button class="icon" aria-label="移除附件" :disabled="chat.uploading || chat.sending" @click="chat.stageFile(null)"><XMarkIcon /></button>
        </div>
        <div class="typing">
          <textarea ref="input" v-model="chat.draftMessage" aria-label="消息内容" maxlength="10000" rows="1"
            placeholder="输入消息…" @keydown="chat.handleComposerKeydown"></textarea>
          <input :ref="fileRef" type="file" hidden @change="chat.handleFileChange">
          <button class="icon" aria-label="上传文件或图片" title="上传文件或图片" :disabled="chat.sending || chat.uploading" @click="chat.handlePickFile"><PaperClipIcon /></button>
          <button class="primary send" aria-label="发送消息" title="Enter 发送，Shift+Enter 换行" :disabled="!chat.canSend" @click="chat.handleSendMessage">
            <PaperAirplaneIcon /><span>{{ chat.sending ? '发送中' : '发送' }}</span>
          </button>
        </div>
      </div>
    </div>
  </footer>
</template>
<style scoped>
.composer { padding: 10px var(--pad) max(20px, env(safe-area-inset-bottom)); }
.composer-inner { max-width: var(--reading); margin-inline: auto; }
.compose-box { background: var(--surface); border: 1px solid var(--border); border-radius: 16px; }
.compose-box:focus-within { border-color: var(--strong); }
.typing, .feedback, .draft-row { display: flex; align-items: center; gap: 8px; }
.typing { padding: 7px 8px 7px 17px; align-items: flex-end; }
.typing .icon { height: 44px; }
.typing .icon svg { width: 25px; }
textarea { resize: none; flex: 1; line-height: 24px; padding: 10px 0; min-height: 44px; max-height: min(116px, 28dvh); font-size: 16px; outline: 0; }
.send { font-size: 16px; gap: 6px; }
.send:disabled { opacity: 1; background: var(--mine); color: var(--strong); }
.feedback { min-height: 40px; font-size: 14px; justify-content: center; flex-wrap: wrap; max-height: 22dvh; overflow-y: auto; }
.draft-row { height: 44px; margin: 0 7px 0 15px; font-size: 14px; color: var(--muted); border-bottom: 1px solid var(--line); }
.draft-row strong { color: var(--strong); border-left: 3px solid var(--accent); padding-left: 8px; }
.draft-row button { margin-left: auto; }
.draft-row button svg { width: 18px; }
.file img { height: 34px; width: 34px; border-radius: 5px; object-fit: cover; }
.file small { flex-shrink: 0; }
@media (max-width: 760px) {
  .composer { padding: 6px 10px max(8px, env(safe-area-inset-bottom)); }
  .typing { padding: 4px; gap: 3px; }
  .typing .icon { order: -1; }
  .send { padding: 0; width: 44px; }
  .send span { display: none; }
}
</style>
