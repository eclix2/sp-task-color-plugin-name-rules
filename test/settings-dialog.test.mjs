import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { registerSettings } from '../src/settings-dialog.js';

const tick = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

/** Mimics the host: it renders late, and closes after any footer button. */
function fixture({ rules = [], inherit = false, look = { strength: 20, saturation: 100 }, sidebar = false, menu = false, render = true } = {}) {
  const doc = new JSDOM('<main></main>').window.document;
  const main = doc.querySelector('main');
  const f = { doc, saved: [], bulk: [], undone: 0, snacks: [], fail: false, dialog: undefined };
  const change = (id, manual) => ({ id, manual });
  const automation = {
    busy: false,
    loadRules: async () => ({ rules, inherit, look, sidebar, menu }),
    saveRules: async (list, options) => { if (f.fail) throw new Error('disk'); f.saved.push(list); Object.assign(f, options); },
    plan: async (done) => ({ includeDone: done, changes: done ? [change('a', false), change('b', true)] : [change('a', false)] }),
    bulk: async (plan) => { f.bulk.push(plan.includeDone); return { applied: 1, skipped: 0, errors: 0 }; },
    undo: async () => { f.undone++; return { applied: 1, skipped: 0, errors: 0 }; },
  };
  const api = {
    translate: (key) => key,
    showSnack: (cfg) => f.snacks.push(cfg.msg),
    getAllTags: async () => [{ id: 'TODAY', title: 'Today' }, { id: 't1', title: '<b>Tag</b>' }],
    getAllProjects: async () => [{ id: 'p1', title: 'Work' }, { id: 'p2', title: 'Old', isArchived: true }],
    registerConfigHandler: () => {},
    openDialog: (cfg) => new Promise((resolve) => {
      f.dialog = cfg;
      f.close = () => { main.innerHTML = ''; f.dialog = undefined; resolve(); };
      setTimeout(() => { if (render) main.innerHTML = cfg.htmlContent; }, 5);
    }),
  };
  const open = registerSettings(api, automation, doc, () => true);
  f.open = async () => { f.done = open(); await tick(60); };
  f.press = async (label) => {
    const close = f.close;
    await f.dialog.buttons.find((b) => b.label === label).onClick?.();
    close();
    await tick(60);
  };
  f.all = (name) => [...doc.querySelectorAll(`[aria-label="${name}"]`)];
  f.set = (node, value) => { node.value = value; node.dispatchEvent(new doc.defaultView.Event('change')); };
  return f;
}
const rule = (type, value, color = '#ff0000') => ({ type, value, color });

test('rules are added, typed, reordered, deleted and saved in list order', async () => {
  const f = fixture({ rules: [rule('contains', 'a "quoted" <b>text')] });
  await f.open();
  assert.equal(f.all('ruleText')[0].value, 'a "quoted" <b>text');
  for (const [type, picker, value] of [['tag', 'ruleChooseTag', 't1'], ['project', 'ruleChooseProject', 'p1'], ['priority', 'ruleChoosePriority', '3'], ['due', 'ruleChooseWhen', 'overdue'], ['deadline', 'ruleChooseWhen', 'thisWeek']]) {
    f.all('ruleAdd')[0].click();
    f.set(f.all('ruleType').at(-1), type);
    f.set(f.all(picker).at(-1), value);
  }
  assert.deepEqual([...f.all('ruleChooseTag')[0].options].map((o) => o.textContent), ['ruleChooseTag', '<b>Tag</b>']);
  assert.equal(f.all('ruleChooseProject')[0].options.length, 2);
  // contains, tag, project, priority, due, deadline
  f.all('ruleUp').at(-1).click();
  f.all('ruleDown')[0].click();
  f.all('ruleUp')[0].click();
  f.all('ruleDelete')[2].click();
  await f.press('saveSettings');
  assert.deepEqual(f.saved[0].map((r) => [r.type, r.value]), [['tag', 't1'], ['contains', 'a "quoted" <b>text'], ['priority', '3'], ['deadline', 'thisWeek'], ['due', 'overdue']]);
});

test('switching between text types keeps the text; a deleted tag stays selected', async () => {
  const f = fixture({ rules: [rule('contains', 'call'), rule('tag', 'gone')] });
  await f.open();
  f.set(f.all('ruleType')[0], 'starts');
  assert.equal(f.all('ruleText')[0].value, 'call');
  assert.equal(f.all('ruleChooseTag')[0].selectedOptions[0].textContent, 'ruleMissing');
  await f.press('saveSettings');
  assert.deepEqual(f.saved[0].map((r) => [r.type, r.value]), [['starts', 'call'], ['tag', 'gone']]);
});

