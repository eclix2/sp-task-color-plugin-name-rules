import { PALETTE } from './colors.js';
import { paintSwatch, swatchName } from './swatches.js';

/**
 * Shows the swatches in the app's own task menu. The app has no official place
 * for that, so this adds them to the open menu. When an app update changes the
 * menu, they stay away and the entry under "More" still works.
 */
export function createMenuSwatches({ doc, t, getColor, getTasks, getSelectedTask, pick, pickCustom }) {
  // Resolves to the task that the open menu belongs to.
  const taskOfMenu = () => {
    const host = doc.querySelector('task-context-menu-inner');
    const row = host?.closest('[data-task-id]');
    if (row) return row.dataset.taskId;
    const event = host?.closest('schedule-event');
    if (event) return getTasks().then((tasks) => tasks.find(({ id }) => event.id.endsWith(id))?.id);
    return host?.closest('task-detail-panel') ? getSelectedTask().then((task) => task?.id) : undefined;
  };

  const build = (taskId, icon) => {
    const block = doc.createElement('div');
    block.className = 'task-color-swatches';
    block.setAttribute('role', 'group');
    block.setAttribute('aria-label', t('colorMenu'));
    block.style.cssText = 'display:grid;grid-template-columns:repeat(6,28px);justify-content:space-between;row-gap:10px;padding:12px 20px';
    // A near miss between two swatches must not close the menu.
    block.addEventListener('click', (ev) => { if (ev.target === block) ev.stopPropagation(); });
    const current = getColor(taskId) || null;
    const colors = PALETTE.map(([, hex]) => hex);
    const add = (color, label, selected, onPick) => {
      const button = doc.createElement('button');
      button.type = 'button';
      button.title = label;
      button.setAttribute('aria-label', label);
      button.setAttribute('aria-pressed', String(selected));
      paintSwatch(button, color, selected);
      Object.assign(button.style, {
        width: '28px', height: '28px', margin: '0', borderRadius: '50%', boxSizing: 'border-box',
        display: 'grid', placeItems: 'center', fontSize: '14px', lineHeight: '1',
        borderColor: 'color-mix(in srgb, currentColor 35%, transparent)',
      });
      // A long press opens the menu under the finger. Only a press that starts
      // on the swatch may set a color. Keyboards and screen readers have detail 0.
      let pressed = false;
      button.addEventListener('pointerdown', () => { pressed = true; });
      button.addEventListener('click', (ev) => {
        if (ev.detail && !pressed) ev.stopPropagation();
        // The click goes on to the menu, which closes itself.
        else onPick();
      });
      block.append(button);
      return button;
    };
    for (const color of [...colors, null]) {
      add(color, swatchName(color, t), color === current, () => pick(taskId, color));
    }
    const custom = add(null, t('custom'), !!current && !colors.includes(current), () => pickCustom(taskId));
    custom.style.borderStyle = 'solid';
    icon.textContent = 'palette';
    icon.style.cssText = 'width:18px;height:18px;font-size:18px;line-height:18px;margin:0;color:inherit';
    custom.replaceChildren(icon);
    return block;
  };

  const insert = (content, taskId) => {
    // Above the first normal line, so below the app's rows of quick buttons.
    const first = content.querySelector(':scope > button');
    const icon = content.querySelector(':scope > .quick-access mat-icon');
    if (!taskId || !first || !icon || content.querySelector('.task-color-swatches')) return;
    const line = content.querySelector(':scope > mat-divider');
    if (line && first.previousElementSibling?.localName !== 'mat-divider') first.before(line.cloneNode(true));
    first.before(build(taskId, icon.cloneNode(true)));
    if (line) first.before(line.cloneNode(true));
  };

  const seen = new WeakSet();
  const look = () => {
    for (const content of doc.getElementsByClassName('mat-mdc-menu-content')) {
      if (seen.has(content) || !content.querySelector(':scope > .quick-access')) continue;
      seen.add(content);
      const taskId = taskOfMenu();
      // Without a wait, the app measures the menu with the swatches in it.
      if (typeof taskId === 'string') insert(content, taskId);
      else taskId?.then((id) => { if (observer && content.isConnected) insert(content, id); }).catch(() => {});
    }
  };
  let observer;
  const stop = () => { observer?.disconnect(); observer = undefined; };
  return {
    stop,
    show(on) {
      if (!on) stop();
      else if (!observer) {
        observer = new doc.defaultView.MutationObserver(look);
        observer.observe(doc.body, { childList: true, subtree: true });
      }
    },
  };
}
