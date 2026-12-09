/**
 * .mr engine script generator.
 *
 * Ported from `old_engine_sim/engine_builder.py`
 * (make_rotary_script / make_script / apply_vtec / apply_settings).
 * Templates and replacement order follow the Python reference generator;
 * extra knobs (dyno_*, fuel_name, rotor_*, vtec_lobe_separation) are only
 * emitted when the document provides them. Values are always written in the
 * parameter's reference unit (baseUnit), even after GUI unit switching.
 */

import type { EngineDoc, Param } from '../types'
import { convert } from '../units/catalog'

/**
 * Generator error carrying a stable i18n code (see src/i18n/ja.ts `err.*`
 * keys) plus optional interpolation params. The GUI translates the code;
 * `message` stays the code so logs/tests can assert on it directly.
 */
export class MrError extends Error {
  readonly code: string
  readonly params?: Record<string, string | number>
  constructor(code: string, params?: Record<string, string | number>) {
    super(code)
    this.name = 'MrError'
    this.code = code
    this.params = params
  }
}

/** Python `f"{n:g}"` — 6 significant digits, no trailing zeros. */
function fmtG(n: number): string {
  if (typeof n !== 'number' || Number.isNaN(n)) {
    throw new MrError('err.invalidNumber')
  }
  if (n === 0) return '0'
  return String(Number(n.toPrecision(6)))
}

/** Python modulo: result always has the sign of the divisor. */
function pyMod(x: number, m: number): number {
  return ((x % m) + m) % m
}

function range(start: number, end: number, step = 1): number[] {
  const out: number[] = []
  for (let i = start; i < end; i += step) out.push(i)
  return out
}

function indexOfFrom(haystack: string, needle: string, from: number): number {
  const i = haystack.indexOf(needle, from)
  if (i === -1) throw new MrError('err.internalStructure')
  return i
}

export function defaultFiringOrder(cylinders: number, layout: string): number[] {
  if (layout === '水平対向（ボクサー）') layout = '水平対向'
  const common: Record<string, number[]> = {
    '1|*': [0],
    '2|*': [0, 1],
    '3|*': [0, 2, 1],
    '4|*': [0, 2, 3, 1],
    '5|*': [0, 1, 3, 4, 2],
    '4|水平対向': [0, 2, 1, 3],
    '6|水平対向': [0, 5, 2, 1, 4, 3],
    '8|水平対向': [0, 3, 4, 6, 1, 2, 5, 7],
    '6|直列': [0, 4, 2, 5, 1, 3],
    '6|V型': [0, 3, 1, 4, 2, 5],
    '8|V型': [0, 7, 3, 2, 5, 4, 6, 1]
  }
  const preferred = common[`${cylinders}|${layout}`] ?? common[`${cylinders}|*`]
  if (preferred) return preferred.slice()
  if (layout === '水平対向') {
    // Generic boxer order for even counts above the tuned ones (10, 12, …):
    // bank0 block followed by bank1 block. Each opposing pair then sits N/2
    // firing slots apart — exactly 360° of crank — so the pairs stay in phase
    // (simultaneous TDC) like the tuned orders and the real EJ25/992.2 do.
    // Bank alternation is lost, which is the acceptable compromise.
    return range(0, cylinders, 2).concat(range(1, cylinders, 2))
  }
  if (cylinders % 2) {
    return range(0, cylinders, 2).concat(range(1, cylinders, 2))
  }
  const evens = range(0, cylinders, 2)
  const oddsBack: number[] = []
  for (let i = cylinders - 1; i > 0; i -= 2) oddsBack.push(i)
  return evens.concat(oddsBack)
}

export function makeRotaryScript(
  name: string,
  rotors: number,
  redline: number,
  settings: Record<string, string> = {}
): string {
  if (!(rotors >= 1 && rotors <= 12)) {
    throw new MrError('err.rotorCount')
  }
  let s = `import "engine_sim.mr"
units units()
constants constants()
impulse_response_library ir_lib()
label cycle(3 * 360 * units.deg)
private node wires {
`
  for (let i = 0; i < rotors; i++) s += `    output wire${i}: ignition_wire();\n`
  s += `}\n\npublic node builder_engine {\n    alias output __out: engine;\n`
  s += `    wankel_engine engine(
        name: "${name.replace(/"/g, '')}", starter_torque: 60 * units.lb_ft,
        starter_speed: 800 * units.rpm, redline: ${redline} * units.rpm,
        fuel: fuel(max_burning_efficiency: 0.85, max_dilution_effect: 2.0),
        throttle_gamma: 2.0, hf_gain: 0.01, noise: 1.0, jitter: 0.1,
        simulation_frequency: 12000, rotor_calculation_quality: 512,
        rotor_housing_resolution: 512
    )
    wires wires()
    label stroke(3 * units.cm)
    label radius(10 * units.cm)
    label depth(7 * units.cm)
    label rotor_mass(5000 * units.g)
    label rotor_I(disk_moment_of_inertia(mass: rotor_mass, radius: radius))
    crankshaft c0(throw: 0.5 * stroke, flywheel_mass: 5 * units.lb,
        mass: 5 * units.lb, friction_torque: 2 * units.lb_ft,
        moment_of_inertia: 0.12, position_x: 0, position_y: 0, tdc: 0 * units.deg)
`
  // Rotor event order: 1–4 follow the bundled 4_rotor.mr reference exactly;
  // 5+ fires in index order with evenly spaced eccentric phases.
  const rotorOrderMap: Record<number, number[]> = { 1: [0], 2: [0, 1], 3: [0, 2, 1], 4: [0, 2, 1, 3] }
  const rotorOrder = rotorOrderMap[rotors] ?? Array.from({ length: rotors }, (_, i) => i)
  const rotorPhase: Record<number, number> = {}
  rotorOrder.forEach((rotor, phase) => {
    rotorPhase[rotor] = phase
  })
  const journalPhases = Array.from({ length: rotors }, (_, i) => (rotorPhase[i] * 360.0) / rotors)
  for (let i = 0; i < rotors; i++) {
    s += `    rod_journal rj${i}(angle: ${fmtG(journalPhases[i])} * units.deg)\n`
  }
  s += `    c0\n` + Array.from({ length: rotors }, (_, i) => `        .add_rod_journal(rj${i})\n`).join('')
  // Idle stability fix: each rotor fires 3× per cycle, so higher rotor counts
  // push more air/exhaust through the fixed flow capacities and stall at idle.
  // Scaling all five named flows by max(1, (N-1)/4) keeps idle stable for
  // N=1..12 (validated empirically). N<=5 keeps scale 1.0, so the output is
  // byte-identical to the pre-fix generator.
  const flowScale = Math.max(1, (rotors - 1) / 4)
  const flowMain = fmtG(500 * flowScale)
  const flowIdle = fmtG(0.1 * flowScale)
  const flowOutlet = fmtG(600 * flowScale)
  const flowPrimary = fmtG(400 * flowScale)
  s += `    engine.add_crankshaft(c0)
    intake intake(plenum_volume: 3 * units.L, plenum_cross_section_area: 30 * units.cm2,
        intake_flow_rate: k_carb(${flowMain}), runner_flow_rate: k_carb(${flowMain}), runner_length: 10 * units.inch,
        idle_flow_rate: k_carb(${flowIdle}), idle_throttle_plate_position: 0.99, velocity_decay: 0.5)
    exhaust_system_parameters es_params(outlet_flow_rate: k_carb(${flowOutlet}), primary_tube_length: 10 * units.inch,
        primary_flow_rate: k_carb(${flowPrimary}), velocity_decay: 0.8)
    exhaust_system exhaust0(es_params, audio_volume: 1.0, length: 60 * units.inch,
        impulse_response: ir_lib.minimal_muffling_01)
`
  // Crown-gear meshing angles: derived from the journal phase via the
  // 4_rotor.mr reference relationship crown = 60 + journal/3 (mod 120°).
  // The rotor orientation cycle is 120° (3:1 eccentric:rotor ratio), so the
  // crown angle wraps modulo 120° and is normalized to (-60°, 60°].
  // Reproduces the reference [60, 0, -30, 30] for N=4 exactly.
  const rotorAngles = Array.from({ length: rotors }, (_, i) => {
    const raw = pyMod(60 + journalPhases[i] / 3, 120)
    return raw > 60 ? raw - 120 : raw
  })
  for (let i = 0; i < rotors; i++) {
    s += `    wankel_rotor rotor${i}(mass: rotor_mass, moment_of_inertia: rotor_I, radius: radius,
        crown_gear_radius: 1.5 * stroke, angle: ${rotorAngles[i]} * units.deg,
        depth: depth, depression_volume: 38 * units.cc)
    engine.add_rotor(intake, exhaust0, rotor${i}, rj${i}, wires.wire${i},
        sound_attenuation: 1.0, primary_length: 3 * units.inch,
        intake_port: default_wankel_peripheral_port(130 * units.deg, 150 * units.deg, k_carb(300)),
        exhaust_port: default_wankel_peripheral_port(220 * units.deg, 240 * units.deg, k_carb(300)),
        intake_runner_cross_section_area: 4 * units.cm2, exhaust_cross_section_area: 4 * units.cm2,
        spark_plug_angle: 0)\n`
  }
  s += `    function timing_curve(1000 * units.rpm)
    timing_curve
        .add_sample(0 * units.rpm, 15 * units.deg)
        .add_sample(3000 * units.rpm, 30 * units.deg)
        .add_sample(7000 * units.rpm, 35 * units.deg)
    engine.add_ignition_module(ignition_module(timing_curve: timing_curve,
        rev_limit: ${redline + 500} * units.rpm, limiter_duration: 0.05)
`
  for (let i = 0; i < rotors; i++) {
    const base = (rotorPhase[i] * 4.0) / rotors
    for (const phase of [base, base + 4, base + 8]) {
      s += `        .connect_wire(wires.wire${i}, (${fmtG(phase)} / 12.0) * cycle)\n`
    }
  }
  s += `    )
}
public node main {
    run(engine: builder_engine(), vehicle: vehicle(mass: 1200 * units.kg,
        drag_coefficient: 0.35, cross_sectional_area: (70 * units.inch) * (50 * units.inch),
        diff_ratio: 3.9, tire_radius: 10 * units.inch, rolling_resistance: 200 * units.N),
        transmission: transmission(max_clutch_torque: 500 * units.lb_ft)
            .add_gear(3.2).add_gear(2.1).add_gear(1.4).add_gear(1.0).add_gear(0.8))
}
main()
`
  // Rotary meshing quality knobs, only emitted when the document provides them.
  for (const key of ['rotor_calculation_quality', 'rotor_housing_resolution'] as const) {
    if (!(key in settings)) continue
    const text = String(settings[key] ?? '').trim()
    const n = Number(text)
    if (!text || Number.isNaN(n)) throw new MrError('err.invalidValue', { key })
    s = s.replace(new RegExp(`${key}: \\d+`), `${key}: ${Math.round(n)}`)
  }
  // Fuel name override, only emitted when the document provides a non-empty one.
  const fuelName = String(settings['fuel_name'] ?? '').trim()
  if (fuelName) {
    s = s.replace('fuel: fuel(', `fuel: fuel(name: ${JSON.stringify(fuelName)}, `)
  }
  return s
}

