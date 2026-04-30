# Tab Out

> 一个 VSCode 扩展：用 Dashboard 视图整理、关闭和暂存编辑器 Tab，附带"稍后再看"功能。

[English](./README.md)

Tab Out 帮你在 VSCode 标签页堆积成山时重新掌控秩序。它提供一个 Dashboard Webview、一个 Activity Bar 树视图，以及一个状态栏徽标，让你一眼看清当前打开的内容，按合理维度分组，批量关掉噪音，并把"现在不想看但不能丢"的 Tab 暂存起来。

## 功能特性

- **Dashboard（Webview）** —— 两栏布局，按卡片展示所有打开的 Tab，右侧是"稍后再看"面板。
- **侧边栏 Tree View** —— 轻量的 Activity Bar 视图（`Open Tabs` / `Saved for Later`），不用打开 Dashboard 也能快速操作。
- **多种分组策略** —— 支持「按文件夹」「按文件类型」「按 Editor Group」「按最近使用时间」切换。
- **批量操作** —— 一键关闭整组、关闭跨分屏重复打开的同名文件，或把整组暂存到稍后再看。
- **稍后再看（Saved for Later）** —— 收藏一个 Tab（同时关闭它），随时可恢复，可标记已完成，也可删除。默认存储在 `workspaceState`，可切换到 `globalState`。
- **状态栏徽标** —— 实时显示 Tab 数量，点击打开 Dashboard。
- **Untitled 缓冲区支持** —— 保存一个未命名 Tab 时，会快照它的内容，关闭后内容不会丢失。

## 安装

当前未发布到 Marketplace，可通过仓库内的 VSIX 安装：

```bash
# 在终端
code --install-extension code-tab-out-0.1.0.vsix
```

或在 VSCode 中：打开 **Extensions** 面板 → `…` 菜单 → **Install from VSIX…** → 选 `code-tab-out-0.1.0.vsix`。

## 使用方式

### 命令

所有命令都可通过命令面板（`Cmd/Ctrl+Shift+P`）调用：

| 命令 | 说明 |
| --- | --- |
| `Tab Out: Open Dashboard` | 打开 Dashboard Webview |
| `Tab Out: Refresh` | 重新扫描打开的 Tab |
| `Tab Out: Close All Tabs in Group` | 关闭所选组内全部 Tab |
| `Tab Out: Close Duplicate Tabs` | 关闭跨 Editor Group 重复打开的 Tab |
| `Tab Out: Close Tab` | 从树视图关闭单个 Tab |
| `Tab Out: Save Tab for Later` | 收藏并关闭一个 Tab |
| `Tab Out: Save Group for Later` | 收藏并关闭整组 Tab |
| `Tab Out: Open Saved Tab` | 恢复一个已收藏的 Tab |
| `Tab Out: Mark Saved Tab Done` | 标记收藏项为已完成 |
| `Tab Out: Remove Saved Tab` | 删除一个收藏项 |
| `Tab Out: Switch Grouping Strategy` | 切换分组策略 |

### 快捷键

| macOS | Windows / Linux | 操作 |
| --- | --- | --- |
| `Cmd+K T` | `Ctrl+K T` | 打开 Dashboard |
| `Cmd+K S` | `Ctrl+K S` | 把当前 Tab 加入稍后再看 |

### 配置项

| 配置 | 默认值 | 说明 |
| --- | --- | --- |
| `tabOut.groupingStrategy` | `folder` | Tab 分组方式，可选 `folder` / `fileType` / `editorGroup` / `recency` |
| `tabOut.savedTabsScope` | `workspace` | 稍后再看的存储范围，`workspace` 跟随当前工作区，`global` 全局共享 |
| `tabOut.maxTabsPerCard` | `8` | 每个分组卡片最多展示的 Tab 行数，超出则折叠 |

## 本地开发

```bash
# 安装依赖
npm install

# 编译 (esbuild → dist/extension.js)
npm run compile

# 监听模式
npm run watch

# 打包为 .vsix
npm run package
```

调试：用 VSCode 打开本目录，按 `F5` 启动 Extension Development Host。

### 项目结构

```
src/
├── extension.ts            激活入口 / 命令注册
├── services/               Tab 列表、分组、去重、收藏存储
├── providers/              Dashboard Webview、树视图、状态栏
└── util/                   格式化辅助、收藏恢复
media/                      Webview 前端资源 (HTML / CSS / JS)
```

完整设计思路见 [`DESIGN.md`](./DESIGN.md)。

## 许可

[MIT](./LICENSE) © Fan Wenjie ([@kidlovec](https://github.com/kidlovec))
