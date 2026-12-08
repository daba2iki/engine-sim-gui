<script setup lang="ts">
import { categoryLabel, t } from '../i18n'

defineProps<{
  files: string[]
  currentFile: string | null
  categories: string[]
  selectedCategory: string
}>()

const emit = defineEmits<{
  (e: 'select-file', file: string): void
  (e: 'remove-file', file: string): void
  (e: 'select-category', category: string): void
  (e: 'new-file'): void
  (e: 'open-dialog'): void
}>()

function baseName(file: string) {
  return file.split(/[\\/]/).pop() || file
}
</script>

<template>
  <aside class="sidebar">
    <section class="sidebar-section">
      <div class="sidebar-title">{{ t('sidebar.files') }}</div>
      <div
        v-for="file in files"
        :key="file"
        class="sidebar-item file-item"
        :class="{ active: currentFile === file }"
        @click="emit('select-file', file)"
      >
        <span class="file-name">{{ baseName(file) }}</span>
        <button
          type="button"
          class="file-remove"
          :title="t('sidebar.removeFile')"
          @click.stop="emit('remove-file', file)"
        >
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
            <line x1="1.5" y1="1.5" x2="8.5" y2="8.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" />
            <line x1="8.5" y1="1.5" x2="1.5" y2="8.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" />
          </svg>
        </button>
      </div>
      <div v-if="files.length === 0" class="sidebar-item">{{ t('sidebar.noFiles') }}</div>
      <button type="button" class="sidebar-openbtn" @click="emit('new-file')">{{ t('sidebar.newFile') }}</button>
      <button type="button" class="sidebar-openbtn" @click="emit('open-dialog')">{{ t('sidebar.openFile') }}</button>
    </section>

    <section class="sidebar-section">
      <div class="sidebar-title">{{ t('sidebar.categories') }}</div>
      <div
        v-for="category in categories"
        :key="category"
        class="sidebar-item"
        :class="{ active: selectedCategory === category }"
        @click="emit('select-category', category)"
      >
        {{ categoryLabel(category) }}
      </div>
    </section>
  </aside>
</template>
