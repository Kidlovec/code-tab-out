import * as vscode from 'vscode';

export type GroupingStrategy = 'folder' | 'fileType' | 'editorGroup' | 'recency';

export interface TabInfo {
  /** Stable key: vscode.Uri.toString() for file tabs; synthetic id for non-file tabs. */
  id: string;
  uri?: string;
  label: string;
  /** First non-empty line preview for untitled docs; overrides label in UI if present. */
  previewLabel?: string;
  /** Path relative to workspace root, or absolute if outside. */
  relativePath?: string;
  editorGroupIndex: number;
  isPinned: boolean;
  isDirty: boolean;
  isActive: boolean;
  /** File extension without dot, or '' if none. */
  extension: string;
  /** Top-level folder under workspace root ('' if file is at root). */
  topFolder: string;
  /** Kind of tab: file | diff | notebook | other. */
  kind: 'file' | 'diff' | 'notebook' | 'other';
  /** Raw tab reference, kept for close/focus operations. Never sent to webview. */
  _tab?: vscode.Tab;
}

export interface TabGroup {
  /** Stable key for the group (folder name, extension, etc.). */
  id: string;
  label: string;
  /** Pinned / dirty / other / normal. */
  kind: 'pinned' | 'dirty' | 'other' | 'normal';
  tabs: TabInfo[];
  duplicateCount: number;
}

export interface SavedTab {
  id: string;
  uri: string;
  label: string;
  workspaceFolder?: string;
  savedAt: string;
  completed: boolean;
  completedAt?: string;
  dismissed: boolean;
  /** For untitled (unsaved) docs: the full text content, preserved across restore. */
  content?: string;
  /** For untitled docs: the language mode so restore reopens with the right syntax. */
  languageId?: string;
}

export interface DashboardState {
  groups: TabGroup[];
  totalTabs: number;
  totalEditorGroups: number;
  strategy: GroupingStrategy;
  saved: {
    active: SavedTab[];
    archived: SavedTab[];
  };
}
