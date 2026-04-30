import * as vscode from 'vscode';
import { DeferredStore } from '../services/DeferredStore';
import { SavedTab } from '../types';

type Node = SectionNode | SavedNode;

class SectionNode extends vscode.TreeItem {
  readonly kind = 'section' as const;
  constructor(public section: 'active' | 'archive', count: number) {
    super(section === 'active' ? `Active (${count})` : `Archive (${count})`,
      section === 'active' ? vscode.TreeItemCollapsibleState.Expanded : vscode.TreeItemCollapsibleState.Collapsed);
    this.contextValue = 'tabOutSavedSection';
    this.iconPath = new vscode.ThemeIcon(section === 'active' ? 'bookmark' : 'archive');
  }
}

class SavedNode extends vscode.TreeItem {
  readonly kind = 'saved' as const;
  constructor(public saved: SavedTab) {
    super(saved.label, vscode.TreeItemCollapsibleState.None);
    this.contextValue = 'tabOutSaved';
    this.description = saved.uri;
    this.tooltip = `${saved.label}\n${saved.uri}\nsaved ${saved.savedAt}`;
    this.resourceUri = vscode.Uri.parse(saved.uri);
    this.iconPath = vscode.ThemeIcon.File;
    this.command = {
      command: 'tabOut.restoreSaved',
      title: 'Open',
      arguments: [saved.id]
    };
  }
}

export class SavedTreeProvider implements vscode.TreeDataProvider<Node> {
  private _onDidChange = new vscode.EventEmitter<Node | undefined | void>();
  readonly onDidChangeTreeData = this._onDidChange.event;

  constructor(private store: DeferredStore) {
    store.onChange(() => this.refresh());
  }

  refresh(): void { this._onDidChange.fire(); }

  getTreeItem(el: Node): vscode.TreeItem { return el; }

  getChildren(el?: Node): vscode.ProviderResult<Node[]> {
    if (!el) {
      return [
        new SectionNode('active', this.store.active().length),
        new SectionNode('archive', this.store.archived().length)
      ];
    }
    if (el.kind === 'section') {
      const list = el.section === 'active' ? this.store.active() : this.store.archived();
      return list.map(s => new SavedNode(s));
    }
    return [];
  }
}
