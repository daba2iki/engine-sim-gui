/** Japanese UI strings (the source language; also the fallback for every locale). */
export const ja: Record<string, string> = {
  // Title bar
  'theme.os': 'テーマ: 自動 (OS追従) — クリックでライト',
  'theme.light': 'テーマ: ライト — クリックでダーク',
  'theme.dark': 'テーマ: ダーク — クリックで自動 (OS追従)',
  'dirty.title': '未保存の変更があります',
  'search.placeholder': 'キー名 / 説明で検索',
  'win.minimize': '最小化',
  'win.restore': '元に戻す',
  'win.maximize': '最大化',
  'win.close': '閉じる',

  // Sidebar
  'sidebar.files': 'ファイル',
  'sidebar.removeFile': 'リストから削除(ファイルは消えません)',
  'sidebar.noFiles': 'ファイルなし',
  'sidebar.newFile': '＋ 新規作成',
  'sidebar.openFile': '… ファイルを開く',
  'sidebar.categories': 'カテゴリ',

  // Categories (display-only; stored values stay Japanese)
  'category.all': 'すべて',
  'category.basic': '基本',
  'category.ignition': '点火',
  'category.rotating': '回転部',
  'category.fuel': '燃料',
  'category.intake': '吸気',
  'category.exhaust': '排気',
  'category.head': 'シリンダーヘッド',
  'category.cam': 'カム・バルブ',
  'category.vehicle': '車両・変速機',
  'category.simulation': 'シミュレーション',
  'category.other': 'その他',

  // Status bar
  'status.loadingSample': 'サンプルを読み込みます…',
  'status.vtecOn': 'VTECを有効化しました。推奨設定を自動入力しました。',
  'status.vtecApplied': 'VTECの推奨設定を反映しました。',
  'status.loaded': '{file} を読み込みました',
  'status.loadedFallback': '{file} を読み込みました (fallback)',
  'status.loadFailed': '{file} を読み込めませんでした: {error}',
  'status.fileRemoved': 'ファイルをリストから削除しました(ディスク上のファイルは残ります)',
  'status.newFile': '新規ファイルを作成しました。保存時に名前を指定してください。',
  'status.savePickFailed': '保存先の選択に失敗しました: {error}',
  'status.saved': '{target} に保存しました',
  'status.saveFailed': '保存に失敗しました: {error}',
  'status.reset': 'デフォルト値に戻しました',
  'status.openFailed': 'ファイルの選択に失敗しました: {error}',
  'status.mrGenerated': '{target} を生成しました',
  'status.mrFailed': '.mr の生成に失敗しました: {error}',
  'status.changedCount': '変更件数: {count}',
  'status.presetApplied': '「{name}」プリセットを適用しました。',

  // Dialogs
  'dialog.saveTitle': '保存先を選択',
  'dialog.jsonFilter': 'JSONファイル',
  'dialog.openTitle': 'エンジン設定ファイルを開く',

  // Actions
  'action.reset': 'リセット',
  'action.cancel': 'キャンセル',
  'action.generate': '.mr 生成',
  'action.generating': '生成中…',
  'action.saveAs': '名前を付けて保存',
  'action.save': '保存',
  'reset.confirm': '変更を破棄してすべての値をデフォルトに戻しますか?',
  'empty.state': '表示できる項目がありません。検索条件やカテゴリを確認してください。',
  'vtec.apply': '推奨設定を反映',

  // UI-side errors
  'error.oddBoxer': '水平対向は奇数気筒（{n}気筒）には対応できません。偶数気筒にしてください。',

  // Generator errors (MrError codes)
  'err.invalidNumber': '数値として不正な値です。',
  'err.internalStructure': '内部エラー: スクリプトの構造が想定と違います。',
  'err.rotorCount': 'ローター数は1〜12で指定してください。',
  'err.invalidValue': '{key} の値を入力してください。',
  'err.cylinderCount': '気筒数は1〜64で指定してください。',
  'err.boxerEven': '水平対向レイアウトは偶数気筒のみ対応しています。',
  'err.firingOrder': '点火順序は 0〜{max} を各1回入力してください。',
  'err.bankCount': 'バンク数は2〜8の範囲で、気筒数以下にしてください。',
  'err.bankCylinders': 'すべてのバンクに1気筒以上必要です。',
  'err.firingAngles': '点火角は点火順に{count}個、0以上720未満で入力してください。空欄なら等間隔です。',
  'err.flipDisplay': 'バンク表示反転は true / false を指定してください。',
  'err.primaryLengths': '排気一次管長は各気筒分の正の値を{count}個入力してください。',
  'err.pairValue': '{key} は幅,高さの2つの値を指定してください。',
  'err.tenValues': '{curve} は10個の値を入力してください。',
  'err.frontalArea': '前面投影面積は幅,高さの2つの値を指定してください。',
  'err.gearRatios': 'ギア比は1つ以上の正の値を指定してください。',
  'err.timingCurve': 'タイミングカーブは 回転数:進角 の組をカンマ区切りで指定してください。',

  // Layout option display names (stored values stay Japanese)
  'layout.inline': '直列',
  'layout.v': 'V型',
  'layout.flat': '水平対向',
  'layout.radial': '星型',
  'layout.w': 'W型',
  'layout.rotary': 'ロータリー',

  // Preset option display names
  'preset.standard': '標準',
  'preset.highRev': '高回転',
  'preset.lowRev': '低回転',
  'preset.street': '街乗り',
  'preset.custom': 'カスタム',

  // Misc option / unit display names
  'option.auto': '自動',
  'unit.factor': '係数',
  'unit.ratio': '比',
  'unit.zeroOne': '0〜1',
  'unit.modelValue': 'モデル値',
  'unit.mmPerCyl': 'mm / 気筒'
}