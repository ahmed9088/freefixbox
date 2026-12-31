// Generate FreeFixBox brand assets into public/ with zero dependencies.
//
// Pure Node: a small PNG encoder (zlib deflate + CRC32), a supersampling
// rasteriser for the open-box + check logo mark (same geometry as
// public/favicon.svg), and a hand-drawn single-stroke vector font so the
// Open Graph image carries real, readable text instead of placeholder bars.
//
// Output is deterministic: fixed compression level, no timestamp chunks,
// so re-running this script produces byte-identical files.
//
// Usage: node scripts/generate-brand-assets.mjs

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(new URL('../package.json', import.meta.url)));
const publicDir = path.join(root, 'public');
fs.mkdirSync(publicDir, { recursive: true });

const NAVY = [0x0b, 0x2a, 0x4a];
const SKY = [0x0b, 0x7f, 0xc1];
const SKY_BRIGHT = [0x1e, 0x9b, 0xe0]; // check colour used in favicon.svg
const MUTED = [0x5b, 0x6b, 0x7c];
const BORDER = [0xe5, 0xea, 0xf0];
const WHITE = [0xff, 0xff, 0xff];

// ---------------------------------------------------------------- PNG encoder

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

// rgba: Uint8Array of width*height*4. Returns a PNG Buffer (RGBA, filter 0).
function encodePng(width, height, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type RGBA
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter: none
    raw.set(rgba.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ICO container with PNG-compressed entries (supported since Windows Vista
// and by all modern browsers).
function encodeIco(entries) {
  // entries: [{size, png}]
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(entries.length, 4);
  const dirs = [];
  let offset = 6 + entries.length * 16;
  for (const { size, png } of entries) {
    const dir = Buffer.alloc(16);
    dir[0] = size >= 256 ? 0 : size;
    dir[1] = size >= 256 ? 0 : size;
    dir[2] = 0; // palette
    dir[3] = 0; // reserved
    dir.writeUInt16LE(1, 4); // colour planes
    dir.writeUInt16LE(32, 6); // bits per pixel
    dir.writeUInt32LE(png.length, 8);
    dir.writeUInt32LE(offset, 12);
    offset += png.length;
    dirs.push(dir);
  }
  return Buffer.concat([header, ...dirs, ...entries.map((e) => e.png)]);
}

// ------------------------------------------------------------- raster canvas
// Shapes are painted with supersampling: each output pixel averages SS x SS
// sample points, which gives clean anti-aliased edges without any library.

class Canvas {
  constructor(width, height, ss = 3) {
    this.width = width;
    this.height = height;
    this.ss = ss;
    this.data = new Float32Array(width * height * 4); // r,g,b,a in 0..255
  }

  fill(color) {
    for (let i = 0; i < this.data.length; i += 4) {
      this.data[i] = color[0];
      this.data[i + 1] = color[1];
      this.data[i + 2] = color[2];
      this.data[i + 3] = 255;
    }
  }

  // Paint every pixel whose sample points satisfy inside(x, y) within the
  // given bounding box, blending `color` over the current pixels.
  paint(bbox, color, inside) {
    const { ss } = this;
    const x0 = Math.max(0, Math.floor(bbox[0]));
    const y0 = Math.max(0, Math.floor(bbox[1]));
    const x1 = Math.min(this.width - 1, Math.ceil(bbox[2]));
    const y1 = Math.min(this.height - 1, Math.ceil(bbox[3]));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        let hits = 0;
        for (let sy = 0; sy < ss; sy++) {
          for (let sx = 0; sx < ss; sx++) {
            if (inside(x + (sx + 0.5) / ss, y + (sy + 0.5) / ss)) hits++;
          }
        }
        if (!hits) continue;
        const a = hits / (ss * ss);
        const i = (y * this.width + x) * 4;
        this.data[i] = color[0] * a + this.data[i] * (1 - a);
        this.data[i + 1] = color[1] * a + this.data[i + 1] * (1 - a);
        this.data[i + 2] = color[2] * a + this.data[i + 2] * (1 - a);
        this.data[i + 3] = 255;
      }
    }
  }

  // Stroke a polyline with round caps and joins.
  stroke(points, width, color) {
    const half = width / 2;
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]);
    const bbox = [
      Math.min(...xs) - half - 1,
      Math.min(...ys) - half - 1,
      Math.max(...xs) + half + 1,
      Math.max(...ys) + half + 1,
    ];
    const segments = [];
    for (let i = 0; i < points.length - 1; i++) segments.push([points[i], points[i + 1]]);
    if (segments.length === 0) segments.push([points[0], points[0]]);
    this.paint(bbox, color, (x, y) => {
      for (const [a, b] of segments) {
        if (distToSegment(x, y, a, b) <= half) return true;
      }
      return false;
    });
  }

  // Stroke a rounded rectangle (x, y, w, h, radius).
  strokeRoundRect(x, y, w, h, r, width, color) {
    const half = width / 2;
    this.paint([x - half - 1, y - half - 1, x + w + half + 1, y + h + half + 1], color, (px, py) => {
      return Math.abs(sdfRoundBox(px, py, x, y, w, h, r)) <= half;
    });
  }

  fillRoundRect(x, y, w, h, r, color) {
    this.paint([x - 1, y - 1, x + w + 1, y + h + 1], color, (px, py) => {
      return sdfRoundBox(px, py, x, y, w, h, r) <= 0;
    });
  }

  fillRect(x, y, w, h, color) {
    this.fillRoundRect(x, y, w, h, 0, color);
  }

  toRgba() {
    const out = new Uint8Array(this.width * this.height * 4);
    for (let i = 0; i < this.data.length; i++) {
      out[i] = Math.max(0, Math.min(255, Math.round(this.data[i])));
    }
    return out;
  }

  toPng() {
    return encodePng(this.width, this.height, this.toRgba());
  }
}

