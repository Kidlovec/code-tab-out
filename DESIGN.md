# VSCode Tab Manager 插件设计方案

> 参考项目: [`~/open-pj/tab-out`](../../open-pj/tab-out)（Chrome 新标签页扩展）
>
> 目标: 将 tab-out 的「**一眼看清、快速整理**」理念移植到 VSCode 编辑器 tab 管理场景。

---

## 1. 设计目标

在 VSCode 中，打开的 tab 经常随着时间堆积到数十个，用户很难：

- 快速看清楚当前到底打开了什么
- 按项目/模块/类型批量整理
- 把"现在不想看但不能丢"的 tab 临时存起来
- 发现跨分屏重复打开的同一文件

本插件通过一个**沉浸式 Dashboard** 视图解决上述痛点。它不是简单复制参考项目的 UI，而是把"**按域名分组 + 一键清理 + Saved for Later**"的核心交互模式，适配到 VSCode 的编辑器 tab 语义上。

---

## 2. 参考项目要点摘录

（用于对照，完整分析见探索报告）

| 维度 | tab-out（Chrome） | 本插件（VSCode） |
| --- | --- | --- |
| 管理对象 | 浏览器 tab | 编辑器 tab（含文件/diff/notebook/webview） |
| 分组依据 | hostname（域名） | 顶层目录 / 文件类型 / Editor Group / 时间 |
| 特殊组 | Homepages（Gmail/X/YouTube…） | Pinned tabs、Dirty tabs |
| 重复检测 | 完全相同 URL | 同一文件在多个 Editor Group 重复打开 |
| Saved for Later | `chrome.storage.local` | `context.globalState` / `workspaceState` |
| 展示入口 | 新标签页替换 | Webview Panel + 侧边栏 TreeView |
| 反馈动画 | Confetti + Swoosh 音效 | 保留（默认关闭，可开） |
| 统计徽标 | Toolbar badge | Status Bar item |

---

## 3. 核心功能

### 3.1 Dashboard 主视图（Webview）

两栏布局，延续 tab-out 的视觉语言但使用 VSCode 主题变量。

```
┌──────────────────────────────────────────────────────────────┐
│ Good afternoon                         [Tabs: 28] [Groups:3] │
│ Friday, April 18, 2026                                       │
├──────────────────────────────────────────────────────────────┤
│ OPEN TABS (grouped)                   │  SAVED FOR LATER     │
│                                       │                      │
│ ┌───────────────────────────────┐     │  ☐ auth.service.ts   │
│ │ 📁 src/services   (7 tabs)    │     │    saved 2h ago      │
│ │ • auth.service.ts      [★][✕] │     │  ☐ README.md         │
│ │ • user.service.ts  •M  [★][✕] │     │    saved yesterday   │
│ │ • order.service.ts     [★][✕] │     │                      │
│ │ • +4 more                 [→] │     │  Archive (12)  ▼     │
│ │ [Close all 7]  [Close 2 dup]  │     │  [search archive…]   │
│ └───────────────────────────────┘     │                      │
│                                       │                      │
│ ┌───────────────────────────────┐     │                      │
│ │ 📌 Pinned         (3 tabs)    │     │                      │
│ │ • package.json                │     │                      │
│ │ • tsconfig.json               │     │                      │
│ │ • .env                        │     │                      │
│ └───────────────────────────────┘     │                      │
│                                       │                      │
│ ┌───────────────────────────────┐     │                      │
│ │ ●  Dirty (unsaved)  (2 tabs)  │     │                      │
│ │ • notes.md             [★][✕] │     │                      │
│ │ • draft.ts             [★][✕] │     │                      │
│ └───────────────────────────────┘     │                      │
├───────────────────────────────────────┴──────────────────────┤
│ 28 open tabs · 3 editor groups               [Refresh] [⚙]  │
└──────────────────────────────────────────────────────────────┘
```

卡片元素说明:

- **顶部色条**: 灰 / 琥珀（有重复）/ 玫红（有未保存）/ 绿（全部干净）
- **tab 行**: `图标 · 相对路径 · [修饰符 M/U/D] · [★ 保存] [✕ 关闭]`
  - 修饰符: `M`=Modified（Git）`U`=Untracked `D`=Dirty（未保存缓冲区）
  - Hover 时才显示操作按钮（降低视觉噪声）
