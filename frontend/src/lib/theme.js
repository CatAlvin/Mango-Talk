import { ref, watchEffect } from 'vue'

export const themes = { auto: '跟随系统', light: '浅色', dark: '深色' }
const key = 'mango_talk_theme'
const value = localStorage.getItem(key)
export const theme = ref(Object.hasOwn(themes, value) ? value : 'light')

watchEffect(() => {
  document.documentElement.dataset.theme = theme.value
})
export function setTheme(value) {
  theme.value = value
  localStorage.setItem(key, value)
}