function distToSegment(px, py, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((px - a[0]) * dx + (py - a[1]) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const cx = a[0] + t * dx;
  const cy = a[1] + t * dy;
  return Math.hypot(px - cx, py - cy);
}

function sdfRoundBox(px, py, x, y, w, h, r) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const qx = Math.abs(px - cx) - (w / 2 - r);
  const qy = Math.abs(py - cy) - (h / 2 - r);
  const ax = Math.max(qx, 0);
  const ay = Math.max(qy, 0);
  return Math.hypot(ax, ay) + Math.min(Math.max(qx, qy), 0) - r;
}

// ------------------------------------------------------------------ logo mark
// Same geometry as public/favicon.svg (viewBox 0 0 64 64): navy open box,
// sky check. Drawn into a square of `size` px with its top-left at (ox, oy).
// The mark itself occupies the middle `scale` fraction of that square so
// callers can respect icon safe zones.

function drawLogo(canvas, ox, oy, size, scale = 1) {
  const inner = size * scale;
  const pad = (size - inner) / 2;
  const u = inner / 64; // one favicon.svg unit
  const X = (v) => ox + pad + v * u;
  const Y = (v) => oy + pad + v * u;
  // Box body: rect x=8 y=22 w=48 h=34 rx=4, stroke 5.
  canvas.strokeRoundRect(X(8), Y(22), 48 * u, 34 * u, 4 * u, 5 * u, NAVY);
  // Open lid: M8 22 L18 10 H46 L56 22, stroke 5.
  canvas.stroke(
    [
      [X(8), Y(22)],
      [X(18), Y(10)],
      [X(46), Y(10)],
      [X(56), Y(22)],
    ],
    5 * u,
    NAVY,
  );
  // Check: M22 39 L29 46 L43 31, stroke 6.
  canvas.stroke(
    [
      [X(22), Y(39)],
      [X(29), Y(46)],
      [X(43), Y(31)],
    ],
    6 * u,
    SKY_BRIGHT,
  );
}

// ------------------------------------------------------- single-stroke font
// Hand-drawn vector glyphs on a grid: baseline y=0, x-height y=9, cap
// height y=13, descenders to y=-4. Each glyph is a list of polylines given
// as "x,y x,y ..." strings plus an advance width. Stroked with round caps,
// this reads as a clean geometric sans at display sizes.

