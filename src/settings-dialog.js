import { SLIDERS, escapeHtml } from './colors.js';
import { cleanRules } from './rules.js';
import { mountRules } from './rules-dialog.js';

export function registerSettings(api, automation, doc, isAlive, onSaved = () => {}) {
  let opened = false;
  const t = key => escapeHtml(api.translate(key));
  const report = result => api.showSnack({
    msg: `${api.translate('bulkResult')}: ${result.applied}; ${api.translate('bulkSkipped')}: ${result.skipped}; ${api.translate('bulkErrors')}: ${result.errors}${result.cancelled ? `; ${api.translate('bulkCancelled')}` : ''}`,
    type: result.errors ? 'WARNING' : 'SUCCESS',
  });
  async function preview() {
    const unfinished = await automation.plan(false);
    const all = await automation.plan(true);
    if (!isAlive()) return;
    const uid = `task-colors-${crypto.randomUUID()}`;
    const manual = plan => plan.changes.filter(c => c.manual).length;
    let plan;
    await api.openDialog({
      title: api.translate('rulesBulk'),
      htmlContent: `<p>${t('bulkScope')}</p><p>${t('bulkUnfinished')}: ${unfinished.changes.length} (${t('bulkManual')}: ${manual(unfinished)})</p><p><label><input id="${uid}" type="checkbox"> ${t('bulkIncludeDone')}: ${all.changes.length - unfinished.changes.length} (${t('bulkManual')}: ${manual(all) - manual(unfinished)})</label></p><p>${t('bulkBackupWarning')}</p>`,
      buttons: [{ label: api.translate('cancel') }, { label: api.translate('bulkApply'), raised: true, onClick: () => { plan = doc.getElementById(uid)?.checked ? all : unfinished; } }],
    });
    if (!plan || !isAlive()) return;
    api.showSnack({ msg: api.translate('bulkWorking'), type: 'INFO', action: { label: api.translate('cancel'), onClick: () => automation.cancel() } });
    report(await automation.bulk(plan));
  }
  /** Builds the sliders. Returns a function that reads their values. */
  function mountSliders(container, look) {
    const sliders = Object.entries(SLIDERS).map(([name, { min, max }]) => {
      const slider = Object.assign(doc.createElement('input'), { type: 'range', min, max, step: 1 });
      slider.value = look[name];
      // The app styles every input as a text field.
      slider.style.cssText = 'display:block;box-sizing:border-box;width:100%;max-width:320px;margin:8px 0 16px;padding:0;border:none';
      const text = doc.createElement('span');
      const show = () => { text.textContent = `${api.translate(name)}: ${slider.value}%`; };
      slider.addEventListener('input', show);
      show();
      const label = doc.createElement('label');
      label.append(text, slider);
      container.append(label);
      return [name, slider];
    });
    return () => Object.fromEntries(sliders.map(([name, slider]) => [name, Number(slider.value)]));
  }
  /** Shows the settings once. Returns the chosen next step, or unsaved rules after a failed save. */
  async function showSettings({ rules, inherit, look, sidebar, menu }) {
    const [tags, projects] = await Promise.all([api.getAllTags(), api.getAllProjects()]);
    if (!isAlive()) return {};
    const uid = `task-colors-${crypto.randomUUID()}`;
    const outcome = {};
    let readRules;
    let readLook;
    let closed = false;
    // The host renders the dialog after openDialog is called, so wait for it.
    const mount = (attempt = 0) => {
      if (closed || !isAlive()) return;
      const container = doc.getElementById(uid);
      if (container) {
        readRules = mountRules(doc, container, {
          rules,
          tags: tags.filter(tag => tag.id !== 'TODAY'),
          projects: projects.filter(project => !project.isArchived),
          t: api.translate,
        });
        container.style.marginBottom = '32px';
        readLook = mountSliders(doc.getElementById(`${uid}-look`), look);
      } else if (attempt < 100) setTimeout(() => mount(attempt + 1), 20);
    };
    // The host closes the dialog after any footer button, so every button except
    // Cancel saves first. Otherwise edits would be lost without a word.
    const save = next => async () => {
      // Without a rendered list there is nothing to save; never erase the rules.
      const edited = readRules?.();
      const checked = (name) => doc.getElementById(`${uid}-${name}`)?.checked === true;
      const options = edited && { inherit: checked('inherit'), sidebar: checked('sidebar'), menu: checked('menu'), look: readLook() };
      try {
        if (!edited) throw new Error('NOT_READY');
        await automation.saveRules(edited, options);
        onSaved();
        outcome.next = next;
        if (cleanRules(edited).length < edited.length) api.showSnack({ msg: api.translate('rulesIncomplete'), type: 'WARNING' });
      } catch {
        if (edited) outcome.unsaved = { rules: edited, ...options };
        if (isAlive()) api.showSnack({ msg: api.translate('error'), type: 'ERROR' });
      }
    };
    const dialog = api.openDialog({
      title: api.translate('settingsTitle'),
      htmlContent: `<p>${t('rulesExplanation')}</p><p><strong>${t('rulesOrderTitle')}</strong> ${t('rulesOrder')}</p><p><strong>${t('rulesCase')}</strong></p><div id="${uid}"></div><p><label><input id="${uid}-inherit" type="checkbox" ${inherit ? 'checked' : ''}> ${t('inheritColor')}</label></p><div id="${uid}-look"></div><p><label><input id="${uid}-sidebar" type="checkbox" ${sidebar ? 'checked' : ''}> ${t('sidebarSwitch')}</label></p><p><label><input id="${uid}-menu" type="checkbox" ${menu ? 'checked' : ''}> ${t('menuSwitch')}</label></p>`,
      buttons: [
        { label: api.translate('cancel') },
        { label: api.translate('bulkUndo'), onClick: save('undo') },
        { label: api.translate('rulesBulk'), onClick: save('bulk') },
        { label: api.translate('saveSettings'), raised: true, onClick: save() },
      ],
    });
    mount();
    try { await dialog; } finally { closed = true; }
    return outcome;
  }
  async function open() {
    if (!isAlive()) return;
    if (automation.busy) { automation.cancel(); return; }
    if (opened) return;
    opened = true;
    try {
      let outcome = await showSettings(await automation.loadRules());
      while (outcome.unsaved && isAlive()) outcome = await showSettings(outcome.unsaved);
      if (!isAlive()) return;
      if (outcome.next === 'bulk') await preview();
      if (outcome.next === 'undo') {
        let confirmed = false;
        await api.openDialog({ title: api.translate('bulkUndo'), htmlContent: `<p>${t('bulkUndoWarning')}</p>`, buttons: [{ label: api.translate('cancel') }, { label: api.translate('bulkApply'), onClick: () => { confirmed = true; } }] });
        if (confirmed && isAlive()) report(await automation.undo());
      }
    } catch {
      if (isAlive()) api.showSnack({ msg: api.translate('error'), type: 'ERROR' });
    } finally { opened = false; }
  }
  api.registerConfigHandler(open);
  return open;
}
