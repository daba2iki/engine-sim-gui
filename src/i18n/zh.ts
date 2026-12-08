/** Simplified Chinese UI strings. Missing keys fall back to Japanese. */
export const zh: Record<string, string> = {
  // Title bar
  'theme.os': '主题: 自动 (跟随系统) — 点击切换浅色',
  'theme.light': '主题: 浅色 — 点击切换深色',
  'theme.dark': '主题: 深色 — 点击切换自动 (跟随系统)',
  'dirty.title': '有未保存的更改',
  'search.placeholder': '按键名 / 说明搜索',
  'win.minimize': '最小化',
  'win.restore': '还原',
  'win.maximize': '最大化',
  'win.close': '关闭',

  // Sidebar
  'sidebar.files': '文件',
  'sidebar.removeFile': '从列表移除 (文件不会被删除)',
  'sidebar.noFiles': '无文件',
  'sidebar.newFile': '＋ 新建',
  'sidebar.openFile': '… 打开文件',
  'sidebar.categories': '分类',

  // Categories (display-only; stored values stay Japanese)
  'category.all': '全部',
  'category.basic': '基本',
  'category.ignition': '点火',
  'category.rotating': '旋转部件',
  'category.fuel': '燃料',
  'category.intake': '进气',
  'category.exhaust': '排气',
  'category.head': '气缸盖',
  'category.cam': '凸轮·气门',
  'category.vehicle': '车辆·变速箱',
  'category.simulation': '仿真',
  'category.other': '其他',

  // Status bar
  'status.loadingSample': '正在加载示例…',
  'status.vtecOn': '已启用 VTEC。已自动填入推荐设置。',
  'status.vtecApplied': '已应用 VTEC 推荐设置。',
  'status.loaded': '已加载 {file}',
  'status.loadedFallback': '已加载 {file} (fallback)',
  'status.loadFailed': '无法加载 {file}: {error}',
  'status.fileRemoved': '已从列表移除文件 (磁盘上的文件仍保留)',
  'status.newFile': '已创建新文件。保存时请指定名称。',
  'status.savePickFailed': '选择保存位置失败: {error}',
  'status.saved': '已保存到 {target}',
  'status.saveFailed': '保存失败: {error}',
  'status.reset': '已恢复默认值',
  'status.openFailed': '选择文件失败: {error}',
  'status.mrGenerated': '已生成 {target}',
  'status.mrFailed': '.mr 生成失败: {error}',
  'status.changedCount': '更改数: {count}',
  'status.presetApplied': '已应用「{name}」预设。',

  // Dialogs
  'dialog.saveTitle': '选择保存位置',
  'dialog.jsonFilter': 'JSON 文件',
  'dialog.openTitle': '打开引擎配置文件',

  // Actions
  'action.reset': '重置',
  'action.cancel': '取消',
  'action.generate': '生成 .mr',
  'action.generating': '生成中…',
  'action.saveAs': '另存为',
  'action.save': '保存',
  'reset.confirm': '放弃更改并将所有值恢复为默认值?',
  'empty.state': '没有可显示的项。请检查搜索条件和分类。',
  'vtec.apply': '应用推荐设置',

  // UI-side errors
  'error.oddBoxer': '水平对置不支持奇数气缸 ({n}缸)。请使用偶数气缸。',

  // Generator errors (MrError codes)
  'err.invalidNumber': '无效数值。',
  'err.internalStructure': '内部错误: 脚本结构与预期不符。',
  'err.rotorCount': '转子数必须在 1〜12 之间。',
  'err.invalidValue': '请输入 {key} 的值。',
  'err.cylinderCount': '气缸数必须在 1〜64 之间。',
  'err.boxerEven': '水平对置布局仅支持偶数气缸。',
  'err.firingOrder': '点火顺序请将 0〜{max} 各输入一次。',
  'err.bankCount': '气缸组数须在 2〜8 之间, 且不超过气缸数。',
  'err.bankCylinders': '每个气缸组至少需要 1 缸。',
  'err.firingAngles': '点火角请按点火顺序输入 {count} 个, 每个 0 以上 720 以下。留空则等间隔。',
  'err.flipDisplay': '气缸组显示翻转须为 true / false。',
  'err.primaryLengths': '排气一次管长请为每缸输入 {count} 个正值。',
  'err.pairValue': '{key} 需要宽,高两个值。',
  'err.tenValues': '{curve} 需要 10 个值。',
  'err.frontalArea': '正面投影面积需要宽,高两个值。',
  'err.gearRatios': '齿轮比须为一个或多个正值。',
  'err.timingCurve': '正时曲线须以逗号分隔的 转速:提前角 组。',

  // Layout option display names (stored values stay Japanese)
  'layout.inline': '直列',
  'layout.v': 'V型',
  'layout.flat': '水平对置',
  'layout.radial': '星型',
  'layout.w': 'W型',
  'layout.rotary': '转子',

  // Preset option display names
  'preset.standard': '标准',
  'preset.highRev': '高转速',
  'preset.lowRev': '低转速',
  'preset.street': '街道',
  'preset.custom': '自定义',

  // Misc option / unit display names
  'option.auto': '自动',
  'unit.factor': '系数',
  'unit.ratio': '比',
  'unit.zeroOne': '0〜1',
  'unit.modelValue': '模型值',
  'unit.mmPerCyl': 'mm / 缸'
}