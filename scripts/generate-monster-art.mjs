import { mkdir, writeFile } from 'node:fs/promises';
import { deflateSync } from 'node:zlib';
import { dirname, join } from 'node:path';

const root = join(import.meta.dirname, '..', 'public/assets/custom');

const rgb = (hex) => hex.match(/[\da-f]{2}/gi).map((v) => parseInt(v, 16));

const px = (d, w, h, x, y, c, a = 255) => {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || iy < 0 || ix >= w || iy >= h) return;
  const i = (iy * w + ix) * 4;
  const [r, g, b] = rgb(c);
  if (a >= 255 || d[i + 3] === 0) {
    d[i] = r;
    d[i + 1] = g;
    d[i + 2] = b;
    d[i + 3] = a;
  } else {
    const t = a / 255;
    d[i] = Math.round(d[i] * (1 - t) + r * t);
    d[i + 1] = Math.round(d[i + 1] * (1 - t) + g * t);
    d[i + 2] = Math.round(d[i + 2] * (1 - t) + b * t);
    d[i + 3] = Math.min(255, Math.round(d[i + 3] + a * (1 - d[i + 3] / 255)));
  }
};

const rect = (d, w, h, x, y, rw, rh, c, a = 255) => {
  for (let yy = y; yy < y + rh; yy += 1) {
    for (let xx = x; xx < x + rw; xx += 1) px(d, w, h, xx, yy, c, a);
  }
};

const oval = (d, w, h, cx, cy, rx, ry, c, a = 255) => {
  for (let y = -Math.ceil(ry); y <= Math.ceil(ry); y += 1) {
    for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x += 1) {
      if ((x * x) / (rx * rx + 0.01) + (y * y) / (ry * ry + 0.01) <= 1) {
        px(d, w, h, cx + x, cy + y, c, a);
      }
    }
  }
};

const line = (d, w, h, x1, y1, x2, y2, c, t = 1, a = 255) => {
  const n = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1));
  for (let i = 0; i <= n; i += 1) {
    rect(
      d,
      w,
      h,
      Math.round(x1 + ((x2 - x1) * i) / Math.max(1, n)),
      Math.round(y1 + ((y2 - y1) * i) / Math.max(1, n)),
      t,
      t,
      c,
      a,
    );
  }
};

const poly = (d, w, h, pts, c, a = 255) => {
  const ys = pts.map((p) => p[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y += 1) {
    const hits = [];
    pts.forEach(([x1, y1], i) => {
      const [x2, y2] = pts[(i + 1) % pts.length];
      if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
        hits.push(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1));
      }
    });
    hits.sort((aVal, bVal) => aVal - bVal);
    for (let i = 0; i < hits.length; i += 2) {
      for (let x = Math.ceil(hits[i]); x <= hits[i + 1]; x += 1) px(d, w, h, x, y, c, a);
    }
  }
};

const addOutline = (d, w, h, outlineHex = '#0f1018') => {
  const copy = new Uint8Array(d);
  const [or, og, ob] = rgb(outlineHex);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const idx = (y * w + x) * 4;
      if (copy[idx + 3] > 20) continue;
      let hit = false;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < w && ny < h && copy[(ny * w + nx) * 4 + 3] > 180) {
          hit = true;
          break;
        }
      }
      if (hit) {
        d[idx] = or;
        d[idx + 1] = og;
        d[idx + 2] = ob;
        d[idx + 3] = 255;
      }
    }
  }
};

const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length);
  body.copy(out, 4);
  let crc = 0xffffffff;
  for (const b of body) {
    crc ^= b;
    for (let i = 0; i < 8; i += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, body.length + 4);
  return out;
};

const savePng = async (name, w, h, d) => {
  const raw = Buffer.alloc(h * (1 + w * 4));
  for (let y = 0; y < h; y += 1) {
    const i = y * (1 + w * 4);
    raw[i] = 0;
    Buffer.from(d.buffer, d.byteOffset + y * w * 4, w * 4).copy(raw, i + 1);
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w);
  head.writeUInt32BE(h, 4);
  head[8] = 8;
  head[9] = 6;
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  const outPath = join(root, name);
  await mkdir(dirname(outPath), { recursive: true });
  await writeFile(outPath, png);
};

// =========================================================================
// 8 Distinct 32x32 Monsters (facing left toward heroes!)
// =========================================================================

