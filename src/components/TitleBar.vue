<script setup lang="ts">
import { NInput, NSelect } from 'naive-ui'
import { computed, onMounted, ref } from 'vue'
import type { ThemeMode } from '../theme'
import { locale, LOCALES, t, type Locale } from '../i18n'

const props = defineProps<{
  search: string
  title?: string
  dirty?: boolean
  themeMode: ThemeMode
}>()
const emit = defineEmits<{
  (e: 'update:search', value: string): void
  (e: 'update:themeMode', value: ThemeMode): void
}>()

const isMaximized = ref(false)

/** Cycle OS-follow → light → dark → OS-follow. Icon shows the *current* mode. */
const themeCycle: Record<ThemeMode, ThemeMode> = { os: 'light', light: 'dark', dark: 'os' }
const themeTitle = computed(() => {
  if (props.themeMode === 'os') return t('theme.os')
  if (props.themeMode === 'light') return t('theme.light')
  return t('theme.dark')
})

const langOptions = LOCALES.map((l) => ({ label: l.label, value: l.id }))

function cycleTheme() {
  emit('update:themeMode', themeCycle[props.themeMode])
}

async function refreshMaxState() {
  if (!('__TAURI_INTERNALS__' in window)) return
  try {
    const { getCurrentWindow } = await import('@tauri-apps/api/window')
    isMaximized.value = await getCurrentWindow().isMaximized()
  } catch {
    /* ignore */
  }
}

async function windowAction(action: 'minimize' | 'maximize' | 'close') {
  if (!('__TAURI_INTERNALS__' in window)) {
    if (action === 'close') window.close()
    return
  }

  try {
    const { getCurrentWindow } = await import('@tauri-apps/api/window')
    const win = getCurrentWindow()
    if (action === 'minimize') await win.minimize()
    if (action === 'maximize') {
      if (await win.isMaximized()) await win.unmaximize()
      else await win.maximize()
    }
    if (action === 'close') await win.close()
  } catch (e) {
    console.warn('window action failed', action, e)
  }
}

onMounted(refreshMaxState)
</script>

<template>
  <header class="titlebar" data-tauri-drag-region>
    <div class="titlebar-left" data-tauri-drag-region>
      <svg class="logo-glyph" width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M7.5 13V3h9v10" stroke="#B38600" stroke-width="1.6" />
        <rect x="9" y="7.2" width="6" height="4.2" rx="1" fill="#FFC81E" stroke="#B38600" stroke-width="1.2" />
        <path d="M12 11.5l3.6 5.9" stroke="#B38600" stroke-width="1.6" stroke-linecap="round" />
        <circle cx="16.4" cy="18.6" r="2.9" stroke="#B38600" stroke-width="1.4" />
      </svg>
      <span class="titlebar-name">{{ props.title || 'Engine Sim GUI Generator' }}</span>
      <span v-if="props.dirty" class="dirty-dot" :title="t('dirty.title')">●</span>
    </div>
    <div class="titlebar-center">
      <n-input
        :value="props.search"
        :placeholder="t('search.placeholder')"
        clearable
        class="search-input"
        @update:value="emit('update:search', $event)"
      />
    </div>
    <div class="titlebar-right" data-tauri-drag-region>
      <n-select
        :value="locale"
        :options="langOptions"
        size="tiny"
        class="lang-select"
        @update:value="(v: Locale) => (locale = v)"
      />
      <button class="win-btn theme-btn" type="button" :title="themeTitle" @click="cycleTheme">
        <!-- OS follow: monitor -->
        <svg v-if="props.themeMode === 'os'" width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3" y="4.5" width="18" height="12.5" rx="1.8" stroke="currentColor" stroke-width="1.7" />
          <line x1="9" y1="20.5" x2="15" y2="20.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
          <line x1="12" y1="17" x2="12" y2="20.5" stroke="currentColor" stroke-width="1.7" />
        </svg>
        <!-- Light: sun -->
        <svg v-else-if="props.themeMode === 'light'" width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="4.2" stroke="currentColor" stroke-width="1.7" />
          <line x1="12" y1="2.5" x2="12" y2="5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
          <line x1="12" y1="19" x2="12" y2="21.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
          <line x1="2.5" y1="12" x2="5" y2="12" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
          <line x1="19" y1="12" x2="21.5" y2="12" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
          <line x1="5.3" y1="5.3" x2="7" y2="7" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
          <line x1="17" y1="17" x2="18.7" y2="18.7" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
          <line x1="5.3" y1="18.7" x2="7" y2="17" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
          <line x1="17" y1="7" x2="18.7" y2="5.3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
        </svg>
        <!-- Dark: moon -->
        <svg v-else width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M20 14.2A8.3 8.3 0 0 1 9.8 4a8.3 8.3 0 1 0 10.2 10.2Z"
            stroke="currentColor"
            stroke-width="1.7"
            stroke-linejoin="round"
          />
        </svg>
      </button>
      <button class="win-btn" type="button" :title="t('win.minimize')" @click="windowAction('minimize')">
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
          <line x1="1" y1="6" x2="11" y2="6" stroke="currentColor" stroke-width="1" />
        </svg>
      </button>
      <button
        class="win-btn"
        type="button"
        :title="isMaximized ? t('win.restore') : t('win.maximize')"
        @click="windowAction('maximize')"
      >
        <svg v-if="!isMaximized" width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
          <rect x="1.5" y="1.5" width="9" height="9" stroke="currentColor" stroke-width="1" />
        </svg>
        <svg v-else width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
          <rect x="3.5" y="1.5" width="7" height="7" stroke="currentColor" stroke-width="1" />
          <path d="M1.5 4.5v6h6" stroke="currentColor" stroke-width="1" />
        </svg>
      </button>
      <button class="win-btn close" type="button" :title="t('win.close')" @click="windowAction('close')">
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
          <line x1="1.5" y1="1.5" x2="10.5" y2="10.5" stroke="currentColor" stroke-width="1" />
          <line x1="10.5" y1="1.5" x2="1.5" y2="10.5" stroke="currentColor" stroke-width="1" />
        </svg>
      </button>
    </div>
  </header>
</template>

<style scoped>
.logo-glyph {
  display: block;
  flex: 0 0 auto;
}

.theme-btn {
  color: var(--selected-text);
}

/* Language switcher: compact list next to the theme toggle. */
.lang-select {
  width: 92px;
  flex: 0 0 92px;
}

.lang-select :deep(.n-base-selection) {
  background: transparent;
  border-radius: var(--radius-pill);
}

.lang-select :deep(.n-base-selection:hover) {
  background: var(--hover-bg);
}

.titlebar-name {
  font-weight: 600;
}

.dirty-dot {
  color: var(--accent);
  font-size: 11px;
  line-height: 1;
  animation: fade-in 150ms ease-out both;
}

.search-input :deep(.n-input-wrapper) {
  border-radius: 999px;
}

.search-input :deep(.n-input__input-element) {
  color: var(--text-primary);
}

.win-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 30px;
  border: 0;
  background: transparent;
  color: var(--text-primary);
  border-radius: var(--radius-pill);
  cursor: pointer;
  padding: 0;
  transition: background-color 150ms ease, color 150ms ease;
}

.win-btn:hover {
  background: var(--hover-bg);
  color: var(--text-primary);
}

.win-btn.close:hover {
  background: var(--close-hover);
  color: var(--white);
}
</style>
