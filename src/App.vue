<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { NConfigProvider, NButton } from 'naive-ui'
import { invoke } from '@tauri-apps/api/core'
import TitleBar from './components/TitleBar.vue'
import Sidebar from './components/Sidebar.vue'
import ParameterCard from './components/ParameterCard.vue'
import type { EngineDoc, Param } from './types'
import { palette } from './theme'
import { generateMr } from './mr/generator'
import { convert } from './units/catalog'

// Naive UI needs literal colors here (it computes shades at runtime; CSS vars crash it).
const themeOverrides = {
  common: {
    primaryColor: palette.accent,
    primaryColorHover: palette.accentHover,
    primaryColorPressed: palette.accentActive,
    primaryColorSuppl: palette.accentHover
  },
  Button: {
    borderRadius: '8px',
    colorPrimary: palette.accentText,
    colorPrimaryHover: palette.accentText,
    colorPrimaryPressed: palette.accentText,
    colorFocus: palette.accentText
  },
  Input: {
    borderRadius: '8px',
    borderFocus: palette.accent,
    boxShadowFocus: `0 0 0 2px ${palette.focusRing}`,
    colorFocus: palette.selectedBg
  },
  InputNumber: {
    borderRadius: '8px'
  },
  Switch: {
    railColorActive: palette.accent,
    railColorHoverActive: palette.accentHover,
    railColorPressedActive: palette.accentActive,
    nodeColorChecked: palette.white,
    nodeColorCheckedHover: palette.white,
    nodeColorCheckedPressed: palette.white
  },
  Slider: {
    railFillColor: palette.accent,
    railFillColorHover: palette.accentHover,
    handleColor: palette.accent,
    handleColorHover: palette.accentHover,
    handleColorPressed: palette.accentActive
  },
  Select: {
    borderRadius: '8px',
    borderHover: palette.accent,
    borderActive: palette.accent,
    boxShadowFocus: `0 0 0 2px ${palette.focusRing}`
  }
}

const fallbackDoc: EngineDoc = {
  name: 'sample-engine',
  parameters: [
    { key: 'engine_name', label: 'エンジン名', type: 'string', value: 'sample-engine', default: 'sample-engine', description: 'エンジンの識別名。', category: '基本' },
    { key: 'cylinders', label: '気筒数', type: 'number', value: 4, default: 4, description: 'シリンダー気筒数。', category: '基本' },
    { key: 'redline', label: 'レッドライン', type: 'number', value: 8000, default: 8000, unit: 'rpm', description: 'リミッター作動回転数。', category: '基本' },
    { key: 'bank_angle', label: 'バンク角', type: 'number', value: 90, default: 90, unit: 'deg', description: 'V型・W型のバンク間角度。', category: '基本' },
    { key: 'firing_order', label: '点火順序', type: 'string', value: '0,2,3,1', default: '0,2,3,1', description: '例: 0,2,3,1 (ロータリーは空欄でOK)。', category: '基本' },
    { key: 'firing_angles', label: '点火角', type: 'string', value: '', default: '', unit: 'deg', description: '点火順に0〜720未満で指定。空欄なら等間隔。', category: '基本' },
    { key: 'starter_torque', label: 'スタータートルク', type: 'number', value: 70, default: 70, unit: 'lb·ft', description: 'セルがクランクを回す力。', category: '基本' },
    { key: 'vtec_enabled', label: 'VTECを有効化', type: 'bool', value: false, default: false, description: 'true にすると高回転側カムへ切り替えます。', category: 'カム・バルブ' }
  ]
}

const params = ref<Param[]>([])
const search = ref('')
const selectedCategory = ref('all')
const files = ref<string[]>([])
const currentFile = ref<string | null>(null)
const status = ref('サンプルを読み込みます…')
const dirty = ref(false)

function markDirty() {
  dirty.value = true
}

function engineName(): string {
  return String(params.value.find((p) => p.key === 'engine_name')?.value || 'engine')
}

function sanitizeName(name: string): string {
  return name.replace(/[\\/:*?"<>|]/g, '_') || 'engine'
}

const categories = computed(() => {
  const cats = Array.from(new Set(params.value.map((p) => p.category || 'その他')))
  return ['すべて', ...cats]
})

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  return params.value.filter((p) => {
    const matchesCategory = selectedCategory.value === 'すべて' || (p.category || 'その他') === selectedCategory.value
    const matchesSearch =
      !q ||
      p.key.toLowerCase().includes(q) ||
      p.label.toLowerCase().includes(q) ||
      (p.description || '').toLowerCase().includes(q)
    return matchesCategory && matchesSearch
  })
})

const changedCount = computed(() => params.value.filter(isChanged).length)

function isChanged(p: Param) {
  return JSON.stringify(p.value) !== JSON.stringify(p.default)
}

