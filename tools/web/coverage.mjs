const OPERATIONS = new Set(['ADDED', 'MODIFIED', 'REMOVED', 'RENAMED']);
const normalizeTitle = (title) => String(title || '').trim().replace(/\s+/g, ' ').toLowerCase();

export function parseDeltaRequirements(source) {
  const entries = [];
  let operation = null;
  let sectionHasContent = false;
  let sectionEntryCount = 0;
  const finishSection = () => {
    if (operation === 'UNKNOWN' || (operation && sectionHasContent && sectionEntryCount === 0)) {
      entries.push({ operation: 'UNKNOWN', title: 'Неразобранный блок' });
    }
  };
  for (const line of String(source || '').split('\n')) {
    const section = line.match(/^##\s+([A-Z]+)\s+Requirements\s*$/i);
    if (section) {
      finishSection();
      operation = section[1].toUpperCase();
      if (!OPERATIONS.has(operation)) operation = 'UNKNOWN';
      sectionHasContent = false;
      sectionEntryCount = 0;
      continue;
    }
    if (/^##\s/.test(line)) {
      finishSection();
      operation = null;
      continue;
    }
    if (!operation) continue;
    if (line.trim()) sectionHasContent = true;
    const requirement = line.match(/^###\s+Requirement:\s*(.+)$/i);
    if (requirement && operation !== 'RENAMED' && operation !== 'UNKNOWN') {
      entries.push({ operation, title: requirement[1].trim() });
      sectionEntryCount++;
      continue;
    }
    const from = line.match(/^\s*(?:[-*]\s+)?FROM:\s*(.+)$/i);
    if (from && operation === 'RENAMED') {
      const title = from[1].trim().replace(/^`|`$/g, '').replace(/^###\s+Requirement:\s*/i, '');
      entries.push({ operation, title, to: '' });
      sectionEntryCount++;
      continue;
    }
    const to = line.match(/^\s*(?:[-*]\s+)?TO:\s*(.+)$/i);
    if (to && operation === 'RENAMED' && entries.length) {
      entries.at(-1).to = to[1].trim().replace(/^`|`$/g, '').replace(/^###\s+Requirement:\s*/i, '');
      continue;
    }
  }
  finishSection();
  return entries;
}

export function buildCoverage(state) {
  const rows = new Map();
  const ensure = (cap) => {
    if (!rows.has(cap)) rows.set(cap, { cap, hasMain: false, reqCount: 0, changes: [], conflicts: [] });
    return rows.get(cap);
  };
  for (const spec of state.specs) {
    const row = ensure(spec.cap);
    row.hasMain = true;
    row.path = spec.path;
    row.reqCount = (spec.src.match(/^###\s+Requirement:/gim) || []).length;
  }
  const conflicts = new Map();
  for (const change of state.changes.filter((item) => !item.archived)) {
    for (const spec of change.specFiles) {
      const row = ensure(spec.cap);
      const operations = parseDeltaRequirements(spec.src);
      row.changes.push({ id: change.id, folder: change.folder, path: spec.path, operations });
      for (const entry of operations) {
        if (entry.operation === 'UNKNOWN') continue;
        const titles = [entry.title, ...(entry.to ? [entry.to] : [])];
        for (const title of titles) {
          const key = `${spec.cap}\0${normalizeTitle(title)}`;
          if (!conflicts.has(key)) conflicts.set(key, []);
          conflicts.get(key).push({ cap: spec.cap, title, change: change.id, operation: entry.operation });
        }
      }
    }
  }
  for (const refs of conflicts.values()) {
    const changeIds = [...new Set(refs.map((ref) => ref.change))];
    if (changeIds.length < 2) continue;
    const conflict = { cap: refs[0].cap, title: refs[0].title, changes: changeIds, operations: refs };
    ensure(refs[0].cap).conflicts.push(conflict);
  }
  return [...rows.values()].sort((a, b) => a.cap.localeCompare(b.cap));
}
