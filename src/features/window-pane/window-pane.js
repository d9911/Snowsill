import { Steam } from './steam.js';
import { FRAGMENT, VERTEX } from './shader.js';

const FRAME_MS = 1000 / 24;
const RECOLOR_MS = 1200;
const SIDES = [1100, 720, 460]; // px of the longer side; a slow device goes down step by step
const SLOW_MS = 95; // between two frames
const PATIENCE = 12; // slow frames in a row
const GRID = [128, 72];
const STILL_TIME = 20;
const COLORS = ['top', 'low', 'house', 'lamp', 'haze', 'ground'];

const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/** The town behind the glass of the first screen. Without WebGL the CSS gradient stays. */
export function createWindowPane(canvas) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) return { recolor() {}, open() {} };

  const steam = new Steam(...GRID);
  let uniforms;
  let from;
  let to;
  let changedAt = -Infinity;
  let drawnAt = 0;
  let frame = 0;
  let isVisible = true;
  let quality = 0;
  let slowFrames = 0;
  let isStill = false;
  let look = [0, 0];
  let target = [0, 0];
  let last = null;

  function build() {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('The window is off:', gl.getProgramInfoLog(program));
      return;
    }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const place = gl.getAttribLocation(program, 'p');
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const name of ['MIN_FILTER', 'MAG_FILTER']) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${name}`], gl.LINEAR);
    for (const name of ['WRAP_S', 'WRAP_T']) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${name}`], gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    uniforms = Object.fromEntries(['size', 'time', 'day', 'look', ...COLORS].map((name) => [name, gl.getUniformLocation(program, name)]));
    canvas.classList.add('is-painted');
  }

  function blend(now) {
    const linear = reduced.matches ? 1 : Math.min(1, (now - changedAt) / RECOLOR_MS);
    const share = linear * linear * (3 - 2 * linear);
    return Object.fromEntries(Object.keys(to).map((name) => [name, to[name].map((value, i) => from[name][i] + (value - from[name][i]) * share)]));
  }

  function draw(now) {
    if (!uniforms || !to) return;
    look = look.map((value, i) => value + (target[i] - value) * 0.08);
    const bytes = steam.fade(reduced.matches ? 0 : Math.min(0.2, (now - drawnAt) / 1000));
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, ...GRID, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, bytes);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uniforms.size, canvas.width, canvas.height);
    gl.uniform1f(uniforms.time, reduced.matches ? STILL_TIME : STILL_TIME + now / 1000);
    gl.uniform2f(uniforms.look, ...(reduced.matches ? [0, 0] : look));
    const colors = blend(now);
    gl.uniform1f(uniforms.day, colors.day[0]);
    for (const name of COLORS) gl.uniform3fv(uniforms[name], colors[name]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Fewer pixels first; if that does not help, a still picture. */
  function watchSpeed(pause) {
    slowFrames = pause > SLOW_MS && pause < 1000 ? slowFrames + 1 : 0;
    if (slowFrames < PATIENCE) return;
    slowFrames = 0;
    if (quality < SIDES.length - 1) {
      quality += 1;
      resize();
    } else isStill = true;
  }

  function loop(now) {
    if (isStill && now - changedAt > RECOLOR_MS) return;
    frame = requestAnimationFrame(loop);
    if (now - drawnAt < FRAME_MS - 2) return;
    watchSpeed(now - drawnAt);
    draw(now);
    drawnAt = now;
  }

  function start() {
    cancelAnimationFrame(frame);
    if (reduced.matches) draw(performance.now());
    else if (isVisible && !document.hidden) frame = requestAnimationFrame(loop);
  }

  function resize() {
    const { clientWidth, clientHeight } = canvas;
    const scale = Math.min(1, SIDES[quality] / Math.max(clientWidth, clientHeight));
    canvas.width = Math.round(clientWidth * scale);
    canvas.height = Math.round(clientHeight * scale);
    draw(performance.now());
  }

  function rub({ clientX, clientY, pointerType }) {
    const box = canvas.getBoundingClientRect();
    const point = [(clientX - box.left) / box.width, 1 - (clientY - box.top) / box.height];
    if (!isVisible || point[1] < 0) {
      last = null;
      return;
    }
    steam.wipe(...(last ?? point), ...point, pointerType === 'mouse' ? 0.13 : 0.1, box.width / box.height);
    last = point;
    if (pointerType === 'mouse') target = [point[0] - 0.5, point[1] - 0.5];
    if (reduced.matches || isStill) draw(performance.now());
  }

  build();
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    isVisible = entry.isIntersecting;
    start();
  }).observe(canvas);
  document.addEventListener('visibilitychange', start);
  reduced.addEventListener('change', start);
  addEventListener('pointermove', rub, { passive: true });
  addEventListener('pointerdown', () => { last = null; }, { passive: true });
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    cancelAnimationFrame(frame);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    build();
    start();
  });

  return {
    /** Flows to the colours of another hour. */
    recolor({ glass, page, isLight }) {
      const now = performance.now();
      const next = { day: [isLight ? 1 : 0] };
      for (const name of COLORS) next[name] = toRgb(glass[name] ?? page[name]);
      from = to ? blend(now) : next;
      to = next;
      changedAt = now;
      if (reduced.matches) draw(now);
      else if (isStill) start();
    },
    /** The first clear patch shows that the glass can be wiped. */
    open() {
      const aspect = canvas.clientWidth / canvas.clientHeight;
      steam.wipe(0.6, 0.62, 0.93, 0.74, 0.13, aspect);
      steam.wipe(0.93, 0.74, 0.7, 0.86, 0.12, aspect);
      if (reduced.matches) draw(performance.now());
    },
  };
}
