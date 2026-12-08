export type ParamType = 'bool' | 'number' | 'string' | 'select'

export interface Param {
  key: string
  label: string
  type: ParamType
  value: boolean | number | string
  default: boolean | number | string
  /** Optional hard ceiling (in the parameter's stored unit), e.g. cylinders 24.
   *  Overrides the slider heuristic so dragging can never run away. */
  max?: number | null
  unit?: string | null
  /** Unit the value/default are stored in for .mr generation (set on load). */
  baseUnit?: string | null
  description?: string
  /** Optional translations (schema-provided; JA is the fallback). */
  label_en?: string
  label_zh?: string
  description_en?: string
  description_zh?: string
  category?: string
  options?: string[] | null
  /** Engine families this parameter belongs to; omitted (or null) = both.
   *  The GUI hides parameters whose list excludes the active engine type. */
  engines?: Array<'reciprocating' | 'rotary'> | null
}

export interface EngineDoc {
  name?: string
  parameters: Param[]
}
