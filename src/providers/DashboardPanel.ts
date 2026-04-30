import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { TabService } from '../services/TabService';
import { GroupingService } from '../services/GroupingService';
import { DuplicateDetector } from '../services/DuplicateDetector';
import { DeferredStore } from '../services/DeferredStore';
import { DashboardState, GroupingStrategy, TabInfo } from '../types';
import { getDateDisplay, getGreeting, timeAgo } from '../util/format';
import { openSaved } from '../util/openSaved';

export class DashboardPanel {
  private static current: DashboardPanel | undefined;
  private panel: vscode.WebviewPanel;
  private disposables: vscode.Disposable[] = [];
  private refreshTimer: NodeJS.Timeout | undefined;

  static show(
    ctx: vscode.ExtensionContext,
    tabs: TabService,
    grouping: GroupingService,
    dedup: DuplicateDetector,
    store: DeferredStore
  ): DashboardPanel {
    if (DashboardPanel.current) {
      DashboardPanel.current.panel.reveal();
      return DashboardPanel.current;
    }
    const panel = vscode.window.createWebviewPanel(
      'tabOutDashboard', 'Tab Out', vscode.ViewColumn.Active,
      {
        enableScripts: true,
        retainContextWhenHidden: false,
        localResourceRoots: [vscode.Uri.joinPath(ctx.extensionUri, 'media')]
      }
    );
    DashboardPanel.current = new DashboardPanel(panel, ctx, tabs, grouping, dedup, store);
    return DashboardPanel.current;
  }

  private constructor(
    panel: vscode.WebviewPanel,
    private ctx: vscode.ExtensionContext,
    private tabs: TabService,
    private grouping: GroupingService,
    private dedup: DuplicateDetector,
    private store: DeferredStore
  ) {
    this.panel = panel;
    this.panel.webview.html = this.render();

    this.disposables.push(
      this.panel.onDidDispose(() => this.dispose()),
      this.panel.webview.onDidReceiveMessage(m => this.onMessage(m)),
      store.onChange(() => this.postState())
    );

    this.postState();
  }

  scheduleRefresh(): void {
    if (this.refreshTimer) { clearTimeout(this.refreshTimer); }
    this.refreshTimer = setTimeout(() => this.postState(), 100);
  }

  private postState(): void {
    try {
      this.panel.webview.postMessage({ type: 'state', payload: this.buildState() });
    } catch (e) {
      console.error('[TabOut] postState error:', e);
    }
  }

  private buildState(): DashboardState & { greeting: string; dateDisplay: string } {
    const strategy = vscode.workspace.getConfiguration('tabOut').get<GroupingStrategy>('groupingStrategy', 'folder');
    const all = this.tabs.listAll();
    const groups = this.dedup.mark(this.grouping.group(all, strategy));
    const now = new Date();
    const active = this.store.active().map(s => ({ ...s, _ago: timeAgo(s.savedAt, now) }));
    const archived = this.store.archived().map(s => ({ ...s, _ago: timeAgo(s.completedAt ?? s.savedAt, now) }));
    return {
      groups: groups.map(g => ({ ...g, tabs: g.tabs.map(this.stripTab) })),
      totalTabs: all.length,
      totalEditorGroups: vscode.window.tabGroups.all.length,
      strategy,
      saved: { active: active as any, archived: archived as any },
      greeting: getGreeting(now),
      dateDisplay: getDateDisplay(now)
    };
  }

  private stripTab = (t: TabInfo): TabInfo => {
    const { _tab, ...rest } = t;
    return rest;
  };

  private async onMessage(msg: any): Promise<void> {
    switch (msg?.type) {
      case 'ready':         this.postState(); break;
      case 'closeTab':      await this.tabs.close([msg.id]); break;
      case 'focusTab':      await this.tabs.focus(msg.id); break;
      case 'closeGroup':    await this.tabs.close(msg.ids); break;
      case 'closeDuplicates': {
        const strategy = vscode.workspace.getConfiguration('tabOut').get<GroupingStrategy>('groupingStrategy', 'folder');
        const groups = this.dedup.mark(this.grouping.group(this.tabs.listAll(), strategy));
        const target = groups.find(g => g.id === msg.groupId);
        if (target) {
          const ids = this.dedup.pickDuplicatesToClose([target]);
          if (ids.length) { await this.tabs.close(ids); }
        }
        break;
      }
      case 'saveForLater': {
        const strategy = vscode.workspace.getConfiguration('tabOut').get<GroupingStrategy>('groupingStrategy', 'folder');
        const groups = this.grouping.group(this.tabs.listAll(), strategy);
        const all = groups.flatMap(g => g.tabs);
        const tab = all.find(t => t.id === msg.id);
        if (tab?.uri) {
          const snap = this.tabs.snapshotUntitled(tab.uri);
          await this.store.add({
            uri: tab.uri,
            label: tab.previewLabel || tab.label,
            content: snap?.content,
            languageId: snap?.languageId
          });
          await this.tabs.close([tab.id]);
        }
        break;
      }
      case 'saveGroupForLater': {
        const strategy = vscode.workspace.getConfiguration('tabOut').get<GroupingStrategy>('groupingStrategy', 'folder');
        const groups = this.grouping.group(this.tabs.listAll(), strategy);
        const target = groups.find(g => g.id === msg.groupId);
        if (target) {
          const closeIds: string[] = [];
          for (const t of target.tabs) {
            if (t.uri) {
              const snap = this.tabs.snapshotUntitled(t.uri);
              await this.store.add({
                uri: t.uri,
                label: t.previewLabel || t.label,
                content: snap?.content,
                languageId: snap?.languageId
              });
              closeIds.push(t.id);
            }
          }
          if (closeIds.length) { await this.tabs.close(closeIds); }
        }
        break;
      }
      case 'completeSaved':   await this.store.complete(msg.id); break;
      case 'uncompleteSaved': await this.store.uncomplete(msg.id); break;
      case 'removeSaved':     await this.store.remove(msg.id); break;
      case 'openSaved': {
        const saved = this.store.getAll().find(s => s.id === msg.id);
        if (saved) {
          await openSaved(saved);
        }
        break;
      }
      case 'setStrategy':
        await vscode.workspace.getConfiguration('tabOut').update('groupingStrategy', msg.strategy, vscode.ConfigurationTarget.Global);
        this.postState();
        break;
    }
  }

  private render(): string {
    const mediaRoot = vscode.Uri.joinPath(this.ctx.extensionUri, 'media');
    const cssUri = this.panel.webview.asWebviewUri(vscode.Uri.joinPath(mediaRoot, 'dashboard.css'));
    const jsUri  = this.panel.webview.asWebviewUri(vscode.Uri.joinPath(mediaRoot, 'dashboard.js'));
    const htmlPath = path.join(mediaRoot.fsPath, 'dashboard.html');
    const nonce = this.makeNonce();
    let html = fs.readFileSync(htmlPath, 'utf8');
    html = html.replace(/\{\{cssUri\}\}/g, cssUri.toString())
               .replace(/\{\{jsUri\}\}/g, jsUri.toString())
               .replace(/\{\{cspSource\}\}/g, this.panel.webview.cspSource)
               .replace(/\{\{nonce\}\}/g, nonce);
    return html;
  }

  private makeNonce(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let out = '';
    for (let i = 0; i < 32; i++) { out += chars[Math.floor(Math.random() * chars.length)]; }
    return out;
  }

  dispose(): void {
    DashboardPanel.current = undefined;
    if (this.refreshTimer) { clearTimeout(this.refreshTimer); }
    this.disposables.forEach(d => d.dispose());
    this.panel.dispose();
  }
}
