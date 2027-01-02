// Wave 4 pure logic: image geometry, colour, ZIP/ICO packaging, QR payloads,
// social sizes and PDF text grouping. Shared by browser components and Node tests,
// so every calculation here is unit tested without a browser.

export const clamp = (value, min, max) => Math.min(max, Math.max(min, Number(value) || 0));

/** Largest crop rectangle of a given aspect inside an image, positioned by 0-1 focal point. */
export function cropRect(width, height, aspect, focalX = 0.5, focalY = 0.5, zoom = 1) {
  if (!(width > 0) || !(height > 0)) throw new Error('The image size could not be read.');
  if (!(aspect > 0)) throw new Error('Choose a crop shape first.');
  const z = clamp(zoom, 0.1, 1);
  let sw = width; let sh = width / aspect;
  if (sh > height) { sh = height; sw = height * aspect; }
  sw = Math.min(width, Math.max(1, Math.round(sw * z)));
  sh = Math.min(height, Math.max(1, Math.round(sh * z)));
  const sx = Math.round(clamp(focalX, 0, 1) * (width - sw));
  const sy = Math.round(clamp(focalY, 0, 1) * (height - sh));
  return { sx, sy, sw, sh };
}

export const CROP_ASPECTS = [
  { id: 'free', name: 'Free shape (use zoom)', ratio: 0 },
  { id: '1-1', name: 'Square 1:1', ratio: 1 },
  { id: '4-5', name: 'Portrait 4:5', ratio: 4 / 5 },
  { id: '3-2', name: 'Photo 3:2', ratio: 3 / 2 },
  { id: '16-9', name: 'Wide 16:9', ratio: 16 / 9 },
  { id: '9-16', name: 'Story 9:16', ratio: 9 / 16 },
];

/** Output size after rotating by degrees (bounding box of the rotated image). */
export function rotatedSize(width, height, degrees) {
  const rad = (Math.abs(degrees) % 360) * Math.PI / 180;
  const cos = Math.abs(Math.cos(rad)); const sin = Math.abs(Math.sin(rad));
  return {
    width: Math.max(1, Math.round(width * cos + height * sin)),
    height: Math.max(1, Math.round(width * sin + height * cos)),
  };
}

export function borderedSize(width, height, border) {
  const b = Math.max(0, Math.round(border));
  return { width: width + b * 2, height: height + b * 2, border: b };
}

/** Region rectangle from percentage sliders, always inside the image. */
export function regionRect(width, height, xPct, yPct, wPct, hPct) {
  const w = Math.max(1, Math.round(width * clamp(wPct, 1, 100) / 100));
  const h = Math.max(1, Math.round(height * clamp(hPct, 1, 100) / 100));
  const x = Math.round(clamp(xPct, 0, 100) / 100 * Math.max(0, width - w));
  const y = Math.round(clamp(yPct, 0, 100) / 100 * Math.max(0, height - h));
  return { x, y, width: w, height: h };
}

/** Where a watermark of textWidth x textHeight sits for a named position. */
export function watermarkPoint(canvasW, canvasH, textW, textH, position, margin = 24) {
  const positions = {
    'bottom-right': [canvasW - textW - margin, canvasH - margin],
    'bottom-left': [margin, canvasH - margin],
    'top-right': [canvasW - textW - margin, margin + textH],
    'top-left': [margin, margin + textH],
    centre: [(canvasW - textW) / 2, (canvasH + textH) / 2],
    'top-centre': [(canvasW - textW) / 2, margin + textH],
    'bottom-centre': [(canvasW - textW) / 2, canvasH - margin],
    'middle-left': [margin, (canvasH + textH) / 2],
    'middle-right': [canvasW - textW - margin, (canvasH + textH) / 2],
  };
  const [x, y] = positions[position] || positions['bottom-right'];
  // Keep the whole label on canvas when it fits; oversized text starts at 0
  // instead of running off the left/top edge.
  return {
    x: Math.round(Math.min(Math.max(0, x), Math.max(0, canvasW - textW))),
    y: Math.round(Math.min(Math.max(textH, y), Math.max(textH, canvasH))),
  };
}

