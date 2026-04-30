import * as vscode from 'vscode';
import { TabService } from '../services/TabService';

export class StatusBar {
  private item: vscode.StatusBarItem;

  constructor(private tabs: TabService) {
    this.item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    this.item.command = 'tabOut.openDashboard';
    this.item.tooltip = 'Open Tab Out Dashboard';
    this.update();
    this.item.show();
  }

  update(): void {
    const count = this.tabs.listAll().length;
    this.item.text = `$(files) ${count}`;
    if (count >= 21) {
      this.item.backgroundColor = new vscode.ThemeColor('statusBarItem.errorBackground');
    } else if (count >= 11) {
      this.item.backgroundColor = new vscode.ThemeColor('statusBarItem.warningBackground');
    } else {
      this.item.backgroundColor = undefined;
    }
  }

  dispose(): void {
    this.item.dispose();
  }
}
