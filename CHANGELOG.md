# Changelog

## 0.11.0

- New switch **Show colors in the task menu**: sets a color with one click from the right-click menu.

## 0.10.1

- The brown swatch is now black. Tasks and rules that already use brown keep it.
- **Color saturation** starts at 60%. A saved value is kept.

## 0.10.0

- Greyscale logo.
- The README explains how other plugins can look up a task's color.

## 0.9.9

- Other plugins on the same device can ask for the name of the swatch that a task shows, with `globalThis[Symbol.for('rule-based-task-colors.lookup')](taskId)`. This plugin still sends no data.

## 0.9.8

- New switch **Show in sidebar**: adds a sidebar link that opens the rules. After switching it off, restart the app to remove the link.
- **Color strength** is now called **Color opacity**. Shorter slider labels.
- More space above the switches on the settings page.

## 0.9.7

- New **Color saturation** slider in the settings, for all task colors, from grey to the color as chosen.
- The **Color strength** slider starts at 20% and moves in steps of 1%. A saved value is kept.
- Removed the note about which buttons save from the settings page.

## 0.9.6

- New **Color strength** slider in the settings, for all task colors. It starts at 40%; earlier versions used a fixed 30%.
- Darker brown swatch. Tasks and rules that already use the old brown keep it.

## 0.9.5

- Shorter note about capital letters on the settings page.

## 0.9.4

- Older tasks that arrive with a first sync or a restored backup are no longer colored without the button.
- Coloring thousands of existing tasks at once no longer stops partway, and is faster. Editing a task does less work.
- The settings page says that text is not case sensitive.
- Removed the code that read data from before 0.9.3, which has another plugin ID.

## 0.9.3

- The plugin has its own plugin ID, `rule-based-task-colors`, so an update of the original Task Colors can no longer replace it. The app treats it as a new plugin: rules and colors from earlier versions are not carried over. See "Install or update" in the README.
- The plugin declares that it sends no data.

## 0.9.2

- The text in the menus of the rules list is no longer cut off.
- The rule type menu is wider.

## 0.9.1

- On phones, each field of a rule has its own line.

## 0.9.0

- Due date and deadline rules can also use the next 7 days and the next 30 days, counting today.
- In the rules list, menus and text fields have the same width and fill the dialog.

## 0.8.0

- Deadline rules: overdue, today, tomorrow, this week, next week and this month.
- Due date rules have the same options. Existing due date rules keep working.
- The settings page explains the order of the rules.

## 0.7.1

- Due date rules now also replace an old hand-set color from 0.3.0 once its task changes.
- A subtask that matches a rule never copies its parent's color.
- Hand-set colors no longer flash another color at start-up, and the plugin does less work while a task is tracked.

## 0.7.0

- Due date rules: overdue and due today.
- A switch below the rules lets subtasks use their parent's color when no rule matches them.

## 0.6.3

- Added a brown swatch.

## 0.6.2

- Added a white swatch, and changed the red, cyan, blue and purple swatches. White shows as gray on the dark theme and is not visible on a white background.

## 0.6.1

- Eight new swatch colors that are easier to tell apart: red, orange, yellow, green, cyan, blue, purple and pink. Existing rules and tasks keep their colors.

## 0.6.0

- Rules use the eight color swatches instead of a color spectrum. A rule with another color keeps it.
- The task menu has one entry, "Task color…", which opens the swatches, a custom color and "no color". It replaces the separate entries for each color, reset and repeat last color.

## 0.5.2

- New subtasks are colored as soon as they are added, and deleting a tag updates its tasks at once.
- Every settings button except Cancel saves your rules, and a failed save reopens the settings with your edits.
- A color set by hand in 0.3.0 is no longer replaced when its task is restored.
- Rule colors stay if the saved rules cannot be read.
- Saving rules switches off the old priority setting, so an older version cannot bring it back.

## 0.5.1

- The choice to color completed tasks moved from the settings to the confirmation of the bulk action, the only place it applies.

## 0.5.0

- Renamed to Rule-Based Task Colors. The plugin ID is unchanged, so it installs over earlier versions.
- Priority is now a rule type in the same list, replacing the separate priority section. Priority colors that were switched on are carried over as rules at the bottom of the list.
- English only: the Russian translation of the original plugin is not included.

## 0.4.0

First version of the fork.

- Color rules by task title (contains or starts with), tag or project, edited and ordered in the plugin settings.
- Rules color new and changed tasks automatically and win over priority colors.
- Separate bulk action to apply rules to existing tasks, with the same preview and recovery as priority colors.
- Changed: a color set by hand is kept until the task's title, tags, project or priority change. Before, priority colors replaced it at once.

## 0.3.0

- Task and subtask background tints, eight presets, custom colors and reset.
- Optional priority-based colors with an editable palette; disabled by default.
- Separate bulk application with preview, cancellation and revision-aware recovery.
- Synced assignments and settings. Compatible with existing v=1 color records.
- Requires Super Productivity 19.3.1 or later; tested on Windows and web 19.3.1.