- **`+N more`**: 默认只展示 8 行，多余折叠
- **卡片底部按钮**:
  - `Close all N tabs` — 关闭整组
  - `Close N duplicates` — 仅在检测到重复时显示
  - `Save all for later` — 全组保存后关闭

### 3.2 分组策略（可切换）

这是与 tab-out 最大的差异。VSCode 场景下分组维度更多，提供下拉切换:

| 分组方式 | 说明 | 默认 |
| --- | --- | --- |
| **By Folder** | 按 workspace 下顶层子目录分组（如 `src/services`, `src/ui`, `test`） | ✅ |
| **By File Type** | 按扩展名分组（.ts / .tsx / .md / .json …） |  |
| **By Editor Group** | 按 VSCode 分屏 Group 分组，直接反映 `tabGroups` 结构 |  |
| **By Recency** | 按最近激活时间分桶: Active(今天) / Recent(本周) / Stale(更早) |  |
| **By Git Status** | Modified / Untracked / Clean / Ignored |  |

特殊常驻组（始终置顶，与当前分组策略无关）:

1. **Pinned** — VSCode 已 pin 的 tab（`tab.isPinned`）
2. **Dirty** — 未保存的 tab（`tab.isDirty`）

### 3.3 核心操作

| 操作 | 入口 | 底层 API |
| --- | --- | --- |
| 聚焦 tab | 点击 tab 行标题 | `vscode.window.showTextDocument` |
| 关闭单个 | tab 行 `✕` | `vscode.window.tabGroups.close(tab)` |
| 关闭整组 | 卡片 `Close all` | 批量 `close(tabs[])` |
| 关闭重复 | 卡片 `Close N duplicates` | 保留 active 或第一个，关闭其余 |
| 关闭全部 | 页脚 `Close all` + 二次确认 | 全量 close |
| 保存到 Later | tab 行 `★` / 卡片批量 | 写入 globalState 后 close |
| 从 Later 恢复 | 右栏点击条目 | `vscode.workspace.openTextDocument` |

### 3.4 Saved for Later（右栏）

- **Active**: 勾选 checkbox 即"完成"，划线后滑入 Archive
- **Archive**: 折叠区，带搜索框实时过滤标题/路径
- **存储**:
  - 默认 `workspaceState`（跟随 workspace，避免污染全局）
  - 设置项可切到 `globalState`（跨 workspace 共享）
- **数据结构**:
  ```ts
  interface SavedTab {
    id: string;            // Date.now().toString()
    uri: string;           // vscode.Uri.toString()
    label: string;         // 显示用标题
    workspaceFolder?: string;
    savedAt: string;       // ISO
    completed: boolean;
    completedAt?: string;
    dismissed: boolean;
  }
  ```

### 3.5 Status Bar Badge

右下角常驻一个 `$(files) 28` 项，点击打开 Dashboard。颜色按 tab 数:

- `1–10` → 默认前景（专注）
- `11–20` → warning 前景（有点乱）
- `21+` → error 前景（该整理了）

### 3.6 侧边栏 Tree View（轻量常驻视图）

Dashboard Webview 偏重，但用户不想每次开 Panel。因此额外提供一个 Activity Bar 图标 + Tree View:

```
▾ OPEN TABS
  ▾ src/services  (7)
      auth.service.ts
      user.service.ts  M
      ...
  ▾ Pinned  (3)
  ▾ Dirty  (2)
▾ SAVED FOR LATER  (2)
    auth.service.ts
    README.md
```

操作通过 TreeItem 的 inline action（保存/关闭）和 context menu 提供。Tree View 是 MVP 必备；Webview Dashboard 是体验升级。

---

## 4. 技术方案

### 4.1 技术栈

- **语言**: TypeScript
- **打包**: esbuild（extension host 代码）+ 原生 HTML/CSS/JS（Webview 侧，沿用 tab-out 无框架风格）
- **API**:
  - `vscode.window.tabGroups` — 读取所有 tab
  - `onDidChangeTabs` / `onDidChangeTabGroups` — 实时更新
  - `vscode.workspace.asRelativePath` — 路径美化
  - `vscode.git` extension API（可选）— Git 状态
- **存储**: `ExtensionContext.workspaceState` / `globalState`

### 4.2 项目结构

