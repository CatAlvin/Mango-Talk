<script setup>
import { ArrowRightIcon, EyeIcon, EyeSlashIcon, PlayCircleIcon } from '@heroicons/vue/24/outline'
import Avatar from '../components/Avatar.vue'
import ThemeSwitch from '../components/ThemeSwitch.vue'
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useRoomStore } from '../stores/room'
import { useMessageStore } from '../stores/message'
import http from '../lib/http'
import { errorText } from '../lib/api'

const router = useRouter()
const authStore = useAuthStore()

const form = reactive({
  identifier: '',
  password: '',
  confirmPassword: '',
})

const errorMessage = ref('')
const props = defineProps({ registering: Boolean })
const reveal = ref(false)
const submitting = ref(false)

// Warm the shared chat view once the form is mounted. Keep metered loads on demand.
onMounted(() => {
  const network = navigator.connection
  if (network?.saveData || ['slow-2g', '2g', '3g'].includes(network?.effectiveType)) return
  import('./ChatView.vue').catch(() => { /* Navigation can still load the view. */ })
})

function toggleRegister() { router.push(props.registering ? '/login' : '/register') }
function handleDemo() {
  authStore.enterDemo()
  router.push('/demo')
}

async function handleSubmit() {
  if (submitting.value || authStore.loading) return
  if (!props.registering) return handleLogin()
  errorMessage.value = ''
  if (form.identifier.length < 3 || /\s/.test(form.identifier)) { errorMessage.value = '用户名至少需要 3 个字符，不能包含空格'; return }
  if (form.password.length < 6) { errorMessage.value = '密码至少需要 6 个字符'; return }
  if (form.password !== form.confirmPassword) { errorMessage.value = '两次输入的密码不一致'; return }
  submitting.value = true
  try {
    await http.post('/auth/register', { username: form.identifier, password: form.password })
    await authStore.login(form.identifier, form.password)
    useRoomStore().clearRooms(); useMessageStore().clearMessages()
    router.push('/chat')
  } catch (error) { errorMessage.value = errorText(error, '创建账号失败，请稍后重试') }
  finally { submitting.value = false }
}

async function handleLogin() {
  errorMessage.value = ''

  if (!form.identifier) {
    errorMessage.value = '请输入用户名或手机号'
    return
  }

  if (!form.password) {
    errorMessage.value = '请输入密码'
    return
  }

  try {
    await authStore.login(form.identifier, form.password)
    useRoomStore().clearRooms(); useMessageStore().clearMessages()
    router.push('/chat')
  } catch (error) {
    errorMessage.value =
      errorText(error, '登录失败，请稍后重试')
  }
}
</script>
<template>
  <main class="welcome">
    <header>
      <div class="brand"><img :src="'/mango.webp'" alt="">Mango Talk</div>
      <ThemeSwitch />
    </header>
    <div class="sample" aria-hidden="true">
      <div class="sample-in">
        <Avatar demo name="许知夏" />
        <div>
          <p>许知夏</p>
          <div class="sample-text">周末天气不错，要不要去海边？</div>
        </div>
      </div>
      <div class="sample-text sent">好啊，上次那条步道还没走完。</div>
      <div class="sample-in">
        <Avatar demo name="周舟" />
        <div>
          <p>周舟</p>
          <div class="sample-photo">
            <img :src="'/demo/weekend.webp'" alt="" loading="lazy" width="800" height="450">
            <span>上次拍的，风景真的很好。</span>
          </div>
        </div>
      </div>
      <div class="sample-text sent">那就周六早上出发，我带咖啡。</div>
    </div>
    <section class="access">
      <form @submit.prevent="handleSubmit">
        <h1>{{ registering ? '创建账号' : '欢迎回来' }}</h1>
        <label for="identifier">{{ registering ? '用户名' : '用户名或手机号' }}</label>
        <div class="field">
          <input id="identifier" v-model.trim="form.identifier" autocomplete="username" required maxlength="32"
            :placeholder="registering ? '3–32 个字符，不含空格' : '请输入用户名或手机号'">
        </div>
        <label for="password">密码</label>
        <div class="field">
          <input id="password" v-model="form.password" :type="reveal ? 'text' : 'password'" required maxlength="128"
            :autocomplete="registering ? 'new-password' : 'current-password'"
            :placeholder="registering ? '至少 6 个字符' : '请输入密码'">
          <button class="icon" :aria-label="reveal ? '隐藏密码' : '显示密码'" type="button" @click="reveal = !reveal">
            <EyeSlashIcon v-if="reveal" /><EyeIcon v-else />
          </button>
        </div>
        <template v-if="registering">
          <label for="confirm-password">确认密码</label>
          <div class="field">
            <input id="confirm-password" v-model="form.confirmPassword" :type="reveal ? 'text' : 'password'"
              autocomplete="new-password" placeholder="再次输入密码" required maxlength="128">
          </div>
        </template>
        <p v-if="errorMessage" role="alert" class="error">{{ errorMessage }}</p>
        <button class="primary" :disabled="authStore.loading || submitting">
          {{ authStore.loading || submitting ? '请稍候…' : (registering ? '创建账号' : '登录') }} <ArrowRightIcon />
        </button>
        <button class="secondary" type="button" :disabled="authStore.loading || submitting" @click="handleDemo">
          <PlayCircleIcon /> 进入演示空间 <small>免注册</small>
        </button>
        <p class="switch">{{ registering ? '已有账号？' : '第一次来？' }}
          <button class="text-action" type="button" :disabled="authStore.loading || submitting" @click="toggleRegister">
            {{ registering ? '登录' : '创建账号' }}
          </button>
        </p>
      </form>
    </section>
  </main>
