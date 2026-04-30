import * as vscode from 'vscode';
import { TabService } from './services/TabService';
import { GroupingService } from './services/GroupingService';
import { DuplicateDetector } from './services/DuplicateDetector';
import { DeferredStore } from './services/DeferredStore';
import { StatusBar } from './providers/StatusBarItem';
import { TabTreeProvider } from './providers/TabTreeProvider';
import { SavedTreeProvider } from './providers/SavedTreeProvider';
import { DashboardPanel } from './providers/DashboardPanel';
import { GroupingStrategy } from './types';
import { openSaved } from './util/openSaved';

export function activate(ctx: vscode.ExtensionContext) {
  const tabs = new TabService();
  const grouping = new GroupingService();
  const dedup = new DuplicateDetector();
  const store = new DeferredStore(ctx);

  const statusBar = new StatusBar(tabs);
  const treeProvider = new TabTreeProvider(tabs, grouping, dedup);
  const savedProvider = new SavedTreeProvider(store);

  ctx.subscriptions.push(
    statusBar,
    vscode.window.registerTreeDataProvider('tabOut.openTabs', treeProvider),
    vscode.window.registerTreeDataProvider('tabOut.savedTabs', savedProvider)
  );

  let refreshTimer: NodeJS.Timeout | undefined;
  const scheduleRefresh = () => {
    if (refreshTimer) { clearTimeout(refreshTimer); }
    refreshTimer = setTimeout(() => {
      statusBar.update();
      treeProvider.refresh();
      DashboardPanel['current']?.scheduleRefresh();
    }, 100);
  };

  ctx.subscriptions.push(
    vscode.window.tabGroups.onDidChangeTabs(scheduleRefresh),
    vscode.window.tabGroups.onDidChangeTabGroups(scheduleRefresh),
    vscode.workspace.onDidChangeConfiguration(e => {
      if (e.affectsConfiguration('tabOut')) { scheduleRefresh(); }
    })
  );

  const getTreeTab = (node: any) => node?.tab;
  const getTreeGroup = (node: any) => node?.group;
  const getTreeSaved = (node: any) => node?.saved;

  ctx.subscriptions.push(
    vscode.commands.registerCommand('tabOut.openDashboard', () => {
      DashboardPanel.show(ctx, tabs, grouping, dedup, store);
    }),
    vscode.commands.registerCommand('tabOut.refresh', () => scheduleRefresh()),
    vscode.commands.registerCommand('tabOut.focusTab', async (idOrNode: any) => {
      const id = typeof idOrNode === 'string' ? idOrNode : getTreeTab(idOrNode)?.id;
      if (id) { await tabs.focus(id); }
    }),
    vscode.commands.registerCommand('tabOut.closeTab', async (idOrNode: any) => {
      const id = typeof idOrNode === 'string' ? idOrNode : getTreeTab(idOrNode)?.id;
      if (id) { await tabs.close([id]); }
    }),
    vscode.commands.registerCommand('tabOut.closeGroup', async (node: any) => {
      const group = getTreeGroup(node);
      if (group) { await tabs.close(group.tabs.map((t: any) => t.id)); }
    }),
    vscode.commands.registerCommand('tabOut.closeDuplicates', async () => {
      const strategy = vscode.workspace.getConfiguration('tabOut').get<GroupingStrategy>('groupingStrategy', 'folder');
      const groups = dedup.mark(grouping.group(tabs.listAll(), strategy));
      const ids = dedup.pickDuplicatesToClose(groups);
      if (ids.length === 0) {
        vscode.window.showInformationMessage('No duplicate tabs found.');
        return;
      }
      await tabs.close(ids);
      vscode.window.showInformationMessage(`Closed ${ids.length} duplicate tab(s).`);
    }),
    vscode.commands.registerCommand('tabOut.saveForLater', async (node?: any) => {
      const tab = getTreeTab(node);
      if (tab?.uri) {
        const snap = tabs.snapshotUntitled(tab.uri);
        await store.add({
          uri: tab.uri,
          label: tab.previewLabel || tab.label,
          content: snap?.content,
          languageId: snap?.languageId
        });
        await tabs.close([tab.id]);
        return;
      }
      const active = vscode.window.activeTextEditor;
      if (active) {
        const uri = active.document.uri.toString();
        const isUntitled = active.document.uri.scheme === 'untitled';
        const label = isUntitled
          ? (active.document.lineAt(0).text.trim().slice(0, 40) || active.document.fileName)
          : (active.document.fileName.split(/[\\/]/).pop() ?? active.document.fileName);
        await store.add({
          uri,
          label,
          content: isUntitled ? active.document.getText() : undefined,
          languageId: isUntitled ? active.document.languageId : undefined
        });
        await vscode.commands.executeCommand('workbench.action.closeActiveEditor');
      }
    }),
    vscode.commands.registerCommand('tabOut.saveGroupForLater', async (node: any) => {
      const group = getTreeGroup(node);
      if (!group) { return; }
      const closeIds: string[] = [];
      for (const t of group.tabs) {
        if (t.uri) {
          const snap = tabs.snapshotUntitled(t.uri);
          await store.add({
            uri: t.uri,
            label: t.previewLabel || t.label,
            content: snap?.content,
            languageId: snap?.languageId
          });
          closeIds.push(t.id);
        }
      }
      if (closeIds.length) { await tabs.close(closeIds); }
    }),
    vscode.commands.registerCommand('tabOut.restoreSaved', async (idOrNode: any) => {
      const id = typeof idOrNode === 'string' ? idOrNode : getTreeSaved(idOrNode)?.id;
      const saved = store.getAll().find(s => s.id === id);
      if (saved) { await openSaved(saved); }
    }),
    vscode.commands.registerCommand('tabOut.completeSaved', async (idOrNode: any) => {
      const id = typeof idOrNode === 'string' ? idOrNode : getTreeSaved(idOrNode)?.id;
      if (id) { await store.complete(id); }
    }),
    vscode.commands.registerCommand('tabOut.removeSaved', async (idOrNode: any) => {
      const id = typeof idOrNode === 'string' ? idOrNode : getTreeSaved(idOrNode)?.id;
      if (id) { await store.remove(id); }
    }),
    vscode.commands.registerCommand('tabOut.switchGrouping', async () => {
      const picks: { label: string; value: GroupingStrategy }[] = [
        { label: 'By Folder',       value: 'folder' },
        { label: 'By File Type',    value: 'fileType' },
        { label: 'By Editor Group', value: 'editorGroup' },
        { label: 'By Recency',      value: 'recency' }
      ];
      const choice = await vscode.window.showQuickPick(picks, { placeHolder: 'Choose a grouping strategy' });
      if (choice) {
        await vscode.workspace.getConfiguration('tabOut').update('groupingStrategy', choice.value, vscode.ConfigurationTarget.Global);
      }
    })
  );
}

export function deactivate() {}
