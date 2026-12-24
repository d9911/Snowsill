import { boxBase } from '../domain/drift.js';

const WINDOWS = 'dialog[open], [aria-modal="true"]';
const TEXT_STEP = 2; // px, letters need finer columns
const LAYERS = 3;
const LEAST_GAP = 18; // px, a lower hollow in a letter is too small for snow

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

/** Surfaces of an element from the top down. A box has one; letters also have surfaces inside, as in "C" and "e". */
export function shapeOf(element) {
  const { width } = element.getBoundingClientRect();
  if (kindOf(element) === 'text') return { layers: textLayers(element), step: TEXT_STEP, joined: false };
  const { borderTopLeftRadius } = getComputedStyle(element);
  return { layers: [{ base: boxBase(width, Math.min(parseFloat(borderTopLeftRadius) || 0, width / 2)) }], step: 3, joined: true };
}

/** Outlines of one line of text: in every column, each place where paint begins under a gap. */
function textLayers(element) {
  const box = element.getBoundingClientRect();
  const count = Math.max(8, Math.round(box.width / TEXT_STEP) + 1);
  const layers = Array.from({ length: LAYERS }, () => ({ base: new Float32Array(count).fill(NaN), bare: new Uint8Array(count) }));
  const text = element.textContent.trim();
  if (!text) return layers.slice(0, 1);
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
  const isPainted = (x, y) => data[(y * width + x) * 4 + 3] > 127;
  const isOpen = findOpen(isPainted, width, height);
  for (let i = 0; i < count; i += 1) {
    const x = Math.min(width - 1, i * TEXT_STEP);
    let layer = 0;
    let gap = Infinity; // above the letters there is only air
    for (let y = 0; y < height && layer < LAYERS; y += 1) {
      if (!isPainted(x, y)) {
        gap += 1;
        continue;
      }
      if (gap >= LEAST_GAP) {
        layers[layer].base[i] = y + shift;
        layers[layer].bare[i] = layer && !isOpen(x, y - 5) ? 1 : 0;
        layer += 1;
      }
      gap = 0;
    }
  }
  return layers.filter(({ base }, i) => i === 0 || base.some((value) => !Number.isNaN(value)));
}

/** Air connected with the outside: snow falls into "C", but not into "o". */
function findOpen(isPainted, width, height, cell = 4) {
  const [columns, rows] = [Math.ceil(width / cell), Math.ceil(height / cell)];
  const open = new Uint8Array(columns * rows);
  const queue = [];
  const visit = (column, row) => {
    const i = row * columns + column;
    if (column < 0 || row < 0 || column >= columns || row >= rows || open[i]) return;
    if (isPainted(Math.min(width - 1, column * cell + 2), Math.min(height - 1, row * cell + 2))) return;
    open[i] = 1;
    queue.push([column, row]);
  };
  for (let column = 0; column < columns; column += 1) [0, rows - 1].forEach((row) => visit(column, row));
  for (let row = 0; row < rows; row += 1) [0, columns - 1].forEach((column) => visit(column, row));
  while (queue.length) {
    const [column, row] = queue.pop();
    visit(column + 1, row);
    visit(column - 1, row);
    visit(column, row + 1);
    visit(column, row - 1);
  }
  return (x, y) => open[Math.floor(Math.max(0, y) / cell) * columns + Math.floor(x / cell)] === 1;
}
