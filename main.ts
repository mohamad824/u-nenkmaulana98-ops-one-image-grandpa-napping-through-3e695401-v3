// main.ts — procedural 1024x1024 PNG entry for "Grandpa Napping Through His Own Birthday Surprise"
// Node 22+, no external packages / no network. Run: node main.ts  ->  /output/entry.png
// Deterministic: no clocks, no randomness. Two runs produce byte-identical output.

const fs = require('fs');
const zlib = require('zlib');

const W = 1024;
const H = 1024;
const IMG = new Uint8Array(W * H * 4);

function pidx(x, y) {
  return (y * W + x) * 4;
}

function blend(ii, r, g, b, a) {
  const alpha = (a === undefined ? 255 : a) / 255;
  const ia = 1 - alpha;
  IMG[ii] = (IMG[ii] * ia + r * alpha) | 0;
  IMG[ii + 1] = (IMG[ii + 1] * ia + g * alpha) | 0;
  IMG[ii + 2] = (IMG[ii + 2] * ia + b * alpha) | 0;
}

const ROW = new Uint8Array(W * 4);

function hline(x0, x1, y, c, a) {
  if (y < 0 || y >= H) return;
  if (x0 < 0) x0 = 0;
  if (x1 >= W) x1 = W - 1;
  if (x0 > x1) return;
  const i = pidx(x0 | 0, y);
  const len = x1 - x0 + 1;
  if (a === 255) {
    for (let k = 0; k < len; k++) {
      ROW[k * 4] = c[0];
      ROW[k * 4 + 1] = c[1];
      ROW[k * 4 + 2] = c[2];
       ROW[k * 4 + 3] = c[3] === undefined ? 255 : c[3];
    }
    IMG.set(ROW.subarray(0, len * 4), i);
  } else {
    for (let k = 0; k < len; k++) {
      blend(i + k * 4, c[0], c[1], c[2], a);
    }
  }
}

function setPixel(x, y, c, a) {
  x = x | 0;
  y = y | 0;
  if (x < 0 || x >= W || y < 0 || y >= H) return;
  blend(pidx(x, y), c[0], c[1], c[2], a === undefined ? 255 : a);
}

function rect(x, y, w, h, c, a) {
  if (a === 255 && w > 0 && h > 0) {
    for (let yy = y; yy < y + h; yy++) hline(x, x + w - 1, yy, c, 255);
    return;
  }
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) setPixel(xx, yy, c, a);
  }
}

function fillAll(c) {
  for (let i = 0; i < IMG.length; i += 4) {
    IMG[i] = c[0];
    IMG[i + 1] = c[1];
    IMG[i + 2] = c[2];
    IMG[i + 3] = c[3] === undefined ? 255 : c[3];
  }
}

function circle(cx, cy, r, c, a) {
  r = r | 0;
  if (r <= 0) {
    if (r === 0) setPixel(cx, cy, c, a);
    return;
  }
  for (let dy = -r; dy <= r; dy++) {
    const dx = Math.sqrt(Math.max(0, r * r - dy * dy)) | 0;
    hline(cx - dx, cx + dx, cy + dy, c, a);
  }
}

function ellipse(cx, cy, rx, ry, c, a) {
  ry = ry | 0;
  for (let dy = -ry; dy <= ry; dy++) {
    const dx = (rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry)))) | 0;
    hline(cx - dx, cx + dx, cy + dy, c, a);
  }
}

function polygon(pts, c, a) {
  const n = pts.length;
  const edges = [];
  let ymin = Infinity;
  let ymax = -Infinity;
  for (let i = 0; i < n; i++) {
    let x0 = pts[i][0];
    let y0 = pts[i][1];
    let x1 = pts[(i + 1) % n][0];
    let y1 = pts[(i + 1) % n][1];
    if (y0 === y1) continue;
    if (y0 > y1) {
      const t = x0; x0 = x1; x1 = t;
      const t2 = y0; y0 = y1; y1 = t2;
    }
    edges.push({ y0: y0, y1: y1, x: x0, dx: (x1 - x0) / (y1 - y0) });
    if (y0 < ymin) ymin = y0;
    if (y1 > ymax) ymax = y1;
  }
  for (let y = Math.ceil(ymin); y < Math.floor(ymax); y++) {
    const xs = [];
    for (const e of edges) {
      if (y >= e.y0 && y < e.y1) xs.push(e.x + e.dx * (y - e.y0));
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      hline(xs[k] | 0, xs[k + 1] | 0, y, c, a);
    }
  }
}

