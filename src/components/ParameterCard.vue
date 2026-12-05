<script setup lang="ts">
import { computed } from 'vue'
import { NSwitch, NSlider, NInput, NInputNumber, NSelect } from 'naive-ui'
import type { Param } from '../types'
import { switchableUnits } from '../units/catalog'

const props = defineProps<{ param: Param; changed: boolean }>()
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

const sliderMax = computed(() => {
  const d = Number(props.param.default)
  const v = Number(props.param.value)
  let base: number
  if (props.param.unit && UNIT_SLIDER_MAX[props.param.unit] !== undefined) {
    base = UNIT_SLIDER_MAX[props.param.unit]
  } else if (!Number.isFinite(d) || d === 0) {
    base = 10
  } else {
    base = Math.max(10, Math.ceil(Math.abs(d) * 3))
  }
  // Never let the current value fall off the slider.
  const needed = Math.max(Number.isFinite(v) ? Math.abs(v) : 0, Number.isFinite(d) ? Math.abs(d) : 0)
  return Math.max(base, Math.ceil(needed * 1.25), 10)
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
  setValue(isInteger.value ? Math.round(value) : value)
}

// Unit picker options: only when the parameter's unit belongs to a dimension
// with alternatives (dimensionless / compound units get a plain label).
const unitOptions = computed(() =>
  switchableUnits(props.param.unit).map((u) => ({ label: u, value: u }))
)
</script>

<template>
  <article class="card" :class="{ modified: changed }">
    <div class="card-header">
      <div class="card-meta">
        <div class="card-title">{{ param.label }}</div>
        <div class="card-key">{{ param.key }}</div>
        <div v-if="param.description" class="card-description">{{ param.description }}</div>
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
          <span v-else-if="param.unit" class="unit">{{ param.unit }}</span>
        </div>

        <NInput
          v-else-if="param.type === 'string'"
          :value="String(param.value)"
          class="text-input"
          @update:value="(v: string) => setValue(v)"
        />

        <NSelect
          v-else-if="param.type === 'select'"
          :value="String(param.value)"
          :options="(param.options ?? []).map((option) => ({ label: option, value: option }))"
          class="select"
          @update:value="(v: string | null) => setValue(v ?? (param.options?.[0] ?? ''))"
        />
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
  border-radius: var(--radius);
}

.unit-select {
  width: 76px;
  flex: 0 0 76px;
}
</style>