const GLYPHS = {
  A: [10, ['0,0 5,13 10,0', '2.2,4.5 7.8,4.5']],
  B: [9.5, ['0,0 0,13', '0,13 6,13 8.5,10.8 8.5,8.7 6,6.5 0,6.5', '6,6.5 8.8,4.3 8.8,2.2 6,0 0,0']],
  C: [9.5, ['9,10.5 7,12.6 4,13 1.5,11 0.5,6.5 1.5,2 4,0 7,0.4 9,2.5']],
  D: [9.5, ['0,0 0,13', '0,13 5,13 8.5,10 9,6.5 8.5,3 5,0 0,0']],
  E: [9, ['9,13 0,13 0,0 9,0', '0,6.5 7,6.5']],
  F: [9, ['9,13 0,13 0,0', '0,6.5 7,6.5']],
  G: [10, ['9.5,10.5 7.5,12.6 4,13 1.5,11 0.5,6.5 1.5,2 4,0 7.5,0.4 9.5,3 9.5,5.5 6,5.5']],
  H: [9, ['0,0 0,13', '9,0 9,13', '0,6.5 9,6.5']],
  I: [8, ['4,0 4,13', '1,13 7,13', '1,0 7,0']],
  J: [9.5, ['9,13 9,3 7,0.5 4,0 1.5,1.5 1,4']],
  K: [9.5, ['0,0 0,13', '9,13 0.5,6', '3,8.5 9,0']],
  L: [9, ['0,13 0,0 9,0']],
  M: [11, ['0,0 0,13 5.5,5 11,13 11,0']],
  N: [9.5, ['0,0 0,13 9.5,0 9.5,13']],
  O: [10, ['5,13 8,12 9.5,9 9.5,4 8,1 5,0 2,1 0.5,4 0.5,9 2,12 5,13']],
  P: [9.5, ['0,0 0,13', '0,13 6.5,13 9,10.8 9,8.2 6.5,6 0,6']],
  Q: [10, ['5,13 8,12 9.5,9 9.5,4 8,1 5,0 2,1 0.5,4 0.5,9 2,12 5,13', '6.5,3 10,-1']],
  R: [9.5, ['0,0 0,13', '0,13 6.5,13 9,10.8 9,8.2 6.5,6 0,6', '5.5,6 9.5,0']],
  S: [9.5, ['9,11 7,13 3.5,13 1,11 1,8.5 3,6.8 7,5.5 9,4 9,1.8 6.5,0 3,0 0.5,2']],
  T: [10, ['0,13 10,13', '5,13 5,0']],
  U: [10, ['0,13 0,3.5 2,0.7 5,0 8,0.7 10,3.5 10,13']],
  V: [10, ['0,13 5,0 10,13']],
  W: [11, ['0,13 2.5,0 5.5,9 8.5,0 11,13']],
  X: [9.5, ['0,13 9.5,0', '0,0 9.5,13']],
  Y: [10, ['0,13 5,6.5 10,13', '5,6.5 5,0']],
  Z: [9.5, ['0,13 9.5,13 0,0 9.5,0']],
  a: [8.5, ['8,0 8,9', '8,7 6,9 3,9 0.8,7 0.8,2.5 3,0.3 6,0.3 8,2']],
  b: [8, ['0,13 0,0', '0,2 2,0.3 5,0.3 7.5,2.5 7.5,6.5 5,9 2,9 0,7']],
  c: [8, ['7.5,7.5 5.5,9 3,9 1,7 1,2.5 3,0.3 5.5,0.3 7.5,1.8']],
  d: [8.5, ['8,13 8,0', '8,7 6,9 3,9 0.8,6.5 0.8,2.5 3,0.3 6,0.3 8,2']],
  e: [8, ['1,5 7.5,5 7.5,7 5.5,9 3,9 1,6.8 1,2.8 3,0.3 5.5,0.3 7.5,1.8']],
  f: [7, ['7,13 5,13 3.5,11.5 3.5,0', '1,9 6.5,9']],
  g: [8.5, ['8,9 8,-1.5 6,-3.8 3,-3.8 1,-2', '8,7 6,9 3,9 0.8,6.5 0.8,2.5 3,0.3 6,0.3 8,2']],
  h: [8, ['0,13 0,0', '0,7 2.5,9 5.5,9 7.5,7 7.5,0']],
  i: [6, ['3,9 3,0', '3,12.2 3,12.4']],
  j: [7, ['6,9 6,-1.5 4,-3.8 1.5,-3.5', '6,12.2 6,12.4']],
  k: [8, ['0,13 0,0', '7.5,9 0.8,3.5', '2.8,5.5 7.5,0']],
  l: [6, ['3,13 3,0']],
  m: [11.5, ['0,9 0,0', '0,7 2,9 4.5,9 5.5,7.5 5.5,0', '5.5,7 7.5,9 10,9 11,7.5 11,0']],
  n: [8, ['0,9 0,0', '0,7 2.5,9 5.5,9 7.5,7 7.5,0']],
  o: [8, ['4,9 6.5,8 7.5,6 7.5,3 6.5,1 4,0 1.5,1 0.5,3 0.5,6 1.5,8 4,9']],
  p: [8, ['0,9 0,-4', '0,7 2,9 5,9 7.5,6.5 7.5,2.5 5,0.3 2,0.3 0,2']],
  q: [8.5, ['8,9 8,-4', '8,7 6,9 3,9 0.8,6.5 0.8,2.5 3,0.3 6,0.3 8,2']],
  r: [6, ['0,9 0,0', '0,6.5 2.5,9 5.5,9']],
  s: [7.5, ['7,7.8 5.5,9 2.8,9 1,7.5 1.2,5.8 3,4.8 5.8,4 7.2,2.8 7,1.2 5,0 2.5,0 0.8,1.4']],
  t: [7.5, ['4,12.5 4,2 5.5,0.3 7.5,0.3', '1,9 7,9']],
  u: [8, ['0,9 0,2.5 2,0.3 5,0.3 7.5,2.5', '7.5,9 7.5,0']],
  v: [8, ['0,9 4,0 8,9']],
  w: [9, ['0,9 2,0 4.5,7 7,0 9,9']],
  x: [7.5, ['0,9 7.5,0', '0,0 7.5,9']],
  y: [8, ['0,9 4,2.5 8,9', '4,2.5 3.2,-1.5 1.5,-3.8 -0.5,-3.5']],
  z: [8, ['0.5,9 7.5,9 0.5,0 7.5,0']],
  0: [9, ['4.5,13 7.5,12 9,9 9,4 7.5,1 4.5,0 1.5,1 0,4 0,9 1.5,12 4.5,13']],
  1: [8, ['2,10.5 5,13 5,0', '2,0 8,0']],
  2: [9.5, ['1,10.5 3,13 6.5,13 8.5,11 8.5,8.5 0.5,0 9,0']],
  3: [9.5, ['1,11 3.5,13 6.5,13 8.5,10.8 6.5,7.5 4,7', '6.5,7.5 8.8,5 8.8,2.2 6,0 3,0 1,2']],
  4: [9.5, ['6.5,0 6.5,13 0,4.5 9.5,4.5']],
  5: [9, ['8.5,13 1,13 1,7.5 4,8.5 7,7.5 8.5,5 8,2 5.5,0 2,0.3 0.5,2.5']],
  6: [9, ['8,11.5 5.5,13 2.5,11.5 0.8,7 0.8,3 3,0.3 6,0.3 8.5,2.8 8.5,5.5 6,7.5 3,7.5 0.8,5.5']],
  7: [9.5, ['0,13 9,13 4,0']],
  8: [9, ['4.5,7 2,8 1,10.5 2.5,13 6.5,13 8,10.5 7,8 4.5,7 2,5.5 0.8,2.5 2.5,0 6.5,0 8.2,2.5 7,5.5 4.5,7']],
  9: [9, ['1,1.5 3.5,0 6.5,1.5 8.2,6 8.2,10 6,12.7 3,12.7 0.5,10.2 0.5,7.5 3,5.5 6,5.5 8.2,7.5']],
  '.': [4, ['2,0.2 2,0.4']],
  ',': [4, ['2.2,0.4 1.2,-2.2']],
  '-': [6, ['0,4.5 6,4.5']],
  "'": [4, ['2.5,13 2,10']],
  ':': [4, ['2,8.8 2,9', '2,0.2 2,0.4']],
  '/': [8, ['8,13 0,0']],
  '!': [4, ['2,13 2,3.5', '2,0.2 2,0.4']],
  '?': [8.5, ['1,11 3,13 6,13 8,11 8,8.5 4.5,5.5 4.5,3.5', '4.5,0.2 4.5,0.4']],
  '+': [8, ['0,6.5 8,6.5', '4,10.5 4,2.5']],
  '(': [5, ['4.5,13.5 2,10 1.5,6.5 2,3 4.5,-0.5']],
  ')': [5, ['0.5,13.5 3,10 3.5,6.5 3,3 0.5,-0.5']],
  ' ': [5, []],
};