```
code-tab-out/
├── package.json                   插件清单: commands / views / config
├── tsconfig.json
├── esbuild.js
├── src/
│   ├── extension.ts               activate / deactivate
│   ├── services/
│   │   ├── TabService.ts          封装 tabGroups，提供 list/close/focus
│   │   ├── GroupingService.ts     5 种分组策略
│   │   ├── DuplicateDetector.ts   跨 group 重复检测
│   │   └── DeferredStore.ts       Saved for Later 持久化
│   ├── providers/
│   │   ├── DashboardPanel.ts      Webview 生命周期 + 消息桥
│   │   ├── TabTreeProvider.ts     侧边栏 Tree View
│   │   └── StatusBarItem.ts       底部计数徽标
│   ├── commands/
│   │   ├── openDashboard.ts
│   │   ├── closeGroup.ts
│   │   ├── closeDuplicates.ts
│   │   ├── saveForLater.ts
│   │   └── restoreSaved.ts
│   └── util/
│       ├── format.ts              greeting / timeAgo / friendlyLabel
│       └── icons.ts
├── media/                         Webview 前端静态资源
│   ├── dashboard.html
│   ├── dashboard.css              用 VSCode 主题变量
│   ├── dashboard.js               事件委托 + postMessage
│   └── sounds/swoosh.wav          可选
└── README.md
```

### 4.3 数据流

```
           VSCode Core
              │
              ▼
   vscode.window.tabGroups.all   ◀── onDidChangeTabs 事件
              │
              ▼
         TabService.list()
              │
              ▼
    GroupingService.group(tabs, strategy)
              │
              ▼
       DuplicateDetector.mark()
              │
              ▼
     DashboardPanel.postMessage({ tabs, groups })
              │
              ▼
       Webview 渲染卡片
              │                  (用户点击 ✕)
              ▼
    Webview postMessage({ cmd: 'close', tabId })
              │
              ▼
     TabService.close() → VSCode 关闭 tab
              │
              ▼
     onDidChangeTabs 触发下一轮重渲染
```

**关键点**: extension host 单向广播状态，Webview 纯展示 + 上报意图；避免两边各自维护状态导致不一致。

### 4.4 Webview 样式策略

沿用 tab-out 的布局骨架，但颜色全部走 VSCode 主题变量以适配所有主题:

```css
:root {
  --bg: var(--vscode-editor-background);
  --fg: var(--vscode-editor-foreground);
  --muted: var(--vscode-descriptionForeground);
  --border: var(--vscode-widget-border);
  --accent: var(--vscode-focusBorder);
  --danger: var(--vscode-errorForeground);
  --warn: var(--vscode-editorWarning-foreground);
}
```

纹理、字体、圆角等视觉元素保留 tab-out 的克制感，但不强行用 Newsreader/DM Sans 这类外部字体（Webview 可加载，但影响启动）；改用系统字体栈。

### 4.5 性能考量

- `onDidChangeTabs` 触发频率高，**debounce 100ms** 后再 rerender
- 渲染使用字符串模板拼接 HTML（沿用 tab-out 做法），不引入虚拟 DOM 库
- Webview panel 在隐藏时 `retainContextWhenHidden: false`，首次打开重建（tab 数据本来就要从 API 现取）

---

## 5. 插件清单（package.json 关键片段）

```jsonc
{
  "name": "code-tab-out",
  "displayName": "Tab Out for VSCode",
  "contributes": {
    "commands": [
      { "command": "tabOut.openDashboard", "title": "Tab Out: Open Dashboard" },
      { "command": "tabOut.closeGroup",    "title": "Tab Out: Close Current Group" },
      { "command": "tabOut.closeDuplicates","title": "Tab Out: Close Duplicate Tabs" },
      { "command": "tabOut.saveForLater",  "title": "Tab Out: Save Active Tab for Later" },
      { "command": "tabOut.switchGrouping","title": "Tab Out: Switch Grouping Strategy" }
    ],
    "keybindings": [
      { "command": "tabOut.openDashboard", "key": "ctrl+k t", "mac": "cmd+k t" },
      { "command": "tabOut.saveForLater",  "key": "ctrl+k s", "mac": "cmd+k s" }
    ],
    "viewsContainers": {
      "activitybar": [
        { "id": "tabOut", "title": "Tab Out", "icon": "media/icon.svg" }
      ]
    },
    "views": {
      "tabOut": [
        { "id": "tabOut.openTabs",  "name": "Open Tabs" },
        { "id": "tabOut.savedTabs", "name": "Saved for Later" }
      ]
    },
    "configuration": {
      "title": "Tab Out",
      "properties": {
        "tabOut.groupingStrategy": {
          "type": "string",
          "enum": ["folder", "fileType", "editorGroup", "recency", "gitStatus"],
          "default": "folder"
        },
        "tabOut.savedTabsScope": {
          "type": "string",
          "enum": ["workspace", "global"],
          "default": "workspace"
        },
        "tabOut.enableSoundEffects": { "type": "boolean", "default": false },
        "tabOut.enableConfetti":     { "type": "boolean", "default": false },
        "tabOut.maxTabsPerCard":     { "type": "number",  "default": 8 }
      }
    }
  }
}
```

