import * as vscode from 'vscode';
import { TabInfo } from '../types';

export class TabService {
  listAll(): TabInfo[] {
    const out: TabInfo[] = [];
    for (const group of vscode.window.tabGroups.all) {
      for (const tab of group.tabs) {
        out.push(this.toInfo(tab, group.viewColumn - 1));
      }
    }
    return out;
  }

  private toInfo(tab: vscode.Tab, editorGroupIndex: number): TabInfo {
    const input = tab.input as any;
    let uri: vscode.Uri | undefined;
    let kind: TabInfo['kind'] = 'other';

    if (input instanceof vscode.TabInputText) {
      uri = input.uri;
      kind = 'file';
    } else if (input instanceof vscode.TabInputNotebook) {
      uri = input.uri;
      kind = 'notebook';
    } else if (input instanceof vscode.TabInputTextDiff) {
      uri = input.modified;
      kind = 'diff';
    } else if (input instanceof vscode.TabInputCustom) {
      uri = input.uri;
      kind = 'file';
    }

    const relativePath = uri ? vscode.workspace.asRelativePath(uri, false) : undefined;
    const topFolder = this.extractTopFolder(relativePath);
    const extension = this.extractExtension(uri?.path ?? tab.label);
    const id = uri ? uri.toString() : `nonfile:${editorGroupIndex}:${tab.label}`;
    const previewLabel = uri?.scheme === 'untitled' ? this.firstLinePreview(uri) : undefined;

    return {
      id,
      uri: uri?.toString(),
      label: tab.label,
      previewLabel,
      relativePath,
      editorGroupIndex,
      isPinned: tab.isPinned,
      isDirty: tab.isDirty,
      isActive: tab.isActive,
      extension,
      topFolder,
      kind,
      _tab: tab
    };
  }

  private firstLinePreview(uri: vscode.Uri): string | undefined {
    const doc = vscode.workspace.textDocuments.find(d => d.uri.toString() === uri.toString());
    if (!doc) { return undefined; }
    for (let i = 0; i < Math.min(5, doc.lineCount); i++) {
      const text = doc.lineAt(i).text.trim();
      if (text.length > 0) {
        return text.length > 40 ? text.slice(0, 40) + '…' : text;
      }
    }
    return undefined;
  }

  /** For untitled URIs, return the current buffer content + languageId. */
  snapshotUntitled(uri: string): { content: string; languageId: string } | undefined {
    const doc = vscode.workspace.textDocuments.find(d => d.uri.toString() === uri);
    if (!doc || doc.uri.scheme !== 'untitled') { return undefined; }
    return { content: doc.getText(), languageId: doc.languageId };
  }

  private extractTopFolder(rel: string | undefined): string {
    if (!rel) { return '(other)'; }
    const parts = rel.split(/[\\/]/);
    if (parts.length <= 1) { return '(root)'; }
    return parts[0];
  }

  private extractExtension(p: string): string {
    const idx = p.lastIndexOf('.');
    const slash = Math.max(p.lastIndexOf('/'), p.lastIndexOf('\\'));
    if (idx <= slash) { return ''; }
    return p.slice(idx + 1).toLowerCase();
  }

  async close(ids: string[]): Promise<void> {
    const targets: vscode.Tab[] = [];
    for (const group of vscode.window.tabGroups.all) {
      for (const tab of group.tabs) {
        const tabId = this.tabKey(tab, group.viewColumn - 1);
        if (ids.includes(tabId)) {
          targets.push(tab);
        }
      }
    }
    if (targets.length) {
      await vscode.window.tabGroups.close(targets);
    }
  }

  async focus(id: string): Promise<void> {
    for (const group of vscode.window.tabGroups.all) {
      for (const tab of group.tabs) {
        if (this.tabKey(tab, group.viewColumn - 1) === id) {
          const input = tab.input as any;
          if (input instanceof vscode.TabInputText) {
            await vscode.window.showTextDocument(input.uri, { viewColumn: group.viewColumn, preserveFocus: false });
          } else if (input instanceof vscode.TabInputNotebook) {
            await vscode.commands.executeCommand('vscode.openWith', input.uri, input.notebookType, group.viewColumn);
          } else if (input instanceof vscode.TabInputTextDiff) {
            await vscode.commands.executeCommand('vscode.diff', input.original, input.modified, tab.label, { viewColumn: group.viewColumn });
          }
          return;
        }
      }
    }
  }

  private tabKey(tab: vscode.Tab, editorGroupIndex: number): string {
    const input = tab.input as any;
    let uri: vscode.Uri | undefined;
    if (input instanceof vscode.TabInputText) { uri = input.uri; }
    else if (input instanceof vscode.TabInputNotebook) { uri = input.uri; }
    else if (input instanceof vscode.TabInputTextDiff) { uri = input.modified; }
    else if (input instanceof vscode.TabInputCustom) { uri = input.uri; }
    return uri ? uri.toString() : `nonfile:${editorGroupIndex}:${tab.label}`;
  }
}
