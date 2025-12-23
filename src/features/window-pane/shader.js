export const VERTEX = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }';

/**
 * A snowy town behind a steamed-up window. `wipe` says how clear the glass is at every point:
 * steam blurs the edges of everything, so one scene serves for both the clear and the misted glass.
 */
export const FRAGMENT = `
precision highp float;
uniform vec2 size;
uniform float time;
uniform float day;
uniform vec2 look;
uniform vec3 top, low, house, lamp, haze, ground;
uniform sampler2D wipe;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
}

float ridges(vec2 p) {
  float sum = 0.0, power = 0.5;
  for (int i = 0; i < 5; i++) {
    sum += power * (1.0 - abs(noise(p) * 2.0 - 1.0));
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1;
    power *= 0.5;
  }
  return sum;
}

// One row of houses with gable roofs, snow on them and lit windows.
vec3 row(vec3 color, vec2 p, float seed, float scale, float floorLine, vec3 wall, float blur) {
  float x = p.x / scale + seed * 7.3;
  float id = floor(x);
  float f = fract(x);
  float kind = hash(vec2(id, seed));
  float body = floorLine + scale * (0.55 + 0.75 * kind);
  float slope = 0.35 + 0.5 * hash(vec2(id, seed + 3.0));
  float roof = body + scale * slope * (1.0 - abs(f - 0.5) * 2.0);
  float chimney = step(abs(f - 0.72), 0.05) * step(0.4, kind);
  roof = max(roof, chimney * (body + scale * slope * 0.85));

  float inside = smoothstep(blur, -blur, p.y - roof);
  float snow = smoothstep(-blur, blur, p.y - roof + scale * 0.075);
  color = mix(color, mix(wall, mix(haze, vec3(1.0), 0.5), snow * 0.85), inside);

  vec2 grid = vec2(f * 4.0, (p.y - floorLine) / scale * 4.0);
  vec2 cell = floor(grid);
  vec2 q = (fract(grid) - 0.5) / 4.0 * scale;
  float lit = step(0.45, hash(cell + vec2(id * 9.0, seed * 5.0))) * step(0.5, cell.x) * step(cell.x, 2.5);
  lit *= step(cell.y + 1.0, (body - floorLine) / scale * 4.0) * step(0.0, cell.y);
  lit *= 0.85 + 0.15 * sin(time * 0.7 + hash(cell + id) * 40.0);
  vec2 away = abs(q) - scale * vec2(0.055, 0.07);
  float edge = length(max(away, 0.0)) + min(max(away.x, away.y), 0.0);
  float soft = min(blur * 1.1, scale * 0.065);
  float light = smoothstep(soft, -min(soft * 0.4, scale * 0.012), edge) * lit * inside;
  return mix(color, lamp, light * mix(0.95, 0.75, day));
}

void main() {
  vec2 uv = gl_FragCoord.xy / size;
  float aspect = size.x / size.y;
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y);

  float steam = 1.0 - texture2D(wipe, uv).r;
  steam *= 0.86 + 0.14 * noise(p * 3.0);
  float blur = mix(0.0022, 0.026, steam);
  p += steam * 0.004 * (vec2(noise(p * 90.0), noise(p * 90.0 + 9.0)) - 0.5);

  float wide = smoothstep(0.7, 1.3, aspect);
  vec3 color = mix(low, top, smoothstep(0.2, 1.0, uv.y));

  // Moon at night, low sun by day.
  vec2 disc = p - vec2(0.31 * aspect, mix(0.88, 0.8, wide)) + look * 0.01;
  float far = length(disc);
  float disk = mix(0.032, 0.055, wide);
  vec3 shine = mix(vec3(1.0, 0.95, 0.82), vec3(1.0), day);
  color += shine * 0.22 * exp(-far * 5.0);
  color = mix(color, shine, smoothstep(disk + blur, disk - blur, far));

  // Stars are seen only through the clear glass.
  vec2 sky = floor(p * 70.0);
  float star = step(0.985, hash(sky)) * smoothstep(0.35, 0.0, length(fract(p * 70.0) - 0.5));
  color += star * (1.0 - day) * (1.0 - steam) * smoothstep(0.45, 0.8, uv.y);

  color = row(color, p + look * 0.012, 1.0, 0.13, 0.36, mix(house, low, 0.55), blur * 0.8);
  color = row(color, p + look * 0.025, 2.0, 0.19, 0.25, mix(house, low, 0.28), blur * 0.9);
  color = row(color, p + look * 0.045, 3.0, 0.27, 0.10, house, blur);

  // Steam.
  color = mix(color, haze, steam * 0.36);
  color += (hash(gl_FragCoord.xy) - 0.5) * 0.03 * steam;

  // Frost grows from the frame.
  float side = min(min(uv.x, 1.0 - uv.x) * aspect, 1.0 - uv.y);
  float fern = ridges(p * 7.0 + noise(p * 5.0) * 1.4);
  float frost = smoothstep(0.52, 0.92, fern + 0.42 - side * 3.4 / min(1.0, aspect));
  color = mix(color, mix(haze, vec3(1.0), 0.65), frost * mix(0.55, 0.8, day));

  // The town goes down into the colour of the page, so the texts below stay readable.
  color = mix(color, ground, smoothstep(mix(0.85, 0.46, wide), mix(0.45, 0.1, wide), uv.y) * 0.94);
  gl_FragColor = vec4(color, 1.0);
}`;