function line(x0, y0, x1, y1, width, c, a) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.sqrt(dx * dx + dy * dy);
  const hw = width / 2;
  if (len < 0.5) {
    circle(x0, y0, hw, c, a);
    return;
  }
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const steps = Math.ceil(len);
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const cx = x0 + dx * t;
    const cy = y0 + dy * t;
    for (let w = -hw; w <= hw; w += 0.5) {
      setPixel(cx + w * nx, cy + w * ny, c, a);
    }
  }
  circle(x0, y0, hw, c, a);
  circle(x1, y1, hw, c, a);
}

function arcEllipse(cx, cy, rx, ry, a0, a1, width, c, a) {
  const steps = Math.ceil(Math.abs(a1 - a0) * Math.max(rx, ry) / 4) + 1;
  let prev = null;
  for (let s = 0; s <= steps; s++) {
    const ang = a0 + (a1 - a0) * (s / steps);
    const x = cx + Math.cos(ang) * rx;
    const y = cy + Math.sin(ang) * ry;
    if (prev) line(prev[0], prev[1], x, y, width, c, a);
    prev = [x, y];
  }
}

function roundRect(x, y, w, h, r, c, a) {
  rect(x + r, y, w - 2 * r, h, c, a);
  rect(x, y + r, r, h - 2 * r, c, a);
  rect(x + w - r, y + r, r, h - 2 * r, c, a);
  circle(x + r, y + r, r, c, a);
  circle(x + w - r - 1, y + r, r, c, a);
  circle(x + r, y + h - r - 1, r, c, a);
  circle(x + w - r - 1, y + h - r - 1, r, c, a);
}

const PI = Math.PI;

// palette
const SKY = [252, 238, 211];
const FLOOR = [216, 174, 128];
const BASE = [196, 158, 112];
const CHAIR = [144, 86, 64];
const CHAIR_L = [188, 130, 102];
const CHAIR_D = [110, 62, 44];
const SKIN = [222, 174, 138];
const SKIN_D = [190, 145, 110];
const HAIR = [244, 244, 238];
const HAIR_GRAY = [174, 174, 168];
const PAJAMA = [58, 88, 154];
const PAJAMA_L = [94, 122, 188];
const PAJAMA_D = [38, 60, 116];
const CAKE = [248, 128, 146];
const CAKE_F = [255, 114, 148];
const CAKE_D = [196, 84, 106];
const FLAME = [255, 224, 86];
const FLAME_C = [255, 140, 34];
const FLAME_H = [255, 244, 170];
const HAT = [208, 52, 66];
const HAT_L = [255, 240, 230];
const BALLOONS = [[240, 58, 90], [52, 152, 226], [244, 200, 66], [218, 108, 230], [90, 200, 130]];
const CLOTH = [248, 242, 230];
const RUG = [190, 144, 98];

// ---------- background ----------
fillAll(SKY);
rect(0, 700, W, 324, FLOOR);
rect(0, 690, W, 10, BASE);

// rug under chair
ellipse(512, 965, 360, 80, RUG);
// soft floor shadow beneath chair
ellipse(512, 895, 300, 42, [0, 0, 0], 24);

// ---------- balloons (short strings, nothing crossing the sleeping face) ----------
const balloons = [
  { x: 360, y: 392, c: BALLOONS[0] },
  { x: 444, y: 452, c: BALLOONS[3] },
  { x: 500, y: 328, c: BALLOONS[1] },
  { x: 592, y: 424, c: BALLOONS[2] },
  { x: 692, y: 402, c: BALLOONS[4] },
];
for (const b of balloons) {
  line(b.x, b.y + 30, b.x, b.y + 50, 2, [90, 90, 90], 230);
  circle(b.x, b.y + 52, 5, [70, 70, 70]); // knot
  circle(b.x, b.y, 28, b.c);
  circle(b.x - 9, b.y - 10, 10, [255, 255, 255], 44); // highlight
}

// confetti in the air
const confetti = [[382, 306, 255, 255, 255], [642, 322, 255, 220, 120], [452, 518, 255, 90, 110], [704, 500, 120, 220, 255], [562, 380, 230, 110, 235]];
for (const cf of confetti) circle(cf[0], cf[1], 4, [cf[2], cf[3], cf[4]], 200);

