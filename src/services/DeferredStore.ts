import * as vscode from 'vscode';
import { SavedTab } from '../types';

const KEY = 'tabOut.saved';

export class DeferredStore {
  private _onChange = new vscode.EventEmitter<void>();
  readonly onChange = this._onChange.event;

  constructor(private ctx: vscode.ExtensionContext) {}

  private memento(): vscode.Memento {
    const scope = vscode.workspace.getConfiguration('tabOut').get<string>('savedTabsScope', 'workspace');
    return scope === 'global' ? this.ctx.globalState : this.ctx.workspaceState;
  }

  getAll(): SavedTab[] {
    return this.memento().get<SavedTab[]>(KEY, []).filter(s => !s.dismissed);
  }

  active(): SavedTab[] {
    return this.getAll().filter(s => !s.completed);
  }

  archived(): SavedTab[] {
    return this.getAll().filter(s => s.completed);
  }

  async add(entry: {
    uri: string;
    label: string;
    workspaceFolder?: string;
    content?: string;
    languageId?: string;
  }): Promise<SavedTab> {
    const all = this.memento().get<SavedTab[]>(KEY, []);
    const isUntitled = entry.uri.startsWith('untitled:');
    // For untitled URIs, each save creates a distinct entry (uri is not a stable identity).
    if (!isUntitled) {
      const existing = all.find(s => s.uri === entry.uri && !s.dismissed && !s.completed);
      if (existing) { return existing; }
    }

    const saved: SavedTab = {
      id: Date.now().toString() + Math.random().toString(36).slice(2, 6),
      uri: entry.uri,
      label: entry.label,
      workspaceFolder: entry.workspaceFolder,
      savedAt: new Date().toISOString(),
      completed: false,
      dismissed: false,
      content: entry.content,
      languageId: entry.languageId
    };
    all.push(saved);
    await this.memento().update(KEY, all);
    this._onChange.fire();
    return saved;
  }

  async complete(id: string): Promise<void> {
    await this.patch(id, { completed: true, completedAt: new Date().toISOString() });
  }

  async uncomplete(id: string): Promise<void> {
    await this.patch(id, { completed: false, completedAt: undefined });
  }

  async remove(id: string): Promise<void> {
    await this.patch(id, { dismissed: true });
  }

  private async patch(id: string, patch: Partial<SavedTab>): Promise<void> {
    const all = this.memento().get<SavedTab[]>(KEY, []);
    const idx = all.findIndex(s => s.id === id);
    if (idx < 0) { return; }
    all[idx] = { ...all[idx], ...patch };
    await this.memento().update(KEY, all);
    this._onChange.fire();
  }

  searchArchive(query: string): SavedTab[] {
    const q = query.toLowerCase().trim();
    if (!q) { return this.archived(); }
    return this.archived().filter(s =>
      s.label.toLowerCase().includes(q) || s.uri.toLowerCase().includes(q)
    );
  }
}
