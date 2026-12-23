(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.OpenSpecUiCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function parseRoute(hash) {
    const params = new URLSearchParams(String(hash || '').replace(/^#/, ''));
    const requestedView = params.get('view');
    const view = ['board', 'specs', 'coverage', 'validation'].includes(requestedView) ? requestedView : 'board';
    const requirement = params.get('requirement') || '';
    const scenario = params.get('scenario') || '';
    return {
      view,
      change: view === 'board' ? params.get('change') || '' : '',
      tab: view === 'board' ? params.get('tab') || 'proposal' : 'proposal',
      spec: view === 'specs' ? params.get('spec') || '' : '',
      requirement: view === 'specs' && /^R[1-9]\d*$/.test(requirement) ? requirement : '',
      scenario: view === 'specs' && /^S[1-9]\d*$/.test(scenario) ? scenario : '',
    };
  }

  function formatRoute(route) {
    const normalized = parseRoute(new URLSearchParams(route).toString());
    const params = new URLSearchParams({ view: normalized.view });
    if (normalized.view === 'board' && normalized.change) {
      params.set('change', normalized.change);
      params.set('tab', normalized.tab);
    }
    if (normalized.view === 'specs') {
      if (normalized.spec) params.set('spec', normalized.spec);
      if (normalized.requirement) params.set('requirement', normalized.requirement);
      if (normalized.scenario) params.set('scenario', normalized.scenario);
    }
    return `#${params.toString()}`;
  }

  function changeRoute(change, tab = 'proposal') {
    return formatRoute({ view: 'board', change, tab });
  }

  function specRoute(spec, requirement = '', scenario = '') {
    return formatRoute({ view: 'specs', spec, requirement, scenario });
  }

  function filterAndSortChanges(changes, options = {}) {
    const needle = String(options.query || '').trim().toLowerCase();
    const filtered = changes.filter((change) => {
      if (needle && !String(change.hay || change.id).toLowerCase().includes(needle)) return false;
      if (options.schema && options.schema !== 'all' && change.schema !== options.schema) return false;
      const hasTasks = change.files ? change.files.tasks !== null && change.files.tasks !== undefined : change.total > 0;
      if (options.tasks === 'with' && !hasTasks) return false;
      if (options.tasks === 'without' && hasTasks) return false;
      if (options.ready === 'ready' && !change.readyToArchive) return false;
      if (options.ready === 'not-ready' && change.readyToArchive) return false;
      return true;
    });
    const time = (value) => {
      const parsed = Date.parse(value || '');
      return Number.isNaN(parsed) ? 0 : parsed;
    };
    const compareName = (a, b) => String(a.id).localeCompare(String(b.id), 'ru');
    const sortBy = options.sortBy || 'updated';
    filtered.sort((a, b) => {
      let result = 0;
      if (sortBy === 'name') result = compareName(a, b);
      if (sortBy === 'created') result = time(b.created) - time(a.created);
      if (sortBy === 'progress') result = (b.pct || 0) - (a.pct || 0);
      if (sortBy === 'updated') result = time(b.updatedAt) - time(a.updatedAt);
      return result || compareName(a, b);
    });
    return filtered;
  }

  function returnToWorkPlan(change) {
    const groups = change?.groups || change?.taskGroups || [];
    const tasks = groups.flatMap((group) => group.items || []).filter((task) => task.done);
    if (!change || change.archived || change.status !== 'done' || !change.total || change.done !== change.total || !tasks.length) {
      return { mode: 'unavailable', tasks: [] };
    }
    return tasks.length === 1
      ? { mode: 'single', tasks, task: tasks[0] }
      : { mode: 'choose', tasks };
  }

  function validationIssueRoute(item, issue) {
    const path = String(issue?.path || '');
    const requirementMatch = path.match(/requirements\[(\d+)\]/);
    const scenarioMatch = path.match(/scenarios\[(\d+)\]/);
    const requirement = requirementMatch ? `R${Number(requirementMatch[1]) + 1}` : '';
    const scenario = scenarioMatch ? `S${Number(scenarioMatch[1]) + 1}` : '';
    if (item?.type === 'spec') return specRoute(item.id, requirement, scenario);
    if (item?.type === 'change') return changeRoute(item.id, path.includes('spec') || requirement ? 'specs' : 'proposal');
    return '#view=board';
  }

  return { parseRoute, formatRoute, changeRoute, specRoute, filterAndSortChanges, returnToWorkPlan, validationIssueRoute };
});
