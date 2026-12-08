<script setup lang="ts">
import { computed } from 'vue'
import { NSwitch, NSlider, NInput, NInputNumber, NSelect } from 'naive-ui'
import type { Param } from '../types'
import { switchableUnits } from '../units/catalog'
import { paramLabel, paramDescription, optionLabel } from '../i18n'

const props = defineProps<{
  param: Param
  changed: boolean
  /** Overrides the select's displayed value without writing to the param
   *  (used by the preset card to show the applied preset / 「カスタム」). */
  displayValue?: string | null
}>()
const emit = defineEmits<{
  (e: 'update:value', value: Param['value']): void
  (e: 'update:unit', unit: string): void
}>()

// Sensible slider ceilings per unit so the range matches what the value means.
const UNIT_SLIDER_MAX: Record<string, number> = {
  rpm: 15000,
  'rad/s': 1500,
  Hz: 20000,
  kHz: 20,
  deg: 360,
  rad: 12,
  mph: 60,
  'km/h': 300,
  'm/s': 120,
  mm: 200,
  cm: 100,
  m: 5,
  km: 1,
  inch: 30,
  ft: 30,
  thou: 1000,
  cc: 1000,
  mL: 1000,
  L: 10,
  'm³': 1,
  'in³': 100,
  'ft³': 30,
  gal: 30,
  kg: 100,
  g: 1000,
  lb: 200,
  'g/mol': 200,
  'kg/mol': 200,
  'kJ/g': 100,
  'J/g': 100,
  k_carb: 5000,
  'lb·ft': 2000,
  'N·m': 2000,
  N: 1000,
  lbf: 300,
  Pa: 200000,
  kPa: 200,
  MPa: 20,
  atm: 5,
  psi: 60,
  inHg: 20,
  inH2O: 40,
  s: 2,
  ms: 2000,
  min: 10,
  step: 1024,
  'mm²': 40000,
  'cm²': 100,
  'm²': 10,
  'inch²': 400,
  'ft²': 400,
  cfm: 2000,
  'L/s': 200,
  'm³/h': 2000,
  K: 500,
  '°C': 150,
  '°F': 300,
  比: 20,
  係数: 5,
  '0〜1': 1,
  'モデル値': 10
}

/** Slider ceiling. Deliberately independent of the current value: letting the
 *  range grow with the value created a feedback loop where dragging past the
 *  right edge made the range (and the value) run away. An explicit `max` from
 *  the parameter schema wins over the heuristic. */
const sliderMax = computed(() => {
  const explicit = props.param.max
  if (explicit !== undefined && explicit !== null && Number.isFinite(explicit) && explicit > 0) {
    return explicit
  }
  const d = Number(props.param.default)
  if (props.param.unit && UNIT_SLIDER_MAX[props.param.unit] !== undefined) {
    return UNIT_SLIDER_MAX[props.param.unit]
  }
  if (!Number.isFinite(d) || d === 0) return 10
  return Math.max(10, Math.ceil(Math.abs(d) * 3))
})

function setValue(value: Param['value']) {
  emit('update:value', value)
}

// A parameter whose default is a whole number (cylinders, redline, RPM counts…)
// is an integer parameter: no decimals anywhere.
const isInteger = computed(() => {
  const d = Number(props.param.default)
  return Number.isFinite(d) && Number.isInteger(d)
})

const step = computed(() => (isInteger.value ? 1 : Math.max(0.01, Number(props.param.default) / 100 || 1)))

function setNumber(value: number) {
  let v = isInteger.value ? Math.round(value) : value
  // Hard schema cap (e.g. cylinders 1–24): typed values clamp too, not just drags.
  const cap = props.param.max
  if (cap !== undefined && cap !== null && Number.isFinite(cap) && cap > 0) {
    v = Math.min(v, cap)
  }
  setValue(v)
}

// Unit picker options: only when the parameter's unit belongs to a dimension
// with alternatives (dimensionless / compound units get a plain label).
const unitOptions = computed(() =>
  switchableUnits(props.param.unit).map((u) => ({ label: optionLabel(u), value: u }))
)

// Select options, translated for display. A displayValue that is not one of
// the stored options (e.g. the preset card's 「カスタム」) is appended as a
// display-only option so it renders translated instead of raw.
const selectOptions = computed(() => {
  const opts = (props.param.options ?? []).map((option) => ({ label: optionLabel(option), value: option }))
  const dv = props.displayValue
  if (dv && !opts.some((o) => o.value === dv)) opts.push({ label: optionLabel(dv), value: dv })
  return opts
})
</script>

<template>
  <article :id="'param-' + param.key" class="card" :class="{ modified: changed }">
    <div class="card-header">
      <div class="card-meta">
        <div class="card-title">{{ paramLabel(param) }}</div>
        <div class="card-key">{{ param.key }}</div>
        <div v-if="param.description" class="card-description">{{ paramDescription(param) }}</div>
      </div>
    </div>

    <div class="card-body">
      <div class="editor">
        <NSwitch
          v-if="param.type === 'bool'"
          :value="param.value === true"
          @update:value="(v: boolean) => setValue(v)"
        />

        <div v-else-if="param.type === 'number'" class="number-editor">
          <NSlider
            :value="Number(param.value)"
            :min="0"
            :max="sliderMax"
            :step="step"
            class="slider"
            @update:value="(v: number) => setNumber(v)"
          />
          <NInputNumber
            :value="Number(param.value)"
            :step="step"
            :max="param.max ?? null"
            class="value-input"
            @update:value="(v: number | null) => setNumber(v ?? 0)"
          />
          <NSelect
            v-if="unitOptions.length > 0"
            :value="param.unit ?? null"
            :options="unitOptions"
            size="tiny"
            class="unit-select"
            @update:value="(v: string) => emit('update:unit', v)"
          />
          <span v-else-if="param.unit" class="unit">{{ optionLabel(param.unit) }}</span>
        </div>

        <NInput
          v-else-if="param.type === 'string'"
          :value="String(param.value)"
          class="text-input"
          @update:value="(v: string) => setValue(v)"
        />

        <NSelect
          v-else-if="param.type === 'select'"
          :value="displayValue ?? String(param.value)"
          :options="selectOptions"
          class="select"
          @update:value="(v: string | null) => setValue(v ?? (param.options?.[0] ?? ''))"
        />
      </div>

      <div v-if="$slots.action" class="card-action">
        <slot name="action" />
      </div>
    </div>
  </article>
</template>

<style scoped>
.slider {
  flex: 1;
}

.value-input {
  width: 120px;
}

.text-input {
  border-radius: 8px;
}

.unit-select {
  width: 76px;
  flex: 0 0 76px;
}

/* Optional card-level action (e.g. the VTEC "apply recommendations" button);
   sits next to the editor inside the card body row. */
.card-action {
  flex: 0 0 auto;
}
</style>