</template>

<style scoped>
.welcome { display: grid; grid-template-columns: 52% 48%; min-height: 100dvh; position: relative; }
header { display: flex; position: absolute; inset: 0 0 auto; align-items: center; justify-content: space-between; padding: 32px 4vw; }
.sample { display: flex; flex-direction: column; justify-content: center; gap: 16px; padding: 108px max(3vw, (100% - 475px)/2) 56px; font-size: 16px; }
.sample-in { display: flex; gap: 13px; align-items: flex-start; }
.sample-in p { font-size: 13px; color: var(--muted); margin: 0 0 6px; }
.sample-text, .sample-photo { padding: 13px 18px; border-radius: 6px 19px 19px; background: var(--surface); border: 1px solid var(--line); }
.sample-photo { padding: 7px; width: min(26vw, 340px); }
.sample-photo img { display: block; width: 100%; height: auto; border-radius: 5px 14px 14px; }
.sample-photo span { display: block; margin: 9px 9px 5px; }
.sent { align-self: flex-end; background: var(--mine); border-color: var(--mine-line); border-radius: 19px 6px 19px 19px; }
.access { padding: 102px 6vw 60px; display: grid; place-items: center; background: var(--surface); border-left: 1px solid var(--line); }
form { width: min(100%, 372px); }
h1 { font-size: 32px; line-height: 1.3; margin-bottom: 32px; }
label { display: block; font-size: 14px; font-weight: 600; margin: 19px 0 7px; }
.field { padding-right: 5px; }
.field input { height: 48px; }
.field button { color: var(--muted); }
.primary, .secondary { min-height: 50px; width: 100%; font-size: 16px; }
.primary { margin: 28px 0 12px; }
.error { margin-top: 14px; }
.switch, small { color: var(--muted); font-weight: 400; }
.switch { text-align: center; margin-top: 17px; font-size: 14px; }
.text-action { min-height: 44px; padding: 0 4px; }
@media (max-width: 800px) {
  .welcome { display: flex; flex-direction: column; background: var(--side); }
  header { position: static; padding: max(18px, env(safe-area-inset-top)) 5vw 8px; }
  .sample { display: none; }
  .access { flex: 1; padding: 25px 7vw max(40px, env(safe-area-inset-bottom)); border: 0; background: transparent; }
  h1 { font-size: 28px; }
}
@media (max-height: 680px) {
  .sample { gap: 10px; padding-block: 90px 24px; }
  .sample-photo { width: 250px; }
  .access { padding-bottom: 12px; }
  h1 { margin-bottom: 20px; }
  label { margin-top: 12px; }
  .primary { margin-top: 20px; }
  .switch { margin-top: 6px; }
}
</style>
