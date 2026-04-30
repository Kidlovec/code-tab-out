import { TabGroup } from '../types';

export class DuplicateDetector {
  /** Mark groups with duplicate URIs (same file in multiple editor groups). Returns the same array. */
  mark(groups: TabGroup[]): TabGroup[] {
    const uriCounts = new Map<string, number>();
    for (const g of groups) {
      for (const t of g.tabs) {
        if (!t.uri) { continue; }
        uriCounts.set(t.uri, (uriCounts.get(t.uri) ?? 0) + 1);
      }
    }
    for (const g of groups) {
      let dupes = 0;
      for (const t of g.tabs) {
        if (t.uri && (uriCounts.get(t.uri) ?? 0) > 1) {
          dupes++;
        }
      }
      g.duplicateCount = dupes;
    }
    return groups;
  }

  /** Pick tabs to close so each duplicate URI keeps one copy. Prefers keeping active tabs. */
  pickDuplicatesToClose(groups: TabGroup[]): string[] {
    const byUri = new Map<string, TabGroup['tabs']>();
    for (const g of groups) {
      for (const t of g.tabs) {
        if (!t.uri) { continue; }
        if (!byUri.has(t.uri)) { byUri.set(t.uri, []); }
        byUri.get(t.uri)!.push(t);
      }
    }
    const toClose: string[] = [];
    for (const tabs of byUri.values()) {
      if (tabs.length <= 1) { continue; }
      const keepIdx = Math.max(0, tabs.findIndex(t => t.isActive));
      tabs.forEach((t, i) => { if (i !== keepIdx) { toClose.push(t.id); } });
    }
    return toClose;
  }
}