export function rgbToHex(r, g, b) {
  const part = (v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0');
  return `#${part(r)}${part(g)}${part(b)}`;
}

export function describeRgb(r, g, b) {
  const rn = r / 255; const gn = g / 255; const bn = b / 255;
  const max = Math.max(rn, gn, bn); const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0; let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
    else if (max === gn) h = ((bn - rn) / d + 2) * 60;
    else h = ((rn - gn) / d + 4) * 60;
  }
  return {
    hex: rgbToHex(r, g, b),
    rgb: `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`,
    hsl: `hsl(${Math.round(h)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`,
  };
}

/**
 * Dominant colours from raw RGBA pixels. Colours are bucketed coarsely, then
 * near-duplicates are merged so the palette shows distinct colours, most
 * common first. Pure and testable with synthetic pixel arrays.
 */
export function paletteFromPixels(data, count = 6) {
  const buckets = new Map();
  const step = Math.max(1, Math.floor(data.length / 4 / 20000)) * 4;
  for (let i = 0; i + 2 < data.length; i += step) {
    const alpha = data[i + 3];
    if (alpha !== undefined && alpha < 128) continue;
    const r = data[i]; const g = data[i + 1]; const b = data[i + 2];
    const key = `${r >> 5},${g >> 5},${b >> 5}`;
    const bucket = buckets.get(key) || { r: 0, g: 0, b: 0, n: 0 };
    bucket.r += r; bucket.g += g; bucket.b += b; bucket.n += 1;
    buckets.set(key, bucket);
  }
  const sorted = [...buckets.values()]
    .map((x) => ({ r: x.r / x.n, g: x.g / x.n, b: x.b / x.n, n: x.n }))
    .sort((a, b) => b.n - a.n);
  const chosen = [];
  for (const colour of sorted) {
    const tooClose = chosen.some((c) => Math.hypot(c.r - colour.r, c.g - colour.g, c.b - colour.b) < 42);
    if (!tooClose) chosen.push(colour);
    if (chosen.length >= count) break;
  }
  return chosen.map((c) => ({ ...describeRgb(c.r, c.g, c.b), share: c.n }));
}

export const FAVICON_SIZES = [16, 32, 48, 64, 128, 180, 192, 512];

export function faviconHtml() {
  return [
    '<link rel="icon" href="/favicon.ico" sizes="48x48">',
    '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">',
    '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">',
    '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">',
    '<link rel="manifest" href="/site.webmanifest">',
  ].join('\n');
}

export function webManifest(name = 'My Website') {
  return JSON.stringify({
    name, short_name: name.slice(0, 12), display: 'standalone',
    background_color: '#ffffff', theme_color: '#0b2a4a',
    icons: [
      { src: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' },
      { src: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
  }, null, 2);
}

/** ICO container with PNG entries (supported by all modern browsers). */
export function buildIco(pngEntries) {
  if (!pngEntries.length) throw new Error('Add at least one icon size.');
  const headerSize = 6 + pngEntries.length * 16;
  const total = headerSize + pngEntries.reduce((sum, e) => sum + e.bytes.length, 0);
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint16(0, 0, true); view.setUint16(2, 1, true); view.setUint16(4, pngEntries.length, true);
  let offset = headerSize;
  pngEntries.forEach((entry, i) => {
    const at = 6 + i * 16;
    out[at] = entry.size >= 256 ? 0 : entry.size;
    out[at + 1] = entry.size >= 256 ? 0 : entry.size;
    view.setUint16(at + 4, 1, true); view.setUint16(at + 6, 32, true);
    view.setUint32(at + 8, entry.bytes.length, true);
    view.setUint32(at + 12, offset, true);
    out.set(entry.bytes, offset);
    offset += entry.bytes.length;
  });
  return out;
}

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

export function crc32(bytes) {
  let crc = -1;
  for (let i = 0; i < bytes.length; i += 1) crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ bytes[i]) & 0xff];
  return (crc ^ -1) >>> 0;
}

/**
 * Store-only ZIP writer. No compression library needed: favicon PNGs are
 * already compressed, so storing them keeps the bundle tiny and the code
 * auditable. files: [{ name, bytes: Uint8Array }]
 */
export function buildZip(files) {
  if (!files.length) throw new Error('Nothing to pack into a ZIP yet.');
  const encoder = new TextEncoder();
  const chunks = []; const central = [];
  let offset = 0;
  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const crc = crc32(file.bytes);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true); local.setUint16(6, 0x0800, true); // UTF-8 names
    local.setUint16(8, 0, true); // stored
    local.setUint32(14, crc, true);
    local.setUint32(18, file.bytes.length, true);
    local.setUint32(22, file.bytes.length, true);
    local.setUint16(26, nameBytes.length, true);
    chunks.push(new Uint8Array(local.buffer), nameBytes, file.bytes);

    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 20, true); entry.setUint16(6, 20, true);
    entry.setUint16(8, 0x0800, true); entry.setUint16(10, 0, true);
    entry.setUint32(16, crc, true);
    entry.setUint32(20, file.bytes.length, true);
    entry.setUint32(24, file.bytes.length, true);
    entry.setUint16(28, nameBytes.length, true);
    entry.setUint32(42, offset, true);
    central.push(new Uint8Array(entry.buffer), nameBytes);
    offset += 30 + nameBytes.length + file.bytes.length;
  }
  const centralSize = central.reduce((sum, c) => sum + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, centralSize, true); end.setUint32(16, offset, true);
  const parts = [...chunks, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let at = 0;
  for (const part of parts) { out.set(part, at); at += part.length; }
  return out;
}