const drawGoblin = (d, f) => {
  const b = f === 1 ? -1 : 0;
  oval(d, 32, 32, 16, 28, 9, 2.5, '#0b0d14', 170);
  // Gold treasure sack on back
  oval(d, 32, 32, 23, 18 + b, 5, 6, '#9c6b2f');
  oval(d, 32, 32, 23, 17 + b, 3.5, 4, '#d9a441');
  px(d, 32, 32, 22, 15 + b, '#fef08a');
  // Legs & ragged leather vest
  rect(d, 32, 32, 11, 23, 4, 5, '#4b6b3a');
  rect(d, 32, 32, 17, 23, 4, 5, '#4b6b3a');
  poly(d, 32, 32, [[10, 16 + b], [21, 16 + b], [22, 24], [9, 24]], '#6b4226');
  rect(d, 32, 32, 12, 18 + b, 7, 4, '#9e6238');
  // Big pointy goblin ears & wicked green head
  poly(d, 32, 32, [[10, 12 + b], [3, 9 + b], [9, 15 + b]], '#65a34e');
  poly(d, 32, 32, [[20, 12 + b], [27, 9 + b], [21, 15 + b]], '#65a34e');
  oval(d, 32, 32, 15, 13 + b, 6, 5, '#74b857');
  rect(d, 32, 32, 11, 12 + b, 2, 2, '#facc15'); // wicked yellow eyes
  rect(d, 32, 32, 15, 12 + b, 2, 2, '#facc15');
  rect(d, 32, 32, 11, 15 + b, 5, 1, '#fef08a'); // grin
  // Wicked dagger on left hand
  line(d, 32, 32, 9, 19 + b, 4, 15 + b, '#cbd5e1', 2);
  px(d, 32, 32, 4, 14 + b, '#ffffff');
  addOutline(d, 32, 32);
};

const drawWolf = (d, f) => {
  const b = f === 1 ? -1 : 0;
  oval(d, 32, 32, 16, 28, 11, 2.5, '#0b0d14', 170);
  // Bushy tail
  poly(d, 32, 32, [[22, 17 + b], [29, 12 + b], [28, 17 + b], [23, 20 + b]], '#525b70');
  // Legs
  rect(d, 32, 32, 9, 21, 3, 7, '#3b4254');
  rect(d, 32, 32, 14, 22, 3, 6, '#2e3445');
  rect(d, 32, 32, 20, 21, 3, 7, '#3b4254');
  // Sleek wolf torso & silver mane
  oval(d, 32, 32, 17, 18 + b, 8, 5, '#5b647a');
  oval(d, 32, 32, 14, 17 + b, 5, 4.5, '#8c96ad');
  // Fierce wolf head facing left
  oval(d, 32, 32, 9, 14 + b, 5, 4.5, '#6d778f');
  rect(d, 32, 32, 3, 14 + b, 5, 3, '#9ba5bd'); // snout
  poly(d, 32, 32, [[8, 11 + b], [9, 6 + b], [12, 11 + b]], '#4b5366'); // ear
  poly(d, 32, 32, [[11, 11 + b], [13, 7 + b], [14, 11 + b]], '#4b5366');
  rect(d, 32, 32, 6, 13 + b, 2, 2, '#fb7185'); // glowing crimson eye
  px(d, 32, 32, 4, 17 + b, '#ffffff'); // fang
  addOutline(d, 32, 32);
};

const drawSkeleton = (d, f) => {
  const b = f === 1 ? -1 : 0;
  oval(d, 32, 32, 16, 28, 8, 2.5, '#0b0d14', 170);
  // Bone legs
  rect(d, 32, 32, 12, 22, 2, 6, '#e2d9c2');
  rect(d, 32, 32, 18, 22, 2, 6, '#e2d9c2');
  // Ribcage & armor belt
  rect(d, 32, 32, 11, 14 + b, 10, 8, '#303445');
  for (let r = 0; r < 3; r += 1) rect(d, 32, 32, 12, 15 + r * 2 + b, 8, 1, '#e8dfc5');
  rect(d, 32, 32, 11, 21 + b, 10, 2, '#8b6543');
  // Crisp skull
  oval(d, 32, 32, 16, 9 + b, 5.5, 5, '#ede4cc');
  rect(d, 32, 32, 13, 13 + b, 6, 2, '#d4cab0'); // jaw
  rect(d, 32, 32, 12, 9 + b, 2, 2, '#38bdf8'); // ghostly blue eye sockets
  rect(d, 32, 32, 17, 9 + b, 2, 2, '#38bdf8');
  // Rusted sword on left & round shield on right
  line(d, 32, 32, 9, 19 + b, 4, 9 + b, '#94a3b8', 2);
  rect(d, 32, 32, 7, 17 + b, 4, 2, '#b58b50');
  oval(d, 32, 32, 23, 18 + b, 3.5, 5, '#5a4638');
  oval(d, 32, 32, 23, 18 + b, 2, 3, '#9c7848');
  addOutline(d, 32, 32);
};

