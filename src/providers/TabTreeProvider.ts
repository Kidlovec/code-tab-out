import * as vscode from 'vscode';
import { TabService } from '../services/TabService';
import { GroupingService } from '../services/GroupingService';
import { DuplicateDetector } from '../services/DuplicateDetector';
import { GroupingStrategy, TabGroup, TabInfo } from '../types';

type Node = GroupNode | TabNode;

class GroupNode extends vscode.TreeItem {
  readonly kind = 'group' as const;
  constructor(public group: TabGroup) {
    super(`${group.label} (${group.tabs.length})`, vscode.TreeItemCollapsibleState.Expanded);
    this.contextValue = 'tabOutGroup';
    this.iconPath = group.kind === 'pinned' ? new vscode.ThemeIcon('pinned')
      : group.kind === 'dirty' ? new vscode.ThemeIcon('circle-filled')
      : new vscode.ThemeIcon('folder');
    if (group.duplicateCount > 0) {
      this.description = `${group.duplicateCount} duplicate${group.duplicateCount > 1 ? 's' : ''}`;
    }
    this.id = `group:${group.id}`;
  }
}

class TabNode extends vscode.TreeItem {
  readonly kind = 'tab' as const;
  constructor(public tab: TabInfo) {
    super(tab.previewLabel || tab.label, vscode.TreeItemCollapsibleState.None);
    this.contextValue = 'tabOutTab';
    this.description = tab.previewLabel
      ? tab.label
      : (tab.relativePath && tab.relativePath !== tab.label ? tab.relativePath : undefined);
    this.tooltip = tab.previewLabel
      ? `${tab.label} — ${tab.previewLabel}`
      : (tab.relativePath ?? tab.label);
    this.iconPath = tab.uri ? vscode.ThemeIcon.File : new vscode.ThemeIcon('file');
    if (tab.uri) {
      this.resourceUri = vscode.Uri.parse(tab.uri);
    }
    this.command = {
      command: 'tabOut.focusTab',
      title: 'Focus',
      arguments: [tab.id]
    };
    this.id = `tab:${tab.id}`;
  }
}

export class TabTreeProvider implements vscode.TreeDataProvider<Node> {
  private _onDidChange = new vscode.EventEmitter<Node | undefined | void>();
  readonly onDidChangeTreeData = this._onDidChange.event;

  constructor(
    private tabs: TabService,
    private grouping: GroupingService,
    private dedup: DuplicateDetector
  ) {}

  refresh(): void { this._onDidChange.fire(); }

  getTreeItem(el: Node): vscode.TreeItem { return el; }

  getChildren(el?: Node): vscode.ProviderResult<Node[]> {
    if (!el) {
      const strategy = vscode.workspace.getConfiguration('tabOut').get<GroupingStrategy>('groupingStrategy', 'folder');
      const groups = this.dedup.mark(this.grouping.group(this.tabs.listAll(), strategy));
      return groups.map(g => new GroupNode(g));
    }
    if (el.kind === 'group') {
      return el.group.tabs.map(t => new TabNode(t));
    }
    return [];
  }
}
