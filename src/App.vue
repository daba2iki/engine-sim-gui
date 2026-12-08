<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { NConfigProvider, NButton, NPopconfirm, darkTheme, lightTheme, type GlobalThemeOverrides } from 'naive-ui'
import { invoke } from '@tauri-apps/api/core'
import TitleBar from './components/TitleBar.vue'
import Sidebar from './components/Sidebar.vue'
import ParameterCard from './components/ParameterCard.vue'
import type { EngineDoc, Param } from './types'
import { palette, darkPalette, type ThemeMode } from './theme'
import { generateMr, defaultFiringOrder, MrError } from './mr/generator'
import { convert } from './units/catalog'
import { t, paramSearchText, optionLabel } from './i18n'
// Bundled copy of the sample document: installed apps that cannot locate the
// project root still get the full parameter set instead of a stub.
import bundledSample from '../sample/sample.json'

// Naive UI needs literal colors here (it computes shades at runtime; CSS vars crash it).
function buildOverrides(p: typeof palette | typeof darkPalette): GlobalThemeOverrides {
  return {
    common: {
      primaryColor: p.accent,
      primaryColorHover: p.accentHover,
      primaryColorPressed: p.accentActive,
      primaryColorSuppl: p.accentHover
    },
    Button: {
      borderRadius: '999px',
      colorPrimary: p.accentText,
      colorPrimaryHover: p.accentText,
      colorPrimaryPressed: p.accentText,
      // Focus tint must stay on-palette: a near-black focus color made clicked
      // buttons look stuck "black" until they lost focus.
      colorFocus: p.accent
    },
    Input: {
      borderRadius: '8px',
      borderFocus: p.accent,
      boxShadowFocus: `0 0 0 2px ${p.focusRing}`,
      colorFocus: p.selectedBg
    },
    InputNumber: {
      borderRadius: '8px'
    },
    Switch: {
      railColorActive: p.accent,
      railColorHoverActive: p.accentHover,
      railColorPressedActive: p.accentActive,
      nodeColorChecked: p.white,
      nodeColorCheckedHover: p.white,
      nodeColorCheckedPressed: p.white
    },
    Slider: {
      railFillColor: p.accent,
      railFillColorHover: p.accentHover,
      handleColor: p.accent,
      handleColorHover: p.accentHover,
      handleColorPressed: p.accentActive
    },
    Select: {
      borderRadius: '8px',
      borderHover: p.accent,
      borderActive: p.accent,
      boxShadowFocus: `0 0 0 2px ${p.focusRing}`
    },
    // Popconfirm window uses 8px corners; its trigger and inner buttons stay pill.
    Popover: {
      borderRadius: '8px'
    }
  }
}

const themeOverrides = buildOverrides(palette)
const darkThemeOverrides = buildOverrides(darkPalette)

// ---- Theme mode (light / dark / OS follow, persisted; default = OS follow) ----
const THEME_KEY = 'engine-sim-gui.theme'

function loadThemeMode(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    if (saved === 'light' || saved === 'dark' || saved === 'os') return saved
  } catch {
    /* private mode etc. */
  }
  return 'os'
}

const themeMode = ref<ThemeMode>(loadThemeMode())
const systemPrefersDark = ref(
  typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-color-scheme: dark)').matches
    : false
)

if (typeof window !== 'undefined' && window.matchMedia) {
  window
    .matchMedia('(prefers-color-scheme: dark)')
    .addEventListener('change', (e) => {
      systemPrefersDark.value = e.matches
    })
}

const isDark = computed(
  () => themeMode.value === 'dark' || (themeMode.value === 'os' && systemPrefersDark.value)
)

watch(
  isDark,
  (dark) => {
    document.documentElement.classList.toggle('dark', dark)
  },
  { immediate: true }
)

watch(themeMode, (mode) => {
  try {
    localStorage.setItem(THEME_KEY, mode)
  } catch {
    /* ignore */
  }
})

const fallbackDoc = bundledSample as unknown as EngineDoc

const params = ref<Param[]>([])
const search = ref('')
const selectedCategory = ref('all')
const files = ref<string[]>([])
const currentFile = ref<string | null>(null)
const status = ref(t('status.loadingSample'))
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

/** VTEC sub-parameters only make sense while VTEC itself is on. Accepts the
 *  same truthy spellings the .mr generator accepts for vtec_enabled. */
const vtecEnabled = computed(() => {
  const p = params.value.find((x) => x.key === 'vtec_enabled')
  if (!p) return false
  return ['true', '1', 'yes', 'on'].includes(String(p.value).toLowerCase())
})

