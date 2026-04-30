# Tab Out

> A dashboard view to organize, close, and stash VSCode editor tabs — with Saved for Later.

[简体中文](./README.zh-CN.md)

Tab Out is a VSCode extension that helps you regain control when your editor tabs pile up. It provides a Dashboard webview, an Activity Bar tree view, and a status bar badge so you can see what's open at a glance, group it sensibly, close noise in bulk, and stash tabs you don't want now but can't lose.

## Features

- **Dashboard (Webview)** — A two-pane overview of all open tabs grouped into cards, plus a Saved for Later panel.
- **Tree View** — A lightweight Activity Bar view (`Open Tabs` / `Saved for Later`) for quick access without opening the Dashboard.
- **Grouping strategies** — Switch between `By Folder`, `By File Type`, `By Editor Group`, or `By Recency`.
- **Bulk actions** — Close a whole group, close duplicate tabs across editor groups, or save a whole group for later.
- **Saved for Later** — Bookmark a tab (closes it) and restore it any time. Items can be marked done or removed. Persisted in `workspaceState` (default) or `globalState`.
- **Status bar badge** — Live tab count, click to open the Dashboard.
- **Untitled buffer support** — Saving an untitled tab snapshots its content so it's not lost on close.

## Install

This extension is not published to the Marketplace yet. Install from the bundled VSIX:

```bash
# In VSCode
code --install-extension code-tab-out-0.1.0.vsix
```

Or in VSCode: open the **Extensions** view → `…` menu → **Install from VSIX…** → pick `code-tab-out-0.1.0.vsix`.

## Usage

### Commands

All commands are available via the Command Palette (`Cmd/Ctrl+Shift+P`):

| Command | Description |
| --- | --- |
| `Tab Out: Open Dashboard` | Open the full Dashboard webview |
| `Tab Out: Refresh` | Re-scan open tabs |
| `Tab Out: Close All Tabs in Group` | Close every tab in the selected group |
| `Tab Out: Close Duplicate Tabs` | Close tabs that are open in more than one editor group |
| `Tab Out: Close Tab` | Close a single tab from the tree view |
| `Tab Out: Save Tab for Later` | Bookmark and close a tab |
| `Tab Out: Save Group for Later` | Bookmark and close a whole group |
| `Tab Out: Open Saved Tab` | Restore a saved tab |
| `Tab Out: Mark Saved Tab Done` | Mark a saved tab as completed |
| `Tab Out: Remove Saved Tab` | Delete a saved tab |
| `Tab Out: Switch Grouping Strategy` | Choose how open tabs are grouped |

### Keybindings

| Shortcut (macOS) | Shortcut (Win/Linux) | Action |
| --- | --- | --- |
| `Cmd+K T` | `Ctrl+K T` | Open Dashboard |
| `Cmd+K S` | `Ctrl+K S` | Save active tab for later |

### Settings

| Setting | Default | Description |
| --- | --- | --- |
| `tabOut.groupingStrategy` | `folder` | How to group open tabs. One of `folder`, `fileType`, `editorGroup`, `recency`. |
| `tabOut.savedTabsScope` | `workspace` | Where to persist Saved for Later items: `workspace` or `global`. |
| `tabOut.maxTabsPerCard` | `8` | Max tabs shown per group card before collapsing the rest. |

## Development

```bash
# Install dependencies
npm install

# Compile (esbuild → dist/extension.js)
npm run compile

# Watch mode
npm run watch

# Package a .vsix
npm run package
```

To debug, open this folder in VSCode and press `F5` to launch an Extension Development Host.

### Project layout

```
src/
├── extension.ts            activate / command registration
├── services/               Tab listing, grouping, dedup, saved-store
├── providers/              Dashboard webview, tree views, status bar
└── util/                   Formatting helpers, restore-saved
media/                      Webview HTML/CSS/JS
```

See [`DESIGN.md`](./DESIGN.md) for the full design rationale.

## License

[MIT](./LICENSE) © Fan Wenjie ([@kidlovec](https://github.com/kidlovec))
