import * as THREE from 'three';

// Small seeded generator so the room looks the same on every load.
export function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const lattice = new Float32Array(256 * 256);
{
  const random = seeded(7);
  for (let i = 0; i < lattice.length; i++) lattice[i] = random();
}

// Value noise that repeats every `period` cells, so textures tile cleanly.
export function noise(x, y, period = 256) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const wrap = (n) => ((n % period) + period) % period;
  const x0 = wrap(xi), x1 = wrap(xi + 1), y0 = wrap(yi) * 256, y1 = wrap(yi + 1) * 256;
  const a = lattice[y0 + x0] + (lattice[y0 + x1] - lattice[y0 + x0]) * u;
  const b = lattice[y1 + x0] + (lattice[y1 + x1] - lattice[y1 + x0]) * u;
  return a + (b - a) * v;
}

function fbm(x, y, period, octaves) {
  let sum = 0, amp = 0.5, total = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise(x, y, period);
    total += amp;
    amp *= 0.5; x *= 2; y *= 2; period = Math.min(256, period * 2);
  }
  return sum / total;
}

function paint(size, shade) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(size, size);
  for (let y = 0, i = 0; y < size; y++) {
    for (let x = 0; x < size; x++, i += 4) {
      const c = shade(x / size, y / size);
      image.data[i] = c[0]; image.data[i + 1] = c[1]; image.data[i + 2] = c[2]; image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

function texture(canvas, color = true) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Oak laid in herringbone: each board is four times as long as it is wide, and the
// pattern repeats every PARQUET metres.
export const PARQUET = 1.92;
export function parquet() {
  const cells = 24, long = 4, wrap = (n) => ((n % cells) + cells) % cells;
  const board = (u, v) => {
    const i = Math.floor(u * cells), j = Math.floor(v * cells), fx = u * cells - i, fy = v * cells - j;
    const k = (((i - j) % (2 * long)) + 2 * long) % (2 * long), across = k < long;
    const back = across ? k : 2 * long - 1 - k;
    return { id: noise(wrap(across ? i - back : i) * 7.31 + 3, wrap(across ? j : j - back) * 5.17 + (across ? 11 : 90)), along: back + (across ? fx : fy), side: across ? fy : fx };
  };
  const seam = ({ along, side }) => Math.min(side, 1 - side, along, long - along);
  return {
    map: texture(paint(1024, (u, v) => {
      const b = board(u, v), tone = 0.74 + b.id * 0.4;
      const grain = noise(b.along * 3 + b.id * 90, b.side * 26 + b.id * 200) * 0.16 + noise(b.along * 0.9 + b.id * 50, b.side * 7 + b.id * 70) * 0.16;
      const l = tone * (0.84 + grain) * (seam(b) < 0.045 ? 0.5 : 1);
      return [184 * l, 132 * l, 86 * l * (0.92 + b.id * 0.14)];
    })),
    bumpMap: texture(paint(512, (u, v) => { const b = board(u, v), h = seam(b) < 0.06 ? 40 : 170 + noise(b.along * 3, b.side * 26 + b.id * 200) * 60; return [h, h, h]; }), false),
  };
}

// Limewashed plaster: soft cream with slow, brushed changes in tone.
export function plaster() {
  const wash = (u, v) => fbm(u * 3, v * 3, 3, 4) * 0.7 + fbm(u * 6 + fbm(u * 3, v * 3, 3, 2) * 2, v * 14, 6, 3) * 0.3;
  return {
    map: texture(paint(512, (u, v) => { const l = 243 + (wash(u, v) - 0.5) * 40; return [Math.min(255, l), l * 0.948, l * 0.855]; })),
    bumpMap: texture(paint(512, (u, v) => { const h = wash(u, v) * 170 + noise(u * 200, v * 200, 200) * 40; return [h, h, h]; }), false),
  };
}

// A hand-knotted rug: a stepped medallion on a burgundy field inside three borders.
export function persian(w, d) {
  const canvas = document.createElement('canvas'), knot = 0.0068, W = Math.round(w / knot), D = Math.round(d / knot);
  canvas.width = W * 2; canvas.height = D * 2;
  const c = canvas.getContext('2d'), random = seeded(19);
  const wine = [104, 31, 32], ink = [34, 36, 50], cream = [205, 180, 140], rust = [164, 82, 52], sage = [96, 100, 74];
  const flower = (x, y, n) => { const a = Math.abs(((x % n) + n) % n - n / 2), b = Math.abs(((y % n) + n) % n - n / 2); return a + b; };
  for (let y = 0; y < D; y++) for (let x = 0; x < W; x++) {
    const edge = Math.min(x, y, W - 1 - x, D - 1 - y), mx = Math.abs(x - (W - 1) / 2), my = Math.abs(y - (D - 1) / 2);
    let tone;
    if (edge < 4) tone = ink;
    else if (edge < 7) tone = cream;
    else if (edge < 28) { const f = flower(edge === x || edge === W - 1 - x ? y : x, edge - 5, 24); tone = f < 3 ? cream : f < 6 ? rust : f < 8 ? sage : ink; }
    else if (edge < 31) tone = cream;
    else if (edge < 34) tone = rust;
    else {
      const step = Math.floor(mx / 5) * 5 / (W * 0.31) + Math.floor(my / 5) * 5 / (D * 0.33), corner = Math.floor((W / 2 - mx) / 5) * 5 / (W * 0.3) + Math.floor((D / 2 - my) / 5) * 5 / (D * 0.26);
      const f = flower(x - W / 2, y - D / 2, 34), g = flower(x - W / 2 + 17, y - D / 2 + 17, 34);
      if (step < 0.22) tone = rust; else if (step < 0.3) tone = cream; else if (step < 0.72) tone = f < 4 ? cream : f < 7 ? rust : ink;
      else if (step < 0.8) tone = cream; else if (step < 0.88) tone = sage;
      else if (corner < 0.86) tone = f < 4 ? rust : ink; else if (corner < 0.95) tone = cream;
      else tone = f < 3 ? cream : f < 6 ? ink : g < 4 ? rust : wine;
    }
    // Wool dyed in small batches: the shade drifts row by row, and worn patches fade.
    const fade = 0.8 + noise(3, y / 7) * 0.14 + noise(x / 40 + 9, y / 40) * 0.2 + random() * 0.09;
    c.fillStyle = `rgb(${tone.map((v) => Math.round(v * fade)).join(' ')})`;
    c.fillRect(x * 2, y * 2, 2, 2);
  }
  return texture(canvas);
}

export function walnut() {
  return texture(paint(512, (u, v) => {
    const bend = fbm(u * 2, v * 4, 2, 3);
    const rings = 0.5 + 0.5 * Math.sin((v * 9 + bend * 2.6) * Math.PI * 2);
    const fibre = noise(u * 10, v * 200, 200);
    const k = 0.62 + rings * 0.2 + fibre * 0.26;
    return [104 * k, 79 * k, 62 * k];
  }));
}

export function woven() {
  return texture(paint(256, (u, v) => {
    const l = 110 + noise(u * 128, v * 128, 128) * 90 + Math.sin(v * 256 * Math.PI) * 14;
    return [l, l, l];
  }), false);
}

// An original composition for the frame on the wall.
export function print() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 460;
  const c = canvas.getContext('2d');
  const random = seeded(41);
  c.fillStyle = '#e6dccb'; c.fillRect(0, 0, 1024, 460);
  const tones = ['#2a2320', '#43372f', '#7d6b5b', '#b7a48b', '#f3ebdd', '#33291f'];
  for (let i = 0; i < 46; i++) {
    const x = random() * 1024, y = 60 + random() * 380, r = 30 + random() * 130;
    c.save();
    c.translate(x, y); c.rotate((random() - 0.5) * 2.4);
    const tone = tones[(random() * tones.length) | 0];
    c.fillStyle = i === 30 || i === 43 ? '#bd6242' : tone;
    c.beginPath();
    if (i % 3 === 0) c.arc(0, 0, r * 0.7, 0, Math.PI * (0.8 + random() * 0.5));
    else if (i % 3 === 1) { c.moveTo(-r, r * 0.4); c.lineTo(r, r * 0.55); c.lineTo(r * 0.2, -r); }
    else c.ellipse(0, 0, r, r * 0.26, 0, 0, Math.PI * 2);
    c.closePath(); c.fill();
    c.restore();
  }
  c.strokeStyle = '#2a2320'; c.lineWidth = 5;
  for (let i = 0; i < 9; i++) {
    c.beginPath(); c.moveTo(random() * 1024, random() * 460);
    c.bezierCurveTo(random() * 1024, random() * 460, random() * 1024, random() * 460, random() * 1024, random() * 460);
    c.stroke();
  }
  return texture(canvas);
}

/* Floors and grounds for the rest of the house. `repeat`: metres covered by one tile of the texture. */
export const spread = (map, repeat) => { map.repeat.setScalar(1 / (0.32 * repeat)); return map; };
const clampByte = (n) => Math.max(0, Math.min(255, n));

// Honed limestone in large slabs, laid half over half.
export function limestone() {
  const slab = (u, v) => { const row = Math.floor(v * 4), x = u * 2 + (row % 2) * 0.5, col = Math.floor(x) % 2; return { id: noise(row * 13.7 + col * 5.3, 40), gap: Math.min(x % 1, 1 - (x % 1)) * 2 < 0.012 || Math.min((v * 4) % 1, 1 - ((v * 4) % 1)) < 0.012 }; };
  return spread(texture(paint(1024, (u, v) => {
    const { id, gap } = slab(u, v), l = gap ? 150 : 190 + id * 26 + (fbm(u * 6, v * 6, 6, 4) - 0.5) * 34 + (noise(u * 180, v * 180, 180) - 0.5) * 12;
    return [clampByte(l * 1.02), l * 0.95, l * 0.85];
  })), 2.4);
}

// Checked tiles: a warm one and a pale one, each a little different.
export function checks(a, b, repeat = 0.9) {
  return spread(texture(paint(512, (u, v) => {
    const i = Math.floor(u * 4), j = Math.floor(v * 4), fx = (u * 4) % 1, fy = (v * 4) % 1, grout = Math.min(fx, fy, 1 - fx, 1 - fy) < 0.018;
    const tone = (i + j) % 2 ? a : b, l = 0.88 + noise(i * 7.1 + 3, j * 9.7) * 0.18 + (fbm(u * 8, v * 8, 8, 3) - 0.5) * 0.18;
    return grout ? [150, 138, 122] : tone.map((c) => clampByte(c * l));
  })), repeat * 2);
}

// Boards laid one way. `tone` is the wood.
export function boards(tone, { count = 8, repeat = 1.6, contrast = 0.3 } = {}) {
  return spread(texture(paint(512, (u, v) => {
    const row = Math.floor(v * count), end = (u + noise(row * 5.3, 7) ) % 1, id = noise(row * 11.3 + (end > 0.5 ? 40 : 0), 21), fy = (v * count) % 1;
    const seam = Math.min(fy, 1 - fy) < 0.025 || Math.abs(end - 0.5) < 0.0022 || end < 0.0022;
    const l = seam ? 0.45 : 1 - contrast / 2 + id * contrast + (noise(u * 6 + id * 90, v * 90, 256) - 0.5) * 0.22;
    return tone.map((c) => clampByte(c * l));
  })), repeat);
}

export function concrete() {
  return spread(texture(paint(512, (u, v) => {
    const joint = Math.min(u * 2 % 1, 1 - (u * 2 % 1), v * 2 % 1, 1 - (v * 2 % 1)) < 0.006;
    const l = joint ? 104 : 158 + (fbm(u * 4, v * 4, 4, 5) - 0.5) * 62 + (noise(u * 160, v * 160, 160) - 0.5) * 14;
    return [l, l * 1.005, l];
  })), 3.2);
}

// Six-sided tiles, white with here and there a blue one. The pattern repeats after 8 by 8 tiles.
export function hexagons() {
  const W = 1024, H = 1024, across = W / 8, down = H / 8, canvas = paint(W, () => [168, 176, 192]), c = canvas.getContext('2d');
  for (let row = -1; row <= 8; row++) for (let column = -1; column <= 8; column++) {
    const i = ((row + 8) % 8) * 8 + ((column + 8) % 8), pick = noise(i * 7.3, 11.1), l = 0.94 + noise(i * 3.7, 5.5) * 0.08;
    const tone = pick > 0.8 ? [54, 84, 178] : pick > 0.68 ? [164, 180, 228] : pick > 0.6 ? [196, 190, 230] : [234, 238, 245], x = (column + (((row + 8) % 2) ? 0.5 : 0)) * across, y = row * down;
    c.fillStyle = `rgb(${tone.map((n) => clampByte(n * l) | 0).join(' ')})`; c.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6; c.lineTo(x + Math.cos(a) * across * 0.555, y + Math.sin(a) * down * 0.65); } c.fill();
  }
  return spread(texture(canvas), 2.0);
}

export function grass() {
  return spread(texture(paint(512, (u, v) => {
    const l = 0.72 + fbm(u * 8, v * 8, 8, 4) * 0.4 + (noise(u * 220, v * 220, 220) - 0.5) * 0.45;
    return [112 * l, 124 * l, 72 * l];
  })), 2.4);
}

// Everything that more than one room uses, made once.
export function createTextures() {
  const oak = parquet();
  for (const map of Object.values(oak)) map.repeat.setScalar(1 / (0.32 * PARQUET));
  return { oak, plaster: plaster(), grain: walnut(), weave: woven() };
}