export interface MrScriptInput {
  name: string
  cylinders: number
  /** Rotary rotor count; falls back to `cylinders` for documents saved before
   *  the rotors parameter existed. Only consumed by the rotary layout. */
  rotors?: number
  layout: string
  bankAngle: number
  bore: number
  stroke: number
  redline: number
  firingOrder: string
  settings?: Record<string, string>
  firingAngles?: string
}

export function makeScript(input: MrScriptInput): string {
  const settings = input.settings || {}
  let layout = input.layout
  if (layout === '水平対向（ボクサー）') layout = '水平対向'
  if (layout === 'ロータリー') {
    return makeRotaryScript(input.name, input.rotors ?? input.cylinders, input.redline, settings)
  }
  const cylinders = input.cylinders
  const order = input.firingOrder
    .split(',')
    .map((x) => x.trim())
    .filter((x) => x)
    .map((x) => Number(x))
  if (cylinders < 1 || cylinders > 64) {
    throw new MrError('err.cylinderCount')
  }
  if (layout === '水平対向' && cylinders % 2) {
    // Odd counts cannot split into opposing pairs (e.g. 5 → 3+2 leaves one
    // cylinder unpaired), so the boxer geometry would be meaningless.
    throw new MrError('err.boxerEven')
  }
  if (
    JSON.stringify(order.slice().sort((a, b) => a - b)) !==
    JSON.stringify(range(0, cylinders))
  ) {
    throw new MrError('err.firingOrder', { max: cylinders - 1 })
  }

  let banks: number
  let bankCyls: number[][]
  let angles: number[]
  if (layout === '直列') {
    banks = 1
    bankCyls = [range(0, cylinders)]
    angles = [0]
  } else if (layout === 'V型' || layout === '水平対向') {
    banks = 2
    if (layout === '水平対向') {
      bankCyls =
        cylinders === 4
          ? [[0, 3], [1, 2]]
          : [range(0, cylinders, 2), range(1, cylinders, 2)]
      angles = [90, -90]
    } else {
      bankCyls = [range(0, cylinders, 2), range(1, cylinders, 2)]
      const halfAngle = input.bankAngle / 2
      angles = [-halfAngle, halfAngle]
    }
  } else if (layout === '星型') {
    banks = cylinders
    bankCyls = range(0, cylinders).map((c) => [c])
    angles = range(0, banks).map((bi) => (360 * bi) / banks)
  } else {
    banks = layout === 'W型' ? 3 : Math.trunc(Number(settings['bank_count'] ?? 2))
    if (!(banks >= 2 && banks <= Math.min(8, cylinders))) {
      throw new MrError('err.bankCount')
    }
    bankCyls = range(0, banks).map((bi) => range(bi, cylinders, banks))
    const spread = input.bankAngle / 2
    angles = range(0, banks).map((bi) => -spread + (2 * spread * bi) / (banks - 1))
  }
  if (bankCyls.some((b) => b.length === 0)) {
    throw new MrError('err.bankCylinders')
  }

  const bankOf: Record<number, number> = {}
  bankCyls.forEach((group, i) => group.forEach((c) => (bankOf[c] = i)))
  const bankTdc = 90 + angles[0]
  const gap = 720 / cylinders
  let firingAngles = (input.firingAngles || '')
    .split(',')
    .map((x) => x.trim())
    .filter((x) => x)
    .map((x) => Number(x))
  if (
    firingAngles.length &&
    (firingAngles.length !== cylinders || firingAngles.some((a) => a < 0 || a >= 720))
  ) {
    throw new MrError('err.firingAngles', { count: cylinders })
  }
  if (!firingAngles.length) {
    firingAngles = range(0, cylinders).map((pos) => pos * gap)
  }
  const fireAngleByCylinder: Record<number, number> = {}
  order.forEach((c, pos) => (fireAngleByCylinder[c] = firingAngles[pos]))
  const journals: number[] = new Array(cylinders).fill(0.0)
  order.forEach((c, pos) => {
    journals[c] = pyMod(firingAngles[pos] + angles[bankOf[c]] - angles[0], 360)
  })

  let s = `import "engine_sim.mr"

units units()
constants constants()
impulse_response_library ir_lib()

private node wires {
`
  for (let c = 0; c < cylinders; c++) s += `    output wire${c}: ignition_wire();\n`
  s += `}\n\n`
  s += `private node builder_head {
    input intake_camshaft;
    input exhaust_camshaft;
    input chamber_volume: 50 * units.cc;
    input intake_runner_volume: 100 * units.cc;
    input intake_runner_cross_section_area: 1.5 * units.inch * 1.5 * units.inch;
    input exhaust_runner_volume: 50 * units.cc;
    input exhaust_runner_cross_section_area: 1.25 * units.inch * 1.25 * units.inch;
    input flow_attenuation: 1.0;
    input lift_scale: 1.0;
    input flip_display: false;
    alias output __out: head;
    function intake_flow(50 * units.thou)
    intake_flow
`
  const intakeFlowDefaults = [0, 58, 103, 156, 214, 249, 268, 280, 280, 281]
  for (let i = 0; i < 10; i++) {
    s += `        .add_flow_sample(${i * 50} * lift_scale, ${intakeFlowDefaults[i]} * flow_attenuation)\n`
  }
  s += `\n    function exhaust_flow(50 * units.thou)\n    exhaust_flow\n`
  const exhaustFlowDefaults = [0, 37, 72, 113, 160, 196, 222, 235, 245, 246]
  for (let i = 0; i < 10; i++) {
    s += `        .add_flow_sample(${i * 50} * lift_scale, ${exhaustFlowDefaults[i]} * flow_attenuation)\n`
  }
  s += `
    generic_cylinder_head head(
        chamber_volume: chamber_volume,
        intake_runner_volume: intake_runner_volume,
        intake_runner_cross_section_area: intake_runner_cross_section_area,
        exhaust_runner_volume: exhaust_runner_volume,
        exhaust_runner_cross_section_area: exhaust_runner_cross_section_area,
        intake_port_flow: intake_flow,
        exhaust_port_flow: exhaust_flow,
        valvetrain: standard_valvetrain(
            intake_camshaft: intake_camshaft,
            exhaust_camshaft: exhaust_camshaft
        ),
        flip_display: flip_display
    )
}

private node builder_camshaft {
    input lobe_profile;
    input intake_lobe_profile: lobe_profile;
    input exhaust_lobe_profile: lobe_profile;
    input lobe_separation: 114 * units.deg;
    input intake_lobe_center: lobe_separation;
    input exhaust_lobe_center: lobe_separation;
    input advance: 0 * units.deg;
    input base_radius: 0.5 * units.inch;
`
  for (let bi = 0; bi < banks; bi++) {
    s += `    output intake_cam_${bi}: _intake_cam_${bi};\n    output exhaust_cam_${bi}: _exhaust_cam_${bi};\n`
  }
  s += `    camshaft_parameters params(advance: advance, base_radius: base_radius)
`
  for (let bi = 0; bi < banks; bi++) {
    s += `    camshaft _intake_cam_${bi}(params, lobe_profile: intake_lobe_profile)\n    camshaft _exhaust_cam_${bi}(params, lobe_profile: exhaust_lobe_profile)\n`
  }
  s += `    label rot360(360 * units.deg)\n`
  for (let bi = 0; bi < bankCyls.length; bi++) {
    const group = bankCyls[bi]
    s += `    _exhaust_cam_${bi}\n`
    for (const c of group) {
      const position = firingAngles[order.indexOf(c)]
      s += `        .add_lobe(rot360 - exhaust_lobe_center + ${fmtG(position)} * units.deg)\n`
    }
    s += `    _intake_cam_${bi}\n`
    for (const c of group) {
      const position = firingAngles[order.indexOf(c)]
      s += `        .add_lobe(rot360 + intake_lobe_center + ${fmtG(position)} * units.deg)\n`
    }
  }
  s += `}\n\n`
  s += `public node builder_engine {
    alias output __out: engine;
    engine engine(
        name: "${input.name.replace(/"/g, '')}",
        starter_torque: 100 * units.lb_ft,
        starter_speed: 500 * units.rpm,
        redline: ${input.redline} * units.rpm,
        throttle_gamma: 2.0,
        fuel: fuel(
            molecular_mass: 100 * units.g,
            energy_density: 48.1 * units.kJ / units.g,
            density: 0.755 * units.kg / units.L,
            molecular_afr: 12.5,
            max_burning_efficiency: 0.8,
            burning_efficiency_randomness: 0.5,
            low_efficiency_attenuation: 0.6,
            max_turbulence_effect: 2,
            max_dilution_effect: 10
        ),
        hf_gain: 0.01,
        noise: 1.0,
        jitter: 0.1,
        simulation_frequency: 10000
    )
    wires wires()
    label stroke(${fmtG(input.stroke)} * units.mm)
    label bore(${fmtG(input.bore)} * units.mm)
    label rod_length(${fmtG(input.stroke * 1.75)} * units.mm)
    label crank_mass(10 * units.kg)
    label flywheel_mass(10 * units.kg)
    label flywheel_radius(100 * units.mm)
    label crank_moment(disk_moment_of_inertia(mass: crank_mass, radius: stroke))
    label flywheel_moment(disk_moment_of_inertia(mass: flywheel_mass, radius: flywheel_radius))
    label other_moment(disk_moment_of_inertia(mass: 1 * units.kg, radius: 1.0 * units.cm))
    crankshaft c0(
        throw: stroke / 2,
        flywheel_mass: flywheel_mass,
        mass: crank_mass,
        friction_torque: 1.0 * units.lb_ft,
        moment_of_inertia: crank_moment + flywheel_moment + other_moment,
        position_x: 0.0,
        position_y: 0.0,
        tdc: ${fmtG(bankTdc)} * units.deg
    )
`
  for (let c = 0; c < journals.length; c++) {
    s += `    rod_journal rj${c}(angle: ${fmtG(journals[c])} * units.deg)\n`
  }
  s += `    c0\n` + Array.from({ length: cylinders }, (_, c) => `        .add_rod_journal(rj${c})\n`).join('')
  s += `    piston_parameters piston_params(mass: 500 * units.g, compression_height: 25 * units.mm, wrist_pin_position: 0, displacement: 0)
    connecting_rod_parameters cr_params(mass: 500 * units.g, moment_of_inertia: rod_moment_of_inertia(mass: 500 * units.g, length: rod_length), center_of_mass: 0, length: rod_length)
    intake intake(
        plenum_volume: 2 * units.L,
        plenum_cross_section_area: 20 * units.cm2,
        intake_flow_rate: k_carb(3000),
        runner_flow_rate: k_carb(400),
        runner_length: 16 * units.inch,
        idle_flow_rate: k_carb(0),
        idle_throttle_plate_position: 0.999,
        velocity_decay: 0.5
    )
    exhaust_system_parameters es_params(outlet_flow_rate: k_carb(2000), primary_tube_length: 20 * units.inch, primary_flow_rate: k_carb(200), velocity_decay: 0.5)
`
  for (let bi = 0; bi < banks; bi++) {
    s += `    exhaust_system exhaust${bi}(es_params, audio_volume: 0.004, length: 20 * units.inch, impulse_response: ir_lib.minimal_muffling_01)\n`
  }
  s += `    cylinder_bank_parameters bank_params(bore: bore, deck_height: stroke / 2 + rod_length + 25 * units.mm)\n`
  s += `    label spacing(0)\n`
  for (let bi = 0; bi < banks; bi++) {
    s += `    cylinder_bank b${bi}(bank_params, angle: ${fmtG(angles[bi])} * units.deg)\n`
  }
  for (let bi = 0; bi < bankCyls.length; bi++) {
    const group = bankCyls[bi]
    s += `    b${bi}\n`
    const defaultFlip = layout === '水平対向' && bi === 0 ? 'true' : 'false'
    // "自動" (or empty) keeps the layout-dependent default: horizontally
    // opposed bank 0 renders flipped, every other bank does not.
    const rawFlip = String(settings[`bank${bi}_flip`] ?? '').trim().toLowerCase()
    const flipDisplay = rawFlip === '自動' || rawFlip === '' ? defaultFlip : rawFlip
    if (flipDisplay !== 'true' && flipDisplay !== 'false') {
      throw new MrError('err.flipDisplay')
    }
    const flowAttenuation = fmtG(Number(settings['flow_attenuation'] ?? '1'))
    for (let localI = 0; localI < group.length; localI++) {
      const c = group[localI]
      const rawLengths = String(settings['primary_lengths'] ?? '').trim()
      let primary: string
      if (rawLengths) {
        const lengths = rawLengths
          .split(',')
          .map((x) => x.trim())
          .filter((x) => x)
          .map((x) => Number(x))
        if (lengths.length !== cylinders || lengths.some((x) => x <= 0)) {
          throw new MrError('err.primaryLengths', { count: cylinders })
        }
        primary = `${fmtG(lengths[c])} * units.mm`
      } else {
        primary = `${localI} * spacing * 0.5 * units.cm`
      }
      s += `        .add_cylinder(
            piston: piston(piston_params, blowby: k_28inH2O(0)),
            connecting_rod: connecting_rod(cr_params),
            rod_journal: rj${c},
            intake: intake,
            exhaust_system: exhaust${bi},
            ignition_wire: wires.wire${c},
            sound_attenuation: 0.8,
            primary_length: ${primary}
        )
`
    }
    s += `        .set_cylinder_head(
            builder_head(
                intake_camshaft: camshaft.intake_cam_${bi},
                exhaust_camshaft: camshaft.exhaust_cam_${bi},
                flip_display: ${flipDisplay},
                flow_attenuation: ${flowAttenuation}
            )
        )
`
  }
  s += `    engine\n` + Array.from({ length: banks }, (_, bi) => `        .add_cylinder_bank(b${bi})\n`).join('')
  s += `    engine.add_crankshaft(c0)\n`
  s += `    harmonic_cam_lobe intake_lobe(duration_at_50_thou: 234 * units.deg, gamma: 1.1, lift: 551 * units.thou, steps: 512)
    harmonic_cam_lobe exhaust_lobe(duration_at_50_thou: 235 * units.deg, gamma: 1.1, lift: 551 * units.thou, steps: 512)
    builder_camshaft camshaft(lobe_profile: "N/A", intake_lobe_profile: intake_lobe, exhaust_lobe_profile: exhaust_lobe)
    function timing_curve(1000 * units.rpm)
    timing_curve
        .add_sample(0 * units.rpm, 18 * units.deg)
        .add_sample(1000 * units.rpm, 35 * units.deg)
        .add_sample(4000 * units.rpm, 35 * units.deg)
        .add_sample(8000 * units.rpm, 35 * units.deg)
    ignition_module ignition_module(timing_curve: timing_curve, rev_limit: ${input.redline + 500} * units.rpm, limiter_duration: 0.1)
    ignition_module
`
  order.forEach((c) => {
    s += `        .connect_wire(wires.wire${c}, ${fmtG(fireAngleByCylinder[c])} * units.deg)\n`
  })
  s += `    engine.add_ignition_module(ignition_module)
}

public node main {
    run(
        engine: builder_engine(),
        vehicle: vehicle(
            mass: 1500 * units.kg,
            drag_coefficient: 0.3,
            cross_sectional_area: (70 * units.inch) * (50 * units.inch),
            diff_ratio: 3.9,
            tire_radius: 10 * units.inch,
            rolling_resistance: 200 * units.N
        ),
        transmission: transmission(max_clutch_torque: 500 * units.lb_ft)
            .add_gear(3.2).add_gear(2.1).add_gear(1.4).add_gear(1.0).add_gear(0.8)
    )
}
main()
`

  if (Object.keys(settings).length > 0) {
    s = applySettings(s, settings)
    if (String(settings['vtec_enabled'] ?? 'false').toLowerCase() === 'true' ||
        String(settings['vtec_enabled'] ?? 'false').toLowerCase() === '1' ||
        String(settings['vtec_enabled'] ?? 'false').toLowerCase() === 'yes' ||
        String(settings['vtec_enabled'] ?? 'false').toLowerCase() === 'on') {
      s = applyVtec(s, settings, bankCyls, order, firingAngles)
    }
  }
  return s
}