export const PASSPORT_SIZES = [
  { id: '35x45', name: 'Passport 35 x 45 mm', width: 413, height: 531 },
  { id: '2x2', name: 'US visa 2 x 2 inch', width: 600, height: 600 },
  { id: '33x48', name: 'ID photo 33 x 48 mm', width: 390, height: 567 },
  { id: '200x230', name: 'Online form 200 x 230 px', width: 200, height: 230 },
];

/** Grid layout for a printable passport sheet on A4 at 300 dpi (2480 x 3508). */
export function passportSheetLayout(photoW, photoH, copies, sheetW = 2480, sheetH = 3508, margin = 140, gap = 60) {
  if (!(photoW > 0) || !(photoH > 0)) throw new Error('The photo size could not be read.');
  if (!Number.isInteger(copies) || copies < 1) throw new Error('Choose at least one copy for the sheet.');
  if (photoW > sheetW - margin * 2) {
    throw new Error('That photo size is wider than the sheet. Choose a smaller photo size.');
  }
  const cols = Math.max(1, Math.floor((sheetW - margin * 2 + gap) / (photoW + gap)));
  const rows = Math.ceil(copies / cols);
  if (margin * 2 + rows * photoH + (rows - 1) * gap > sheetH) {
    throw new Error('That many copies do not fit on one A4 sheet at this size. Choose fewer copies.');
  }
  const positions = [];
  for (let i = 0; i < copies; i += 1) {
    positions.push({
      x: margin + (i % cols) * (photoW + gap),
      y: margin + Math.floor(i / cols) * (photoH + gap),
    });
  }
  return { sheetW, sheetH, cols, rows, positions };
}

export const SOCIAL_FORMATS = [
  { id: 'whatsapp-dp', name: 'WhatsApp profile photo 500 x 500', width: 500, height: 500 },
  { id: 'instagram-post', name: 'Instagram post 1080 x 1080', width: 1080, height: 1080 },
  { id: 'instagram-portrait', name: 'Instagram portrait 1080 x 1350', width: 1080, height: 1350 },
  { id: 'instagram-story', name: 'Instagram story / reel cover 1080 x 1920', width: 1080, height: 1920 },
  { id: 'youtube-thumbnail', name: 'YouTube thumbnail 1280 x 720', width: 1280, height: 720 },
  { id: 'youtube-banner', name: 'YouTube banner 2560 x 1440', width: 2560, height: 1440 },
  { id: 'facebook-cover', name: 'Facebook cover 1640 x 924', width: 1640, height: 924 },
  { id: 'facebook-post', name: 'Facebook post 1200 x 630', width: 1200, height: 630 },
  { id: 'linkedin-banner', name: 'LinkedIn banner 1584 x 396', width: 1584, height: 396 },
  { id: 'linkedin-post', name: 'LinkedIn post 1200 x 627', width: 1200, height: 627 },
  { id: 'x-post', name: 'X post 1600 x 900', width: 1600, height: 900 },
];

export function socialFormat(id) {
  return SOCIAL_FORMATS.find((f) => f.id === id) || SOCIAL_FORMATS[1];
}

