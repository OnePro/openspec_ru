function snippet(source, query) {
  const index = source.toLowerCase().indexOf(query.toLowerCase());
  if (index < 0) return '';
  const start = Math.max(0, index - 60);
  const end = Math.min(source.length, index + query.length + 100);
  return `${start ? '…' : ''}${source.slice(start, end).replace(/\s+/g, ' ').trim()}${end < source.length ? '…' : ''}`;
}

function matches(source, query) {
  return String(source || '').toLowerCase().includes(query.toLowerCase());
}

export function searchProjectSnapshot(state, { query, scope = 'all', limit = 50 }) {
  const q = String(query || '').trim();
  if (!q) return [];
  const results = [];
  const push = (result) => {
    if (results.length < limit) results.push(result);
  };
  const includeChanges = scope === 'all' || scope === 'changes' || scope === 'tasks';
  const includeSpecs = scope === 'all' || scope === 'specs';

  if (includeChanges) {
    for (const change of state.changes) {
      if (scope !== 'tasks' && matches(change.id, q)) {
        push({ type: 'change', id: change.id, folder: change.folder, path: change.dirPath, snippet: change.id });
      }
      for (const [artifact, source] of Object.entries(change.files)) {
        if (!source || !matches(source, q)) continue;
        if (scope === 'tasks' && artifact !== 'tasks') continue;
        push({ type: 'change', id: change.id, folder: change.folder, path: `${change.dirPath}/${change.artifacts.find((item) => item.id === artifact)?.file || `${artifact}.md`}`, snippet: snippet(source, q) });
      }
      if (scope !== 'tasks') {
        for (const spec of change.specFiles) {
          if (matches(spec.src, q)) push({ type: 'change', id: change.id, folder: change.folder, cap: spec.cap, tab: 'specs', path: spec.path, snippet: snippet(spec.src, q) });
        }
      }
    }
  }
  if (includeSpecs) {
    for (const spec of state.specs) {
      if (matches(spec.cap, q)) push({ type: 'spec', id: spec.cap, cap: spec.cap, path: spec.path, snippet: spec.cap });
      else if (matches(spec.src, q)) push({ type: 'spec', id: spec.cap, cap: spec.cap, path: spec.path, snippet: snippet(spec.src, q) });
    }
  }
  return results;
}
