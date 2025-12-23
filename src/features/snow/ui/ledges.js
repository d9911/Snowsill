import { boxBase } from '../domain/drift.js';

const WINDOWS = 'dialog[open], [aria-modal="true"]';
const TEXT_STEP = 2; // px, letters need finer columns

export function isVisible(element) {
  if (!element?.isConnected) return false;
  const { width, height } = element.getBoundingClientRect();
  if (width < 60 || height < 8) return false;
  const { visibility, opacity } = getComputedStyle(element);
  return visibility !== 'hidden' && opacity !== '0';
}

/** Where the snow lies when nobody has said it: an open window, marked elements, or the only form. */
export function findLedges() {
  const windows = [...document.querySelectorAll(WINDOWS)].filter(isVisible);
  const top = windows.at(-1);
  if (top) {
    const { width, height } = top.getBoundingClientRect();
    // aria-modal often marks a backdrop that covers the whole screen; the form inside is the ledge then.
    const isBackdrop = width > innerWidth * 0.9 && height > innerHeight * 0.9;
    if (!isBackdrop) return [top];
    return [...top.querySelectorAll('form')].filter(isVisible).slice(0, 1);
  }
  const marked = [...document.querySelectorAll('[data-snowsill]')].filter(isVisible);
  if (marked.length) return marked;
  const forms = [...document.forms].filter((form) => form.getAttribute('role') !== 'search' && isVisible(form));
  return forms.length === 1 ? forms : [];
}

/** data-snowsill="text" puts snow on the letters, "snow" leaves out the snowmen. */
export const kindOf = (element) => element.dataset.snowsill ?? '';

/** Changes when the shape of the ledge changes. */
export function shapeKey(element) {
  const { width } = element.getBoundingClientRect();
  const style = getComputedStyle(element);
  if (kindOf(element) !== 'text') return `${Math.round(width)}|${style.borderTopLeftRadius}`;
  return [Math.round(width), element.textContent, style.font, document.fonts.check(style.font, element.textContent)].join('|');
}

export function shapeOf(element) {
  const { width } = element.getBoundingClientRect();
  if (kindOf(element) === 'text') return { base: textBase(element), step: TEXT_STEP, joined: false };
  const { borderTopLeftRadius } = getComputedStyle(element);
  return { base: boxBase(width, Math.min(parseFloat(borderTopLeftRadius) || 0, width / 2)), step: 3, joined: true };
}

/** Upper outline of one line of text: the highest painted pixel of every column. */
function textBase(element) {
  const box = element.getBoundingClientRect();
  const base = new Float32Array(Math.max(8, Math.round(box.width / TEXT_STEP) + 1)).fill(NaN);
  const text = element.textContent.trim();
  if (!text) return base;
  const range = document.createRange();
  range.selectNodeContents(element);
  const line = range.getBoundingClientRect();

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const { font } = getComputedStyle(element);
  ctx.font = font;
  const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } = ctx.measureText(text);
  canvas.width = Math.ceil(box.width);
  canvas.height = Math.ceil(ascent + descent);
  ctx.font = font; // a new size resets the canvas
  ctx.fillText(text, line.left - box.left, ascent);
  const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const shift = line.top + (line.height - ascent - descent) / 2 - box.top;
  for (let i = 0; i < base.length; i += 1) {
    const x = Math.min(width - 1, i * TEXT_STEP);
    for (let y = 0; y < height; y += 1) {
      if (data[(y * width + x) * 4 + 3] > 127) {
        base[i] = y + shift;
        break;
      }
    }
  }
  return base;
}
