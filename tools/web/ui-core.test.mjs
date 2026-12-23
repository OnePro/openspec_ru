import { test } from 'node:test';
import assert from 'node:assert/strict';
import core from './ui-core.cjs';

const { parseRoute, formatRoute, changeRoute, specRoute } = core;

test('3.1 route: восстанавливает изменение, вкладку и вложенную спецификацию', () => {
  assert.deepEqual(parseRoute('#view=board&change=add-auth&tab=tasks'), {
    view: 'board',
    change: 'add-auth',
    tab: 'tasks',
    spec: '',
    requirement: '',
    scenario: '',
  });
  const hash = specRoute('identity/user auth', 'R12', 'S2');
  const route = parseRoute(hash);
  assert.equal(route.view, 'specs');
  assert.equal(route.spec, 'identity/user auth');
  assert.equal(route.requirement, 'R12');
  assert.equal(route.scenario, 'S2');
  assert.equal(parseRoute(hash).change, '');
});

test('3.1 route: игнорирует устаревшие параметры и невалидные индексы', () => {
  const route = parseRoute('#view=unknown&change=demo&obsolete=value');
  assert.equal(route.view, 'board');
  assert.equal(route.change, 'demo');
  assert.equal(route.tab, 'proposal');
  assert.equal(parseRoute('#view=specs&spec=demo&requirement=R0&scenario=nope').requirement, '');
  assert.equal(parseRoute('#view=specs&spec=demo&requirement=R2&scenario=nope').scenario, '');
  assert.equal(formatRoute({ view: 'board', change: 'demo', tab: 'tasks', obsolete: 'x' }), changeRoute('demo', 'tasks'));
});

test('4.1 changes: комбинирует поиск, схему, задачи и готовность к архивации', () => {
  const changes = [
    { id: 'alpha', schema: 'spec-driven', hay: 'alpha oauth', files: { tasks: '- [x] 1.1 Готово' }, readyToArchive: true, pct: 100 },
    { id: 'beta', schema: 'custom', hay: 'beta oauth', files: { tasks: null }, readyToArchive: false, pct: 0 },
    { id: 'gamma', schema: 'custom', hay: 'gamma other', files: { tasks: '- [ ] 1.1 Работа' }, readyToArchive: false, pct: 0 },
  ];
  assert.deepEqual(core.filterAndSortChanges(changes, { query: 'oauth', schema: 'custom', tasks: 'without', ready: 'not-ready' }).map((c) => c.id), ['beta']);
  assert.deepEqual(core.filterAndSortChanges(changes, { tasks: 'with', ready: 'ready' }).map((c) => c.id), ['alpha']);
});

test('4.1 changes: сортирует даты с пустыми значениями и стабильным именем', () => {
  const changes = [
    { id: 'zeta', created: null, updatedAt: null, pct: 10 },
    { id: 'beta', created: '2026-01-01', updatedAt: '2026-01-02T00:00:00Z', pct: 50 },
    { id: 'alpha', created: '2026-01-01', updatedAt: '2026-01-02T00:00:00Z', pct: 50 },
  ];
  assert.deepEqual(core.filterAndSortChanges(changes, { sortBy: 'created' }).map((c) => c.id), ['alpha', 'beta', 'zeta']);
  assert.deepEqual(core.filterAndSortChanges(changes, { sortBy: 'updated' }).map((c) => c.id), ['alpha', 'beta', 'zeta']);
  assert.deepEqual(core.filterAndSortChanges(changes, { sortBy: 'progress' }).map((c) => c.id), ['alpha', 'beta', 'zeta']);
  assert.deepEqual(core.filterAndSortChanges(changes, { sortBy: 'name' }).map((c) => c.id), ['alpha', 'beta', 'zeta']);
});

test('return to work: автоматически выбирает единственную выполненную задачу', () => {
  const task = { ref: 4, done: true, text: 'Единственная' };
  const plan = core.returnToWorkPlan({ status: 'done', archived: null, done: 1, total: 1, groups: [{ items: [task] }] });
  assert.equal(plan.mode, 'single');
  assert.equal(plan.task, task);
});

test('return to work: предлагает выбор среди выполненных задач', () => {
  const groups = [{ items: [{ ref: 2, done: true }, { ref: 3, done: true }, { ref: 4, done: false }] }];
  const plan = core.returnToWorkPlan({ status: 'done', archived: null, done: 2, total: 2, taskGroups: groups });
  assert.equal(plan.mode, 'choose');
  assert.deepEqual(plan.tasks.map((task) => task.ref), [2, 3]);
});

test('return to work: отклоняет архив, незавершённые изменения и пустой список задач', () => {
  const done = { status: 'done', archived: null, done: 1, total: 1, groups: [{ items: [{ ref: 1, done: true }] }] };
  assert.equal(core.returnToWorkPlan({ ...done, archived: '2026-01-01' }).mode, 'unavailable');
  assert.equal(core.returnToWorkPlan({ ...done, status: 'progress' }).mode, 'unavailable');
  assert.equal(core.returnToWorkPlan({ ...done, done: 0, total: 0, groups: [] }).mode, 'unavailable');
  assert.equal(core.returnToWorkPlan({ ...done, done: 0, status: 'done' }).mode, 'unavailable');
});

test('3.3 validation links: преобразует индексы требований и сценариев', () => {
  assert.equal(core.validationIssueRoute({ type: 'spec', id: 'demo' }, { path: 'requirements[0].scenarios[1]' }), '#view=specs&spec=demo&requirement=R1&scenario=S2');
  assert.equal(core.validationIssueRoute({ type: 'spec', id: 'nested/cap' }, { path: 'requirements[2]' }), '#view=specs&spec=nested%2Fcap&requirement=R3');
  assert.equal(core.validationIssueRoute({ type: 'change', id: 'demo' }, { path: 'file' }), '#view=board&change=demo&tab=proposal');
  assert.equal(core.validationIssueRoute({ type: 'change', id: 'demo' }, { path: 'requirements[0]' }), '#view=board&change=demo&tab=specs');
});
