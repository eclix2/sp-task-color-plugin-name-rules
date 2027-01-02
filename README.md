<img src="docs/images/banner.png" alt="Rule-Based Task Colors for Super Productivity" width="70%">

[Download the latest release](https://github.com/eclix2/sp-rule-based-task-colors/releases/latest) · [MIT license](LICENSE)

## Adds automatic task colors to Super Productivity

- Color tasks with your own rules for title, tag, project, priority, due date or deadline.
- If several rules match, the highest one in the list wins.
- Or set a color by hand: right-click a task and choose **More > Task color…**

<img src="docs/images/task-colors.gif" alt="Adding a project rule and a title rule, moving the title rule to the top, then setting one color in the right-click menu" width="70%">

## On this page

- [Setup](#setup)
- [Install instructions](#install-instructions)
- [Settings page](#settings-page)
- [For plugin developers](#for-plugin-developers)

## Setup

- Click the plugin's gear icon and add your rules.
- New tasks are colored automatically. For tasks you already have, click **Apply color rules to existing tasks**.
- Turn on **Show colors in the task menu** to pick a color with one click in the right-click menu.
- Turn on **Show in sidebar** to open your rules from the sidebar.

## Install instructions

Requires Super Productivity 19.3.1 or later.

1. Back up Super Productivity, using the export in its settings.
2. Download the ZIP from the [latest release](https://github.com/eclix2/sp-rule-based-task-colors/releases/latest).
3. In Super Productivity, open **Settings > Plugins > Community** and install the ZIP.
4. Turn on **Rule-Based Task Colors**. It starts switched off.
5. Do this on every device you use.

Uninstalling deletes your rules and colors on every synced device. To keep them, turn the plugin off instead.

## Settings page

<img src="docs/images/settings.png" alt="The Rule-Based Task Colors settings with six example rules" width="70%">

## For plugin developers

Your plugin can look up the color a task shows:

```js
const getColor = globalThis[Symbol.for('rule-based-task-colors.lookup')];
const color = getColor?.(taskId);
```

- Returns `red`, `orange`, `yellow`, `green`, `cyan`, `blue`, `purple`, `pink`, `black` or `white`.
- Returns `null` for no color or a custom color, and for a moment after the app starts.
- Look the function up each time, because the app can restart the plugin.

## Credits

A fork of [Task Colors](https://github.com/Zombiehamser/sp-task-color-plugin) by Zombiehamser.
