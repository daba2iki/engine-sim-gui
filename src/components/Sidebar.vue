<script setup lang="ts">
import { ref } from 'vue'

defineProps<{
  files: string[]
  currentFile: string | null
  categories: string[]
  selectedCategory: string
}>()

const emit = defineEmits<{
  (e: 'select-file', file: string): void
  (e: 'select-category', category: string): void
  (e: 'open-file', path: string): void
  (e: 'open-dialog'): void
}>()

const pathDraft = ref('')

function tryOpen() {
  const p = pathDraft.value.trim()
  if (!p) return
  emit('open-file', p)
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
        {{ file.split('/').pop() }}
      </div>
      <div v-if="files.length === 0" class="sidebar-item">ファイルなし</div>
      <button type="button" class="sidebar-openbtn" @click="emit('open-dialog')">… ファイルを開く</button>
      <div class="sidebar-open">
        <input
          v-model="pathDraft"
          class="path-input"
          type="text"
          spellcheck="false"
          placeholder="C:\\...\\engine.json"
          @keydown.enter="tryOpen"
        />
        <button type="button" class="path-btn" @click="tryOpen">開く</button>
      </div>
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