const drawWraith = (d, f) => {
  const b = f === 1 ? -2 : 0;
  oval(d, 32, 32, 16, 29, 7, 2, '#0b0d14', 120);
  // Tattered floating spectral cloak
  poly(d, 32, 32, [[10, 12 + b], [22, 12 + b], [25, 26 + b], [20, 23 + b], [16, 27 + b], [12, 23 + b], [7, 26 + b]], '#3b2d6b');
  poly(d, 32, 32, [[12, 13 + b], [20, 13 + b], [21, 23 + b], [11, 23 + b]], '#5e4aa8');
  // Hood & glowing eyes
  poly(d, 32, 32, [[10, 13 + b], [13, 5 + b], [19, 5 + b], [22, 13 + b]], '#2a1f52');
  rect(d, 32, 32, 12, 8 + b, 8, 5, '#0e0b1a');
  rect(d, 32, 32, 13, 10 + b, 2, 2, '#67e8f9');
  rect(d, 32, 32, 17, 10 + b, 2, 2, '#67e8f9');
  // Spectral wisp orbs
  oval(d, 32, 32, 6, 17 - b, 2, 2, '#67e8f9', 200);
  oval(d, 32, 32, 26, 15 + b, 2, 2, '#c084fc', 200);
  addOutline(d, 32, 32);
};

const drawImp = (d, f) => {
  const b = f === 1 ? -2 : 0;
  oval(d, 32, 32, 16, 28, 7, 2, '#0b0d14', 150);
  // Bat wings
  poly(d, 32, 32, [[11, 15 + b], [3, 9 + b], [4, 18 + b], [10, 19 + b]], '#7f1d1d');
  poly(d, 32, 32, [[21, 15 + b], [29, 9 + b], [28, 18 + b], [22, 19 + b]], '#7f1d1d');
  // Crimson body & fiery tail
  oval(d, 32, 32, 16, 19 + b, 5.5, 6, '#dc2626');
  oval(d, 32, 32, 16, 19 + b, 3.5, 4, '#f97316');
  // Horned head
  oval(d, 32, 32, 16, 11 + b, 5, 4.5, '#ef4444');
  poly(d, 32, 32, [[12, 8 + b], [9, 3 + b], [14, 7 + b]], '#fde047');
  poly(d, 32, 32, [[20, 8 + b], [23, 3 + b], [18, 7 + b]], '#fde047');
  rect(d, 32, 32, 13, 10 + b, 2, 2, '#fef08a');
  rect(d, 32, 32, 17, 10 + b, 2, 2, '#fef08a');
  addOutline(d, 32, 32);
};

const drawGolem = (d, f) => {
  const b = f === 1 ? -1 : 0;
  oval(d, 32, 32, 16, 29, 11, 2.5, '#0b0d14', 180);
  // Massive boulder legs & torso
  rect(d, 32, 32, 9, 22, 5, 6, '#3d2c28');
  rect(d, 32, 32, 18, 22, 5, 6, '#3d2c28');
  rect(d, 32, 32, 7, 10 + b, 18, 13, '#4f3832');
  rect(d, 32, 32, 9, 12 + b, 14, 9, '#734a3c');
  // Glowing magma cracks across chest
  line(d, 32, 32, 12, 13 + b, 16, 18 + b, '#ff7b29', 2);
  line(d, 32, 32, 16, 18 + b, 20, 14 + b, '#fbbf24', 1);
  // Hulking arms
  rect(d, 32, 32, 3, 12 + b, 5, 11, '#5e4038');
  rect(d, 32, 32, 24, 12 + b, 5, 11, '#5e4038');
  // Stone head with blazing core eyes
  rect(d, 32, 32, 11, 5 + b, 10, 6, '#5c4138');
  rect(d, 32, 32, 13, 7 + b, 2, 2, '#fef08a');
  rect(d, 32, 32, 17, 7 + b, 2, 2, '#fef08a');
  addOutline(d, 32, 32);
};

