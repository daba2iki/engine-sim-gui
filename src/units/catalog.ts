/**
 * Unit catalog for the GUI.
 *
 * Each dimension maps display unit names to a linear conversion to its base
 * unit: `base = value * factor + offset`. When the user switches a parameter
 * to another unit, App.vue converts value and default in place so the
 * "changed" comparison stays consistent. The .mr generator always writes the
 * reference units, so this catalog never affects generated scripts.
 *
 * Dimensionless / compound units (係数, 比, モデル値, step, k_carb, ...) are
 * intentionally absent: parameters using them get no unit picker.
 */

export interface UnitDef {
  factor: number
  offset?: number
}

export interface Dimension {
  id: string
  label: string
  units: Record<string, UnitDef>
}

const RAD = Math.PI / 180

export const DIMENSIONS: Dimension[] = [
  { id: 'angle', label: '角度', units: { deg: { factor: 1 }, rad: { factor: RAD } } },
  {
    id: 'rotational_speed',
    label: '回転速度',
    units: { rpm: { factor: 1 }, 'rad/s': { factor: (2 * Math.PI) / 60 } }
  },
  { id: 'frequency', label: '周波数', units: { Hz: { factor: 1 }, kHz: { factor: 1000 } } },
  {
    id: 'velocity',
    label: '速度',
    units: { mph: { factor: 1 }, 'km/h': { factor: 1.609344 }, 'm/s': { factor: 0.44704 } }
  },
  {
    id: 'length',
    label: '長さ',
    units: {
      mm: { factor: 1 },
      cm: { factor: 10 },
      m: { factor: 1000 },
      km: { factor: 1000000 },
      inch: { factor: 25.4 },
      ft: { factor: 304.8 },
      thou: { factor: 0.0254 }
    }
  },
  {
    id: 'volume',
    label: '体積',
    units: {
      cc: { factor: 1 },
      mL: { factor: 1 },
      L: { factor: 1000 },
      'm³': { factor: 1000000 },
      'in³': { factor: 16.387064 },
      'ft³': { factor: 28316.846592 },
      gal: { factor: 3785.411784 }
    }
  },
  { id: 'mass', label: '質量', units: { g: { factor: 1 }, kg: { factor: 1000 }, lb: { factor: 453.59237 } } },
  { id: 'torque', label: 'トルク', units: { 'N·m': { factor: 1 }, 'lb·ft': { factor: 1.3558179483 } } },
  { id: 'force', label: '力', units: { N: { factor: 1 }, lbf: { factor: 4.4482216153 } } },
  {
    id: 'pressure',
    label: '圧力',
    units: {
      Pa: { factor: 1 },
      kPa: { factor: 1000 },
      MPa: { factor: 1000000 },
      atm: { factor: 101325 },
      psi: { factor: 6894.7572932 },
      inHg: { factor: 3386.3886 },
      inH2O: { factor: 249.0889 }
    }
  },
  {
    id: 'temperature',
    label: '温度',
    units: {
      K: { factor: 1 },
      '°C': { factor: 1, offset: 273.15 },
      '°F': { factor: 5 / 9, offset: (459.67 * 5) / 9 }
    }
  },
  { id: 'time', label: '時間', units: { s: { factor: 1 }, ms: { factor: 0.001 }, min: { factor: 60 } } },
  {
    id: 'area',
    label: '面積',
    units: {
      'mm²': { factor: 1 },
      'cm²': { factor: 100 },
      'm²': { factor: 1000000 },
      'inch²': { factor: 645.16 },
      'ft²': { factor: 92903.04 }
    }
  },
  { id: 'molar_mass', label: 'モル質量', units: { 'g/mol': { factor: 1 }, 'kg/mol': { factor: 1000 } } },
  { id: 'energy_density', label: 'エネルギー密度', units: { 'kJ/g': { factor: 1 }, 'J/g': { factor: 0.001 } } },
  {
    id: 'flow_rate',
    label: '流量',
    units: { cfm: { factor: 1 }, 'L/s': { factor: 2.1188803 }, 'm³/h': { factor: 0.5885778 } }
  }
]

interface UnitEntry {
  dim: Dimension
  def: UnitDef
}

const index = new Map<string, UnitEntry>()
for (const dim of DIMENSIONS) {
  for (const [name, def] of Object.entries(dim.units)) {
    index.set(name, { dim, def })
  }
}

/** The dimension a unit belongs to, or null for dimensionless/unknown units. */
export function dimensionOf(unit: string): Dimension | null {
  return index.get(unit)?.dim ?? null
}

/** Unit names offered in the picker for a parameter's current unit. */
export function switchableUnits(unit: string | null | undefined): string[] {
  const dim = dimensionOf(unit ?? '')
  if (!dim || Object.keys(dim.units).length < 2) return []
  return Object.keys(dim.units)
}

/** Convert a number between two units of the same dimension. */
export function convert(value: number, from: string, to: string): number {
  const a = index.get(from)
  const b = index.get(to)
  if (!a || !b || from === to) return value
  const base = value * a.def.factor + (a.def.offset ?? 0)
  const out = (base - (b.def.offset ?? 0)) / b.def.factor
  // Trim float noise without losing meaningful digits.
  return Number(out.toPrecision(10))
}