function applyVtec(
  script: string,
  values: Record<string, string>,
  bankCyls: number[][],
  order: number[],
  firingAngles: number[]
): string {
  const val = (key: string, defaultV: number): number => {
    if (key in values && values[key] !== undefined && values[key] !== null) {
      const t = String(values[key]).trim()
      if (!t) throw new MrError('err.invalidValue', { key })
      const n = Number(t)
      if (Number.isNaN(n)) throw new MrError('err.invalidValue', { key })
      return n
    }
    return defaultV
  }
  // vtec_lobe_separation acts as the default for both VTEC lobe centers when
  // explicit centers are not provided (05_honda_vtec.mr style).
  const vtecSeparation = 'vtec_lobe_separation' in values ? val('vtec_lobe_separation', 110) : null
  let out = script.replace(
    'private node builder_head {\n',
    'private node builder_head {\n    input vtec_intake_camshaft;\n    input vtec_exhaust_camshaft;\n'
  )
  const standard = `        valvetrain: standard_valvetrain(
            intake_camshaft: intake_camshaft,
            exhaust_camshaft: exhaust_camshaft
        ),`
  // Optional switch conditions are only emitted when the document provides
  // them, so older files keep generating byte-identical scripts.
  const extraConditions: string[] = []
  if ('vtec_min_speed' in values) {
    extraConditions.push(`            min_speed: ${fmtG(val('vtec_min_speed', 10))} * units.mph,`)
  }
  if ('vtec_manifold_vacuum' in values) {
    extraConditions.push(`            manifold_vacuum: 1.0 * units.atm - ${fmtG(val('vtec_manifold_vacuum', 5))} * units.inHg,`)
  }
  const vtec = `        valvetrain: vtec_valvetrain(
            vtec_intake_camshaft: vtec_intake_camshaft,
            vtec_exhaust_camshaft: vtec_exhaust_camshaft,
            intake_camshaft: intake_camshaft,
            exhaust_camshaft: exhaust_camshaft,
            min_rpm: ${fmtG(val('vtec_min_rpm', 5800))} * units.rpm,${extraConditions.length ? '\n' + extraConditions.join('\n') : ''}
            min_throttle_position: ${fmtG(val('vtec_min_throttle', 0.3))}
        ),`
  out = out.replace(standard, vtec)
  out = out.replace(
    'private node builder_camshaft {\n',
    'private node builder_camshaft {\n    input vtec_intake_lobe_profile;\n    input vtec_exhaust_lobe_profile;\n'
  )
  for (let bi = 0; bi < bankCyls.length; bi++) {
    const outLine = `    output exhaust_cam_${bi}: _exhaust_cam_${bi};\n`
    out = out.replace(
      outLine,
      `${outLine}    output vtec_intake_cam_${bi}: _vtec_intake_cam_${bi};\n    output vtec_exhaust_cam_${bi}: _vtec_exhaust_cam_${bi};\n`
    )
    const camLine = `    camshaft _exhaust_cam_${bi}(params, lobe_profile: exhaust_lobe_profile)\n`
    out = out.replace(
      camLine,
      `${camLine}    camshaft _vtec_intake_cam_${bi}(params, lobe_profile: vtec_intake_lobe_profile)\n    camshaft _vtec_exhaust_cam_${bi}(params, lobe_profile: vtec_exhaust_lobe_profile)\n`
    )
    const headLine = `                exhaust_camshaft: camshaft.exhaust_cam_${bi},\n`
    out = out.replace(
      headLine,
      `${headLine}                vtec_intake_camshaft: camshaft.vtec_intake_cam_${bi},\n                vtec_exhaust_camshaft: camshaft.vtec_exhaust_cam_${bi},\n`
    )
    const marker = `    _intake_cam_${bi}\n`
    const markerIdx = out.indexOf(marker)
    if (markerIdx === -1) throw new MrError('err.internalStructure')
    const start = markerIdx + marker.length
    const boundary =
      bi + 1 < bankCyls.length
        ? `    _exhaust_cam_${bi + 1}\n`
        : '}\n\npublic node builder_engine'
    const end = indexOfFrom(out, boundary, start)
    let extra = `    _vtec_exhaust_cam_${bi}\n`
    for (const c of bankCyls[bi]) {
      const pos = firingAngles[order.indexOf(c)]
      extra += `        .add_lobe(rot360 - ${fmtG(val('vtec_exhaust_lobe_center', vtecSeparation ?? val('exhaust_lobe_center', 112)))} * units.deg + ${fmtG(pos)} * units.deg)\n`
    }
    extra += `    _vtec_intake_cam_${bi}\n`
    for (const c of bankCyls[bi]) {
      const pos = firingAngles[order.indexOf(c)]
      extra += `        .add_lobe(rot360 + ${fmtG(val('vtec_intake_lobe_center', vtecSeparation ?? val('intake_lobe_center', 90)))} * units.deg + ${fmtG(pos)} * units.deg)\n`
    }
    out = out.slice(0, end) + extra + out.slice(end)
  }
  const profileDefs = `    harmonic_cam_lobe vtec_intake_lobe(duration_at_50_thou: ${fmtG(val('vtec_intake_duration', 240))} * units.deg, gamma: 0.5, lift: ${fmtG(val('vtec_intake_lift', 11.5))} * units.mm, steps: 512)\n    harmonic_cam_lobe vtec_exhaust_lobe(duration_at_50_thou: ${fmtG(val('vtec_exhaust_duration', 232))} * units.deg, gamma: 0.5, lift: ${fmtG(val('vtec_exhaust_lift', 10.5))} * units.mm, steps: 512)\n`
  out = out.replace('    harmonic_cam_lobe intake_lobe(', profileDefs + '    harmonic_cam_lobe intake_lobe(')
  out = out.replace(
    'builder_camshaft camshaft(lobe_profile: "N/A", intake_lobe_profile: intake_lobe, exhaust_lobe_profile: exhaust_lobe)',
    'builder_camshaft camshaft(lobe_profile: "N/A", intake_lobe_profile: intake_lobe, exhaust_lobe_profile: exhaust_lobe, vtec_intake_lobe_profile: vtec_intake_lobe, vtec_exhaust_lobe_profile: vtec_exhaust_lobe)'
  )
  return out
}

