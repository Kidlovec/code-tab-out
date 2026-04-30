import { GroupingStrategy, TabGroup, TabInfo } from '../types';

export class GroupingService {
  group(tabs: TabInfo[], strategy: GroupingStrategy): TabGroup[] {
    const pinned = tabs.filter(t => t.isPinned);
    const dirty = tabs.filter(t => !t.isPinned && t.isDirty);
    const rest = tabs.filter(t => !t.isPinned && !t.isDirty);

    const groups: TabGroup[] = [];
    if (pinned.length) {
      groups.push({ id: '__pinned__', label: 'Pinned', kind: 'pinned', tabs: pinned, duplicateCount: 0 });
    }
    if (dirty.length) {
      groups.push({ id: '__dirty__', label: 'Dirty (unsaved)', kind: 'dirty', tabs: dirty, duplicateCount: 0 });
    }
    groups.push(...this.groupByStrategy(rest, strategy));
    return groups;
  }

  private groupByStrategy(tabs: TabInfo[], strategy: GroupingStrategy): TabGroup[] {
    switch (strategy) {
      case 'folder':      return this.groupBy(tabs, t => t.topFolder || '(root)', 'normal');
      case 'fileType':    return this.groupBy(tabs, t => t.extension ? `.${t.extension}` : '(no ext)', 'normal');
      case 'editorGroup': return this.groupBy(tabs, t => `Group ${t.editorGroupIndex + 1}`, 'normal');
      case 'recency':     return this.groupByRecency(tabs);
    }
  }

  private groupBy(tabs: TabInfo[], keyFn: (t: TabInfo) => string, kind: TabGroup['kind']): TabGroup[] {
    const map = new Map<string, TabInfo[]>();
    for (const t of tabs) {
      const k = keyFn(t);
      if (!map.has(k)) { map.set(k, []); }
      map.get(k)!.push(t);
    }
    const groups: TabGroup[] = [];
    for (const [label, ts] of map) {
      groups.push({ id: label, label, kind, tabs: ts, duplicateCount: 0 });
    }
    groups.sort((a, b) => b.tabs.length - a.tabs.length);
    return groups;
  }

  private groupByRecency(tabs: TabInfo[]): TabGroup[] {
    const active = tabs.filter(t => t.isActive);
    const others = tabs.filter(t => !t.isActive);
    const groups: TabGroup[] = [];
    if (active.length) {
      groups.push({ id: 'active', label: 'Active', kind: 'normal', tabs: active, duplicateCount: 0 });
    }
    if (others.length) {
      groups.push({ id: 'others', label: 'Background', kind: 'normal', tabs: others, duplicateCount: 0 });
    }
    return groups;
  }
}