/** Recommended high-side cam values when VTEC is switched on. */
function vtecRecommendations(): Record<string, number> {
  const param = (key: string): Param | undefined =>
    params.value.find((x) => x.key === key)
  const num = (key: string): number => {
    const n = Number(param(key)?.value)
    return Number.isFinite(n) ? n : 0
  }
  // Re-express a value in the target parameter's current unit: the shipped
  // schema mixes units (base lift in thou, VTEC lift in mm), so the raw
  // formula only makes sense after conversion.
  const into = (srcKey: string, dstKey: string, value: number): number => {
    const src = param(srcKey)?.unit
    const dst = param(dstKey)?.unit
    if (!src || !dst) return value
    return convert(value, src, dst)
  }
  const round1 = (x: number): number => Math.round(x * 10) / 10
  const minRpmInTarget = into('redline', 'vtec_min_rpm', num('redline') * 0.7)
  return {
    vtec_min_rpm:
      param('vtec_min_rpm')?.unit === 'rpm'
        ? Math.round(minRpmInTarget / 100) * 100
        : round1(minRpmInTarget),
    vtec_intake_lift: round1(
      into('intake_lobe_lift', 'vtec_intake_lift', num('intake_lobe_lift') * 1.15)
    ),
    vtec_exhaust_lift: round1(
      into('exhaust_lobe_lift', 'vtec_exhaust_lift', num('exhaust_lobe_lift') * 1.15)
    ),
    vtec_intake_duration:
      into('intake_lobe_duration', 'vtec_intake_duration', num('intake_lobe_duration')) + 10,
    vtec_exhaust_duration:
      into('exhaust_lobe_duration', 'vtec_exhaust_duration', num('exhaust_lobe_duration')) + 8,
    vtec_intake_lobe_center: into(
      'intake_lobe_center',
      'vtec_intake_lobe_center',
      num('intake_lobe_center')
    ),
    vtec_exhaust_lobe_center: into(
      'exhaust_lobe_center',
      'vtec_exhaust_lobe_center',
      num('exhaust_lobe_center')
    )
  }
}

let vtecFlashTimer: ReturnType<typeof setTimeout> | null = null

// Loading a file that already has VTEC on must NOT trigger the auto-fill /
// scroll below — only a manual OFF→ON toggle should. setParams() mutes the
// watcher across the flush in which the document lands.
let vtecWatchMuted = false

function muteVtecWatch() {
  vtecWatchMuted = true
  nextTick(() => {
    vtecWatchMuted = false
  })
}

/** Write the recommended values onto the VTEC parameters (shared by the
 *  auto-fill on toggle and the manual "apply" button). */
function fillVtecRecommendations() {
  const rec = vtecRecommendations()
  for (const p of params.value) {
    if (p.key in rec) p.value = rec[p.key]
  }
}

/** Lead the eye to the VTEC cards: scroll to the enable switch and flash them. */
async function flashVtecCards() {
  await nextTick()
  const first = document.getElementById('param-vtec_enabled')
  if (!first) return
  first.scrollIntoView({ behavior: 'smooth', block: 'start' })
  for (const p of params.value) {
    if (p.key.startsWith('vtec_')) {
      document.getElementById('param-' + p.key)?.classList.add('vtec-flash')
    }
  }
  if (vtecFlashTimer) clearTimeout(vtecFlashTimer)
  vtecFlashTimer = setTimeout(() => {
    document
      .querySelectorAll('.vtec-flash')
      .forEach((el) => el.classList.remove('vtec-flash'))
  }, 2000)
}

// OFF → ON transition: fill in the recommended values and lead the eye to the
// VTEC cards that just appeared (they are hidden while VTEC is off).
watch(vtecEnabled, async (on, wasOn) => {
  if (!on || wasOn || vtecWatchMuted) return
  fillVtecRecommendations()
  status.value = t('status.vtecOn')
  await flashVtecCards()
})

// Manual re-apply button on the vtec_enabled card (for values the user tweaked
// afterwards, or after loading a document whose VTEC values were hand-set).
async function applyVtecRecommendations() {
  fillVtecRecommendations()
  markDirty()
  status.value = t('status.vtecApplied')
  await flashVtecCards()
}

