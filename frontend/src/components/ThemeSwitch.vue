<script setup>
import { ComputerDesktopIcon, MoonIcon, SunIcon } from '@heroicons/vue/24/outline'
import { theme, themes, setTheme } from '../lib/theme'
const icons = { auto: ComputerDesktopIcon, light: SunIcon, dark: MoonIcon }
</script>
<template>
  <div class="themes" role="group" aria-label="外观">
    <button v-for="(label, id) in themes" :key="id" type="button" :title="label" :aria-label="label"
      :aria-pressed="theme === id" @click="setTheme(id)">
      <component :is="icons[id]" />
    </button>
  </div>
</template>
<style>
.themes { display: flex; gap: 2px; border-radius: 12px; padding: 3px; background: var(--soft); }
.themes button { display: grid; place-items: center; width: 38px; height: 34px; color: var(--muted); border-radius: 9px; }
.themes button[aria-pressed=true] { background: var(--surface); box-shadow: 0 1px 3px #25170319; color: var(--ink); }
.themes svg { width: 18px; }
@media (max-width: 760px) { .themes button { width: 44px; height: 44px; } }
</style>
