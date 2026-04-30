import * as vscode from 'vscode';
import { SavedTab } from '../types';

export async function openSaved(saved: SavedTab): Promise<void> {
  try {
    if (saved.content !== undefined) {
      const doc = await vscode.workspace.openTextDocument({
        content: saved.content,
        language: saved.languageId
      });
      await vscode.window.showTextDocument(doc);
    } else {
      const doc = await vscode.workspace.openTextDocument(vscode.Uri.parse(saved.uri));
      await vscode.window.showTextDocument(doc);
    }
  } catch {
    vscode.window.showErrorMessage(`Cannot open saved tab: ${saved.label}`);
  }
}