/** Wi-Fi QR payload with the standard escaping for ; , : " and backslash. */
export function wifiQrPayload({ ssid, password = '', security = 'WPA', hidden = false }) {
  const name = String(ssid || '').trim();
  if (!name) throw new Error('Type your Wi-Fi network name (SSID) first.');
  const escape = (value) => String(value).replace(/([\\;,":])/g, '\\$1');
  const type = ['WPA', 'WEP', 'nopass'].includes(security) ? security : 'WPA';
  if (type !== 'nopass' && !String(password)) throw new Error('Type the Wi-Fi password, or choose "No password" for an open network.');
  const parts = [`T:${type}`, `S:${escape(name)}`];
  if (type !== 'nopass') parts.push(`P:${escape(password)}`);
  if (hidden) parts.push('H:true');
  return `WIFI:${parts.join(';')};;`;
}

export function whatsappQrLink(phone, message = '') {
  if (/[a-zA-Z]/.test(String(phone || ''))) {
    throw new Error('Phone numbers cannot contain letters or extensions. Type the WhatsApp number with country code, for example +92 300 1234567.');
  }
  let digits = String(phone || '').replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0') || digits.length < 10 || digits.length > 15) {
    throw new Error('Type the WhatsApp number with country code, for example +92 300 1234567. Local numbers starting with 0 will not work.');
  }
  return `https://wa.me/${digits}${message.trim() ? `?text=${encodeURIComponent(message.trim())}` : ''}`;
}

export function pageNumberLabel(format, page, total, startAt = 1) {
  const start = Number.isFinite(Number(startAt)) ? Math.round(Number(startAt)) : 1;
  const index = Number.isFinite(Number(page)) ? Math.max(0, Math.round(Number(page))) : 0;
  const count = Number.isFinite(Number(total)) ? Math.max(1, Math.round(Number(total))) : 1;
  const shown = start + index;
  if (format === 'page') return `Page ${shown}`;
  if (format === 'of') return `${shown} of ${start + count - 1}`;
  if (format === 'dash') return `- ${shown} -`;
  return String(shown);
}

/** Validate PDF crop margins in points against a page size. */
export function validateCropMargins(pageW, pageH, margins) {
  const clean = {
    left: Math.max(0, Number(margins.left) || 0),
    right: Math.max(0, Number(margins.right) || 0),
    top: Math.max(0, Number(margins.top) || 0),
    bottom: Math.max(0, Number(margins.bottom) || 0),
  };
  if (clean.left + clean.right >= pageW - 36) throw new Error('Left and right margins leave almost no page. Reduce them.');
  if (clean.top + clean.bottom >= pageH - 36) throw new Error('Top and bottom margins leave almost no page. Reduce them.');
  return clean;
}

export function cleanMetadata(input) {
  const clean = (value, max) => String(value || '').replace(/\s+/g, ' ').trim().slice(0, max);
  const seen = new Set();
  const keywords = String(input.keywords || '').split(/[,;]/)
    .map((k) => k.trim()).filter(Boolean)
    .filter((k) => {
      const key = k.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 20);
  return {
    title: clean(input.title, 200),
    author: clean(input.author, 120),
    subject: clean(input.subject, 300),
    keywords,
  };
}

/**
 * Turn pdf.js text items into readable lines. Items carry a transform whose
 * [4] is x and [5] is y (origin bottom-left), so lines group by rounded y,
 * top line first, left to right inside a line.
 */
export function groupTextItems(items) {
  // pdf.js items carry width/height in page units. Use them: a superscript
  // sits a few points above its line and belongs to it, and two fragments
  // of one word sit closer together than a space, so joining everything
  // with spaces turned "Hello" into "Hel lo".
  const entries = [];
  for (const item of items || []) {
    const text = String(item.str || '');
    if (!text.trim()) continue;
    const size = Math.abs(Number(item.height) || Number(item.transform?.[3]) || 0) || 12;
    entries.push({
      x: Number(item.transform?.[4]) || 0,
      y: Number(item.transform?.[5]) || 0,
      width: Number(item.width) || 0,
      size,
      text,
    });
  }
  entries.sort((a, b) => b.y - a.y || a.x - b.x);
  const rows = [];
  for (const entry of entries) {
    const row = rows.find((r) => Math.abs(r.y - entry.y) <= Math.max(2, 0.6 * Math.max(r.size, entry.size)));
    if (row) { row.items.push(entry); row.size = Math.max(row.size, entry.size); }
    else rows.push({ y: entry.y, size: entry.size, items: [entry] });
  }
  return rows
    .sort((a, b) => b.y - a.y)
    .map((row) => {
      const sorted = row.items.sort((a, b) => a.x - b.x);
      let line = '';
      let prev = null;
      for (const entry of sorted) {
        if (!prev) { line = entry.text; prev = entry; continue; }
        const gap = entry.x - (prev.x + prev.width);
        const needsSpace = !/\s$/.test(line) && !/^\s/.test(entry.text)
          && (!prev.width || gap > 0.22 * Math.max(prev.size, entry.size));
        line += (needsSpace ? ' ' : '') + entry.text;
        prev = entry;
      }
      return line.replace(/\s+/g, ' ').trim();
    })
    .filter(Boolean)
    .join('\n');
}

/** Collage grid geometry: cell size and positions for n images. */
export function collageLayout(count, columns, cellW, cellH, gap) {
  if (!Number.isInteger(count) || count < 2) throw new Error('Add at least two images for a collage.');
  if (!(cellW > 0) || !(cellH > 0) || !(gap >= 0)) throw new Error('The collage cell size could not be read.');
  const cols = Math.max(1, Math.min(Math.floor(columns) || 1, count));
  const rows = Math.ceil(count / cols);
  return {
    cols, rows,
    width: cols * cellW + gap * (cols + 1),
    height: rows * cellH + gap * (rows + 1),
    positions: Array.from({ length: count }, (_, i) => ({
      x: gap + (i % cols) * (cellW + gap),
      y: gap + Math.floor(i / cols) * (cellH + gap),
    })),
  };
}

/** Aspect ratio from user-entered width/height parts, e.g. 21 and 9. */
export function aspectRatio(widthParts, heightParts) {
  const w = Number(widthParts); const h = Number(heightParts);
  if (!(w > 0) || !(h > 0) || w > 100 || h > 100) {
    throw new Error('Enter a custom shape with both sides between 1 and 100, for example 21 and 9.');
  }
  return w / h;
}

/**
 * Rectangle for fitting a source into a box.
 * mode 'contain' letterboxes (whole image visible), 'cover' fills and crops,
 * 'stretch' distorts to the box exactly.
 */
export function fitRect(sourceW, sourceH, boxW, boxH, mode = 'contain') {
  if (!(sourceW > 0) || !(sourceH > 0) || !(boxW > 0) || !(boxH > 0)) {
    throw new Error('The image size could not be read.');
  }
  if (!['contain', 'cover', 'stretch'].includes(mode)) throw new Error('Choose how the image fills the box.');
  if (mode === 'stretch') return { x: 0, y: 0, width: boxW, height: boxH };
  const scale = mode === 'cover'
    ? Math.max(boxW / sourceW, boxH / sourceH)
    : Math.min(boxW / sourceW, boxH / sourceH);
  const width = Math.max(1, Math.round(sourceW * scale));
  const height = Math.max(1, Math.round(sourceH * scale));
  return { x: Math.round((boxW - width) / 2), y: Math.round((boxH - height) / 2), width, height };
}

/**
 * Border geometry for the frame styles.
 * solid: even border; polaroid: extra space under the photo;
 * double: outer border plus a thinner inner line (drawn by the caller).
 */
export function borderLayout(width, height, border, style = 'solid') {
  const b = Math.max(0, Math.round(Number(border) || 0));
  const bottom = style === 'polaroid' ? Math.round(b * 3.5) : b;
  return {
    width: width + b * 2,
    height: height + b + bottom,
    border: b,
    bottom,
    imageX: b,
    imageY: b,
    innerInset: style === 'double' ? Math.max(2, Math.round(b / 3)) : 0,
  };
}

/** Mean colour of RGBA pixels, ignoring mostly-transparent ones. */
export function averageRgb(data) {
  let r = 0; let g = 0; let b = 0; let n = 0;
  for (let i = 0; i + 2 < data.length; i += 4) {
    if (data[i + 3] !== undefined && data[i + 3] < 128) continue;
    r += data[i]; g += data[i + 1]; b += data[i + 2]; n += 1;
  }
  if (!n) return describeRgb(0, 0, 0);
  return describeRgb(r / n, g / n, b / n);
}

/**
 * Intrinsic SVG size from viewBox or width/height attributes.
 * Handles single or double quotes and px/pt/mm/cm/in units (converted at
 * 96 px per inch). When only one dimension is absolute (the other is a
 * percentage, "auto" or missing) and a viewBox is present, the missing
 * dimension is derived from the viewBox aspect ratio. Mixing the absolute
 * dimension with the raw viewBox dimension instead would mix pixels with
 * viewBox units and squash or stretch the converted image. With no usable
 * size at all the ratio falls back to square, so callers always get a
 * usable ratio.
 */
export function parseSvgSize(text) {
  const source = String(text || '');
  const attr = (name) => source.match(new RegExp(`<svg[^>]*\\s${name}\\s*=\\s*["']([^"']+)["']`, 'i'))?.[1];
  const toPx = (value) => {
    if (!value) return 0;
    const match = String(value).trim().match(/^(\d*\.?\d+(?:e[+-]?\d+)?)\s*(px|pt|mm|cm|in)?$/i);
    if (!match) return 0; // %, em, auto etc. carry no absolute size
    const n = Number(match[1]);
    const unit = (match[2] || 'px').toLowerCase();
    const factor = { px: 1, pt: 96 / 72, mm: 96 / 25.4, cm: 96 / 2.54, in: 96 }[unit];
    return n > 0 ? n * factor : 0;
  };
  const viewBox = attr('viewBox')?.trim().split(/[\s,]+/).map(Number);
  const vbW = viewBox && viewBox.length === 4 && viewBox[2] > 0 ? viewBox[2] : 0;
  const vbH = viewBox && viewBox.length === 4 && viewBox[3] > 0 ? viewBox[3] : 0;
  const attrW = toPx(attr('width'));
  const attrH = toPx(attr('height'));
  if (attrW > 0 && attrH > 0) return { width: attrW, height: attrH, ratio: attrH / attrW };
  if (vbW > 0 && vbH > 0) {
    if (attrW > 0) return { width: attrW, height: (attrW * vbH) / vbW, ratio: vbH / vbW };
    if (attrH > 0) return { width: (attrH * vbW) / vbH, height: attrH, ratio: vbH / vbW };
    return { width: vbW, height: vbH, ratio: vbH / vbW };
  }
  return { width: attrW, height: attrH, ratio: 1 };
}

/**
 * 0-based page indices for a selection mode.
 * mode: 'all' | 'odd' | 'even' | 'first' | 'last' | 'range'.
 * For 'range', rangeIndices (already parsed/validated) is returned as-is.
 * Returns null for 'all' so engines can keep their all-pages fast path.
 */
export function pageSelectionIndices(total, mode = 'all', rangeIndices = null) {
  if (!(total > 0)) throw new Error('This PDF has no pages to select.');
  const all = Array.from({ length: total }, (_, i) => i);
  if (mode === 'odd') return all.filter((i) => i % 2 === 0);
  if (mode === 'even') {
    const even = all.filter((i) => i % 2 === 1);
    if (!even.length) throw new Error('This PDF has only one page, so there are no even pages.');
    return even;
  }
  if (mode === 'first') return [0];
  if (mode === 'last') return [total - 1];
  if (mode === 'range') {
    if (!Array.isArray(rangeIndices) || !rangeIndices.length) {
      throw new Error('Type the pages first, for example 1-3, 5.');
    }
    const unique = [...new Set(rangeIndices)];
    for (const i of unique) {
      if (!Number.isInteger(i) || i < 0 || i >= total) {
        throw new Error(`Page ${i + 1} does not exist. This PDF has ${total} pages.`);
      }
    }
    return unique;
  }
  if (mode === 'all') return null;
  throw new Error('Choose which pages to use.');
}

/**
 * Join extracted page texts in the chosen style.
 * sections: [{ page: 1-based number, text }]
 * mode: 'headings' (--- Page N ---), 'markdown' (## Page N), 'plain'.
 */
export function formatExtractedText(sections, mode = 'headings') {
  const body = (s) => s.text || '(no selectable text on this page)';
  if (mode === 'plain') return sections.map(body).join('\n\n');
  if (mode === 'markdown') return sections.map((s) => `## Page ${s.page}\n\n${body(s)}`).join('\n\n');
  return sections.map((s) => `--- Page ${s.page} ---\n${body(s)}`).join('\n\n');
}

/** Word and character counts for extracted text, for the result summary. */
export function textStats(text) {
  const value = String(text || '');
  return {
    characters: value.length,
    words: value.trim() ? value.trim().split(/\s+/).length : 0,
    lines: value ? value.split('\n').length : 0,
  };
}
