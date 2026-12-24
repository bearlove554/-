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
    for (let xx = x; xx < x + rw; xx += 1) {
      px(d, w, h, xx, yy, c, a);
    }
  }
};

const oval = (d, w, h, cx, cy, rx, ry, c, a = 255) => {
  for (let y = -ry; y <= ry; y += 1) {
    for (let x = -rx; x <= rx; x += 1) {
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
  const minY = Math.floor(Math.min(...ys));
  const maxY = Math.ceil(Math.max(...ys));
  for (let y = minY; y <= maxY; y += 1) {
    const hits = [];
    pts.forEach(([x1, y1], i) => {
      const [x2, y2] = pts[(i + 1) % pts.length];
      if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
        hits.push(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1));
      }
    });
    hits.sort((aVal, bVal) => aVal - bVal);
    for (let i = 0; i < hits.length; i += 2) {
      for (let x = Math.ceil(hits[i]); x <= hits[i + 1]; x += 1) {
        px(d, w, h, x, y, c, a);
      }
    }
  }
};

const addOutline = (d, w, h, outlineHex = '#10121b') => {
  const copy = new Uint8Array(d);
  const [or, og, ob] = rgb(outlineHex);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const idx = (y * w + x) * 4;
      if (copy[idx + 3] > 20) continue;
      let neighborSolid = false;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < w && ny < h && copy[(ny * w + nx) * 4 + 3] > 180) {
          neighborSolid = true;
          break;
        }
      }
      if (neighborSolid) {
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
// 1) 32x32 4-frame Battle Sprites (distinct silhouette, gear & animation!)
// =========================================================================

const drawYanxiong = (d, f) => {
  const bob = f === 1 ? -1 : 0;
  const atk = f >= 2;
  const swing = f === 2 ? -2 : f === 3 ? 2 : 0;
  // Ground shadow
  oval(d, 32, 32, 15, 29, 10, 2.5, '#0b0d14', 175);
  // Crimson heavy war-cape billowing left
  poly(d, 32, 32, [[6, 14 + bob], [14, 13 + bob], [13, 27], [3 - (atk ? 2 : 0), 27]], '#8b2323');
  poly(d, 32, 32, [[7, 15 + bob], [12, 15 + bob], [11, 25], [5, 25]], '#b8322a');
  // Thick armored legs & iron boots
  rect(d, 32, 32, 10, 23, 5, 5, '#4c3428');
  rect(d, 32, 32, 17, 23, 5, 5, '#4c3428');
  rect(d, 32, 32, 10, 26, 5, 2, '#d8a656');
  rect(d, 32, 32, 17, 26, 5, 2, '#d8a656');
  // Broad heavy torso & spiked bronze chestplate
  rect(d, 32, 32, 8, 13 + bob, 16, 11, '#5e3b28');
  rect(d, 32, 32, 10, 14 + bob, 12, 9, '#9c6334');
  rect(d, 32, 32, 12, 15 + bob, 8, 6, '#cf9448');
  rect(d, 32, 32, 9, 21 + bob, 14, 2, '#f2ca78'); // heavy gold belt
  rect(d, 32, 32, 14, 20 + bob, 4, 3, '#c83e2b'); // ruby buckle
  // Massive bear-fur pauldrons
  oval(d, 32, 32, 8, 14 + bob, 4, 3.5, '#7a4b2a');
  oval(d, 32, 32, 23, 14 + bob, 4, 3.5, '#7a4b2a');
  rect(d, 32, 32, 6, 13 + bob, 4, 2, '#e6bd6c');
  rect(d, 32, 32, 21, 13 + bob, 4, 2, '#e6bd6c');
  // Bear-head war-helm with round bear ears!
  oval(d, 32, 32, 11, 5 + bob, 2.5, 2.5, '#8c5832'); // left bear ear
  oval(d, 32, 32, 21, 5 + bob, 2.5, 2.5, '#8c5832'); // right bear ear
  px(d, 32, 32, 11, 5 + bob, '#d8a66a');
  px(d, 32, 32, 21, 5 + bob, '#d8a66a');
  oval(d, 32, 32, 16, 9 + bob, 6, 5, '#6e4326');
  rect(d, 32, 32, 11, 8 + bob, 10, 4, '#241816'); // helmet visor slit
  rect(d, 32, 32, 13, 9 + bob, 2, 2, '#ffcf56'); // glowing amber eyes
  rect(d, 32, 32, 18, 9 + bob, 2, 2, '#ffcf56');
  rect(d, 32, 32, 12, 12 + bob, 8, 2, '#c88c46'); // armored jaw guard
  // Heavy Tower Shield on left arm
  rect(d, 32, 32, 4, 16 + bob, 6, 10, '#3e2b24');
  rect(d, 32, 32, 5, 17 + bob, 4, 8, '#a67238');
  rect(d, 32, 32, 6, 19 + bob, 2, 4, '#f7d883'); // shield emblem
  // Giant Earth Warhammer / Battleaxe on right arm
  const axX = atk ? 26 + swing : 26;
  const axY = atk ? 7 + swing : 11 + bob;
  line(d, 32, 32, 23, 18 + bob, axX, axY, '#6e472b', 2);
  rect(d, 32, 32, axX - 3, axY - 3, 7, 6, '#8c96a8');
  rect(d, 32, 32, axX - 2, axY - 2, 5, 4, '#e6ecf5');
  rect(d, 32, 32, axX - 1, axY - 1, 3, 2, '#f5c258'); // gold rune on axe
  if (atk) {
    line(d, 32, 32, 24, 5, 30, 14, '#ffe184', 1);
  }
  addOutline(d, 32, 32);
};

const drawLaopeng = (d, f) => {
  const bob = f === 1 ? -1 : 0;
  const atk = f >= 2;
  oval(d, 32, 32, 15, 29, 8, 2.5, '#0b0d14', 165);
  // Flowing midnight-indigo wizard robe
  poly(d, 32, 32, [[10, 14 + bob], [21, 14 + bob], [23, 28], [8, 28]], '#2a1d54');
  poly(d, 32, 32, [[12, 15 + bob], [19, 15 + bob], [21, 27], [10, 27]], '#4a338c');
  rect(d, 32, 32, 14, 15 + bob, 3, 13, '#8162cc'); // center arcane sash
  rect(d, 32, 32, 11, 20 + bob, 9, 2, '#f4c765'); // golden waist sash
  // Face & arcane collar
  rect(d, 32, 32, 11, 9 + bob, 9, 6, '#f2d2b6');
  rect(d, 32, 32, 13, 11 + bob, 2, 2, '#5ce6ff'); // glowing arcane eyes
  rect(d, 32, 32, 17, 11 + bob, 2, 2, '#5ce6ff');
  // Dramatic pointed wizard hat with gold star band!
  poly(d, 32, 32, [[7, 9 + bob], [24, 9 + bob], [21, 7 + bob], [10, 7 + bob]], '#26194d'); // wide brim
  poly(d, 32, 32, [[10, 8 + bob], [20, 8 + bob], [17, 1 + bob], [12, 3 + bob]], '#3f2a7d');
  poly(d, 32, 32, [[14, 1 + bob], [17, 1 + bob], [21, 3 + bob], [17, 4 + bob]], '#5c3fb5'); // bent hat tip
  rect(d, 32, 32, 10, 7 + bob, 11, 2, '#f4c765'); // gold band
  px(d, 32, 32, 15, 7 + bob, '#72f0ff'); // gem on hat
  // Floating cyan elemental orb on left hand
  const orbY = 15 + (f % 2 === 0 ? -1 : 1);
  oval(d, 32, 32, 6, orbY, 3, 3, '#38bdf8', 180);
  oval(d, 32, 32, 6, orbY, 2, 2, '#bae6fd');
  px(d, 32, 32, 6, orbY - 1, '#ffffff');
  // Tall Arcane Crystal Staff on right hand
  const staffX = atk ? 26 : 25;
  line(d, 32, 32, staffX, 7 + bob, staffX, 27, '#8a623a', 2);
  oval(d, 32, 32, staffX, 6 + bob, atk ? 4 : 3, atk ? 4 : 3, '#a855f7', 210);
  oval(d, 32, 32, staffX, 6 + bob, 2, 2, '#72f0ff');
  px(d, 32, 32, staffX, 5 + bob, '#ffffff');
  if (atk) {
    px(d, 32, 32, staffX + 4, 4, '#f4c765');
    px(d, 32, 32, staffX + 3, 10, '#72f0ff');
  }
  addOutline(d, 32, 32);
};

const drawLaosi = (d, f) => {
  const bob = f === 1 ? -1 : 0;
  const atk = f >= 2;
  oval(d, 32, 32, 15, 29, 8, 2.5, '#0b0d14', 165);
  // Quiver with glowing arrows on back
  line(d, 32, 32, 7, 10 + bob, 11, 20 + bob, '#5a3a28', 2);
  px(d, 32, 32, 6, 9 + bob, '#73e8d4');
  px(d, 32, 32, 8, 8 + bob, '#73e8d4');
  // Agile dark-slate ranger legs & boots
  rect(d, 32, 32, 11, 22, 4, 6, '#1e2433');
  rect(d, 32, 32, 16, 22, 4, 6, '#1e2433');
  rect(d, 32, 32, 11, 26, 4, 2, '#3d4a63');
  rect(d, 32, 32, 16, 26, 4, 2, '#3d4a63');
  // Sleek dark shadow leather coat
  poly(d, 32, 32, [[10, 14 + bob], [20, 14 + bob], [21, 23], [9, 23]], '#263042');
  rect(d, 32, 32, 12, 15 + bob, 6, 7, '#3a4963');
  line(d, 32, 32, 11, 15 + bob, 19, 22 + bob, '#8a9bb5', 1); // chest bandolier
  // Flowing crimson assassin scarf!
  rect(d, 32, 32, 10, 12 + bob, 10, 3, '#c82842');
  poly(d, 32, 32, [[10, 13 + bob], [5, 16 + bob], [4, 20 + bob], [9, 17 + bob]], '#e03652');
  // Deep shadow hood + glowing teal eyes
  poly(d, 32, 32, [[9, 12 + bob], [11, 5 + bob], [16, 4 + bob], [20, 6 + bob], [21, 12 + bob]], '#1b2230');
  rect(d, 32, 32, 11, 8 + bob, 8, 4, '#0f131c'); // shadow inside hood
  rect(d, 32, 32, 13, 9 + bob, 2, 2, '#5ef2db'); // sharp glowing teal eyes
  rect(d, 32, 32, 17, 9 + bob, 2, 2, '#5ef2db');
  // Large recurve mechanical Shadow Bow on right
  const bowX = atk ? 25 : 23;
  line(d, 32, 32, bowX, 9 + bob, bowX + 3, 17 + bob, '#c9a66b', 2);
  line(d, 32, 32, bowX + 3, 17 + bob, bowX, 25 + bob, '#c9a66b', 2);
  line(d, 32, 32, bowX, 10 + bob, bowX, 24 + bob, '#94a3b8', 1); // bowstring
  // Glowing shadow arrow ready!
  line(d, 32, 32, bowX - 3, 17 + bob, bowX + (atk ? 6 : 4), 17 + bob, '#5ef2db', 1);
  if (atk) {
    px(d, 32, 32, bowX + 6, 17 + bob, '#ffffff');
    px(d, 32, 32, bowX + 5, 16 + bob, '#a78bfa');
    px(d, 32, 32, bowX + 5, 18 + bob, '#a78bfa');
  }
  addOutline(d, 32, 32);
};

const drawXiaoshuo = (d, f) => {
  const bob = f === 1 ? -1 : 0;
  const atk = f >= 2;
  oval(d, 32, 32, 15, 29, 8, 2.5, '#0b0d14', 165);
  // Radiant golden light-wings behind shoulders
  poly(d, 32, 32, [[10, 14 + bob], [4, 10 + bob], [5, 17 + bob], [10, 19 + bob]], '#fef08a', 210);
  poly(d, 32, 32, [[20, 14 + bob], [26, 10 + bob], [25, 17 + bob], [20, 19 + bob]], '#fef08a', 210);
  // White & gold holy paladin-cleric vestments
  poly(d, 32, 32, [[10, 14 + bob], [21, 14 + bob], [23, 28], [8, 28]], '#e8e2d0');
  rect(d, 32, 32, 13, 15 + bob, 5, 13, '#d9a441'); // gold stole
  rect(d, 32, 32, 14, 17 + bob, 3, 5, '#fff6cc'); // holy cross highlight
  rect(d, 32, 32, 13, 18 + bob, 5, 2, '#fff6cc');
  // Head, warm hair & golden circlet
  rect(d, 32, 32, 11, 7 + bob, 9, 7, '#f8dcc0');
  rect(d, 32, 32, 10, 6 + bob, 11, 3, '#e0b354'); // golden hair/circlet
  rect(d, 32, 32, 13, 10 + bob, 2, 2, '#3b82f6'); // clear sky-blue eyes
  rect(d, 32, 32, 17, 10 + bob, 2, 2, '#3b82f6');
  // Floating golden Halo ring above head!
  oval(d, 32, 32, 15, 3 + bob, 6, 1.5, '#fde047');
  oval(d, 32, 32, 15, 3 + bob, 3.5, 0.8, '#0b0d14', 0);
  px(d, 32, 32, 15, 2 + bob, '#ffffff');
  // Holy Tome on left hand
  rect(d, 32, 32, 6, 18 + bob, 5, 6, '#3b82f6');
  rect(d, 32, 32, 7, 19 + bob, 3, 4, '#fef08a');
  // Sun-Crested Holy Scepter on right hand
  const sx = atk ? 26 : 25;
  line(d, 32, 32, sx, 8 + bob, sx, 27, '#d9a441', 2);
  oval(d, 32, 32, sx, 7 + bob, atk ? 4 : 3, atk ? 4 : 3, '#fde047');
  oval(d, 32, 32, sx, 7 + bob, 2, 2, '#ffffff');
  if (atk) {
    line(d, 32, 32, sx - 4, 7 + bob, sx + 4, 7 + bob, '#fffbeb', 1);
    line(d, 32, 32, sx, 3 + bob, sx, 11 + bob, '#fffbeb', 1);
  }
  addOutline(d, 32, 32);
};

const drawWangmengxin = (d, f) => {
  const bob = f === 1 ? -1 : 0;
  const atk = f >= 2;
  oval(d, 32, 32, 14, 29, 8, 2.5, '#0b0d14', 165);
  // Big brown adventurer backpack with rolled scroll on back!
  rect(d, 32, 32, 5, 14 + bob, 6, 10, '#6e4526');
  rect(d, 32, 32, 6, 15 + bob, 4, 4, '#9e683a');
  rect(d, 32, 32, 5, 12 + bob, 6, 2, '#f5e6c4'); // parchment scroll tied on top
  // Energetic green tunic & boots
  rect(d, 32, 32, 10, 23, 4, 5, '#3b2d26');
  rect(d, 32, 32, 15, 23, 4, 5, '#3b2d26');
  poly(d, 32, 32, [[9, 15 + bob], [19, 15 + bob], [20, 24], [8, 24]], '#2d6a4f');
  rect(d, 32, 32, 11, 16 + bob, 6, 7, '#52b788');
  rect(d, 32, 32, 9, 21 + bob, 10, 2, '#e9c46a'); // explorer belt
  // Cute expressive face + spiky hair + brass explorer goggles on forehead!
  rect(d, 32, 32, 10, 8 + bob, 9, 7, '#fae0c4');
  poly(d, 32, 32, [[9, 9 + bob], [11, 4 + bob], [14, 6 + bob], [17, 4 + bob], [20, 9 + bob]], '#40916c'); // spiky emerald hair
  rect(d, 32, 32, 10, 6 + bob, 4, 3, '#e9c46a'); // left goggle frame
  rect(d, 32, 32, 15, 6 + bob, 4, 3, '#e9c46a'); // right goggle frame
  rect(d, 32, 32, 11, 7 + bob, 2, 1, '#72efdd'); // goggle lens
  rect(d, 32, 32, 16, 7 + bob, 2, 1, '#72efdd');
  rect(d, 32, 32, 12, 11 + bob, 2, 2, '#1b263b'); // bright eyes
  rect(d, 32, 32, 16, 11 + bob, 2, 2, '#1b263b');
  // Glowing lime star-wand waving!
  const wx = atk ? 26 : 24;
  const wy = atk ? 8 : 11 + bob;
  line(d, 32, 32, 19, 18 + bob, wx, wy, '#a87c4f', 2);
  oval(d, 32, 32, wx, wy - 1, 2.5, 2.5, '#a3e635');
  px(d, 32, 32, wx, wy - 1, '#ffffff');
  // Cute bouncy cyan Slime companion at feet!
  const sy = 25 + (f % 2 === 0 ? 0 : -2);
  oval(d, 32, 32, 26, sy, 4.5, 3.5, '#2a9d8f');
  oval(d, 32, 32, 26, sy - 1, 3.5, 2.5, '#72efdd');
  px(d, 32, 32, 25, sy - 1, '#10212b');
  px(d, 32, 32, 28, sy - 1, '#10212b');
  px(d, 32, 32, 24, sy - 2, '#ffffff');
  addOutline(d, 32, 32);
};

// =========================================================================
// 2) Dedicated 48x48 High-Detail Close-Up Portraits for UI & Ultimate Cut-In
// =========================================================================

const drawPortraitBg = (d, cTop, cBot, borderHex, glowHex) => {
  const [tr, tg, tb] = rgb(cTop);
  const [br, bg, bb] = rgb(cBot);
  for (let y = 0; y < 48; y += 1) {
    const t = y / 47;
    const r = Math.round(tr * (1 - t) + br * t);
    const g = Math.round(tg * (1 - t) + bg * t);
    const b = Math.round(tb * (1 - t) + bb * t);
    for (let x = 0; x < 48; x += 1) {
      const i = (y * 48 + x) * 4;
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
      d[i + 3] = 255;
    }
  }
  oval(d, 48, 48, 24, 22, 18, 18, glowHex, 55);
  oval(d, 48, 48, 24, 22, 11, 11, glowHex, 40);
  // Subtle corner frame
  rect(d, 48, 48, 0, 0, 48, 2, borderHex);
  rect(d, 48, 48, 0, 46, 48, 2, borderHex);
  rect(d, 48, 48, 0, 0, 2, 48, borderHex);
  rect(d, 48, 48, 46, 0, 2, 48, borderHex);
};

const drawPortraitYanxiong = (d) => {
  drawPortraitBg(d, '#3b1d14', '#160d10', '#d99a4e', '#f59e0b');
  // Broad crimson cape & fur-lined pauldrons
  poly(d, 48, 48, [[4, 46], [9, 30], [39, 30], [44, 46]], '#7c2222');
  oval(d, 48, 48, 12, 36, 9, 7, '#6e4326');
  oval(d, 48, 48, 36, 36, 9, 7, '#6e4326');
  rect(d, 48, 48, 14, 33, 20, 13, '#a66b38');
  rect(d, 48, 48, 18, 35, 12, 9, '#d8a052');
  // Bear ears on helm
  oval(d, 48, 48, 13, 12, 5, 5, '#7a4b2a');
  oval(d, 48, 48, 35, 12, 5, 5, '#7a4b2a');
  oval(d, 48, 48, 13, 12, 2.5, 2.5, '#d8a66a');
  oval(d, 48, 48, 35, 12, 2.5, 2.5, '#d8a66a');
  // Heavy bear-knight helmet
  oval(d, 48, 48, 24, 22, 13, 12, '#5c3822');
  oval(d, 48, 48, 24, 20, 11, 9, '#8c5832');
  rect(d, 48, 48, 13, 19, 22, 7, '#1d1312'); // dark visor
  rect(d, 48, 48, 16, 21, 5, 3, '#ffcf56'); // fierce glowing eyes
  rect(d, 48, 48, 27, 21, 5, 3, '#ffcf56');
  px(d, 48, 48, 18, 21, '#ffffff');
  px(d, 48, 48, 29, 21, '#ffffff');
  // Gold crest & armored jaw
  poly(d, 48, 48, [[21, 10], [27, 10], [25, 19], [23, 19]], '#f2ca78');
  rect(d, 48, 48, 15, 27, 18, 5, '#c98e46');
  rect(d, 48, 48, 19, 29, 10, 2, '#f2ca78');
};

const drawPortraitLaopeng = (d) => {
  drawPortraitBg(d, '#24174d', '#0d0b1a', '#9b8afb', '#38bdf8');
  // Robe & high arcane collar
  poly(d, 48, 48, [[7, 46], [13, 32], [35, 32], [41, 46]], '#382570');
  poly(d, 48, 48, [[14, 34], [24, 42], [34, 34], [34, 46], [14, 46]], '#5c3fb5');
  rect(d, 48, 48, 22, 35, 4, 11, '#f4c765');
  // Face
  oval(d, 48, 48, 24, 25, 9, 9, '#f2d2b6');
  rect(d, 48, 48, 18, 23, 4, 3, '#38bdf8'); // glowing arcane eyes
  rect(d, 48, 48, 26, 23, 4, 3, '#38bdf8');
  px(d, 48, 48, 20, 23, '#ffffff');
  px(d, 48, 48, 28, 23, '#ffffff');
  // Pointed starry wizard hat
  poly(d, 48, 48, [[5, 20], [43, 20], [37, 16], [11, 16]], '#26194d');
  poly(d, 48, 48, [[12, 17], [36, 17], [28, 3], [19, 6]], '#4a338c');
  poly(d, 48, 48, [[24, 3], [29, 3], [36, 8], [28, 10]], '#6d4cd1');
  rect(d, 48, 48, 12, 16, 24, 3, '#f4c765');
  oval(d, 48, 48, 24, 17, 2.5, 2.5, '#72f0ff');
  // Orbiting arcane sparks
  oval(d, 48, 48, 9, 31, 3, 3, '#38bdf8', 220);
  px(d, 48, 48, 9, 30, '#ffffff');
  oval(d, 48, 48, 39, 27, 2.5, 2.5, '#c084fc', 220);
};

const drawPortraitLaosi = (d) => {
  drawPortraitBg(d, '#162133', '#0a0d14', '#5ef2db', '#e11d48');
  // Dark shadow shoulders & crimson scarf
  poly(d, 48, 48, [[6, 46], [12, 32], [36, 32], [42, 46]], '#232d40');
  rect(d, 48, 48, 13, 28, 22, 8, '#be1e3a');
  rect(d, 48, 48, 15, 30, 18, 4, '#e03652');
  // Deep hood
  poly(d, 48, 48, [[10, 30], [14, 10], [24, 6], [34, 10], [38, 30]], '#1b2333');
  poly(d, 48, 48, [[14, 28], [17, 14], [24, 11], [31, 14], [34, 28]], '#0d111a');
  // Razor-sharp glowing teal eyes peering from shadow
  poly(d, 48, 48, [[16, 21], [22, 23], [17, 24]], '#5ef2db');
  poly(d, 48, 48, [[32, 21], [26, 23], [31, 24]], '#5ef2db');
  px(d, 48, 48, 19, 22, '#ffffff');
  px(d, 48, 48, 29, 22, '#ffffff');
  // Moonlight rim on hood
  line(d, 48, 48, 14, 11, 24, 7, '#64748b', 1);
  line(d, 48, 48, 24, 7, 34, 11, '#64748b', 1);
};

const drawPortraitXiaoshuo = (d) => {
  drawPortraitBg(d, '#3b2e14', '#16121c', '#fde047', '#fef08a');
  // Golden halo behind head
  oval(d, 48, 48, 24, 10, 12, 3.5, '#fde047');
  oval(d, 48, 48, 24, 10, 8.5, 1.8, '#3b2e14');
  // White & gold holy robes
  poly(d, 48, 48, [[7, 46], [13, 33], [35, 33], [41, 46]], '#efe9d8');
  rect(d, 48, 48, 20, 34, 8, 12, '#d9a441');
  rect(d, 48, 48, 23, 36, 2, 7, '#fffbeb');
  rect(d, 48, 48, 21, 38, 6, 2, '#fffbeb');
  // Golden hair & warm face
  oval(d, 48, 48, 24, 23, 11, 11, '#d9a441');
  oval(d, 48, 48, 24, 25, 9, 9, '#f8dcc0');
  rect(d, 48, 48, 15, 16, 18, 4, '#f4c765'); // golden circlet
  px(d, 48, 48, 24, 17, '#38bdf8'); // sapphire gem on circlet
  rect(d, 48, 48, 18, 23, 3, 3, '#2563eb'); // warm clear eyes
  rect(d, 48, 48, 27, 23, 3, 3, '#2563eb');
  px(d, 48, 48, 19, 23, '#ffffff');
  px(d, 48, 48, 28, 23, '#ffffff');
  line(d, 48, 48, 22, 29, 26, 29, '#c97b63', 1); // gentle smile
};

const drawPortraitWangmengxin = (d) => {
  drawPortraitBg(d, '#17382b', '#0c161a', '#86efac', '#52b788');
  // Explorer tunic & scarf
  poly(d, 48, 48, [[7, 46], [13, 33], [35, 33], [41, 46]], '#2d6a4f');
  rect(d, 48, 48, 15, 32, 18, 5, '#e9c46a');
  // Spiky emerald hair & cheerful face
  poly(d, 48, 48, [[11, 24], [14, 10], [21, 14], [26, 8], [32, 13], [37, 24]], '#40916c');
  oval(d, 48, 48, 24, 26, 9, 8.5, '#fae0c4');
  // Brass adventurer goggles on forehead!
  rect(d, 48, 48, 13, 15, 9, 6, '#e9c46a');
  rect(d, 48, 48, 26, 15, 9, 6, '#e9c46a');
  rect(d, 48, 48, 22, 17, 4, 2, '#9e683a');
  rect(d, 48, 48, 15, 16, 5, 4, '#56cfe1');
  rect(d, 48, 48, 28, 16, 5, 4, '#56cfe1');
  px(d, 48, 48, 16, 17, '#ffffff');
  px(d, 48, 48, 29, 17, '#ffffff');
  // Bright enthusiastic eyes & big grin
  rect(d, 48, 48, 18, 24, 3, 3, '#1b263b');
  rect(d, 48, 48, 27, 24, 3, 3, '#1b263b');
  px(d, 48, 48, 19, 24, '#ffffff');
  px(d, 48, 48, 28, 24, '#ffffff');
  rect(d, 48, 48, 21, 29, 6, 2, '#e07a5f');
  // Mini Slime buddy peeking on shoulder!
  oval(d, 48, 48, 39, 39, 6, 5, '#2a9d8f');
  oval(d, 48, 48, 39, 38, 4.5, 3.5, '#72efdd');
  px(d, 48, 48, 37, 38, '#10212b');
  px(d, 48, 48, 41, 38, '#10212b');
  px(d, 48, 48, 36, 36, '#ffffff');
};

const SPRITE_DRAWERS = {
  yanxiong: drawYanxiong,
  laopeng: drawLaopeng,
  laosi: drawLaosi,
  xiaoshuo: drawXiaoshuo,
  wangmengxin: drawWangmengxin,
};

const PORTRAIT_DRAWERS = {
  yanxiong: drawPortraitYanxiong,
  laopeng: drawPortraitLaopeng,
  laosi: drawPortraitLaosi,
  xiaoshuo: drawPortraitXiaoshuo,
  wangmengxin: drawPortraitWangmengxin,
};

for (const id of Object.keys(SPRITE_DRAWERS)) {
  // 128x32 4-frame battle sprite sheet
  const sheet = new Uint8Array(128 * 32 * 4);
  for (let f = 0; f < 4; f += 1) {
    const frame = new Uint8Array(32 * 32 * 4);
    SPRITE_DRAWERS[id](frame, f);
    for (let y = 0; y < 32; y += 1) {
      sheet.set(frame.subarray(y * 128, y * 128 + 128), y * 512 + f * 128);
    }
  }
  await savePng(`hero_${id}.png`, 128, 32, sheet);

  // 48x48 dedicated close-up bust portrait
  const portrait = new Uint8Array(48 * 48 * 4);
  PORTRAIT_DRAWERS[id](portrait);
  await savePng(`hero_${id}_portrait.png`, 48, 48, portrait);
}

console.log('Generated distinct custom hero sprites (128x32) & portraits (48x48) under ' + root);
