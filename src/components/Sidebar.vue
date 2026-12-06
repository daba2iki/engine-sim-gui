<script setup lang="ts">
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
      <div class="sidebar-title">ファイル</div>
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
          title="リストから削除(ファイルは消えません)"
          @click.stop="emit('remove-file', file)"
        >
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
            <line x1="1.5" y1="1.5" x2="8.5" y2="8.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" />
            <line x1="8.5" y1="1.5" x2="1.5" y2="8.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" />
          </svg>
        </button>
      </div>
      <div v-if="files.length === 0" class="sidebar-item">ファイルなし</div>
      <button type="button" class="sidebar-openbtn" @click="emit('new-file')">＋ 新規作成</button>
      <button type="button" class="sidebar-openbtn" @click="emit('open-dialog')">… ファイルを開く</button>
    </section>

    <section class="sidebar-section">
      <div class="sidebar-title">カテゴリ</div>
      <div
        v-for="category in categories"
        :key="category"
        class="sidebar-item"
        :class="{ active: selectedCategory === category }"
        @click="emit('select-category', category)"
      >
        {{ category }}
      </div>
    </section>
  </aside>
</template>