// ---------- armchair ----------
roundRect(272, 490, 490, 300, 56, CHAIR); // back
rect(304, 700, 430, 140, CHAIR); // seat
roundRect(284, 620, 130, 130, 30, CHAIR); // left armrest
roundRect(618, 620, 130, 130, 30, CHAIR); // right armrest
rect(334, 770, 40, 70, CHAIR_D); // front left leg hint
rect(662, 770, 40, 70, CHAIR_D); // front right leg hint
ellipse(400, 542, 92, 44, CHAIR_L, 30); // back highlight left
ellipse(640, 542, 92, 44, CHAIR_L, 30); // back highlight right

// ---------- grandpa (asleep in the centre) ----------
// pillow under head
ellipse(512, 630, 126, 62, [250, 246, 238]);
ellipse(512, 646, 126, 62, [224, 214, 190], 24);

// body / pyjamas
rect(420, 640, 184, 160, PAJAMA); // torso
rect(420, 800, 184, 14, PAJAMA_D); // waist seam
for (const sx of [432, 472, 532, 572]) rect(sx, 640, 6, 160, PAJAMA_L); // stripes
rect(500, 640, 8, 160, PAJAMA_L); // centre stripe
rect(390, 654, 34, 122, PAJAMA); // left sleeve
rect(612, 654, 34, 122, PAJAMA); // right sleeve
circle(404, 712, 13, SKIN); // left hand on armrest
circle(620, 712, 13, SKIN); // right hand on armrest
circle(512, 724, 16, SKIN); // hand on belly

// head resting on pillow
circle(512, 558, 56, SKIN);
ellipse(512, 514, 66, 36, HAIR); // white hair cap
circle(458, 526, 22, HAIR);
circle(566, 526, 22, HAIR);
line(482, 506, 496, 498, 2, [222, 222, 216]); // hair texture
line(512, 498, 526, 504, 2, [222, 222, 216]);
line(538, 508, 552, 500, 2, [222, 222, 216]);

// peaceful sleeping face
arcEllipse(480, 552, 16, 14, 0.18 * PI, 0.82 * PI, 4, [92, 66, 52]); // left closed eye
arcEllipse(544, 552, 16, 14, 0.18 * PI, 0.82 * PI, 4, [92, 66, 52]); // right closed eye
line(464, 542, 472, 536, 2, [92, 66, 52]); // lashes
line(480, 540, 488, 534, 2, [92, 66, 52]);
line(496, 542, 504, 536, 2, [92, 66, 52]);
line(528, 542, 536, 536, 2, [92, 66, 52]);
line(544, 540, 552, 534, 2, [92, 66, 52]);
line(560, 542, 568, 536, 2, [92, 66, 52]);
line(462, 558, 474, 564, 1, [170, 132, 104]); // corner wrinkles
line(566, 558, 554, 564, 1, [170, 132, 104]);
arcEllipse(480, 536, 18, 6, 0.2 * PI, 0.8 * PI, 2, [110, 80, 62]); // relaxed brows
arcEllipse(544, 536, 18, 6, 0.2 * PI, 0.8 * PI, 2, [110, 80, 62]);
ellipse(512, 570, 7, 9, [198, 154, 122]); // nose
circle(506, 568, 2.5, [172, 132, 102]); // nostrils
circle(518, 568, 2.5, [172, 132, 102]);
arcEllipse(512, 588, 13, 9, 0.05 * PI, 0.95 * PI, 3, [100, 60, 52]); // relaxed open mouth
arcEllipse(512, 588, 10, 7, 0.05 * PI, 0.95 * PI, 2, [60, 34, 30], 190); // inside
ellipse(484, 566, 14, 9, [240, 140, 150], 30); // blush
ellipse(540, 566, 14, 9, [240, 140, 150], 30);
ellipse(504, 526, 20, 12, [255, 255, 255], 36); // forehead highlight
ellipse(512, 604, 26, 7, [170, 132, 104], 35); // chin shadow
ellipse(452, 558, 8, 16, SKIN); // left ear
ellipse(572, 558, 8, 16, SKIN); // right ear
ellipse(512, 508, 46, 20, [255, 255, 255], 26); // hair rim light
ellipse(512, 748, 96, 30, [0, 0, 0], 16); // body shadow on chair seat

// ---------- birthday table ----------
rect(320, 800, 390, 52, [138, 100, 72]); // table
rect(300, 800, 430, 204, CLOTH); // tablecloth
line(300, 892, 730, 892, 1, [228, 218, 202]); // cloth fold
line(300, 956, 730, 956, 1, [228, 218, 202]);

