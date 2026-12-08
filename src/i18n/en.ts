/** English UI strings. Missing keys fall back to Japanese. */
export const en: Record<string, string> = {
  // Title bar
  'theme.os': 'Theme: Auto (follow OS) — click for light',
  'theme.light': 'Theme: Light — click for dark',
  'theme.dark': 'Theme: Dark — click for auto (follow OS)',
  'dirty.title': 'You have unsaved changes',
  'search.placeholder': 'Search by key name / description',
  'win.minimize': 'Minimize',
  'win.restore': 'Restore',
  'win.maximize': 'Maximize',
  'win.close': 'Close',

  // Sidebar
  'sidebar.files': 'Files',
  'sidebar.removeFile': 'Remove from list (file is not deleted)',
  'sidebar.noFiles': 'No files',
  'sidebar.newFile': '+ New file',
  'sidebar.openFile': '… Open file',
  'sidebar.categories': 'Categories',

  // Categories (display-only; stored values stay Japanese)
  'category.all': 'All',
  'category.basic': 'Basic',
  'category.ignition': 'Ignition',
  'category.rotating': 'Rotating assembly',
  'category.fuel': 'Fuel',
  'category.intake': 'Intake',
  'category.exhaust': 'Exhaust',
  'category.head': 'Cylinder head',
  'category.cam': 'Cam & valves',
  'category.vehicle': 'Vehicle & gearbox',
  'category.simulation': 'Simulation',
  'category.other': 'Other',

  // Status bar
  'status.loadingSample': 'Loading sample…',
  'status.vtecOn': 'VTEC enabled. Recommended settings applied.',
  'status.vtecApplied': 'VTEC recommended settings applied.',
  'status.loaded': 'Loaded {file}',
  'status.loadedFallback': 'Loaded {file} (fallback)',
  'status.loadFailed': 'Failed to load {file}: {error}',
  'status.fileRemoved': 'Removed file from the list (file on disk remains)',
  'status.newFile': 'New file created. Choose a name when saving.',
  'status.savePickFailed': 'Failed to pick save location: {error}',
  'status.saved': 'Saved to {target}',
  'status.saveFailed': 'Save failed: {error}',
  'status.reset': 'Restored default values',
  'status.openFailed': 'Failed to pick file: {error}',
  'status.mrGenerated': 'Generated {target}',
  'status.mrFailed': '.mr generation failed: {error}',
  'status.changedCount': 'Changed: {count}',
  'status.presetApplied': 'Applied "{name}" preset.',

  // Dialogs
  'dialog.saveTitle': 'Choose save location',
  'dialog.jsonFilter': 'JSON file',
  'dialog.openTitle': 'Open engine settings file',

  // Actions
  'action.reset': 'Reset',
  'action.cancel': 'Cancel',
  'action.generate': 'Generate .mr',
  'action.generating': 'Generating…',
  'action.saveAs': 'Save As',
  'action.save': 'Save',
  'reset.confirm': 'Discard changes and restore all values to defaults?',
  'empty.state': 'No items to display. Check your search and category filters.',
  'vtec.apply': 'Apply recommended settings',

  // UI-side errors
  'error.oddBoxer': 'Flat (boxer) layout cannot have an odd cylinder count ({n}). Use an even number.',

  // Generator errors (MrError codes)
  'err.invalidNumber': 'Invalid value: not a number.',
  'err.internalStructure': 'Internal error: unexpected script structure.',
  'err.rotorCount': 'Rotor count must be between 1 and 12.',
  'err.invalidValue': 'Please enter a value for {key}.',
  'err.cylinderCount': 'Cylinder count must be between 1 and 64.',
  'err.boxerEven': 'Flat (boxer) layout only supports an even cylinder count.',
  'err.firingOrder': 'Enter the firing order as each of 0–{max} exactly once.',
  'err.bankCount': 'Bank count must be between 2 and 8, and no more than the cylinder count.',
  'err.bankCylinders': 'Every bank needs at least one cylinder.',
  'err.firingAngles': 'Enter {count} ignition angles in firing order, each 0 to <720. Leave blank for evenly spaced.',
  'err.flipDisplay': 'Bank display flip must be true or false.',
  'err.primaryLengths': 'Enter {count} positive primary exhaust pipe lengths, one per cylinder.',
  'err.pairValue': '{key} requires two values: width, height.',
  'err.tenValues': '{curve} requires 10 values.',
  'err.frontalArea': 'Frontal area requires two values: width, height.',
  'err.gearRatios': 'Gear ratios must be one or more positive values.',
  'err.timingCurve': 'Timing curve must be comma-separated rpm:advance pairs.',

  // Layout option display names (stored values stay Japanese)
  'layout.inline': 'Inline',
  'layout.v': 'V-type',
  'layout.flat': 'Flat (boxer)',
  'layout.radial': 'Radial',
  'layout.w': 'W-type',
  'layout.rotary': 'Rotary',

  // Preset option display names
  'preset.standard': 'Standard',
  'preset.highRev': 'High-rev',
  'preset.lowRev': 'Low-rev',
  'preset.street': 'Street',
  'preset.custom': 'Custom',

  // Misc option / unit display names
  'option.auto': 'Auto',
  'unit.factor': 'factor',
  'unit.ratio': 'ratio',
  'unit.zeroOne': '0–1',
  'unit.modelValue': 'model value',
  'unit.mmPerCyl': 'mm / cyl'
}