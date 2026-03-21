/**
 * Generates icon16.png, icon48.png, icon128.png in src/icons/
 * using only Node.js built-ins — no extra dependencies needed.
 *
 * Icon design: dark rounded square, green background, white seedling sprout
 */

import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = join(__dirname, '..', 'src', 'icons');

// ─── RGBA helpers ────────────────────────────────────────────────────────────

const C = {
  transparent: [0, 0, 0, 0],
  bg:          [13,  17,  23,  255], // #0d1117 GitHub dark
  green:       [35,  134, 54,  255], // #238636
  greenLight:  [63,  185, 80,  255], // #3fb950
  white:       [240, 246, 252, 255], // #f0f6fc
};

// ─── Pixel buffer ─────────────────────────────────────────────────────────────

function createBuffer(size) {
  const buf = new Uint8Array(size * size * 4);
  // fill with transparent
  return buf;
}

function setPixel(buf, size, x, y, [r, g, b, a]) {
  x = Math.round(x);
  y = Math.round(y);
  if (x < 0 || x >= size || y < 0 || y >= size) return;
  const i = (y * size + x) * 4;

  // Alpha composite over existing pixel
  const srcA = a / 255;
  const dstA = buf[i + 3] / 255;
  const outA = srcA + dstA * (1 - srcA);
  if (outA === 0) return;

  buf[i]     = Math.round((r * srcA + buf[i]     * dstA * (1 - srcA)) / outA);
  buf[i + 1] = Math.round((g * srcA + buf[i + 1] * dstA * (1 - srcA)) / outA);
  buf[i + 2] = Math.round((b * srcA + buf[i + 2] * dstA * (1 - srcA)) / outA);
  buf[i + 3] = Math.round(outA * 255);
}

// ─── Drawing primitives ───────────────────────────────────────────────────────

/** Anti-aliased filled circle */
function fillCircle(buf, size, cx, cy, r, color) {
  for (let y = Math.floor(cy - r - 1); y <= Math.ceil(cy + r + 1); y++) {
    for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r + 1); x++) {
      const d = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);
      const alpha = Math.max(0, Math.min(1, r - d + 0.5));
      if (alpha > 0) {
        setPixel(buf, size, x, y, [...color.slice(0, 3), Math.round(color[3] * alpha)]);
      }
    }
  }
}

/** Anti-aliased filled rounded rectangle */
function fillRoundedRect(buf, size, x, y, w, h, rx, color) {
  const corners = [
    [x + rx,     y + rx],
    [x + w - rx, y + rx],
    [x + rx,     y + h - rx],
    [x + w - rx, y + h - rx],
  ];

  for (let py = y; py < y + h; py++) {
    for (let px = x; px < x + w; px++) {
      let alpha = 1;

      const inLeft   = px < x + rx;
      const inRight  = px > x + w - rx;
      const inTop    = py < y + rx;
      const inBottom = py > y + h - rx;

      if (inLeft && inTop) {
        const d = Math.sqrt((px - corners[0][0]) ** 2 + (py - corners[0][1]) ** 2);
        alpha = Math.max(0, Math.min(1, rx - d + 0.5));
      } else if (inRight && inTop) {
        const d = Math.sqrt((px - corners[1][0]) ** 2 + (py - corners[1][1]) ** 2);
        alpha = Math.max(0, Math.min(1, rx - d + 0.5));
      } else if (inLeft && inBottom) {
        const d = Math.sqrt((px - corners[2][0]) ** 2 + (py - corners[2][1]) ** 2);
        alpha = Math.max(0, Math.min(1, rx - d + 0.5));
      } else if (inRight && inBottom) {
        const d = Math.sqrt((px - corners[3][0]) ** 2 + (py - corners[3][1]) ** 2);
        alpha = Math.max(0, Math.min(1, rx - d + 0.5));
      }

      if (alpha > 0) {
        setPixel(buf, size, px, py, [...color.slice(0, 3), Math.round(color[3] * alpha)]);
      }
    }
  }
}

