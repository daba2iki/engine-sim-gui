# Engine Sim GUI Generator

[English](README.en.md) | **日本語** | [简体中文](README.zh.md)

![日本語UI](docs/screenshots/ja.png)

`ange-yaghi/engine-sim` 用のエンジンパラメータを編集し、`.mr` エンスクリプトを生成する Windows 向け GUI アプリです。
Tauri 2 / Vue 3 / TypeScript / Naive UI で実装し、網易雲音楽風の黄色テーマとカスタムタイトルバーを使います。

engine-sim 本体とは独立したツールで、生成した `.mr` ファイルを engine-sim 側で読み込んで使用します。

## デモ動画

[![Engine sim gui generator Showcase](https://i.ytimg.com/vi/4FT2SaZIRb4/hqdefault.jpg)](https://youtu.be/4FT2SaZIRb4)

## 主な機能

### パラメータ編集

- `sample/sample.json` など JSON を読み込んでパラメータ一覧を表示(112 項目)
- キー名・ラベル・説明で検索 / カテゴリ別の絞り込み
- 数値(スライダー + 数値入力)/ 文字列 / bool / select を編集
- 単位セレクタで単位を切替(数値は自動換算、`.mr` 生成時は基準単位に戻す)
- 変更項目のハイライトと変更件数表示、未保存変更の ● インジケータ
- スライダーの上限はスキーマ基準(`max` フィールド、例: 気筒数 1–24)。値に追従して範囲が広がることはありません
- 気筒数やレイアウト変更時に点火順が無効な排列なら自動で再生成(手動編集済みの排列は保持)
- `vtec_enabled` がオフのあいだは `vtec_*` 詳細項目を非表示

### プリセット

旧 Python 版(Tk GUI)のプリセットを移植:

| プリセット | レッドライン | 特徴 |
| --- | --- | --- |
| 標準 | 7000 rpm | 全項目をデフォルトに戻す |
| 高回転 | 9000 rpm | カム・インテークを高回転側へ |
| 低回転 | 6200 rpm | 燃費・低速トルク重視 |
| 街乗り | 7000 rpm | バランス重視 |

### テーマ

- タイトルバーのアイコンで **自動(OS 追従)/ ライト / ダーク** を 3 状態切り替え(デフォルトは自動)
- 選択は localStorage に保存され、次回起動時に復元されます

### 表示言語

- UI 言語を **日本語 / English / 简体中文** から選択できます
- 選択は localStorage に保存され、次回起動時に復元されます

### ファイル管理

- サイドバーに開いたファイル一覧を localStorage に永続化(起動時に復元)
- `sample/` ディレクトリは自動スキャンして一覧にマージ(以前に開いたファイルは順序を保持)
- 行の × で一覧から削除(ディスク上のファイルは残る)
- 保存(上書き)/ 名前を付けて保存 / リセット(確認ダイアログ付き)

### `.mr` 生成

- 旧 Python 版 `engine_builder.py` のロジックを TypeScript に移植
- 直列 / V 型 / 水平対向(ボックスター)/ 星型 / W 型 / ロータリー(1〜12 回転子)に対応
- VTEC カム切り替え、点火角の自動配置(等間隔または手動指定)
- 公式アセット(`06_subaru_ej25.mr` 等)と同じ構造を出力することを確認済み
- 生成中はボタンに黄色のスイープアニメーションでフィードバック

## 技術スタック

| ライブラリ | ライセンス | 用途 |
| --- | --- | --- |
| [Vue 3](https://vuejs.org/) | MIT | フロントエンドフレームワーク |
| [Naive UI](https://www.naiveui.com/) | MIT | UIコンポーネント |
| [Tauri 2](https://tauri.app/) | MIT | デスクトップアプリフレームワーク |
| [tauri-plugin-dialog](https://tauri.app/) | MIT | ファイルダイアログ |
| [TypeScript](https://www.typescriptlang.org/) | Apache-2.0 | 型付き言語 |
| [Vite](https://vitejs.dev/) | MIT | ビルドツール |

## 開発

```bash
npm install
npm run tauri:dev
```

フロントエンドのみ(ブラウザプレビュー、一部 Tauri 機能は不可):

```bash
npm run dev
```

ビルド(NSI インストーラ + MSI):

```bash
npm run tauri:build
```

## ファイル構成

```text
engine-sim-gui/
├─ src/
│  ├─ App.vue              # 状態管理のハブ(読み込み/保存/生成/テーマ)
│  ├─ components/
│  │  ├─ TitleBar.vue      # カスタムタイトルバー(検索・テーマ切替・ウィンドウ操作)
│  │  ├─ Sidebar.vue       # ファイル一覧・カテゴリ
│  │  └─ ParameterCard.vue # パラメータ 1 項目のカード
│  ├─ mr/
│  │  └─ generator.ts      # .mr エンスクリプト生成(engine_builder.py 移植)
│  ├─ units/
│  │  └─ catalog.ts        # 単位変換テーブル
│  ├─ style.css            # テーマ CSS 変数(ライト/ダーク)
│  ├─ theme.ts             # パレットの JS 側の単一情報源
│  ├─ types.ts             # EngineDoc / Param 型
│  └─ main.ts
├─ sample/
│  └─ sample.json          # サンプルパラメータ(アプリにも同梱される)
└─ src-tauri/
   ├─ src/main.rs          # JSON 読み書きコマンド・プロジェクトルート解決
   ├─ capabilities/default.json
   └─ tauri.conf.json
```

## サンプル JSON

`sample/sample.json` は次の形式です。アプリ同梱のコピーもこのファイルです(インストール済みアプリがプロジェクトルートを検出できない場合のフォールバックになります)。

```json
{
  "name": "engine-name",
  "parameters": [
    {
      "key": "starter_torque",
      "label": "スタータートルク",
      "type": "number",
      "value": 70,
      "default": 70,
      "max": null,
      "unit": "lb·ft",
      "description": "セルがクランクを回す力。",
      "category": "基本"
    }
  ]
}
```

- `type` は `number` / `string` / `bool` / `select`
- `select` の場合は `options` に文字列配列を設定
- `max` は省略可。数値パラメータのスライダー/入力の上限(例: 気筒数は 24)
- `value` ≠ `default` の項目は「変更あり」としてハイライトされます

## パスの解決ルール(Tauri 側)

相対パス `sample/sample.json` などは次の順序で解決します:

1. カレントディレクトリ
2. プロジェクトルート(`sample/` と `package.json` の両方を持つディレクトリ)を上位ディレクトリへ辿って探索
3. 実行ファイルのディレクトリ
4. `%LOCALAPPDATA%\engine-sim-gui\`

書き込み先が存在しない場合も同じ順序で、プロジェクトルートまたは `%LOCALAPPDATA%\engine-sim-gui\` に保存されます(インストール済みアプリでカレントディレクトリにファイルが散らないように)。

## ライセンス

[MIT](LICENSE) © 2026 daba2iki