const drawStalker = (d, f) => {
  const b = f === 1 ? -1 : 0;
  oval(d, 32, 32, 16, 28, 9, 2.5, '#0b0d14', 170);
  // Void cloak & sleek assassin silhouette
  poly(d, 32, 32, [[10, 13 + b], [22, 13 + b], [25, 27], [7, 27]], '#241b42');
  poly(d, 32, 32, [[12, 14 + b], [20, 14 + b], [21, 24], [11, 24]], '#422c7a');
  // Horned void mask
  oval(d, 32, 32, 16, 10 + b, 5.5, 5, '#1d1636');
  poly(d, 32, 32, [[11, 8 + b], [8, 3 + b], [13, 6 + b]], '#a855f7');
  poly(d, 32, 32, [[21, 8 + b], [24, 3 + b], [19, 6 + b]], '#a855f7');
  rect(d, 32, 32, 13, 9 + b, 2, 2, '#f43f5e');
  rect(d, 32, 32, 17, 9 + b, 2, 2, '#f43f5e');
  // Dual glowing void blades
  line(d, 32, 32, 8, 17 + b, 3, 24 + b, '#e879f9', 2);
  line(d, 32, 32, 24, 17 + b, 29, 24 + b, '#e879f9', 2);
  addOutline(d, 32, 32);
};

const drawKnight = (d, f) => {
  const b = f === 1 ? -1 : 0;
  oval(d, 32, 32, 16, 28, 10, 2.5, '#0b0d14', 180);
  // Tattered abyss cape
  poly(d, 32, 32, [[12, 13 + b], [24, 13 + b], [27, 27], [15, 27]], '#4c1d4b');
  // Dark steel armor
  rect(d, 32, 32, 10, 22, 5, 6, '#272c40');
  rect(d, 32, 32, 17, 22, 5, 6, '#272c40');
  rect(d, 32, 32, 9, 13 + b, 14, 10, '#363d59');
  rect(d, 32, 32, 11, 14 + b, 10, 7, '#58648c');
  rect(d, 32, 32, 14, 15 + b, 4, 5, '#d4b259'); // gold trim
  // Horned dark helm
  rect(d, 32, 32, 11, 6 + b, 10, 7, '#2d334a');
  poly(d, 32, 32, [[11, 7 + b], [7, 2 + b], [12, 5 + b]], '#94a3b8');
  poly(d, 32, 32, [[21, 7 + b], [25, 2 + b], [20, 5 + b]], '#94a3b8');
  rect(d, 32, 32, 12, 9 + b, 8, 2, '#f43f5e'); // blazing crimson visor
  // Abyssal Greatsword on left
  line(d, 32, 32, 8, 22 + b, 4, 5 + b, '#cbd5e1', 2);
  rect(d, 32, 32, 5, 19 + b, 6, 2, '#d4b259');
  addOutline(d, 32, 32);
};

// =========================================================================
// 5 Epic 64x64 Bosses!
// =========================================================================

const drawBossForest = (d, f) => {
  const b = f === 1 ? -2 : 0;
  oval(d, 64, 64, 32, 58, 22, 4, '#090b10', 185);
  // Massive gnarled ancient roots & trunk
  poly(d, 64, 64, [[16, 56], [22, 36 + b], [42, 36 + b], [48, 56], [38, 56], [32, 46 + b], [26, 56]], '#4a3222');
  rect(d, 64, 64, 20, 22 + b, 24, 24, '#5e3f28');
  rect(d, 64, 64, 24, 24 + b, 16, 20, '#7a5233');
  // Giant branch arms
  line(d, 64, 64, 20, 28 + b, 8, 42 + b, '#5e3f28', 6);
  line(d, 64, 64, 44, 28 + b, 54, 42 + b, '#5e3f28', 6);
  // Lush glowing emerald canopy crown
  oval(d, 64, 64, 32, 15 + b, 22, 11, '#1e4d2b');
  oval(d, 64, 64, 22, 13 + b, 12, 8, '#2d7a42');
  oval(d, 64, 64, 42, 13 + b, 12, 8, '#2d7a42');
  oval(d, 64, 64, 32, 10 + b, 14, 7, '#4ade80');
  // Glowing amber treant face & rune core
  rect(d, 64, 64, 24, 27 + b, 5, 4, '#fbbf24');
  rect(d, 64, 64, 35, 27 + b, 5, 4, '#fbbf24');
  px(d, 64, 64, 26, 28 + b, '#ffffff');
  px(d, 64, 64, 37, 28 + b, '#ffffff');
  oval(d, 64, 64, 32, 38 + b, 4, 5, '#4ade80');
  oval(d, 64, 64, 32, 38 + b, 2, 3, '#fef08a');
  addOutline(d, 64, 64);
};

