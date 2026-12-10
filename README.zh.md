# Engine Sim GUI Generator

[English](README.en.md) | [日本語](README.md) | **简体中文**

![中文界面](docs/screenshots/zh.png)

用于编辑发动机参数并生成 `.mr` 引擎脚本的 Windows GUI 应用，适用于 `ange-yaghi/engine-sim`。
基于 Tauri 2 / Vue 3 / TypeScript / Naive UI 构建，采用网易云音乐风格的黄色主题与自定义标题栏。

本工具独立于 engine-sim 本体；生成的 `.mr` 文件需在 engine-sim 中加载使用。

## 演示视频

[![Engine sim gui generator Showcase](https://i.ytimg.com/vi/4FT2SaZIRb4/hqdefault.jpg)](https://youtu.be/4FT2SaZIRb4)

## 主要功能

### 参数编辑

- 读取 `sample/sample.json` 等 JSON 文件并显示参数列表（112 项）
- 按键名、标签、描述搜索 / 按类别筛选
- 编辑数值（滑块 + 数字输入）/ 字符串 / 布尔 / 下拉选择
- 通过单位选择器切换单位（数值自动换算，生成 `.mr` 时还原为基础单位）
- 高亮已修改项并显示修改数量，未保存更改显示 ● 指示
- 滑块上限遵循 schema（`max` 字段，例如气缸数 1–24）；范围不会随数值扩大
- 气缸数或布局变更时，若点火顺序无效则自动重新生成（手动编辑过的排列会保留）
- `vtec_enabled` 关闭时隐藏 `vtec_*` 详细项

### 预设

移植自旧版 Python（Tk）GUI：

| 预设 | 红线转速 | 特点 |
| --- | --- | --- |
| 标准 | 7000 rpm | 全部项目恢复默认值 |
| 高转速 | 9000 rpm | 凸轮与进气偏向高转速 |
| 低转速 | 6200 rpm | 注重油耗与低速扭矩 |
| 城市 | 7000 rpm | 均衡取向 |

### 主题

- 通过标题栏图标切换 **自动（跟随系统）/ 浅色 / 深色** 三种状态（默认：自动）
- 选择保存到 localStorage，下次启动时恢复

### 显示语言

- 可从 **日本語 / English / 简体中文** 中选择界面语言
- 选择保存到 localStorage，下次启动时恢复

### 文件管理

- 侧边栏中已打开的文件列表持久化到 localStorage（启动时恢复）
- 自动扫描 `sample/` 目录并合并到列表（之前打开的文件保持顺序）
- 通过行上的 × 从列表中删除（磁盘上的文件保留）
- 保存（覆盖）/ 另存为 / 重置（带确认对话框）

### `.mr` 生成

- 将旧版 Python `engine_builder.py` 的逻辑移植到 TypeScript
- 支持直列 / V 型 / 水平对置（ boxer ）/ 星型 / W 型 / 转子（1–12 个转子）
- VTEC 凸轮切换、点火角自动布置（等间隔或手动指定）
- 已验证输出与官方资源（`06_subaru_ej25.mr` 等）结构一致
- 生成期间按钮显示黄色扫掠动画作为反馈

## 技术栈

| 库 | 许可证 | 用途 |
| --- | --- | --- |
| [Vue 3](https://vuejs.org/) | MIT | 前端框架 |
| [Naive UI](https://www.naiveui.com/) | MIT | UI 组件 |
| [Tauri 2](https://tauri.app/) | MIT | 桌面应用框架 |
| [tauri-plugin-dialog](https://tauri.app/) | MIT | 文件对话框 |
| [TypeScript](https://www.typescriptlang.org/) | Apache-2.0 | 类型化语言 |
| [Vite](https://vitejs.dev/) | MIT | 构建工具 |

## 开发

```bash
npm install
npm run tauri:dev
```

仅前端（浏览器预览，部分 Tauri 功能不可用）：

```bash
npm run dev
```

构建（NSIS 安装程序 + MSI）：

```bash
npm run tauri:build
```

## 文件结构

```text
engine-sim-gui/
├─ src/
│  ├─ App.vue              # 状态管理中枢（读取/保存/生成/主题）
│  ├─ components/
│  │  ├─ TitleBar.vue      # 自定义标题栏（搜索、主题切换、窗口操作）
│  │  ├─ Sidebar.vue       # 文件列表与类别
│  │  └─ ParameterCard.vue # 单个参数卡片
│  ├─ mr/
│  │  └─ generator.ts      # .mr 引擎脚本生成（engine_builder.py 移植）
│  ├─ units/
│  │  └─ catalog.ts        # 单位换算表
│  ├─ style.css            # 主题 CSS 变量（浅色/深色）
│  ├─ theme.ts             # 调色板的 JS 端唯一信息源
│  ├─ types.ts             # EngineDoc / Param 类型
│  └─ main.ts
├─ sample/
│  └─ sample.json          # 示例参数（随应用一同打包）
└─ src-tauri/
   ├─ src/main.rs          # JSON 读写命令与项目根目录解析
   ├─ capabilities/default.json
   └─ tauri.conf.json
```

## 示例 JSON

`sample/sample.json` 采用以下格式。随应用打包的副本即此文件（已安装的应用无法检测到项目根目录时的回退）。

```json
{
  "name": "engine-name",
  "parameters": [
    {
      "key": "starter_torque",
      "label": "起动机扭矩",
      "type": "number",
      "value": 70,
      "default": 70,
      "max": null,
      "unit": "lb·ft",
      "description": "起动机转动曲轴的力。",
      "category": "基本"
    }
  ]
}
```

- `type` 为 `number` / `string` / `bool` / `select`
- `select` 时在 `options` 中设置字符串数组
- `max` 可省略：数值参数滑块/输入的上限（例如气缸数 24）
- `value` ≠ `default` 的项目会作为"已修改"高亮显示

## 路径解析规则（Tauri 端）

相对路径如 `sample/sample.json` 按以下顺序解析：

1. 当前目录
2. 向上遍历父目录，寻找项目根目录（同时包含 `sample/` 和 `package.json` 的目录）
3. 可执行文件所在目录
4. `%LOCALAPPDATA%\engine-sim-gui\`

写入目标不存在时同样按此顺序，文件保存到项目根目录或 `%LOCALAPPDATA%\engine-sim-gui\`（避免已安装的应用把文件散落到当前目录）。

## 许可证

[MIT](LICENSE) © 2026 daba2iki
