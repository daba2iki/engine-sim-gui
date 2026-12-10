# Engine Sim GUI Generator

[English](README.en.md) | [日本語](README.md) | [简体中文](README.zh.md)

![English UI](docs/screenshots/en.png)

A Windows GUI app for editing engine parameters and generating `.mr` engine scripts for `ange-yaghi/engine-sim`.
Built with Tauri 2 / Vue 3 / TypeScript / Naive UI, featuring a NetEase-Cloud-style yellow theme and a custom title bar.

This is a standalone tool, independent of engine-sim itself; load the generated `.mr` files in engine-sim to use them.

## Demo video

[![Engine sim gui generator Showcase](https://i.ytimg.com/vi/4FT2SaZIRb4/hqdefault.jpg)](https://youtu.be/4FT2SaZIRb4)

## Features

### Parameter editing

- Load JSON files such as `sample/sample.json` and display the parameter list (112 items)
- Search by key name, label, or description / filter by category
- Edit numbers (slider + numeric input) / strings / bools / selects
- Switch units via the unit selector (values are auto-converted; `.mr` generation converts back to base units)
- Highlight changed items with a change count, and a ● indicator for unsaved changes
- Slider limits follow the schema (`max` field, e.g. cylinder count 1–24); the range never expands to fit the value
- When cylinder count or layout changes, the firing order is auto-regenerated if invalid (manually edited orders are preserved)
- `vtec_*` detail items are hidden while `vtec_enabled` is off

### Presets

Ported from the old Python (Tk) GUI:

| Preset | Redline | Character |
| --- | --- | --- |
| Standard | 7000 rpm | Reset all items to defaults |
| High-rev | 9000 rpm | Cam & intake tuned for high revs |
| Low-rev | 6200 rpm | Fuel economy & low-end torque |
| City | 7000 rpm | Balanced |

### Theme

- Toggle **Auto (follow OS) / Light / Dark** with the title-bar icon (default: Auto)
- The choice is saved to localStorage and restored on next launch

### Display language

- Choose the UI language from **日本語 / English / 简体中文**
- The choice is saved to localStorage and restored on next launch

### File management

- The list of open files in the sidebar is persisted to localStorage (restored on launch)
- The `sample/` directory is auto-scanned and merged into the list (previously opened files keep their order)
- Remove entries from the list with the × on a row (files on disk remain)
- Save (overwrite) / Save As / Reset (with confirmation dialog)

### `.mr` generation

- Logic ported from the old Python `engine_builder.py` to TypeScript
- Supports inline / V / flat (boxer) / radial / W / rotary (1–12 rotors)
- VTEC cam switching, automatic ignition-angle placement (even spacing or manual)
- Verified to output the same structure as official assets (`06_subaru_ej25.mr`, etc.)
- Yellow sweep animation on the button while generating

## Tech stack

| Library | License | Purpose |
| --- | --- | --- |
| [Vue 3](https://vuejs.org/) | MIT | Frontend framework |
| [Naive UI](https://www.naiveui.com/) | MIT | UI components |
| [Tauri 2](https://tauri.app/) | MIT | Desktop app framework |
| [tauri-plugin-dialog](https://tauri.app/) | MIT | File dialogs |
| [TypeScript](https://www.typescriptlang.org/) | Apache-2.0 | Typed language |
| [Vite](https://vitejs.dev/) | MIT | Build tool |

## Development

```bash
npm install
npm run tauri:dev
```

Frontend only (browser preview; some Tauri features unavailable):

```bash
npm run dev
```

Build (NSIS installer + MSI):

```bash
npm run tauri:build
```

## File structure

```text
engine-sim-gui/
├─ src/
│  ├─ App.vue              # State hub (load/save/generate/theme)
│  ├─ components/
│  │  ├─ TitleBar.vue      # Custom title bar (search, theme toggle, window controls)
│  │  ├─ Sidebar.vue       # File list & categories
│  │  └─ ParameterCard.vue # Card for one parameter
│  ├─ mr/
│  │  └─ generator.ts      # .mr engine-script generation (port of engine_builder.py)
│  ├─ units/
│  │  └─ catalog.ts        # Unit conversion tables
│  ├─ style.css            # Theme CSS variables (light/dark)
│  ├─ theme.ts             # Single source of truth for the palette (JS side)
│  ├─ types.ts             # EngineDoc / Param types
│  └─ main.ts
├─ sample/
│  └─ sample.json          # Sample parameters (also bundled with the app)
└─ src-tauri/
   ├─ src/main.rs          # JSON read/write commands & project-root resolution
   ├─ capabilities/default.json
   └─ tauri.conf.json
```

## Sample JSON

`sample/sample.json` uses the following format. The copy bundled with the app is this same file (fallback when an installed app cannot detect the project root).

```json
{
  "name": "engine-name",
  "parameters": [
    {
      "key": "starter_torque",
      "label": "Starter torque",
      "type": "number",
      "value": 70,
      "default": 70,
      "max": null,
      "unit": "lb·ft",
      "description": "Force the starter applies to turn the crank.",
      "category": "Basic"
    }
  ]
}
```

- `type` is `number` / `string` / `bool` / `select`
- For `select`, set `options` to an array of strings
- `max` is optional: upper limit for the slider/input of numeric parameters (e.g. cylinder count 24)
- Items where `value` ≠ `default` are highlighted as "changed"

## Path resolution rules (Tauri side)

Relative paths such as `sample/sample.json` are resolved in this order:

1. Current directory
2. Walk up parent directories looking for the project root (a directory containing both `sample/` and `package.json`)
3. The executable's directory
4. `%LOCALAPPDATA%\engine-sim-gui\`

When the write target does not exist, the same order applies, and files are saved to the project root or `%LOCALAPPDATA%\engine-sim-gui\` (so an installed app doesn't scatter files into the current directory).

## License

[MIT](LICENSE) © 2026 daba2iki