// Odd-cylinder boxers cannot split into opposing pairs (5 → 3+2 leaves one
// cylinder unpaired), so block generation in the UI and explain the reason.
// The generator throws the same error as a backstop for loaded files.
const oddBoxerBlock = computed(() => {
  const layout = params.value.find((p) => p.key === 'layout')
  const cyl = params.value.find((p) => p.key === 'cylinders')
  if (!layout || !cyl) return null
  const isBoxer =
    String(layout.value) === '水平対向' ||
    String(layout.value) === '水平対向（ボクサー）'
  if (!isBoxer) return null
  const n = Number(cyl.value)
  if (!Number.isInteger(n) || n % 2 === 0) return null
  return t('error.oddBoxer', { n })
})

/** Engine family driving which parameters are shown: the rotary layout hides
 *  reciprocating-only knobs and shows rotor-specific ones instead. */
const currentEngine = computed<'reciprocating' | 'rotary'>(() => {
  const layout = params.value.find((p) => p.key === 'layout')
  return String(layout?.value ?? '') === 'ロータリー' ? 'rotary' : 'reciprocating'
})

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  return params.value.filter((p) => {
    const matchesCategory = selectedCategory.value === 'すべて' || (p.category || 'その他') === selectedCategory.value
    // Search matches the key and every locale's label/description.
    const matchesSearch = !q || paramSearchText(p).includes(q)
    // Hide VTEC detail knobs while VTEC is off (the enable switch stays).
    const hiddenByVtec =
      !vtecEnabled.value && p.key.startsWith('vtec_') && p.key !== 'vtec_enabled'
    // Reciprocating-only / rotary-only parameters are hidden for the other family.
    const matchesEngine = !p.engines || p.engines.includes(currentEngine.value)
    return matchesCategory && matchesSearch && matchesEngine && !hiddenByVtec
  })
})

const changedCount = computed(() => params.value.filter(isChanged).length)

function isChanged(p: Param) {
  // The preset select is a command, not a value: it never counts as changed
  // (its display state is driven by presetDisplay below).
  if (p.key === 'preset') return false
  return JSON.stringify(p.value) !== JSON.stringify(p.default)
}

function normalizeDoc(data: any): EngineDoc {
  if (Array.isArray(data)) return { parameters: data as Param[] }
  if (data && Array.isArray(data.parameters)) return data as EngineDoc
  return fallbackDoc
}

function setParams(doc: EngineDoc) {
  muteVtecWatch()
  params.value = doc.parameters.map((p) => ({
    ...p,
    value: p.value,
    default: p.default,
    // Remember the reference unit so unit switching can convert back for .mr.
    baseUnit: p.baseUnit ?? p.unit ?? null
  }))
  // Adopt the saved preset; documents without one (or with an unknown value)
  // fall back to 標準. Deviating values then read as 「カスタム」 via presetDisplay.
  const saved = String(params.value.find((p) => p.key === 'preset')?.value ?? '')
  appliedPreset.value = PRESETS.some((preset) => preset.name === saved) ? saved : '標準'
}

async function loadFile(file: string) {
  currentFile.value = file
  try {
    const raw = await invoke<string>('read_json', { path: file })
    setParams(normalizeDoc(JSON.parse(raw)))
    dirty.value = false
    status.value = t('status.loaded', { file })
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    console.warn('Tauri load failed, trying browser fallback', message)
    try {
      const res = await fetch(file)
      setParams(normalizeDoc(await res.json()))
      dirty.value = false
      status.value = t('status.loadedFallback', { file })
    } catch (fallbackError) {
      // The file is gone or unreadable (deleted / renamed outside the app):
      // drop it from the sidebar and fall back to what is left.
      files.value = files.value.filter((f) => f !== file)
      status.value = t('status.loadFailed', { file, error: message })
      if (files.value.length > 0 && currentFile.value === file) {
        await loadFile(files.value[0])
        status.value = t('status.loadFailed', { file, error: message })
      } else if (files.value.length === 0) {
        setParams(fallbackDoc)
        currentFile.value = null
      }
    }
  }
}

// Presets ported from the old Tk GUI (engine_builder.py _apply_preset).
// 標準 must equal the schema defaults, or a pristine document would show as カスタム.
const PRESETS: Array<{ name: string; redline: number; values: Record<string, number> }> = [
  { name: '標準', redline: 8000, values: {} },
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

/** The last applied preset; the select's display is derived by comparing the
 *  current values against this preset's definition (no snapshot needed). */
const appliedPreset = ref('標準')

/** Display value for the preset select: the applied preset's name while every
 *  engine-visible parameter still matches its baseline, otherwise 「カスタム」.
 *  Search/category filtering is deliberately ignored — only the engine family
 *  decides which parameters take part in the comparison. */
const presetDisplay = computed(() => {
  const preset = PRESETS.find((p) => p.name === appliedPreset.value)
  if (!preset) return 'カスタム'
  for (const p of params.value) {
    if (p.key === 'preset') continue
    if (p.engines && !p.engines.includes(currentEngine.value)) continue
    const baseline =
      p.key === 'redline' ? preset.redline : p.key in preset.values ? preset.values[p.key] : p.default
    if (JSON.stringify(p.value) !== JSON.stringify(baseline)) return 'カスタム'
  }
  return appliedPreset.value
})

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
  // Record the applied preset in the document so a reload restores the state.
  const presetParam = params.value.find((p) => p.key === 'preset')
  if (presetParam) presetParam.value = name
  appliedPreset.value = name
  markDirty()
  status.value = t('status.presetApplied', { name: optionLabel(name) })
}