const drawBossCrypt = (d, f) => {
  const b = f === 1 ? -2 : 0;
  oval(d, 64, 64, 32, 58, 18, 4, '#090b10', 180);
  // Royal tattered purple Lich robes
  poly(d, 64, 64, [[16, 24 + b], [48, 24 + b], [52, 56], [42, 52], [32, 57], [22, 52], [12, 56]], '#2b1b52');
  poly(d, 64, 64, [[22, 26 + b], [42, 26 + b], [44, 52], [20, 52]], '#4c2c85');
  rect(d, 64, 64, 29, 26 + b, 6, 26, '#d4a24c'); // gold royal sash
  // Spiked bone pauldrons
  oval(d, 64, 64, 18, 26 + b, 7, 5, '#cbd5e1');
  oval(d, 64, 64, 46, 26 + b, 7, 5, '#cbd5e1');
  // Skeletal Lich Head & Golden Crown
  oval(d, 64, 64, 32, 18 + b, 9, 9, '#e8dfc5');
  poly(d, 64, 64, [[22, 12 + b], [24, 4 + b], [28, 10 + b], [32, 2 + b], [36, 10 + b], [40, 4 + b], [42, 12 + b]], '#fbbf24');
  rect(d, 64, 64, 26, 16 + b, 4, 4, '#38bdf8'); // frost-fire Lich eyes
  rect(d, 64, 64, 34, 16 + b, 4, 4, '#38bdf8');
  px(d, 64, 64, 28, 17 + b, '#ffffff');
  px(d, 64, 64, 36, 17 + b, '#ffffff');
  // Giant Frost-Skull Staff on left
  line(d, 64, 64, 11, 14 + b, 11, 54, '#64748b', 3);
  oval(d, 64, 64, 11, 12 + b, 6, 6, '#38bdf8', 220);
  oval(d, 64, 64, 11, 12 + b, 3.5, 3.5, '#e0f2fe');
  addOutline(d, 64, 64);
};

const drawBossMagma = (d, f) => {
  const b = f === 1 ? -2 : 0;
  oval(d, 64, 64, 32, 58, 23, 4, '#090b10', 185);
  // Huge spread fiery dragon wings!
  poly(d, 64, 64, [[24, 28 + b], [4, 10 + b], [6, 36 + b], [22, 38 + b]], '#7f1d1d');
  poly(d, 64, 64, [[22, 29 + b], [9, 17 + b], [10, 33 + b], [22, 35 + b]], '#ea580c');
  poly(d, 64, 64, [[40, 28 + b], [60, 10 + b], [58, 36 + b], [42, 38 + b]], '#7f1d1d');
  poly(d, 64, 64, [[42, 29 + b], [55, 17 + b], [54, 33 + b], [42, 35 + b]], '#ea580c');
  // Dragon body & molten chest plates
  oval(d, 64, 64, 32, 39 + b, 14, 15, '#451a1a');
  oval(d, 64, 64, 32, 40 + b, 9, 11, '#f97316');
  for (let y = 33; y <= 47; y += 4) rect(d, 64, 64, 26, y + b, 12, 2, '#fde047');
  // Horned Dragon Head
  oval(d, 64, 64, 32, 19 + b, 11, 9, '#991b1b');
  poly(d, 64, 64, [[23, 13 + b], [15, 3 + b], [26, 10 + b]], '#fbbf24');
  poly(d, 64, 64, [[41, 13 + b], [49, 3 + b], [38, 10 + b]], '#fbbf24');
  rect(d, 64, 64, 25, 18 + b, 5, 3, '#fef08a');
  rect(d, 64, 64, 34, 18 + b, 5, 3, '#fef08a');
  addOutline(d, 64, 64);
};

