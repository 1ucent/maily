/*
 * Maily — tools/make-icons.mjs
 * Renders the PWA / iOS app icons (full-bleed gradient square + envelope mark)
 * with a tiny signed-distance renderer and a zero-dependency PNG encoder.
 *
 *   node tools/make-icons.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const OUT_DIR = path.resolve(process.argv[2] || 'assets');
const C1 = [0x63, 0x66, 0xf1]; // indigo-500
const C2 = [0x8b, 0x5c, 0xf6]; // violet-500
const SS = 4; // supersampling factor

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

function roundedRectSdf(px, py, x0, y0, x1, y1, r) {
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const hw = (x1 - x0) / 2 - r;
  const hh = (y1 - y0) / 2 - r;
  const dx = Math.abs(px - cx) - hw;
  const dy = Math.abs(py - cy) - hh;
  const ax = Math.max(dx, 0);
  const ay = Math.max(dy, 0);
  return Math.min(Math.max(dx, dy), 0) + Math.hypot(ax, ay) - r;
}

function segmentDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / len2;
  t = clamp(t, 0, 1);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function render(size) {
  const W = size * SS;
  const acc = new Float32Array(size * size * 4);

  const bodyX0 = 0.205 * W;
  const bodyX1 = 0.795 * W;
  const bodyY0 = 0.305 * W;
  const bodyY1 = 0.695 * W;
  const bodyR = 0.095 * W;
  const stroke = 0.057 * W;
  const half = stroke / 2;

  const flap = [
    [0.246 * W, 0.352 * W, 0.5 * W, 0.552 * W],
    [0.5 * W, 0.552 * W, 0.754 * W, 0.352 * W]
  ];

  for (let y = 0; y < W; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const t = clamp((x / W) * 0.55 + (y / W) * 0.45, 0, 1);
      let r = C1[0] + (C2[0] - C1[0]) * t;
      let g = C1[1] + (C2[1] - C1[1]) * t;
      let b = C1[2] + (C2[2] - C1[2]) * t;

      const px = x + 0.5;
      const py = y + 0.5;
      const bodyEdge = Math.abs(roundedRectSdf(px, py, bodyX0, bodyY0, bodyX1, bodyY1, bodyR)) - half;
      const flap1 = segmentDist(px, py, ...flap[0]) - half;
      const flap2 = segmentDist(px, py, ...flap[1]) - half;
      const mark = clamp(0.5 - Math.min(bodyEdge, flap1, flap2), 0, 1);

      r = r * (1 - mark) + 255 * mark;
      g = g * (1 - mark) + 255 * mark;
      b = b * (1 - mark) + 255 * mark;

      const sx = Math.floor(x / SS);
      const sy = Math.floor(y / SS);
      const i = (sy * size + sx) * 4;
      acc[i] += r;
      acc[i + 1] += g;
      acc[i + 2] += b;
      acc[i + 3] += 255;
    }
  }

  const count = SS * SS;
  const rgba = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i += 1) {
    rgba[i * 4] = Math.round(acc[i * 4] / count);
    rgba[i * 4 + 1] = Math.round(acc[i * 4 + 1] / count);
    rgba[i * 4 + 2] = Math.round(acc[i * 4 + 2] / count);
    rgba[i * 4 + 3] = 255;
  }
  return rgba;
}

/* ------------------------------- PNG writer ------------------------------- */
const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buffer) {
  let c = -1;
  for (let i = 0; i < buffer.length; i += 1) c = CRC_TABLE[(c ^ buffer[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([length, typeBuf, data, crc]);
}

function encodePng(width, height, rgba) {
  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * stride] = 0; // filter: none
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

const targets = [
  ['icon-192.png', 192],
  ['icon-512.png', 512],
  ['apple-touch-icon.png', 180],
  ['favicon-32.png', 32]
];

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const [name, size] of targets) {
  const png = encodePng(size, size, render(size));
  fs.writeFileSync(path.join(OUT_DIR, name), png);
  console.log(`wrote ${name} (${size}x${size}, ${png.length} bytes)`);
}