/** Parameter value handler. The `preset` select acts as a button: apply the
 *  chosen preset; 「カスタム」 is display-only and selecting it does nothing. */
function onParamValue(p: Param, v: Param['value']) {
  if (p.key === 'preset') {
    if (String(v) === 'カスタム') return
    applyPreset(String(v))
    return
  }
  p.value = v
  if (p.key === 'cylinders' || p.key === 'layout') syncFiringOrder()
  markDirty()
}

/** Changing the cylinder count (or layout) can invalidate the firing order.
 *  Regenerate the layout-aware default, but only when the current order is no
 *  longer a valid permutation — a deliberately customized order is kept. */
function syncFiringOrder() {
  const orderParam = params.value.find((x) => x.key === 'firing_order')
  if (!orderParam) return
  const cylParam = params.value.find((x) => x.key === 'cylinders')
  const layoutParam = params.value.find((x) => x.key === 'layout')
  const cylinders = Number(cylParam?.value)
  const layout = String(layoutParam?.value ?? '直列')
  if (!Number.isInteger(cylinders) || cylinders < 1 || cylinders > 64) return
  if (layout === 'ロータリー') return // rotary ignores the firing order

  const parts = String(orderParam.value ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s !== '')
  const valid =
    parts.length === cylinders &&
    parts.every((s) => /^\d+$/.test(s)) &&
    Array.from(new Set(parts.map(Number)))
      .sort((a, b) => a - b)
      .join(',') ===
      Array.from({ length: cylinders }, (_, i) => i).join(',')
  if (!valid) {
    orderParam.value = defaultFiringOrder(cylinders, layout).join(',')
  }
}

/** Remove a file from the sidebar list (the file on disk is kept). */
function removeFile(file: string) {
  files.value = files.value.filter((f) => f !== file)
  status.value = t('status.fileRemoved')
}

function createNew() {
  // Start from the current document's parameter set, all at defaults.
  params.value = params.value.map((p) => ({ ...p, value: p.default }))
  appliedPreset.value = '標準'
  currentFile.value = null
  dirty.value = false
  status.value = t('status.newFile')
}

async function pickSavePath(defaultName: string): Promise<string | null> {
  try {
    const { save } = await import('@tauri-apps/plugin-dialog')
    return await save({
      title: t('dialog.saveTitle'),
      defaultPath: `sample/${defaultName}`,
      filters: [{ name: t('dialog.jsonFilter'), extensions: ['json'] }]
    })
  } catch (e) {
    status.value = t('status.savePickFailed', { error: e instanceof Error ? e.message : String(e) })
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
    status.value = t('status.saved', { target })
    // Refresh the sidebar list so saves outside sample/ (or new files) show up.
    await listFiles()
    if (!files.value.includes(target)) files.value.push(target)
  } catch (e) {
    status.value = t('status.saveFailed', { error: e instanceof Error ? e.message : String(e) })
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
  appliedPreset.value = '標準'
  markDirty()
  status.value = t('status.reset')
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
      title: t('dialog.openTitle'),
      filters: [{ name: t('dialog.jsonFilter'), extensions: ['json'] }],
      multiple: true
    })
    if (!selected) return
    const list: string[] = Array.isArray(selected) ? selected : [selected]
    for (const file of list) {
      if (!files.value.includes(file)) files.value.push(file)
    }
    await loadFile(list[0])
  } catch (e) {
    status.value = t('status.openFailed', { error: e instanceof Error ? e.message : String(e) })
  }
}

/** .mr generation feedback: the yellow sweep on the button stays visible for
 *  at least ~600ms so the click reads even when the write is instant. */
const generating = ref(false)