const TRACKING = 1.6; // extra advance between glyphs, in grid units

function textWidth(text, capHeight) {
  const u = capHeight / 13;
  let w = 0;
  for (const ch of text) {
    const glyph = GLYPHS[ch];
    if (!glyph) throw new Error(`No glyph for character: ${JSON.stringify(ch)}`);
    w += (glyph[0] + TRACKING) * u;
  }
  return w - TRACKING * u;
}

// Draw text with its baseline at baseY, starting at x. capHeight is the
// pixel height of capital letters; weight is stroke width as a fraction of
// cap height.
function drawText(canvas, text, x, baseY, capHeight, color, weight = 0.115) {
  const u = capHeight / 13;
  let cursor = x;
  for (const ch of text) {
    const [advance, strokes] = GLYPHS[ch];
    for (const stroke of strokes) {
      const points = stroke.split(' ').map((pair) => {
        const [gx, gy] = pair.split(',').map(Number);
        return [cursor + gx * u, baseY - gy * u];
      });
      canvas.stroke(points, capHeight * weight, color);
    }
    cursor += (advance + TRACKING) * u;
  }
  return cursor - TRACKING * u;
}

function drawTextCentred(canvas, text, centreX, baseY, capHeight, color, weight) {
  const w = textWidth(text, capHeight);
  return drawText(canvas, text, centreX - w / 2, baseY, capHeight, color, weight);
}

