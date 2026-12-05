<script setup lang="ts">
defineProps<{
  files: string[]
  currentFile: string | null
  categories: string[]
  presetNames: string[]
  selectedCategory: string
}>()

const emit = defineEmits<{
  (e: 'select-file', file: string): void
  (e: 'select-category', category: string): void
  (e: 'new-file'): void
  (e: 'apply-preset', preset: string): void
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
        class="sidebar-item"
        :class="{ active: currentFile === file }"
        @click="emit('select-file', file)"
      >
        {{ baseName(file) }}
      </div>
      <div v-if="files.length === 0" class="sidebar-item">ファイルなし</div>
      <button type="button" class="sidebar-openbtn" @click="emit('new-file')">＋ 新規作成</button>
      <button type="button" class="sidebar-openbtn" @click="emit('open-dialog')">… ファイルを開く</button>
    </section>

    <section class="sidebar-section">
      <div class="sidebar-title">プリセット</div>
      <button
        v-for="preset in presetNames"
        :key="preset"
        type="button"
        class="sidebar-item preset-btn"
        @click="emit('apply-preset', preset)"
      >
        {{ preset }}
      </button>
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
