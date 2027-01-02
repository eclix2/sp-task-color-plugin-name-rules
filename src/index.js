import { PALETTE, colorCss } from './colors.js';
import { createController } from './controller.js';
import { registerColorMenu } from './menu.js';
import { createMenuSwatches } from './menu-swatches.js';
import english from '../i18n/en.json';
import { createAutomation } from './automation.js';
import { registerSettings } from './settings-dialog.js';
import { createView } from './view.js';

const api = PluginAPI;
const RESTORE_ACTIONS = new Set(['[Task Shared] restoreTask', '[Task Shared] restoreDeletedTask']);
const OTHER_TASK_ACTIONS = new Set([
  '[Task] Add SubTask',
  '[Task] Update multiple Tasks (simple)',
  '[Task] Remove Tags from all Tasks',
  '[Tag] Delete Tag',
  '[Tag] Delete multiple Tags',
]);
// The packaged Windows host can initialize an installed plugin twice. Release
// any prior instance's resources before taking ownership of this namespace.
const lifecycleKey = Symbol.for('rule-based-task-colors.lifecycle');
globalThis[lifecycleKey]?.();
let alive = true;
const translate = (key) => {
  const text = api.translate(key);
  return text && text !== key ? text : english[key] || key;
};
const facade = {
  getTasks: () => api.getTasks(),
  getAllTags: () => api.getAllTags(),
  getAllProjects: () => api.getAllProjects(),
  loadSyncedData: (key) => api.loadSyncedData(key),
  persistDataSynced: (value, key) => api.persistDataSynced(value, key),
  showSnack: (cfg) => api.showSnack(cfg),
  openDialog: (cfg) => api.openDialog(cfg),
  getDayContext: api.getDayContext ? () => api.getDayContext() : undefined,
  getAppState: () => api.getAppState(),
  translate,
};
const style = document.createElement('style');
style.id = 'rule-based-task-colors-styles';
document.head.append(style);
// One color changes one line, but the whole stylesheet is replaced. During a
// bulk action, that is done at most twenty times a second.
let paintTimer;
const controller = createController(facade, (colors, hand) => {
  paintTimer ??= setTimeout(() => {
    paintTimer = undefined;
    if (alive) view.setColors(colors, hand);
  }, 50);
});
const automation = createAutomation(facade, controller);
// The app cannot remove a sidebar link, so switching it off needs a restart.
let linked = false;
const addSidebarLink = () => {
  if (linked) return;
  linked = true;
  api.registerMenuEntry({
    label: translate('sidebarLink'),
    icon: 'palette',
    // The app keeps the first link when it starts the plugin twice, so the link
    // has to find the instance that is running.
    onClick: () => globalThis[lifecycleKey]?.openSettings(),
  });
};
const view = createView(facade, automation.loadRules, (colors, look, { sidebar, menu: inMenu }) => {
  if (!alive) return;
  if (sidebar) addSidebarLink();
  menuSwatches.show(inMenu);
  const css = colorCss(colors, CSS.escape, look);
  if (style.textContent !== css) style.textContent = css;
});
let viewTimer;
let dataTimer;
const scheduleView = () => {
  if (!alive) return;
  clearTimeout(viewTimer);
  viewTimer = setTimeout(() => view.refresh().catch(() => {}), 80);
};
// A task becomes overdue without any event, also after the computer wakes up.
let clock;
const tick = () => {
  if (view.needsClock) scheduleView();
  clock = setTimeout(tick, 60000);
};
clock = setTimeout(tick, 60000);
let automationTimer;
let recheckAll = false;
const scheduleAutomation = (all = false) => {
  if (!alive) return;
  recheckAll ||= all;
  scheduleView();
  clearTimeout(automationTimer);
  automationTimer = setTimeout(() => {
    const all = recheckAll;
    recheckAll = false;
    automation.refresh(all).catch(() => {
      if (alive) api.showSnack({ msg: translate('error'), type: 'ERROR' });
    });
  }, 80);
};
const openSettings = registerSettings({ ...facade, registerConfigHandler: fn => api.registerConfigHandler(fn) }, automation, document, () => alive, scheduleView);
// Lets another plugin on this device ask which swatch a task shows: its name in
// PALETTE, or null for no color or a custom one. Sliders do not change the answer.
// Documented in the README, so the symbol and the returned names must not change.
const lookupKey = Symbol.for('rule-based-task-colors.lookup');
const lookup = (taskId) => {
  const color = view.get(taskId);
  return PALETTE.find(([, hex]) => hex === color)?.[0] ?? null;
};
globalThis[lookupKey] = lookup;
const cleanup = () => {
  alive = false;
  controller.stop();
  automation.stop();
  view.stop();
  menuSwatches.stop();
  clearTimeout(automationTimer);
  clearTimeout(viewTimer);
  clearTimeout(paintTimer);
  clearTimeout(dataTimer);
  clearTimeout(clock);
  style.remove();
  if (globalThis[lookupKey] === lookup) delete globalThis[lookupKey];
  if (globalThis[lifecycleKey] === cleanup) delete globalThis[lifecycleKey];
};
cleanup.openSettings = openSettings;
globalThis[lifecycleKey] = cleanup;
api.onUnload(cleanup);
const menu = registerColorMenu(
  {
    ...facade,
    registerTaskContextMenuEntry: (cfg) => api.registerTaskContextMenuEntry(cfg),
  },
  { getColor: view.get, setColor: (id, color) => automation.manual(id, color) },
  document,
  () => alive,
);
const menuSwatches = createMenuSwatches({
  doc: document,
  t: translate,
  getColor: view.get,
  getTasks: () => api.getTasks(),
  getSelectedTask: () => api.getSelectedTask(),
  pick: menu.apply,
  pickCustom: menu.open,
});
// The host updates its translator before delivering this hook. Registering the
// same IDs replaces their labels; it does not duplicate actions or lose state.
api.registerHook(api.Hooks.LANGUAGE_CHANGE, () => menu.refresh());
api.registerHook(api.Hooks.PERSISTED_DATA_CHANGED, () => { controller.schedule(true); scheduleAutomation(true); });
api.registerHook(api.Hooks.ANY_TASK_UPDATE, () => { controller.schedule(false); scheduleAutomation(); });
api.registerHook(api.Hooks.WORK_CONTEXT_CHANGE, () => controller.schedule(false));
// Newer hosts only. They also report changes that arrive by sync.
// DATA_CHANGED fires every second while a task is tracked, so it is slowed down.
// Neither may write: every device gets them for the same change.
if (api.Hooks.DAY_CHANGE) api.registerHook(api.Hooks.DAY_CHANGE, scheduleView);
if (api.Hooks.DATA_CHANGED) {
  api.registerHook(api.Hooks.DATA_CHANGED, () => {
    if (!alive) return;
    dataTimer ??= setTimeout(() => {
      dataTimer = undefined;
      controller.schedule(false);
      if (view.needsClock) scheduleView();
    }, 5000);
  });
}
// v19.2.0's ANY_TASK_UPDATE excludes restored tasks. Its ACTION hook sends
// the original action object, so only this specific restoration needs a read.
api.registerHook(api.Hooks.ACTION, ({ action }) => {
  if (RESTORE_ACTIONS.has(action?.type)) controller.schedule(false);
  // ANY_TASK_UPDATE also leaves out project moves, bulk edits and tags or
  // projects typed into a title, which all belong to the Task Shared group.
  if (action?.type?.startsWith('[Task Shared]') || OTHER_TASK_ACTIONS.has(action?.type)) scheduleAutomation();
  if (action?.type?.startsWith('[Planner]')) scheduleView();
});
api.onReady(() =>
  Promise.all([controller.refresh(), automation.refresh(), view.refresh()]).catch(() => {
    if (alive) api.showSnack({ msg: translate('error'), type: 'ERROR' });
  }),
);
