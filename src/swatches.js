import { PALETTE } from './colors.js';

/** The swatch's name for the user; a null color means "no color". */
export const swatchName = (color, t) => t(color ? PALETTE.find(([, hex]) => hex === color)?.[0] || 'otherColor' : 'noColor');

/** Paints a button as a color swatch; a null color means "no color". */
export function paintSwatch(button, color, selected) {
  button.textContent = color ? '' : '✕';
  button.style.cssText = `width:2.25rem;height:2.25rem;margin:2px;padding:0;border-radius:4px;cursor:pointer;color:inherit;background:${color || 'transparent'};border:1px ${color ? 'solid' : 'dashed'} currentColor;${selected ? 'outline:2px solid currentColor;outline-offset:2px' : ''}`;
}

/**
 * A row with the preset colors. A current color outside the presets, such as one
 * from an older version, gets its own swatch so that it is never lost.
 */
export function swatchRow(doc, { current, allowNone = false, t, onPick }) {
  const colors = PALETTE.map(([, hex]) => hex);
  if (current && !colors.includes(current)) colors.push(current);
  if (allowNone) colors.push(null);
  const row = doc.createElement('div');
  row.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;padding:4px';
  for (const color of colors) {
    const button = doc.createElement('button');
    button.type = 'button';
    button.title = swatchName(color, t);
    button.setAttribute('aria-label', button.title);
    button.setAttribute('aria-pressed', String(color === current));
    paintSwatch(button, color, color === current);
    button.addEventListener('click', () => onPick(color));
    row.append(button);
  }
  return row;
}