async function generateMrFile() {
  if (generating.value) return
  generating.value = true
  const started = Date.now()
  try {
    const mr = generateMr({ name: engineName(), parameters: params.value })
    // Normalize separators: files from the dialog may use Windows backslashes.
    const base = (currentFile.value || 'sample/sample.json').replace(/\\/g, '/')
    const idx = base.lastIndexOf('/')
    const dir = idx === -1 ? 'sample' : base.slice(0, idx)
    const target = `${dir}/${sanitizeName(engineName())}.mr`
    await invoke('write_json', { path: target, content: mr })
    status.value = t('status.mrGenerated', { target })
  } catch (e) {
    // MrError carries an i18n code; anything else shows its raw message.
    const message =
      e instanceof MrError ? t(e.code, e.params) : e instanceof Error ? e.message : String(e)
    status.value = t('status.mrFailed', { error: message })
  } finally {
    const elapsed = Date.now() - started
    if (elapsed < 600) await new Promise((resolve) => setTimeout(resolve, 600 - elapsed))
    generating.value = false
  }
}

// ---- Sidebar file list persistence (⑥) ----
// The list survives restarts; sample/ auto-scan merges in rather than replaces,
// so files opened from elsewhere keep their place and order.
const FILES_KEY = 'engine-sim-gui.files'

function loadStoredFiles(): string[] {
  try {
    const raw = localStorage.getItem(FILES_KEY)
    if (!raw) return []
    const list = JSON.parse(raw)
    if (Array.isArray(list)) return list.filter((f): f is string => typeof f === 'string')
  } catch {
    /* ignore corrupt storage */
  }
  return []
}

function persistFiles() {
  try {
    localStorage.setItem(FILES_KEY, JSON.stringify(files.value))
  } catch {
    /* ignore */
  }
}

watch(files, persistFiles)

async function listFiles() {
  const stored = loadStoredFiles()
  try {
    const listed = await invoke<string[]>('list_json_files', { dir: 'sample' })
    const merged = [...stored]
    for (const f of listed.map((f) => `sample/${f}`)) {
      if (!merged.includes(f)) merged.push(f)
    }
    files.value = merged.length > 0 ? merged : ['sample/sample.json']
  } catch {
    // No project root (installed app): keep whatever the user had.
    files.value = stored.length > 0 ? stored : ['sample/sample.json']
  }
}

onMounted(async () => {
  await listFiles()
  await loadFile(files.value[0] || 'sample/sample.json')
})
</script>

<template>
  <NConfigProvider
    :theme="isDark ? darkTheme : lightTheme"
    :theme-overrides="isDark ? darkThemeOverrides : themeOverrides"
  >
    <div class="app-shell">
      <TitleBar
        v-model:search="search"
        v-model:theme-mode="themeMode"
        :dirty="dirty"
      />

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
            :display-value="p.key === 'preset' ? presetDisplay : null"
            :style="{ animationDelay: `${Math.min(i, 15) * 20}ms` }"
            @update:value="(v: Param['value']) => onParamValue(p, v)"
            @update:unit="(u: string) => changeUnit(p, u)"
          >
            <template v-if="p.key === 'vtec_enabled' && vtecEnabled" #action>
              <NButton size="small" @click="applyVtecRecommendations">{{ t('vtec.apply') }}</NButton>
            </template>
          </ParameterCard>
          <div v-if="filtered.length === 0" class="empty-state">
            {{ t('empty.state') }}
          </div>
        </main>
      </div>

      <footer class="actionbar">
        <div class="actionbar-left">
          <span class="status-text">{{ status }}</span>
          <span class="status-text">{{ t('status.changedCount', { count: changedCount }) }}</span>
        </div>
        <div class="actions">
          <span v-if="oddBoxerBlock" class="block-reason">{{ oddBoxerBlock }}</span>
          <NPopconfirm
            :positive-text="t('action.reset')"
            :negative-text="t('action.cancel')"
            @positive-click="reset"
          >
            <template #trigger>
              <NButton class="pill danger-hover">{{ t('action.reset') }}</NButton>
            </template>
            {{ t('reset.confirm') }}
          </NPopconfirm>
          <NButton
            class="mr-button"
            :class="{ generating }"
            :disabled="generating || !!oddBoxerBlock"
            :title="oddBoxerBlock || undefined"
            @click="generateMrFile"
          >
            {{ generating ? t('action.generating') : t('action.generate') }}
          </NButton>
          <NButton class="pill" @click="saveAs">{{ t('action.saveAs') }}</NButton>
          <NButton type="primary" class="pill" @click="save">{{ t('action.save') }}</NButton>
        </div>
      </footer>
    </div>
  </NConfigProvider>
</template>