// -------------------------------------------------------------------- assets

function iconPng(size, scale) {
  const canvas = new Canvas(size, size, size <= 64 ? 4 : 3);
  canvas.fill(WHITE);
  drawLogo(canvas, 0, 0, size, scale);
  return canvas.toPng();
}

function ogImagePng() {
  const W = 1200;
  const H = 630;
  const canvas = new Canvas(W, H, 3);
  canvas.fill(WHITE);

  // Quiet frame, matching the site border colour.
  canvas.strokeRoundRect(28, 28, W - 56, H - 56, 24, 2, BORDER);
  // Sky accent bar along the bottom edge, inside the frame.
  canvas.fillRoundRect(28, H - 36, W - 56, 8, 4, SKY);

  // Logo mark, centred above the wordmark.
  const mark = 210;
  drawLogo(canvas, (W - mark) / 2, 78, mark, 1);

  // Wordmark: Free (navy) Fix (sky) Box (navy), centred as one line.
  const cap = 104;
  const parts = [
    ['Free', NAVY],
    ['Fix', SKY],
    ['Box', NAVY],
  ];
  const total = parts.reduce((sum, [t]) => sum + textWidth(t, cap), 0) + 2 * TRACKING * (cap / 13);
  let x = (W - total) / 2;
  const baseY = 430;
  for (const [text, color] of parts) {
    x = drawText(canvas, text, x, baseY, cap, color, 0.13) + TRACKING * (cap / 13);
  }

  // Tagline, the same words the site uses.
  drawTextCentred(canvas, 'Every tool is free. No sign-up, no limits.', W / 2, 492, 40, MUTED, 0.1);
  drawTextCentred(canvas, 'Files never leave your device.', W / 2, 548, 40, MUTED, 0.1);

  return canvas.toPng();
}

const outputs = [
  ['og-image.png', ogImagePng()],
  // Regular icons: mark fills most of the tile.
  ['icon-192.png', iconPng(192, 0.86)],
  ['icon-512.png', iconPng(512, 0.86)],
  // Maskable icon: mark kept inside the central safe zone (the middle 80%
  // circle) so Android adaptive-icon masks never crop it.
  ['icon-maskable-512.png', iconPng(512, 0.62)],
  // Apple touch icon: opaque white background, no transparency.
  ['apple-touch-icon.png', iconPng(180, 0.86)],
  ['favicon-32.png', iconPng(32, 0.94)],
  [
    'favicon.ico',
    encodeIco([
      { size: 16, png: iconPng(16, 0.94) },
      { size: 32, png: iconPng(32, 0.94) },
      { size: 48, png: iconPng(48, 0.94) },
    ]),
  ],
];

for (const [name, buf] of outputs) {
  fs.writeFileSync(path.join(publicDir, name), buf);
  console.log(`public/${name}  ${buf.length} bytes`);
}