const drawBossAbyss = (d, f) => {
  const b = f === 1 ? -2 : 0;
  oval(d, 64, 64, 32, 58, 20, 4, '#090b10', 180);
  // 4 Fallen Seraph dark-violet feathered wings
  poly(d, 64, 64, [[24, 26 + b], [3, 12 + b], [7, 32 + b], [22, 34 + b]], '#4c1d95');
  poly(d, 64, 64, [[40, 26 + b], [61, 12 + b], [57, 32 + b], [42, 34 + b]], '#4c1d95');
  poly(d, 64, 64, [[24, 36 + b], [8, 38 + b], [12, 52 + b], [24, 46 + b]], '#6d28d9');
  poly(d, 64, 64, [[40, 36 + b], [56, 38 + b], [52, 52 + b], [40, 46 + b]], '#6d28d9');
  // Armored Seraph body
  poly(d, 64, 64, [[22, 24 + b], [42, 24 + b], [45, 55], [19, 55]], '#1e1b33');
  rect(d, 64, 64, 26, 26 + b, 12, 24, '#3b3266');
  rect(d, 64, 64, 30, 26 + b, 4, 24, '#f59e0b');
  // Hooded Angelic Helm + Shattered Halo
  oval(d, 64, 64, 32, 8 + b, 12, 3, '#f43f5e');
  oval(d, 64, 64, 32, 8 + b, 8, 1.5, '#090b10', 0);
  oval(d, 64, 64, 32, 18 + b, 8, 8, '#2e274d');
  rect(d, 64, 64, 26, 17 + b, 12, 3, '#fda4af');
  // Blazing Abyssal Blade
  line(d, 64, 64, 15, 42 + b, 8, 10 + b, '#f43f5e', 4);
  line(d, 64, 64, 15, 42 + b, 8, 10 + b, '#fef08a', 2);
  addOutline(d, 64, 64);
};

const drawBossRiftGuardian = (d, f) => {
  const b = f === 1 ? -2 : 0;
  oval(d, 64, 64, 32, 58, 22, 4, '#090b10', 190);
  // Cosmic floating void-rune ring behind colossus
  oval(d, 64, 64, 32, 30 + b, 26, 22, '#a855f7', 110);
  oval(d, 64, 64, 32, 30 + b, 21, 17, '#090b10', 0);
  // Eldritch Void Colossus body
  poly(d, 64, 64, [[16, 22 + b], [48, 22 + b], [52, 54], [38, 50], [32, 57], [26, 50], [12, 54]], '#2e1065');
  poly(d, 64, 64, [[22, 24 + b], [42, 24 + b], [44, 48], [20, 48]], '#6b21a8');
  oval(d, 64, 64, 32, 36 + b, 7, 7, '#ec4899');
  oval(d, 64, 64, 32, 36 + b, 4, 4, '#fdf4ff');
  // Void-lightning crown & triple glowing eyes
  poly(d, 64, 64, [[20, 15 + b], [14, 3 + b], [26, 10 + b], [32, 1 + b], [38, 10 + b], [50, 3 + b], [44, 15 + b]], '#f43f5e');
  oval(d, 64, 64, 32, 18 + b, 10, 9, '#1e0b3d');
  rect(d, 64, 64, 24, 18 + b, 4, 3, '#38bdf8');
  rect(d, 64, 64, 36, 18 + b, 4, 3, '#38bdf8');
  rect(d, 64, 64, 30, 13 + b, 4, 3, '#f43f5e'); // 3rd cosmic eye
  addOutline(d, 64, 64);
};

const MOBS = [
  ['monster_goblin.png', drawGoblin],
  ['monster_wolf.png', drawWolf],
  ['monster_skeleton.png', drawSkeleton],
  ['monster_wraith.png', drawWraith],
  ['monster_imp.png', drawImp],
  ['monster_golem.png', drawGolem],
  ['monster_void_stalker.png', drawStalker],
  ['monster_abyss_knight.png', drawKnight],
];

for (const [file, drawer] of MOBS) {
  const sheet = new Uint8Array(64 * 32 * 4);
  for (let f = 0; f < 2; f += 1) {
    const frame = new Uint8Array(32 * 32 * 4);
    drawer(frame, f);
    for (let y = 0; y < 32; y += 1) sheet.set(frame.subarray(y * 128, y * 128 + 128), y * 256 + f * 128);
  }
  await savePng(file, 64, 32, sheet);
}

const BOSSES = [
  ['boss_forest.png', drawBossForest],
  ['boss_crypt.png', drawBossCrypt],
  ['boss_magma.png', drawBossMagma],
  ['boss_abyss.png', drawBossAbyss],
  ['boss_rift_guardian.png', drawBossRiftGuardian],
];

for (const [file, drawer] of BOSSES) {
  const sheet = new Uint8Array(128 * 64 * 4);
  for (let f = 0; f < 2; f += 1) {
    const frame = new Uint8Array(64 * 64 * 4);
    drawer(frame, f);
    for (let y = 0; y < 64; y += 1) sheet.set(frame.subarray(y * 256, y * 256 + 256), y * 512 + f * 256);
  }
  await savePng(file, 128, 64, sheet);
}

console.log('Generated 8 distinct custom monsters (64x32) & 5 epic bosses (128x64) under ' + root);