function normalizeDoc(data: any): EngineDoc {
  if (Array.isArray(data)) return { parameters: data as Param[] }
  if (data && Array.isArray(data.parameters)) return data as EngineDoc
  return fallbackDoc
}

function setParams(doc: EngineDoc) {
  params.value = doc.parameters.map((p) => ({
    ...p,
    value: p.value,
    default: p.default,
    // Remember the reference unit so unit switching can convert back for .mr.
    baseUnit: p.baseUnit ?? p.unit ?? null
  }))
}

async function loadFile(file: string) {
  currentFile.value = file
  try {
    const raw = await invoke<string>('read_json', { path: file })
    setParams(normalizeDoc(JSON.parse(raw)))
    dirty.value = false
    status.value = `${file} を読み込みました`
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    console.warn('Tauri load failed, trying browser fallback', message)
    try {
      const res = await fetch(file)
      setParams(normalizeDoc(await res.json()))
      dirty.value = false
      status.value = `${file} を読み込みました (fallback)`
    } catch (fallbackError) {
      // The file is gone or unreadable (deleted / renamed outside the app):
      // drop it from the sidebar and fall back to what is left.
      files.value = files.value.filter((f) => f !== file)
      status.value = `${file} を読み込めませんでした: ${message}`
      if (files.value.length > 0 && currentFile.value === file) {
        await loadFile(files.value[0])
        status.value = `${file} を読み込めませんでした: ${message}`
      } else if (files.value.length === 0) {
        setParams(fallbackDoc)
        currentFile.value = null
      }
    }
  }
}

// Presets ported from the old Tk GUI (engine_builder.py _apply_preset).
const PRESETS: Array<{ name: string; redline: number; values: Record<string, number> }> = [
  { name: '標準', redline: 7000, values: {} },
  {
    name: '高回転',
    redline: 9000,
    values: {
      rev_limit: 9500,
      runner_length: 12,
      intake_lobe_duration: 250,
      exhaust_lobe_duration: 250,
      intake_lobe_lift: 600,
      exhaust_lobe_lift: 600,
      lobe_separation: 108
    }
  },
  {
    name: '低回転',
    redline: 6200,
    values: {
      rev_limit: 6700,
      runner_length: 24,
      plenum_volume: 3,
      intake_lobe_duration: 210,
      exhaust_lobe_duration: 215,
      intake_lobe_lift: 480,
      exhaust_lobe_lift: 480,
      lobe_separation: 116
    }
  },
  {
    name: '街乗り',
    redline: 7000,
    values: {
      rev_limit: 7500,
      runner_length: 16,
      intake_lobe_duration: 224,
      exhaust_lobe_duration: 228,
      intake_lobe_lift: 520,
      exhaust_lobe_lift: 520,
      lobe_separation: 112
    }
  }
]

function applyPreset(name: string) {
  const preset = PRESETS.find((p) => p.name === name)
  if (!preset) return
  if (name === '標準') {
    params.value.forEach((p) => {
      p.value = p.default
    })
  } else {
    for (const [key, value] of Object.entries(preset.values)) {
      const param = params.value.find((p) => p.key === key)
      if (param) param.value = value
    }
  }
  const redlineParam = params.value.find((p) => p.key === 'redline')
  if (redlineParam) redlineParam.value = preset.redline
  markDirty()
  status.value = `「${name}」プリセットを適用しました。`
}

/** Parameter value handler. The `preset` select acts as a button: apply and
 *  snap back to its default so it never counts as a changed parameter. */
function onParamValue(p: Param, v: Param['value']) {
  if (p.key === 'preset') {
    applyPreset(String(v))
    return
  }
  p.value = v
  markDirty()
}

/** Remove a file from the sidebar list (the file on disk is kept). */
function removeFile(file: string) {
  files.value = files.value.filter((f) => f !== file)
  status.value = 'ファイルをリストから削除しました(ディスク上のファイルは残ります)'
}

function createNew() {
  // Start from the current document's parameter set, all at defaults.
  params.value = params.value.map((p) => ({ ...p, value: p.default }))
  currentFile.value = null
  dirty.value = false
  status.value = '新規ファイルを作成しました。保存時に名前を指定してください。'
}

async function pickSavePath(defaultName: string): Promise<string | null> {
  try {
    const { save } = await import('@tauri-apps/plugin-dialog')
    return await save({
      title: '保存先を選択',
      defaultPath: `sample/${defaultName}`,
      filters: [{ name: 'JSONファイル', extensions: ['json'] }]
    })
  } catch (e) {
    status.value = `保存先の選択に失敗しました: ${e instanceof Error ? e.message : String(e)}`
    return null
  }
}