/** Anti-aliased thick line */
function drawLine(buf, size, x0, y0, x1, y1, thickness, color) {
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.sqrt(dx * dx + dy * dy);
  const nx = -dy / len, ny = dx / len;
  const r = thickness / 2;

  const minX = Math.floor(Math.min(x0, x1) - r - 1);
  const maxX = Math.ceil(Math.max(x0, x1) + r + 1);
  const minY = Math.floor(Math.min(y0, y1) - r - 1);
  const maxY = Math.ceil(Math.max(y0, y1) + r + 1);

  for (let py = minY; py <= maxY; py++) {
    for (let px = minX; px <= maxX; px++) {
      // Distance from point to line segment
      const t = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / (len * len)));
      const closestX = x0 + t * dx;
      const closestY = y0 + t * dy;
      const d = Math.sqrt((px - closestX) ** 2 + (py - closestY) ** 2);
      const alpha = Math.max(0, Math.min(1, r - d + 0.5));
      if (alpha > 0) {
        setPixel(buf, size, px, py, [...color.slice(0, 3), Math.round(color[3] * alpha)]);
      }
    }
  }
}

// ─── Icon drawing ─────────────────────────────────────────────────────────────

function drawIcon(size) {
  const buf = createBuffer(size);
  const s = size;

  const pad   = s * 0.06;
  const rxOuter = s * 0.22;

  // Layer 1: dark rounded square (background)
  fillRoundedRect(buf, s, pad, pad, s - 2 * pad, s - 2 * pad, rxOuter, C.bg);

  // Layer 2: green rounded square (main color)
  const gPad = s * 0.13;
  const rxInner = s * 0.18;
  fillRoundedRect(buf, s, gPad, gPad, s - 2 * gPad, s - 2 * gPad, rxInner, C.green);

  // Layer 3: white seedling / sprout
  const cx   = s / 2;
  const stemW = Math.max(1, s * 0.055);

  // Stem
  const stemTop = s * 0.52;
  const stemBot = s * 0.80;
  drawLine(buf, s, cx, stemTop, cx, stemBot, stemW * 2, C.white);

  // Left leaf (circle placed upper-left of stem midpoint)
  const leafR  = s * 0.155;
  const leafY  = s * 0.46;
  fillCircle(buf, s, cx - leafR * 0.55, leafY - leafR * 0.1, leafR, C.white);

  // Right leaf
  fillCircle(buf, s, cx + leafR * 0.55, leafY - leafR * 0.35, leafR * 0.85, C.white);

  // Punch out the center where leaves overlap the stem area (makes it look cleaner)
  // Re-draw stem on top of leaves
  drawLine(buf, s, cx, stemTop - s * 0.02, cx, stemBot, stemW * 2, C.white);

  return buf;
}

// ─── PNG encoder (pure Node.js, no deps) ─────────────────────────────────────

const PNG_SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function crc32(buf) {
  if (!crc32._table) {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let j = 0; j < 8; j++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[i] = c;
    }
    crc32._table = t;
  }
  let crc = 0xffffffff;
  for (const byte of buf) crc = crc32._table[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf  = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, pixels) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8]  = 8; // bit depth
  ihdr[9]  = 6; // RGBA color type
  ihdr[10] = 0; // deflate compression
  ihdr[11] = 0; // adaptive filter
  ihdr[12] = 0; // no interlace

  // Build filtered scanlines (filter type 0 = None for each row)
  const stride = 1 + width * 4;
  const raw = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0; // filter: none
    for (let x = 0; x < width; x++) {
      const src = (y * width + x) * 4;
      const dst = y * stride + 1 + x * 4;
      raw[dst]     = pixels[src];
      raw[dst + 1] = pixels[src + 1];
      raw[dst + 2] = pixels[src + 2];
      raw[dst + 3] = pixels[src + 3];
    }
  }

  return Buffer.concat([
    PNG_SIG,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// ─── Generate ─────────────────────────────────────────────────────────────────

mkdirSync(OUT_DIR, { recursive: true });

for (const size of [16, 48, 128]) {
  const pixels = drawIcon(size);
  const png = encodePNG(size, size, pixels);
  const outPath = join(OUT_DIR, `icon${size}.png`);
  writeFileSync(outPath, png);
  console.log(`✅ Generated icon${size}.png  (${size}×${size})`);
}

console.log(`\n📁 Icons saved to: src/icons/`);