// cake
circle(512, 862, 60, CAKE);
ellipse(512, 838, 60, 22, CAKE_F); // frosting top
ellipse(512, 872, 56, 14, CAKE_D, 90); // side shadow
line(452, 852, 512, 866, 2, CAKE_D);
line(512, 866, 572, 852, 2, CAKE_D);

// candles
const candles = [
  { x: 474, c: [222, 44, 66] },
  { x: 496, c: [44, 172, 230] },
  { x: 528, c: [244, 204, 70] },
  { x: 550, c: [52, 200, 112] },
];
for (const cd of candles) {
  rect(cd.x - 4, 770, 8, 32, cd.c);
  rect(cd.x - 3, 770, 2, 32, [255, 255, 255], 40); // highlight
  ellipse(cd.x, 764, 6, 9, FLAME);
  ellipse(cd.x, 759, 3, 5, FLAME_H);
  ellipse(cd.x, 768, 5, 5, FLAME_C, 70); // flame glow
}

// ---------- family: frozen mid-surprise, fingers on lips ----------
function familyMember(cx, headY, shirt, pants, hairc, hatXOff) {
  // body
  rect(cx - 46, 760, 92, 140, shirt);
  rect(cx - 46, 900, 92, 90, pants);
  // arms down by sides
  rect(cx - 46, 760, 16, 90, shirt);
  rect(cx + 30, 760, 16, 90, shirt);
  // head
  circle(cx, headY, 32, SKIN);
  circle(cx, headY - 10, 34, hairc);
  circle(cx - 18, headY - 4, 14, hairc);
  circle(cx + 18, headY - 4, 14, hairc);
  // face: eyes open, shouting mouth
  circle(cx - 10, headY - 4, 2.5, [60, 44, 36]);
  circle(cx + 10, headY - 4, 2.5, [60, 44, 36]);
  arcEllipse(cx, headY + 12, 10, 7, PI, 2 * PI, 3, [100, 55, 50]);
  ellipse(cx, headY + 14, 8, 5, [70, 38, 36], 180); // open mouth inside
  ellipse(cx - 10, headY + 6, 7, 4, [240, 150, 150], 40); // blush
  ellipse(cx + 10, headY + 6, 7, 4, [240, 150, 150], 40);
  // finger on lips (shh)
  line(cx - 2, headY + 2, cx + 2, headY + 14, 3, SKIN);
  circle(cx + 2, headY + 15, 5, SKIN);
  // party hat
  polygon([
    [cx, headY - 48 + hatXOff],
    [cx - 36, headY - 8],
    [cx + 36, headY - 8],
  ], HAT);
  arcEllipse(cx, headY - 8, 36, 7, PI, 2 * PI, 2, [150, 100, 94]); // hat brim
  circle(cx, headY - 52 + hatXOff, 5, HAT_L); // pom-pom
  rect(cx - 10, headY - 30, 20, 5, [255, 255, 255], 48); // hat stripe
}

familyMember(300, 690, [96, 150, 205], [70, 90, 140], [130, 84, 50], 0); // child left
familyMember(716, 682, [200, 96, 110], [100, 62, 82], HAIR_GRAY, -2); // adult right

// ---------- final soft touches ----------
ellipse(512, 522, 70, 24, [255, 255, 255], 22); // pillow top highlight
ellipse(360, 500, 44, 16, [255, 255, 255], 18); // balloon highlight zone soft
ellipse(670, 494, 44, 16, [255, 255, 255], 18);

// ---------- PNG encoder ----------
const CRCTable = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRCTable[i] = c;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRCTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  const all = Buffer.concat([t, data]);
  crc.writeUInt32BE(crc32(all), 0);
  return Buffer.concat([len, t, data, crc]);
}
function encodePNG() {
  const rowBytes = W * 4;
  const raw = Buffer.allocUnsafeSlow ? Buffer.allocUnsafeSlow(H * (1 + rowBytes)) : Buffer.alloc(H * (1 + rowBytes));
  let off = 0;
  for (let y = 0; y < H; y++) {
    raw[off++] = 0; // filter: none
    raw.set(IMG.subarray(y * rowBytes, (y + 1) * rowBytes), off);
    off += rowBytes;
  }
  const idat = zlib.deflateSync(raw);

  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const png = encodePNG();
fs.mkdirSync('/output', { recursive: true });
fs.writeFileSync('/output/entry.png', png);
console.log('wrote /output/entry.png', png.length, 'bytes,', W, 'x', H);
