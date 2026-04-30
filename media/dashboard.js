(function () {
  window.addEventListener('error', (e) => console.error('[TabOut] error:', e.message, e.filename, e.lineno));
  const vscode = acquireVsCodeApi();
  const MAX_PER_CARD = 8;

  const $ = (id) => document.getElementById(id);
  const escape = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  let state = null;
  const expanded = new Set();

  function render() {
    if (!state) return;

    $('greeting').textContent = state.greeting;
    $('dateDisplay').textContent = state.dateDisplay;
    $('tabCount').textContent = `${state.totalTabs} tab${state.totalTabs === 1 ? '' : 's'}`;
    $('groupCount').textContent = `${state.totalEditorGroups} editor group${state.totalEditorGroups === 1 ? '' : 's'}`;
    $('footerCount').textContent = `${state.totalTabs} open tab${state.totalTabs === 1 ? '' : 's'}`;
    $('strategySelect').value = state.strategy;

    renderCards();
    renderSaved();
  }

  function renderCards() {
    const root = $('tabsColumn');
    if (state.groups.length === 0) {
      root.innerHTML = `<div class="empty-state"><div class="check">✓</div><p>Inbox zero, but for tabs. You're free.</p></div>`;
      return;
    }
    root.innerHTML = state.groups.map(cardHtml).join('');
  }

  function cardHtml(group) {
    const hasDupes = group.duplicateCount > 0;
    const hasDirty = group.kind === 'dirty';
    const classes = [
      'card',
      `kind-${group.kind}`,
      hasDupes ? 'has-duplicates' : '',
      hasDirty ? 'has-dirty' : ''
    ].filter(Boolean).join(' ');

    const isExpanded = expanded.has(group.id);
    const visibleTabs = isExpanded ? group.tabs : group.tabs.slice(0, MAX_PER_CARD);
    const hiddenCount = group.tabs.length - visibleTabs.length;

    const chips = visibleTabs.map(t => chipHtml(t, group)).join('');
    const more = hiddenCount > 0
      ? `<li class="more-row" data-action="expand" data-group-id="${escape(group.id)}">+ ${hiddenCount} more</li>`
      : '';

    const dupBadge = hasDupes ? `<span class="card-dupe-badge">${group.duplicateCount} dup</span>` : '';
    const actions = [];
    actions.push(`<button class="btn" data-action="close-group" data-group-id="${escape(group.id)}">Close all ${group.tabs.length}</button>`);
    if (hasDupes) {
      actions.push(`<button class="btn warn" data-action="close-dupes" data-group-id="${escape(group.id)}">Close ${group.duplicateCount} duplicate${group.duplicateCount > 1 ? 's' : ''}</button>`);
    }
    if (group.kind !== 'pinned') {
      actions.push(`<button class="btn" data-action="save-group" data-group-id="${escape(group.id)}">Save all</button>`);
    }

    return `
      <div class="${classes}" data-group-id="${escape(group.id)}">
        <div class="card-header">
          <div class="card-title">${escape(group.label)} ${dupBadge}</div>
          <div class="card-count">${group.tabs.length} tab${group.tabs.length === 1 ? '' : 's'}</div>
        </div>
        <ul class="chip-list">
          ${chips}
          ${more}
        </ul>
        <div class="card-actions">${actions.join('')}</div>
      </div>
    `;
  }

  function dirOnly(rel, label) {
    if (!rel) return '';
    const parts = rel.split(/[\\/]/);
    if (parts.length <= 1) return '';
    if (parts[parts.length - 1] === label) parts.pop();
    return parts.join('/');
  }

  function chipHtml(tab, group) {
    const isDup = tab.uri && state.groups.some(g =>
      g.tabs.some(t => t !== tab && t.uri === tab.uri));
    const mods = [];
    if (tab.isDirty) mods.push(`<span class="chip-modifier" title="Unsaved">D</span>`);
    if (tab.isPinned && group.kind !== 'pinned') mods.push(`<span class="chip-modifier" title="Pinned">P</span>`);
    const dir = dirOnly(tab.relativePath, tab.label);
    const meta = dir ? `<span class="chip-meta">${escape(dir)}</span>` : '';

    const actions = tab.uri
      ? `<button class="icon-btn" title="Save for later" data-action="save" data-id="${escape(tab.id)}">★</button>
         <button class="icon-btn danger" title="Close" data-action="close" data-id="${escape(tab.id)}">✕</button>`
      : `<button class="icon-btn danger" title="Close" data-action="close" data-id="${escape(tab.id)}">✕</button>`;

    const display = tab.previewLabel || tab.label;
    const tooltip = tab.previewLabel
      ? `${tab.label} — ${tab.previewLabel}`
      : (tab.relativePath || tab.label);
    return `
      <li class="chip ${tab.isDirty ? 'is-dirty' : ''} ${isDup ? 'is-duplicate' : ''}"
          title="${escape(tooltip)}"
          data-action="focus" data-id="${escape(tab.id)}">
        <span class="chip-label">${escape(display)}</span>
        ${mods.join('')}
        ${meta}
        <span class="chip-actions">${actions}</span>
      </li>
    `;
  }

  function renderSaved() {
    const active = state.saved.active;
    const archived = state.saved.archived;
    const activeRoot = $('savedActive');
    const archivedRoot = $('savedArchived');

    activeRoot.innerHTML = active.length === 0
      ? `<div class="saved-empty">Nothing saved. Living in the moment.</div>`
      : active.map(savedRowHtml).join('');

    archivedRoot.innerHTML = archived.length === 0
      ? `<div class="saved-empty">No archived items.</div>`
      : archived.map(savedRowHtml).join('');

    $('archiveLabel').textContent = `Archive (${archived.length})`;
  }

  function savedRowHtml(s) {
    const isCompleted = s.completed;
    return `
      <div class="saved-item ${isCompleted ? 'completed' : ''}" data-id="${escape(s.id)}">
        <input type="checkbox" data-action="toggle-saved" data-id="${escape(s.id)}" ${isCompleted ? 'checked' : ''}>
        <div class="saved-main">
          <span class="saved-link" data-action="open-saved" data-id="${escape(s.id)}">${escape(s.label)}</span>
          <div class="saved-meta">saved ${escape(s._ago || '')}</div>
        </div>
        <button class="icon-btn danger" title="Remove" data-action="remove-saved" data-id="${escape(s.id)}">✕</button>
      </div>
    `;
  }

  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 2000);
  }

  document.addEventListener('click', (e) => {
    const target = e.target.closest('[data-action]');
    if (!target) return;
    const action = target.dataset.action;
    const id = target.dataset.id;
    const groupId = target.dataset.groupId;

    switch (action) {
      case 'focus':
        if (e.target.closest('[data-action="save"]') || e.target.closest('[data-action="close"]')) return;
        vscode.postMessage({ type: 'focusTab', id });
        break;
      case 'close':
        vscode.postMessage({ type: 'closeTab', id });
        showToast('Tab closed');
        break;
      case 'save':
        vscode.postMessage({ type: 'saveForLater', id });
        showToast('Saved for later');
        break;
      case 'expand':
        expanded.add(groupId);
        renderCards();
        break;
      case 'close-group': {
        const group = state.groups.find(g => g.id === groupId);
        if (group) {
          vscode.postMessage({ type: 'closeGroup', ids: group.tabs.map(t => t.id) });
          showToast(`Closed ${group.tabs.length} tabs`);
        }
        break;
      }
      case 'close-dupes':
        vscode.postMessage({ type: 'closeDuplicates', groupId });
        showToast('Closed duplicates');
        break;
      case 'save-group':
        vscode.postMessage({ type: 'saveGroupForLater', groupId });
        showToast('Saved group');
        break;
      case 'open-saved':
        vscode.postMessage({ type: 'openSaved', id });
        break;
      case 'remove-saved':
        vscode.postMessage({ type: 'removeSaved', id });
        break;
    }
  });

  document.addEventListener('change', (e) => {
    const target = e.target;
    if (target.dataset?.action === 'toggle-saved') {
      const id = target.dataset.id;
      vscode.postMessage({ type: target.checked ? 'completeSaved' : 'uncompleteSaved', id });
    }
    if (target.id === 'strategySelect') {
      vscode.postMessage({ type: 'setStrategy', strategy: target.value });
    }
  });

  $('archiveToggle').addEventListener('click', () => {
    const pane = $('archivePane');
    pane.classList.toggle('hidden');
    $('archiveToggle').classList.toggle('open');
  });

  $('archiveSearch').addEventListener('input', (e) => {
    const q = e.target.value.toLowerCase().trim();
    const all = state.saved.archived;
    const filtered = q
      ? all.filter(s => s.label.toLowerCase().includes(q) || (s.uri || '').toLowerCase().includes(q))
      : all;
    $('savedArchived').innerHTML = filtered.length
      ? filtered.map(savedRowHtml).join('')
      : `<div class="saved-empty">No results.</div>`;
  });

  $('refreshBtn').addEventListener('click', () => vscode.postMessage({ type: 'ready' }));

  window.addEventListener('message', (e) => {
    const msg = e.data;
    if (msg.type === 'state') {
      state = msg.payload;
      try { render(); }
      catch (err) { console.error('[TabOut] render error:', err); }
    }
  });

  vscode.postMessage({ type: 'ready' });
})();