function applySettings(script: string, values: Record<string, string>): string {
  const val = (key: string): string => String(values[key] ?? '').trim()

  const number = (key: string, defaultV: number | string): string => {
    const text = key in values ? String(values[key] ?? '').trim() : String(defaultV)
    if (!text) throw new MrError('err.invalidValue', { key })
    const n = Number(text)
    if (Number.isNaN(n)) throw new MrError('err.invalidValue', { key })
    if (
      key === 'simulation_frequency' ||
      key === 'intake_lobe_steps' ||
      key === 'exhaust_lobe_steps' ||
      key === 'max_sle_solver_steps' ||
      key === 'fluid_simulation_steps'
    ) {
      return String(Math.round(n))
    }
    return fmtG(n)
  }

  const pair = (key: string, defaultV: string): string[] => {
    const text = key in values ? String(values[key] ?? '').trim() : defaultV
    if (!text) throw new MrError('err.invalidValue', { key })
    const parts = text.split(',').map((x) => x.trim())
    if (parts.length !== 2) {
      throw new MrError('err.pairValue', { key })
    }
    return parts.map((part) => {
      const n = Number(part)
      if (Number.isNaN(n)) throw new MrError('err.pairValue', { key })
      return fmtG(n)
    })
  }

  // Eager evaluation in the same order as the Python dict literal.
  const v = {
    starterTorque: number('starter_torque', 70),
    starterSpeed: number('starter_speed', 500),
    throttleGamma: number('throttle_gamma', 2),
    hfGain: number('hf_gain', 0.01),
    noise: number('noise', 1),
    jitter: number('jitter', 0.1),
    simFreq: number('simulation_frequency', 10000),
    maxSleSolverSteps: number('max_sle_solver_steps', 128),
    fluidSimulationSteps: number('fluid_simulation_steps', 8),
    convolution: number('convolution', 1.0),
    heatTransferCoefficient: number('heat_transfer_coefficient', 100.0),
    blockTemperature: number('block_temperature', 90),
    frictionTorque: number('friction_torque', 1),
    soundAttenuation: number('sound_attenuation', 0.8),
    stroke: number('stroke', values['stroke'] ?? 86),
    bore: number('bore', values['bore'] ?? 86),
    rodLength: number('rod_length', 150.5),
    crankMass: number('crank_mass', 10),
    flywheelMass: number('flywheel_mass', 10),
    flywheelRadius: number('flywheel_radius', 100),
    pistonMass: number('piston_mass', 500),
    compressionHeight: number('compression_height', 25.4),
    wristPinPosition: number('wrist_pin_position', 0),
    pistonDisplacement: number('piston_displacement', 0),
    rodMass: number('rod_mass', 500),
    rodCenterOfMass: number('rod_center_of_mass', 0),
    pistonBlowby: number('piston_blowby', 0),
    molecularMass: number('molecular_mass', 100),
    energyDensity: number('energy_density', 48.1),
    density: number('density', 0.755),
    molecularAfr: number('molecular_afr', 12.5),
    maxBurningEfficiency: number('max_burning_efficiency', 0.8),
    burningEfficiencyRandomness: number('burning_efficiency_randomness', 0.5),
    lowEfficiencyAttenuation: number('low_efficiency_attenuation', 0.6),
    maxTurbulenceEffect: number('max_turbulence_effect', 2),
    maxDilutionEffect: number('max_dilution_effect', 10),
    plenumVolume: number('plenum_volume', 2),
    plenumCrossSectionArea: number('plenum_cross_section_area', 20),
    intakeFlowRate: number('intake_flow_rate', 3000),
    runnerFlowRate: number('runner_flow_rate', 400),
    runnerLength: number('runner_length', 16),
    idleFlowRate: number('idle_flow_rate', 0),
    idleThrottlePlatePosition: number('idle_throttle_plate_position', 0.999),
    intakeVelocityDecay: number('intake_velocity_decay', 0.5),
    outletFlowRate: number('outlet_flow_rate', 2000),
    primaryTubeLength: number('primary_tube_length', 20),
    primaryFlowRate: number('primary_flow_rate', 200),
    exhaustLength: number('exhaust_length', 20),
    exhaustAudioVolume: number('exhaust_audio_volume', 0.004),
    exhaustVelocityDecay: number('exhaust_velocity_decay', 0.5),
    chamberVolume: number('chamber_volume', 50),
    intakeRunnerVolume: number('intake_runner_volume', 100),
    intakeRunnerCrossSection: pair('intake_runner_cross_section', '1.5,1.5'),
    exhaustRunnerVolume: number('exhaust_runner_volume', 50),
    exhaustRunnerCrossSection: pair('exhaust_runner_cross_section', '1.25,1.25'),
    flowAttenuation: number('flow_attenuation', 1),
    liftScale: number('lift_scale', 1),
    lobeSeparation: number('lobe_separation', 114),
    intakeLobeCenter: number('intake_lobe_center', 90),
    exhaustLobeCenter: number('exhaust_lobe_center', 112),
    camshaftAdvance: number('camshaft_advance', 0),
    camshaftBaseRadius: number('camshaft_base_radius', 0.5),
    intakeLobeLift: number('intake_lobe_lift', 551),
    intakeLobeDuration: number('intake_lobe_duration', 234),
    intakeLobeGamma: number('intake_lobe_gamma', 1.1),
    intakeLobeSteps: number('intake_lobe_steps', 512),
    limiterDuration: number('limiter_duration', 0.1),
    vehicleMass: number('vehicle_mass', 1500),
    dragCoefficient: number('drag_coefficient', 0.3),
    diffRatio: number('diff_ratio', 3.9),
    tireRadius: number('tire_radius', 10),
    rollingResistance: number('rolling_resistance', 200),
    maxClutchTorque: number('max_clutch_torque', 500),
    exhaustLobeDuration: number('exhaust_lobe_duration', 235),
    exhaustLobeGamma: number('exhaust_lobe_gamma', 1.1),
    exhaustLobeLift: number('exhaust_lobe_lift', 551),
    exhaustLobeSteps: number('exhaust_lobe_steps', 512),
    // Dyno sweep knobs (engine-sim defaults: 1000 rpm min, redline max, 100 rpm step).
    dynoMinSpeed: number('dyno_min_speed', 1000),
    dynoMaxSpeed: number('dyno_max_speed', 8000),
    dynoHoldStep: number('dyno_hold_step', 100)
  }

  // [key, pattern, replacement] in the exact Python dict order.
  type Rep = [string, string, string | ((substring: string, ...args: any[]) => string)]
  const replacements: Rep[] = [
    ['starter_torque', 'starter_torque:\\s*[^,\\n]+', `starter_torque: ${v.starterTorque} * units.lb_ft`],
    ['starter_speed', 'starter_speed:\\s*[^,\\n]+', `starter_speed: ${v.starterSpeed} * units.rpm`],
    ['throttle_gamma', 'throttle_gamma:\\s*[^,\\n]+', `throttle_gamma: ${v.throttleGamma}`],
    ['hf_gain', 'hf_gain:\\s*[^,\\n]+', `hf_gain: ${v.hfGain}`],
    ['noise', 'noise:\\s*[^,\\n]+', `noise: ${v.noise}`],
    ['jitter', 'jitter:\\s*[^,\\n]+', `jitter: ${v.jitter}`],
    ['simulation_frequency', 'simulation_frequency:\\s*[^\\n]+', `simulation_frequency: ${v.simFreq}`],
    ['friction_torque', 'friction_torque: [^,\\n]+', `friction_torque: ${v.frictionTorque} * units.lb_ft`],
    ['sound_attenuation', 'sound_attenuation: [^,\\n]+', `sound_attenuation: ${v.soundAttenuation}`],
    ['stroke', 'label stroke\\([^\\n]+', `label stroke(${v.stroke} * units.mm)`],
    ['bore', 'label bore\\([^\\n]+', `label bore(${v.bore} * units.mm)`],
    ['rod_length', 'label rod_length\\([^\\n]+', `label rod_length(${v.rodLength} * units.mm)`],
    ['crank_mass', 'label crank_mass\\([^\\n]+', `label crank_mass(${v.crankMass} * units.kg)`],
    ['flywheel_mass', 'label flywheel_mass\\([^\\n]+', `label flywheel_mass(${v.flywheelMass} * units.kg)`],
    ['flywheel_radius', 'label flywheel_radius\\([^\\n]+', `label flywheel_radius(${v.flywheelRadius} * units.mm)`],
    ['piston_mass', 'piston_parameters piston_params\\(mass: [^,\\n]+', `piston_parameters piston_params(mass: ${v.pistonMass} * units.g`],
    ['compression_height', 'compression_height: [^,\\n]+', `compression_height: ${v.compressionHeight} * units.mm`],
    ['wrist_pin_position', 'wrist_pin_position: [^,\\n]+', `wrist_pin_position: ${v.wristPinPosition}`],
    ['piston_displacement', 'displacement: [^,\\n)]+', `displacement: ${v.pistonDisplacement}`],
    ['rod_mass', 'connecting_rod_parameters cr_params\\(mass: [^,\\n]+', `connecting_rod_parameters cr_params(mass: ${v.rodMass} * units.g`],
    ['rod_center_of_mass', 'center_of_mass: [^,\\n]+', `center_of_mass: ${v.rodCenterOfMass}`],
    ['piston_blowby', 'blowby: k_28inH2O\\([^)]*\\)', `blowby: k_28inH2O(${v.pistonBlowby})`],
    ['molecular_mass', 'molecular_mass: [^,\\n]+', `molecular_mass: ${v.molecularMass} * units.g`],
    ['energy_density', 'energy_density: [^,\\n]+', `energy_density: ${v.energyDensity} * units.kJ / units.g`],
    ['density', '(?<![A-Za-z_])density: [^,\\n]+', `density: ${v.density} * units.kg / units.L`],
    ['molecular_afr', 'molecular_afr: [^,\\n]+', `molecular_afr: ${v.molecularAfr}`],
    ['max_burning_efficiency', 'max_burning_efficiency: [^,\\n]+', `max_burning_efficiency: ${v.maxBurningEfficiency}`],
    ['burning_efficiency_randomness', 'burning_efficiency_randomness: [^,\\n]+', `burning_efficiency_randomness: ${v.burningEfficiencyRandomness}`],
    ['low_efficiency_attenuation', 'low_efficiency_attenuation: [^,\\n]+', `low_efficiency_attenuation: ${v.lowEfficiencyAttenuation}`],
    ['max_turbulence_effect', 'max_turbulence_effect: [^,\\n]+', `max_turbulence_effect: ${v.maxTurbulenceEffect}`],
    ['max_dilution_effect', 'max_dilution_effect: [^,\\n]+', `max_dilution_effect: ${v.maxDilutionEffect}`],
    ['plenum_volume', 'plenum_volume: [^,\\n]+', `plenum_volume: ${v.plenumVolume} * units.L`],
    ['plenum_cross_section_area', 'plenum_cross_section_area: [^,\\n]+', `plenum_cross_section_area: ${v.plenumCrossSectionArea} * units.cm2`],
    ['intake_flow_rate', 'intake_flow_rate: k_carb\\([^)]*\\)', `intake_flow_rate: k_carb(${v.intakeFlowRate})`],
    ['runner_flow_rate', 'runner_flow_rate: k_carb\\([^)]*\\)', `runner_flow_rate: k_carb(${v.runnerFlowRate})`],
    ['runner_length', 'runner_length: [^,\\n]+', `runner_length: ${v.runnerLength} * units.inch`],
    ['idle_flow_rate', 'idle_flow_rate: k_carb\\([^)]*\\)', `idle_flow_rate: k_carb(${v.idleFlowRate})`],
    ['idle_throttle_plate_position', 'idle_throttle_plate_position: [^,\\n]+', `idle_throttle_plate_position: ${v.idleThrottlePlatePosition}`],
    ['intake_velocity_decay', '(intake intake\\(.*?velocity_decay: )[^,)\\n]+', (m) => m.replace(/velocity_decay: [^,)\n]+$/, `velocity_decay: ${v.intakeVelocityDecay}`)],
    ['outlet_flow_rate', 'outlet_flow_rate: k_carb\\([^)]*\\)', `outlet_flow_rate: k_carb(${v.outletFlowRate})`],
    ['primary_tube_length', 'primary_tube_length: [^,\\n]+', `primary_tube_length: ${v.primaryTubeLength} * units.inch`],
    ['primary_flow_rate', 'primary_flow_rate: k_carb\\([^)]*\\)', `primary_flow_rate: k_carb(${v.primaryFlowRate})`],
    ['exhaust_length', 'exhaust_system exhaust\\d+\\(es_params, audio_volume: [^,\\n]+, length: [^,\\n]+', (m) => m.replace(/length: [^,)\n]+/g, `length: ${v.exhaustLength} * units.inch`)],
    ['exhaust_audio_volume', 'audio_volume: [^,\\n]+', `audio_volume: ${v.exhaustAudioVolume}`],
    ['exhaust_velocity_decay', '(exhaust_system_parameters es_params\\(.*?velocity_decay: )[^,)\\n]+', (m) => m.replace(/velocity_decay: [^,)\n]+$/, `velocity_decay: ${v.exhaustVelocityDecay}`)],
    ['chamber_volume', 'input chamber_volume: [^;]+', `input chamber_volume: ${v.chamberVolume} * units.cc`],
    ['intake_runner_volume', 'input intake_runner_volume: [^;]+', `input intake_runner_volume: ${v.intakeRunnerVolume} * units.cc`],
    ['intake_runner_cross_section', 'input intake_runner_cross_section_area: [^;]+', () => `input intake_runner_cross_section_area: ${v.intakeRunnerCrossSection[0]} * units.inch * ${v.intakeRunnerCrossSection[1]} * units.inch`],
    ['exhaust_runner_volume', 'input exhaust_runner_volume: [^;]+', `input exhaust_runner_volume: ${v.exhaustRunnerVolume} * units.cc`],
    ['exhaust_runner_cross_section', 'input exhaust_runner_cross_section_area: [^;]+', () => `input exhaust_runner_cross_section_area: ${v.exhaustRunnerCrossSection[0]} * units.inch * ${v.exhaustRunnerCrossSection[1]} * units.inch`],
    ['flow_attenuation', 'input flow_attenuation: [^;]+', `input flow_attenuation: ${v.flowAttenuation}`],
    ['lift_scale', 'input lift_scale: [^;]+', `input lift_scale: ${v.liftScale}`],
    ['lobe_separation', 'lobe_separation: [^;,\\n]+', `lobe_separation: ${v.lobeSeparation} * units.deg`],
    ['intake_lobe_center', 'intake_lobe_center: [^;,\\n]+', `intake_lobe_center: ${v.intakeLobeCenter} * units.deg`],
    ['exhaust_lobe_center', 'exhaust_lobe_center: [^;,\\n]+', `exhaust_lobe_center: ${v.exhaustLobeCenter} * units.deg`],
    ['camshaft_advance', 'input advance: [^;]+', `input advance: ${v.camshaftAdvance} * units.deg`],
    ['camshaft_base_radius', 'input base_radius: [^;]+', `input base_radius: ${v.camshaftBaseRadius} * units.inch`],
    ['intake_lobe_lift', 'lift: [^,\\n]+', `lift: ${v.intakeLobeLift} * units.thou`],
    ['intake_lobe_duration', 'duration_at_50_thou: [^,\\n]+', `duration_at_50_thou: ${v.intakeLobeDuration} * units.deg`],
    ['intake_lobe_gamma', '(?<![A-Za-z_])gamma: [^,\\n]+', `gamma: ${v.intakeLobeGamma}`],
    ['intake_lobe_steps', 'steps: [^,\\n)]+', `steps: ${v.intakeLobeSteps}`],
    ['limiter_duration', 'limiter_duration: [^,\\n)]+', `limiter_duration: ${v.limiterDuration}`],
    ['vehicle_mass', '(vehicle\\(\\s*mass: )[^,\\n]+', (m) => `${m.slice(0, m.lastIndexOf('mass: '))}mass: ${v.vehicleMass} * units.kg`],
    ['drag_coefficient', 'drag_coefficient: [^,\\n]+', `drag_coefficient: ${v.dragCoefficient}`],
    ['diff_ratio', 'diff_ratio: [^,\\n]+', `diff_ratio: ${v.diffRatio}`],
    ['tire_radius', 'tire_radius: [^,\\n]+', `tire_radius: ${v.tireRadius} * units.inch`],
    ['rolling_resistance', 'rolling_resistance: [^,\\n)]+', `rolling_resistance: ${v.rollingResistance} * units.N`],
    ['max_clutch_torque', 'max_clutch_torque: [^,\\n)]+', `max_clutch_torque: ${v.maxClutchTorque} * units.lb_ft`]
  ]

  const globalKeys = new Set(['sound_attenuation', 'exhaust_length', 'exhaust_audio_volume'])
  const dotallKeys = new Set(['intake_velocity_decay', 'exhaust_velocity_decay', 'vehicle_mass'])

  let out = script
  for (const [key, pattern, replacement] of replacements) {
    if (!(key in values)) continue
    let flags = ''
    if (dotallKeys.has(key)) flags += 's'
    if (globalKeys.has(key)) flags += 'g'
    const rx = new RegExp(pattern, flags)
    // Narrow before calling replace(): String.replace has separate overloads
    // for string and function replacements, and neither accepts the union.
    if (typeof replacement === 'function') {
      out = out.replace(rx, replacement)
    } else {
      out = out.replace(rx, replacement)
    }
  }

  // Fuel name override inside the fuel(...) node, only when the document
  // provides a non-empty name (engine-sim default: "Gasoline [Default]").
  if ('fuel_name' in values) {
    const fuelName = val('fuel_name')
    if (fuelName) {
      out = out.replace(/fuel: fuel\(\n/, `fuel: fuel(\n            name: ${JSON.stringify(fuelName)},\n`)
    }
  }

  // Engine-level simulation options. Inserted after the simulation_frequency
  // line inside engine(...) only when the document provides them.
  const engineExtras: string[] = []
  if ('dyno_min_speed' in values) engineExtras.push(`        dyno_min_speed: ${v.dynoMinSpeed} * units.rpm`)
  if ('dyno_max_speed' in values) engineExtras.push(`        dyno_max_speed: ${v.dynoMaxSpeed} * units.rpm`)
  if ('dyno_hold_step' in values) engineExtras.push(`        dyno_hold_step: ${v.dynoHoldStep} * units.rpm`)
  if ('max_sle_solver_steps' in values) engineExtras.push(`        max_sle_solver_steps: ${v.maxSleSolverSteps}`)
  if ('fluid_simulation_steps' in values) engineExtras.push(`        fluid_simulation_steps: ${v.fluidSimulationSteps}`)
  if ('convolution' in values) engineExtras.push(`        convolution: ${v.convolution}`)
  if ('heat_transfer_coefficient' in values) engineExtras.push(`        heat_transfer_coefficient: ${v.heatTransferCoefficient}`)
  if ('block_temperature' in values) engineExtras.push(`        block_temperature: celcius(${v.blockTemperature})`)
  if (engineExtras.length > 0) {
    // The template's last engine(...) argument (simulation_frequency) has no
    // trailing comma, so add one and comma-separate the inserted lines.
    const block = engineExtras.map((e, i) => e + (i < engineExtras.length - 1 ? ',' : '')).join('\n')
    // `[ \t]*` (not `\s*`) so the match stays on the simulation_frequency line.
    out = out.replace(
      /([ \t]*simulation_frequency:[^\n]*\n)/,
      (_, line: string) => line.replace(/\n$/, ',\n') + block + '\n'
    )
  }

  // Exhaust cam lobe parameters.
  out = out.replace(
    /harmonic_cam_lobe exhaust_lobe\(duration_at_50_thou: [^,]+/,
    `harmonic_cam_lobe exhaust_lobe(duration_at_50_thou: ${v.exhaustLobeDuration} * units.deg`
  )
  out = out.replace(
    /harmonic_cam_lobe exhaust_lobe\([^\n]*gamma: [^,]+/,
    (m) => m.replace(/gamma: [^,]+/, `gamma: ${v.exhaustLobeGamma}`)
  )
  out = out.replace(
    /harmonic_cam_lobe exhaust_lobe\([^\n]*lift: [^,]+/,
    (m) => m.replace(/lift: [^,]+/, `lift: ${v.exhaustLobeLift} * units.thou`)
  )
  out = out.replace(
    /harmonic_cam_lobe exhaust_lobe\([^\n]*steps: [^,\n)]+/,
    (m) => m.replace(/steps: [^,\n)]+/, `steps: ${v.exhaustLobeSteps}`)
  )
  out = out.replace(
    /rod_moment_of_inertia\(mass: [^,]+/,
    `rod_moment_of_inertia(mass: ${v.rodMass} * units.g`
  )

  // Head flow curves (10 samples each).
  for (const curve of ['intake_flow', 'exhaust_flow']) {
    if (!(curve in values)) continue
    const samples = val(curve)
      .split(',')
      .map((x) => {
        const t = x.trim()
        const n = Number(t)
        if (!t || Number.isNaN(n)) throw new MrError('err.tenValues', { curve })
        return n
      })
    if (samples.length !== 10) throw new MrError('err.tenValues', { curve })
    const start = indexOfFrom(out, `function ${curve}(`, 0)
    const end = indexOfFrom(
      out,
      curve === 'intake_flow' ? '\n\n    function ' : '\n\n    generic_cylinder_head',
      start
    )
    const block =
      `function ${curve}(50 * units.thou)\n    ${curve}\n` +
      samples.map((value, i) => `        .add_flow_sample(${i * 50} * lift_scale, ${fmtG(value)} * flow_attenuation)\n`).join('')
    out = out.slice(0, start) + block.replace(/\n$/, '') + out.slice(end)
  }

  if ('cross_sectional_area' in values) {
    const dims = val('cross_sectional_area')
      .split(',')
      .map((x) => x.trim())
    if (dims.length !== 2) throw new MrError('err.frontalArea')
    const d0 = Number(dims[0])
    const d1 = Number(dims[1])
    if (Number.isNaN(d0) || Number.isNaN(d1)) {
      throw new MrError('err.frontalArea')
    }
    out = out.replace(
      /cross_sectional_area: [^\n]+/,
      `cross_sectional_area: (${fmtG(d0)} * units.inch) * (${fmtG(d1)} * units.inch),`
    )
  }

  if ('gear_ratios' in values) {
    const gears = val('gear_ratios')
      .split(',')
      .map((x) => x.trim())
      .filter((x) => x)
      .map((x) => Number(x))
    if (!gears.length || gears.some((g) => Number.isNaN(g) || g <= 0)) {
      throw new MrError('err.gearRatios')
    }
    const gearChain = gears.map((g) => `            .add_gear(${fmtG(g)})`).join('\n')
    const start = indexOfFrom(out, '        transmission: transmission(', 0)
    const end = indexOfFrom(out, '\n    )', start)
    const header = `        transmission: transmission(max_clutch_torque: ${v.maxClutchTorque} * units.lb_ft)`
    out = out.slice(0, start) + header + '\n' + gearChain + out.slice(end)
  }

  if ('timing_curve' in values) {
    const pairs: Array<[number, number]> = []
    for (const part of val('timing_curve').split(',')) {
      const idx = part.indexOf(':')
      if (idx === -1) throw new MrError('err.timingCurve')
      const rpm = Number(part.slice(0, idx).trim())
      const deg = Number(part.slice(idx + 1).trim())
      if (Number.isNaN(rpm) || Number.isNaN(deg)) {
        throw new MrError('err.timingCurve')
      }
      pairs.push([rpm, deg])
    }
    const timing =
      'function timing_curve(1000 * units.rpm)\n    timing_curve\n' +
      pairs.map(([rpm, deg]) => `        .add_sample(${fmtG(rpm)} * units.rpm, ${fmtG(deg)} * units.deg)\n`).join('')
    out = out.replace(
      /function timing_curve\(.*?\n\s*ignition_module ignition_module/s,
      timing + '    ignition_module ignition_module'
    )
  }

  return out
}

/** Build a full .mr script from an EngineDoc (the GUI document model). */
export function generateMr(doc: EngineDoc): string {
  const values: Record<string, string> = {}
  for (const p of doc.parameters) {
    let v: Param['value'] = p.value
    // The GUI converts values in place when the unit picker is used; write the
    // reference (base) unit back so generated scripts stay correct.
    if (p.baseUnit && p.unit && p.baseUnit !== p.unit && typeof p.value === 'number') {
      v = convert(p.value, p.unit, p.baseUnit)
    }
    values[p.key] = String(v)
  }
  const name = String(values['engine_name'] ?? '').trim() || doc.name || 'Custom Engine'
  const cylinders = Number(values['cylinders'] ?? 4)
  // Rotary uses a dedicated rotor count; older documents only carry `cylinders`.
  const rotors = Number(values['rotors'] ?? values['cylinders'] ?? 2)
  const layout = String(values['layout'] ?? '直列')
  const bankAngle = Number(values['bank_angle'] ?? 90)
  const bore = Number(values['bore'] ?? 86)
  const stroke = Number(values['stroke'] ?? 86)
  const redline = Number(values['redline'] ?? 8000)
  let firingOrder = String(values['firing_order'] ?? '').trim()
  const firingAngles = String(values['firing_angles'] ?? '')
  if (!firingOrder && layout !== 'ロータリー') {
    firingOrder = defaultFiringOrder(cylinders, layout).join(',')
  }
  return makeScript({
    name,
    cylinders,
    rotors,
    layout,
    bankAngle,
    bore,
    stroke,
    redline,
    firingOrder,
    settings: values,
    firingAngles
  })
}
