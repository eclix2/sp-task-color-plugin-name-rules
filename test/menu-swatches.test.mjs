import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createMenuSwatches } from '../src/menu-swatches.js';
import { PALETTE } from '../src/colors.js';

const tick = () => new Promise((resolve) => setTimeout(resolve, 5));
const MENU = '<div class="quick-access"><button><mat-icon>today</mat-icon></button></div><mat-divider></mat-divider><button id="first">Add subtask</button>';

function fixture(color) {
  const { window } = new JSDOM('<section></section><div id="overlay"></div>');
  const doc = window.document;
  const f = { doc, picks: [], custom: [], closed: 0 };
  f.swatches = createMenuSwatches({
    doc,
    t: (key) => key,
    getColor: () => color,
    getTasks: async () => [{ id: 'x' }, { id: 'event' }],
    getSelectedTask: async () => ({ id: 'selected' }),
    pick: (...args) => f.picks.push(args),
    pickCustom: (id) => f.custom.push(id),
  });
  f.open = async (owner = '<task data-task-id="a"><task-context-menu-inner></task-context-menu-inner></task>', menu = MENU) => {
    doc.querySelector('section').innerHTML = owner;
    const overlay = doc.querySelector('#overlay');
    overlay.innerHTML = `<div class="mat-mdc-menu-content">${menu}</div>`;
    overlay.firstChild.addEventListener('click', () => f.closed++);
    await tick();
  };
  f.block = () => doc.querySelector('.task-color-swatches');
  f.buttons = () => [...doc.querySelectorAll('.task-color-swatches button')];
  f.click = (target, detail, press) => {
    if (press) target.dispatchEvent(new window.Event('pointerdown'));
    target.dispatchEvent(new window.MouseEvent('click', { bubbles: true, detail }));
  };
  return f;
}

test('the menu shows the swatches only while switched on', async () => {
  const f = fixture();
  await f.open();
  assert.equal(f.block(), null);
  f.swatches.show(true);
  f.swatches.show(true);
  await f.open();
  assert.equal(f.buttons().length, 12);
  // One line above and one below, and the app's own order is kept.
  assert.deepEqual([...f.block().parentElement.children].map((e) => e.localName), ['div', 'mat-divider', 'div', 'mat-divider', 'button']);
  f.swatches.show(false);
  await f.open();
  assert.equal(f.block(), null);
});

test('a swatch sets its color, the last two clear it or open the custom color, and the menu closes', async () => {
  const f = fixture();
  f.swatches.show(true);
  await f.open();
  f.buttons().forEach((button) => f.click(button, 1, true));
  assert.deepEqual(f.picks, [...PALETTE.map(([, hex]) => ['a', hex]), ['a', null]]);
  assert.deepEqual(f.custom, ['a']);
  assert.equal(f.closed, 12);
});

test('a gap, and a finger that was already down when the menu opened, set nothing and keep the menu open', async () => {
  const f = fixture();
  f.swatches.show(true);
  await f.open();
  f.click(f.block(), 1, true);
  f.click(f.buttons()[0], 1, false);
  assert.deepEqual([f.picks.length, f.closed], [0, 0]);
  f.click(f.buttons()[0], 0, false);
  assert.deepEqual([f.picks.length, f.closed], [1, 1]);
});

test('the current color is marked, also when it is none or a custom one', async () => {
  for (const [color, index] of [[PALETTE[3][1], 3], [undefined, 10], ['#123456', 11]]) {
    const f = fixture(color);
    f.swatches.show(true);
    await f.open();
    assert.deepEqual(f.buttons().flatMap((b, i) => (b.getAttribute('aria-pressed') === 'true' ? [i] : [])), [index]);
  }
});

test('the task is found in the side panel and the schedule; other menus stay untouched', async () => {
  const f = fixture();
  f.swatches.show(true);
  const inner = '<task-context-menu-inner></task-context-menu-inner>';
  for (const [owner, id] of [[`<task-detail-panel>${inner}</task-detail-panel>`, 'selected'], [`<schedule-event id="t-event">${inner}</schedule-event>`, 'event']]) {
    await f.open(owner);
    f.click(f.buttons()[0], 1, true);
    assert.equal(f.picks.at(-1)[0], id);
  }
  await f.open('');
  assert.equal(f.block(), null);
  await f.open(undefined, '<button>Delete project</button>');
  assert.equal(f.block(), null);
});