---

## 6. 交互流程示例

### 6.1 启动

1. 用户首次安装 → `activate()`
2. 注册 StatusBarItem、TreeDataProvider、命令
3. 订阅 `onDidChangeTabs` / `onDidChangeTabGroups` → debounce 后更新 Tree 与 StatusBar
4. 用户按 `Cmd+K T` 或点击 StatusBar → 打开 Dashboard Webview

### 6.2 关闭单 tab（带动画）

1. Webview 捕获 `✕` 点击 → `postMessage({cmd:'closeTab', uri})`
2. Extension host 调 `TabService.close(uri)`
3. VSCode 触发 `onDidChangeTabs`，host 重新计算分组，`postMessage({cmd:'state', ...})`
4. Webview 对被移除的 tab 行执行 fade+scale 退出动画，若启用则播音效/confetti
5. 若卡片内 tab 变 0 → 卡片整张 fade out

### 6.3 Save for Later

1. 用户点击 tab 行 `★`
2. Extension host: `DeferredStore.save(tabInfo)` → workspaceState 写入
3. 关闭该 tab
4. Webview 右栏新增一项（自顶部滑入）

### 6.4 重复检测

- 同一 `Uri` 出现在多个 Editor Group → 标记 `duplicates: {uri, count}`
- 卡片顶部变琥珀色 + 出现 `Close N duplicates` 按钮
- 点击 → 保留当前 active group 中的那个，其余关闭

---

## 7. 实施路线（分阶段交付）

| 阶段 | 目标 | 可交付内容 |
| --- | --- | --- |
| **M1 骨架** | 插件能装、能读 tab、能展示 | TreeView 列出所有 tab；命令打开空 Webview |
| **M2 Dashboard** | Webview 完整展示 + 基础分组 | By Folder 分组、关闭单 tab、关闭整组、StatusBar |
| **M3 Saved for Later** | 右栏 + 持久化 | 保存/完成/归档/搜索 |
| **M4 高级特性** | 重复检测、多分组策略切换 | Close duplicates、Grouping dropdown |
| **M5 体验打磨** | 动画、音效、设置面板 | Confetti、swoosh、空状态插画、快捷键 |
| **M6 发布** | Marketplace 上架 | README、图标、CHANGELOG、CI |

M1–M3 即为 MVP，可单独发布一个可用版本。

---

## 8. 风险与未决问题

1. **非文件 Tab**: Webview/Diff/Notebook/Settings 等 tab 如何分组？
   - *建议*: 单独归入 `📎 Other` 组，操作支持关闭但不支持"保存到 Later"（无法用 URI 恢复）
2. **Git 状态获取**: 依赖内建 `vscode.git` 扩展；未启用 Git 时应优雅降级
3. **Saved for Later 跨 workspace 一致性**: 默认 workspace-scope 更安全，全局 scope 需明确告知用户
4. **Webview 性能**: 数百 tab 场景下的重渲染；必要时改为增量 diff 更新
5. **音效版权**: 参考项目用 Web Audio 合成，本插件可直接复用合成策略，避免引入音频文件

---

## 9. 开放讨论点（需用户确认）

在进入编码阶段前，希望确认以下选择:

1. **MVP 范围是否到 M3**（即必须包含 Saved for Later）？还是 M2 即首发？
M3
2. **Dashboard Webview 和 侧边栏 TreeView 都做**，还是先只做其中一个
都要
3. **默认分组策略**选 `By Folder` 是否合适？
默认按文件夹分组最直观，后续可以加个设置项切换到其他策略
4. **Saved for Later 默认存储范围**选 `workspace` 是否合适？
可以先默认 workspace，后续加个设置项切换到 global
5. 是否需要**对外发布到 VSCode Marketplace**，还是本地 `.vsix` 即可？
先本地
6. 是否保留 tab-out 的 **Confetti + 音效**（默认关闭）？
不可以先不要