test('cancel saves nothing, and an incomplete rule is reported', async () => {
  const f = fixture();
  await f.open();
  f.all('ruleAdd')[0].click();
  await f.press('cancel');
  assert.equal(f.saved.length, 0);
  await f.open();
  f.all('ruleAdd')[0].click();
  await f.press('saveSettings');
  assert.deepEqual(f.snacks, ['rulesIncomplete']);
});

test('rules are never erased when the list did not render', async () => {
  const f = fixture({ rules: [rule('contains', 'a')], render: false });
  await f.open();
  await f.press('saveSettings');
  assert.equal(f.saved.length, 0);
  assert.deepEqual(f.snacks, ['error']);
});

test('a failed save reopens the settings with the edits', async () => {
  const f = fixture({ rules: [rule('contains', 'a')] });
  await f.open();
  f.all('ruleText')[0].value = 'edited';
  f.fail = true;
  await f.press('rulesBulk');
  assert.equal(f.bulk.length, 0);
  assert.equal(f.all('ruleText')[0].value, 'edited');
  f.fail = false;
  await f.press('saveSettings');
  assert.equal(f.saved[0][0].value, 'edited');
});

test('bulk saves first; completed tasks only when ticked; undo asks first', async () => {
  const f = fixture({ rules: [rule('contains', 'a')] });
  for (const tickDone of [false, true]) {
    await f.open();
    await f.press('rulesBulk');
    f.doc.querySelector('input[type="checkbox"]').checked = tickDone;
    await f.press('bulkApply');
  }
  assert.equal(f.saved.length, 2);
  assert.deepEqual(f.bulk, [false, true]);
  await f.open();
  await f.press('rulesBulk');
  await f.press('cancel');
  assert.equal(f.bulk.length, 2);
  await f.open();
  await f.press('bulkUndo');
  assert.equal(f.undone, 0);
  await f.press('bulkApply');
  assert.equal(f.undone, 1);
});

test('a rule color is chosen from swatches, and a color outside them is kept', async () => {
  const f = fixture({ rules: [rule('contains', 'a', '#123456'), rule('contains', 'b', '#123456')] });
  await f.open();
  assert.equal(f.doc.querySelector('input[type="color"]'), null);
  f.all('ruleColor')[0].click();
  assert.equal(f.all('otherColor').length, 1);
  f.all('green')[0].click();
  assert.equal(f.all('green').length, 0);
  f.all('ruleColor')[1].click();
  f.all('ruleColor')[1].click();
  assert.equal(f.all('green').length, 0);
  await f.press('saveSettings');
  assert.deepEqual(f.saved[0].map((r) => r.color), ['#00d000', '#123456']);
});

test('the subtask toggle shows the saved state, is saved, and survives a failed save', async () => {
  const f = fixture({ inherit: true });
  const box = () => f.doc.querySelector('input[type="checkbox"]');
  await f.open();
  assert.equal(box().checked, true);
  box().checked = false;
  f.fail = true;
  await f.press('saveSettings');
  assert.equal(box().checked, false);
  f.fail = false;
  await f.press('saveSettings');
  assert.equal(f.inherit, false);
});

test('a new rule starts with a color no other rule uses', async () => {
  const f = fixture({ rules: [rule('contains', 'a', '#ff0000'), rule('contains', 'b', '#fbe600')] });
  await f.open();
  f.all('ruleAdd')[0].click();
  f.all('ruleAdd')[0].click();
  await f.press('saveSettings');
  assert.deepEqual(f.saved[0].map((r) => r.color), ['#ff0000', '#fbe600', '#ff7a00', '#00d000']);
});

test('the sliders and the two switches survive a failed save and are saved', async () => {
  const f = fixture({ look: { strength: 33, saturation: 100 } });
  const sliders = () => [...f.doc.querySelectorAll('input[type=range]')];
  const values = () => sliders().map((slider) => slider.value);
  await f.open();
  assert.deepEqual(values(), ['33', '100']);
  sliders().forEach((slider, i) => {
    slider.value = ['61', '47'][i];
    slider.dispatchEvent(new f.doc.defaultView.Event('input'));
  });
  assert.match(sliders()[1].closest('label').textContent, /saturation: 47%/);
  const box = () => f.doc.querySelector('input[id$="-sidebar"]');
  assert.equal(box().checked, false);
  box().checked = true;
  const menu = () => f.doc.querySelector('input[id$="-menu"]');
  assert.equal(menu().checked, false);
  menu().checked = true;
  f.fail = true;
  await f.press('saveSettings');
  assert.equal(box().checked, true);
  assert.equal(menu().checked, true);
  assert.deepEqual(values(), ['61', '47']);
  f.fail = false;
  await f.press('saveSettings');
  assert.equal(f.sidebar, true);
  assert.equal(f.menu, true);
  assert.deepEqual(f.look, { strength: 61, saturation: 47 });
});