async function writeDoc(target: string) {
  // Omit baseUnit unless it differs from the current unit, so untouched files
  // (like sample.json) keep their original shape.
  const outParams = params.value.map((p) => {
    const { baseUnit, ...rest } = p
    if (!baseUnit || baseUnit === p.unit) return rest
    return p
  })
  const payload = JSON.stringify({ name: engineName(), parameters: outParams }, null, 2)
  try {
    await invoke('write_json', { path: target, content: payload })
    currentFile.value = target
    dirty.value = false
    status.value = `${target} に保存しました`
    // Refresh the sidebar list so saves outside sample/ (or new files) show up.
    await listFiles()
    if (!files.value.includes(target)) files.value.push(target)
  } catch (e) {
    status.value = `保存に失敗しました: ${e instanceof Error ? e.message : String(e)}`
  }
}

async function save() {
  let target = currentFile.value
  if (!target) {
    const picked = await pickSavePath(`${sanitizeName(engineName())}.json`)
    if (!picked) return
    target = picked
  }
  await writeDoc(target)
}

async function saveAs() {
  const picked = await pickSavePath(`${sanitizeName(engineName())}.json`)
  if (!picked) return
  await writeDoc(picked)
}

function reset() {
  params.value.forEach((p) => {
    p.value = p.default
  })
  markDirty()
  status.value = 'デフォルト値に戻しました'
}

/** Switch a parameter to another unit, converting value and default in place. */
function changeUnit(p: Param, unit: string) {
  if (!p.unit || p.unit === unit) return
  if (typeof p.value === 'number') p.value = convert(p.value, p.unit, unit)
  if (typeof p.default === 'number') p.default = convert(p.default, p.unit, unit)
  p.unit = unit
  markDirty()
}

async function openDialog() {
  try {
    const { open } = await import('@tauri-apps/plugin-dialog')
    const selected = await open({
      title: 'エンジン設定ファイルを開く',
      filters: [{ name: 'JSONファイル', extensions: ['json'] }],
      multiple: true
    })
    if (!selected) return
    const list: string[] = Array.isArray(selected) ? selected : [selected]
    for (const file of list) {
      if (!files.value.includes(file)) files.value.push(file)
    }
    await loadFile(list[0])
  } catch (e) {
    status.value = `ファイルの選択に失敗しました: ${e instanceof Error ? e.message : String(e)}`
  }
}

async function generateMrFile() {
  try {
    const mr = generateMr({ name: engineName(), parameters: params.value })
    // Normalize separators: files from the dialog may use Windows backslashes.
    const base = (currentFile.value || 'sample/sample.json').replace(/\\/g, '/')
    const idx = base.lastIndexOf('/')
    const dir = idx === -1 ? 'sample' : base.slice(0, idx)
    const target = `${dir}/${sanitizeName(engineName())}.mr`
    await invoke('write_json', { path: target, content: mr })
    status.value = `${target} を生成しました`
  } catch (e) {
    status.value = `.mr の生成に失敗しました: ${e instanceof Error ? e.message : String(e)}`
  }
}

async function listFiles() {
  try {
    const listed = await invoke<string[]>('list_json_files', { dir: 'sample' })
    files.value = listed.map((f) => `sample/${f}`)
  } catch {
    files.value = ['sample/sample.json']
  }
}

onMounted(async () => {
  await listFiles()
  await loadFile(files.value[0] || 'sample/sample.json')
})
</script>

<template>
  <NConfigProvider :theme-overrides="themeOverrides">
    <div class="app-shell">
      <TitleBar v-model:search="search" :dirty="dirty" />

      <div class="body">
        <Sidebar
          :files="files"
          :current-file="currentFile"
          :categories="categories"
          :selected-category="selectedCategory"
          @select-file="loadFile"
          @remove-file="removeFile"
          @select-category="selectedCategory = $event"
          @new-file="createNew"
          @open-dialog="openDialog"
        />

        <main class="main">
          <ParameterCard
            v-for="(p, i) in filtered"
            :key="p.key"
            :param="p"
            :changed="isChanged(p)"
            :style="{ animationDelay: `${Math.min(i, 15) * 20}ms` }"
            @update:value="(v: Param['value']) => onParamValue(p, v)"
            @update:unit="(u: string) => changeUnit(p, u)"
          />
          <div v-if="filtered.length === 0" class="empty-state">
            表示できる項目がありません。検索条件やカテゴリを確認してください。
          </div>
        </main>
      </div>

      <footer class="actionbar">
        <div class="actionbar-left">
          <span class="status-text">{{ status }}</span>
          <span class="status-text">変更件数: {{ changedCount }}</span>
        </div>
        <div class="actions">
          <NButton class="pill" @click="reset">リセット</NButton>
          <NButton class="mr-button" @click="generateMrFile">.mr 生成</NButton>
          <NButton class="pill" @click="saveAs">名前を付けて保存</NButton>
          <NButton type="primary" class="pill" @click="save">保存</NButton>
        </div>
      </footer>
    </div>
  </NConfigProvider>
</template>
