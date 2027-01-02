import { isDateRule, matches } from './rules.js';

const pad = (n) => String(n).padStart(2, '0');
const dateStr = (ms) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const addDays = (day, count) => new Date(Date.parse(`${day}T00:00:00Z`) + count * 86400000).toISOString().slice(0, 10);

/**
 * The app's own day, which can start later than midnight (a user setting).
 * `weekStart` (0 = Sunday) is only read when a rule needs it, because the app
 * copies its whole state for that.
 */
export async function readDay(api, { now = Date.now(), needsWeek = false } = {}) {
  let context;
  let config;
  try { context = await api.getDayContext?.(); } catch { /* use the raw setting */ }
  try {
    if (!context || needsWeek) config = (await api.getAppState())?.globalConfig;
  } catch { /* midnight and Monday are the app's defaults */ }
  const weekStart = config?.localization?.firstDayOfWeek ?? 1;
  if (context) return { today: context.todayStr, offset: context.startOfNextDayDiffMs, now, weekStart };
  const misc = config?.misc;
  const [hours, minutes = 0] = String(misc?.startOfNextDayTime ?? misc?.startOfNextDay ?? 0).split(':').map(Number);
  const offset = (hours * 60 + minutes) * 60000 || 0;
  return { today: dateStr(now - offset), offset, now, weekStart };
}

/** Returns a function that lists the periods an unfinished task's dates fall in. */
export function datePeriods(day) {
  if (!day) return () => undefined;
  const { today } = day;
  const [year, month] = today.split('-').map(Number);
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const weekEnd = addDays(today, 6 - ((weekday - day.weekStart + 7) % 7));
  // Every period starts today at the earliest: anything before that is overdue.
  const ranges = {
    today: [today, today],
    tomorrow: [addDays(today, 1), addDays(today, 1)],
    thisWeek: [today, weekEnd],
    // Today is the first of the days, like in the app's own "next 7 days".
    next7Days: [today, addDays(today, 6)],
    nextWeek: [addDays(weekEnd, 1), addDays(weekEnd, 7)],
    thisMonth: [today, new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10)],
    next30Days: [today, addDays(today, 29)],
  };
  const periods = (date, time) => {
    const on = time ? dateStr(time - day.offset) : date;
    if (typeof on !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(on)) return [];
    if (on < today) return ['overdue'];
    return Object.keys(ranges).filter((name) => on >= ranges[name][0] && on <= ranges[name][1]);
  };
  return (task) => {
    if (task.isDone) return undefined;
    return {
      due: periods(task.dueDay, task.dueWithTime),
      // Like the app: a deadline with a time is overdue from that minute.
      deadline: task.deadlineWithTime && task.deadlineWithTime < day.now
        ? ['overdue']
        : periods(task.deadlineDay, task.deadlineWithTime),
    };
  };
}

/**
 * The colors to show. Saved colors are the base. Date rules and colors copied
 * from a parent are worked out here and never saved: they change with the clock
 * or with another task, and every device can work them out for itself.
 */
export function shownColors({ tasks, colors, hand, rules, inherit, day }) {
  const shown = new Map(colors);
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const datesOf = datePeriods(day);
  // `matched` covers rules that are not applied to an older task yet.
  const own = (task) => {
    const saved = colors.get(task.id);
    if (hand.has(task.id)) return { color: saved, final: true };
    const dates = datesOf(task);
    const first = rules.find((rule) => matches(rule, task, dates));
    if (isDateRule(first)) return { color: first.color };
    return { color: saved || rules.find((rule) => isDateRule(rule) && matches(rule, task, dates))?.color, matched: !!first };
  };
  for (const task of tasks) {
    let { color, final, matched } = own(task);
    const parent = inherit && !color && !final && !matched ? byId.get(task.parentId) : undefined;
    if (parent) color = own(parent).color;
    if (color) shown.set(task.id, color);
    else shown.delete(task.id);
  }
  return shown;
}

/** Keeps the shown colors up to date and hands them to `paint`. */
export function createView(api, loadRules, paint) {
  let state = { tasks: [], colors: new Map(), hand: new Set(), rules: [], inherit: false, look: undefined, sidebar: false, menu: false, day: undefined };
  let shown = new Map();
  let latest = 0;
  let ready = false;
  const draw = () => {
    // Without the saved colors, a hand-set color could briefly show as overdue.
    if (!ready) return;
    shown = shownColors(state);
    paint(shown, state.look, state);
  };
  return {
    get: (id) => shown.get(id),
    /** True when colors can change without any event from the app. */
    get needsClock() { return state.inherit || state.rules.some(isDateRule); },
    setColors(colors, hand) {
      ready = true;
      state = { ...state, colors, hand };
      draw();
    },
    async refresh() {
      const turn = ++latest;
      const [tasks, { rules, inherit, look, sidebar, menu }] = await Promise.all([api.getTasks(), loadRules()]);
      const needsWeek = rules.some((rule) => isDateRule(rule) && rule.value.endsWith('Week'));
      const day = await readDay(api, { needsWeek });
      if (turn !== latest) return;
      state = { ...state, tasks, rules, inherit, look, sidebar, menu, day };
      draw();
    },
    stop() { latest = -1; },
  };
}
