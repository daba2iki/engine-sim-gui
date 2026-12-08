/**
 * Lightweight i18n (no vue-i18n): a reactive locale ref persisted to
 * localStorage, a `t()` lookup with Japanese fallback, and display-only
 * translation maps for values that are stored in Japanese (categories,
 * layout/preset/option names, dimensionless units).
 *
 * Parameter labels/descriptions come from the schema itself: optional
 * `label_en` / `label_zh` / `description_en` / `description_zh` fields on
 * each Param (see types.ts). Missing translations fall back to Japanese.
 */
import { ref, watch } from 'vue'
import { ja } from './ja'
import { en } from './en'
import { zh } from './zh'
import type { Param } from '../types'

export type Locale = 'ja' | 'en' | 'zh'

export const LOCALES: Array<{ id: Locale; label: string }> = [
  { id: 'ja', label: '日本語' },
  { id: 'en', label: 'English' },
  { id: 'zh', label: '简体中文' }
]

const DICTS: Record<Locale, Record<string, string>> = { ja, en, zh }

const LOCALE_KEY = 'engine-sim-gui.locale'

function loadLocale(): Locale {
  try {
    const saved = localStorage.getItem(LOCALE_KEY)
    if (saved === 'ja' || saved === 'en' || saved === 'zh') return saved
  } catch {
    /* private mode etc. */
  }
  return 'ja'
}

export const locale = ref<Locale>(loadLocale())

watch(locale, (l) => {
  try {
    localStorage.setItem(LOCALE_KEY, l)
  } catch {
    /* ignore */
  }
})

/** Translate a UI string. `{name}` placeholders are filled from `params`.
 *  Falls back to Japanese, then to the key itself. */
export function t(key: string, params?: Record<string, string | number>): string {
  let s = DICTS[locale.value][key] ?? ja[key] ?? key
  if (params) {
    for (const [name, value] of Object.entries(params)) {
      s = s.split(`{${name}}`).join(String(value))
    }
  }
  return s
}

/** Parameter label in the active locale (schema-provided, JA fallback). */
export function paramLabel(p: Param): string {
  if (locale.value === 'en') return p.label_en ?? p.label
  if (locale.value === 'zh') return p.label_zh ?? p.label
  return p.label
}

/** Parameter description in the active locale (schema-provided, JA fallback). */
export function paramDescription(p: Param): string {
  if (!p.description) return ''
  if (locale.value === 'en') return p.description_en ?? p.description
  if (locale.value === 'zh') return p.description_zh ?? p.description
  return p.description
}

/** All searchable text of a parameter (key + every locale's label/description). */
export function paramSearchText(p: Param): string {
  return [
    p.key,
    p.label,
    p.label_en,
    p.label_zh,
    p.description,
    p.description_en,
    p.description_zh
  ]
    .filter((s): s is string => Boolean(s))
    .join('\n')
    .toLowerCase()
}

// ---- Display-only maps: stored values stay Japanese, display is translated ----

const CATEGORY_KEYS: Record<string, string> = {
  すべて: 'category.all',
  基本: 'category.basic',
  点火: 'category.ignition',
  回転部: 'category.rotating',
  燃料: 'category.fuel',
  吸気: 'category.intake',
  排気: 'category.exhaust',
  シリンダーヘッド: 'category.head',
  'カム・バルブ': 'category.cam',
  '車両・変速機': 'category.vehicle',
  シミュレーション: 'category.simulation',
  その他: 'category.other'
}

const OPTION_KEYS: Record<string, string> = {
  // layout
  直列: 'layout.inline',
  'V型': 'layout.v',
  水平対向: 'layout.flat',
  星型: 'layout.radial',
  'W型': 'layout.w',
  ロータリー: 'layout.rotary',
  // presets
  標準: 'preset.standard',
  高回転: 'preset.highRev',
  低回転: 'preset.lowRev',
  街乗り: 'preset.street',
  カスタム: 'preset.custom',
  // misc options
  自動: 'option.auto',
  // dimensionless / compound units
  係数: 'unit.factor',
  比: 'unit.ratio',
  '0〜1': 'unit.zeroOne',
  モデル値: 'unit.modelValue',
  'mm / 気筒': 'unit.mmPerCyl'
}

/** Translate a category name (sidebar). Unknown names pass through. */
export function categoryLabel(name: string): string {
  const key = CATEGORY_KEYS[name]
  return key ? t(key) : name
}

/** Translate a select option / unit display name. Unknown values pass through. */
export function optionLabel(value: string): string {
  const key = OPTION_KEYS[value]
  return key ? t(key) : value
}