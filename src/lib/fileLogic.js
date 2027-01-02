// Pure file-tool logic, shared by the browser components and the Node tests.

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = bytes / 1024; let unit = 0;
  while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit += 1; }
  return `${value.toFixed(unit === 0 ? 1 : 2)} ${units[unit]}`;
}

// Download filenames. The old cleaner deleted every character except
// letters, numbers, hyphens and spaces, so "IMG_2027 (1).jpg" and
// "IMG2027 1.jpg" (or "a_b.jpg" and "ab.jpg") collapsed onto the same
// output name in a batch, and a long original name produced a download
// name over the 255-byte filesystem limit, which browsers then truncate
// or refuse, sometimes losing the extension. Keep every character that
// is legal in a filename, replace only the illegal ones, and cap the
// whole name at 200 UTF-8 bytes (leaving room for a browser-added
// " (1)") while always preserving the suffix and extension.
const MAX_DOWNLOAD_NAME_BYTES = 200;
const utf8Encoder = new TextEncoder();
const utf8Length = (text) => utf8Encoder.encode(text).length;

function truncateToBytes(text, maxBytes) {
  if (maxBytes <= 0) return '';
  if (utf8Length(text) <= maxBytes) return text;
  // Cut on grapheme boundaries so emoji and combining marks (Urdu text
  // included) are never split into broken halves.
  const parts = typeof Intl !== 'undefined' && Intl.Segmenter
    ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map((s) => s.segment)
    : [...text];
  let out = '';
  let bytes = 0;
  for (const part of parts) {
    const size = utf8Length(part);
    if (bytes + size > maxBytes) break;
    out += part;
    bytes += size;
  }
  return out;
}

const ILLEGAL_NAME_CHARS = /[<>:"/\\|?*\u0000-\u001f\u007f]/g;
// Windows reserves these stems with any extension, so "CON.jpg" cannot
// be saved there at all.
const RESERVED_STEMS = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

function cleanStem(raw) {
  const stem = String(raw || '')
    .replace(ILLEGAL_NAME_CHARS, '-')
    .replace(/\s+/g, ' ')
    .replace(/^[. ]+/, '')
    .replace(/[-. ]+$/, '');
  if (!stem) return 'file';
  return RESERVED_STEMS.test(stem) ? `${stem}-file` : stem;
}

export function baseName(name) {
  const clean = String(name || 'file').split(/[\\/]/).pop() || 'file';
  const dot = clean.lastIndexOf('.');
  const stem = cleanStem(dot > 0 ? clean.slice(0, dot) : clean);
  // Direct uses append ".ext" themselves, so leave room for that.
  return truncateToBytes(stem, MAX_DOWNLOAD_NAME_BYTES - 20).replace(/[-. ]+$/, '') || 'file';
}

export function downloadName(original, suffix, ext) {
  const cleanSuffix = String(suffix || '').replace(ILLEGAL_NAME_CHARS, '-').replace(/^[-. ]+|[-. ]+$/g, '');
  const cleanExt = String(ext || '').replace(/^\.+/, '').replace(ILLEGAL_NAME_CHARS, '-').replace(/[-. ]+$/, '');
  const tail = `${cleanSuffix ? `-${cleanSuffix}` : ''}${cleanExt ? `.${cleanExt}` : ''}`;
  const stem = truncateToBytes(baseName(original), MAX_DOWNLOAD_NAME_BYTES - utf8Length(tail))
    .replace(/[-. ]+$/, '') || 'file';
  return `${stem}${tail}`;
}

/**
 * Make a download name unique within a batch, recording it in `used`.
 * Comparison is case-insensitive because the default Windows and macOS
 * filesystems are: "Photo.jpg" and "photo.jpg" are the same file there,
 * so Download all used to hand the browser two names it had to rename
 * itself, with no way for the visitor to tell which output was which.
 */
export function uniqueDownloadName(name, used) {
  const raw = String(name || 'file').replace(ILLEGAL_NAME_CHARS, '-').replace(/[. ]+$/, '') || 'file';
  const dot = raw.lastIndexOf('.');
  const stem = cleanStem(dot > 0 ? raw.slice(0, dot) : raw);
  const ext = dot > 0 ? raw.slice(dot) : '';
  const key = (candidate) => candidate.normalize('NFC').toLowerCase();
  let candidate = `${truncateToBytes(stem, MAX_DOWNLOAD_NAME_BYTES - utf8Length(ext)).replace(/[-. ]+$/, '') || 'file'}${ext}`;
  for (let n = 2; used.has(key(candidate)); n += 1) {
    const marker = `-${n}`;
    const room = MAX_DOWNLOAD_NAME_BYTES - utf8Length(marker) - utf8Length(ext);
    candidate = `${truncateToBytes(stem, room).replace(/[-. ]+$/, '') || 'file'}${marker}${ext}`;
  }
  used.add(key(candidate));
  return candidate;
}

/** Unique, saveable versions of a whole result list's names, in order. */
export function uniqueDownloadNames(names) {
  const used = new Set();
  return (names || []).map((name) => uniqueDownloadName(name, used));
}

// Some systems report no MIME type for files picked, dropped or pasted
// (HEIC and SVG on Windows are common examples), so a known extension is
// used as a fallback when the type is empty. A reported type is trusted
// as-is: a renamed file does not pass on its extension alone when the
// browser knows it is something else, except for explicit ".ext" entries
// in the accept list, which is how the HTML accept attribute itself works.
const EXTENSION_TYPES = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
  gif: 'image/gif', bmp: 'image/bmp', avif: 'image/avif', svg: 'image/svg+xml',
  heic: 'image/heic', heif: 'image/heif', pdf: 'application/pdf', txt: 'text/plain',
};

/**
 * Does a file satisfy an HTML accept attribute value such as
 * "image/jpeg,image/png", "image/*" or "application/pdf,.pdf"?
 * Drag and drop and paste bypass the file picker, so the tools check
 * this themselves instead of feeding the wrong file to an engine.
 */
export function fileMatchesAccept(file, accept) {
  const rules = String(accept || '').split(',').map((r) => r.trim().toLowerCase()).filter(Boolean);
  if (!rules.length) return true;
  const name = String(file?.name || '').toLowerCase();
  const extension = name.includes('.') ? name.split('.').pop() : '';
  const type = String(file?.type || '').toLowerCase().split(';')[0].trim()
    || EXTENSION_TYPES[extension] || '';
  return rules.some((rule) => {
    if (rule.startsWith('.')) return extension === rule.slice(1);
    if (rule.endsWith('/*')) return type.startsWith(rule.slice(0, -1));
    return type === rule;
  });
}

/** Split picked, dropped or pasted files into accepted and rejected. */
export function partitionAcceptedFiles(files, accept) {
  const accepted = [];
  const rejected = [];
  for (const file of files || []) {
    (fileMatchesAccept(file, accept) ? accepted : rejected).push(file);
  }
  return { accepted, rejected };
}

/** Parse "1-3, 5, 8-" style page ranges into sorted unique 0-based indices. */
export function parsePageRanges(input, totalPages) {
  // Accept the dash characters people paste from documents, and semicolons
  // as separators, not just the ASCII hyphen and comma.
  const text = String(input || '').replace(/[\u2010-\u2015]/g, '-').trim();
  if (!text) throw new Error('Type the pages you want, for example 1-3, 5.');
  if (!Number.isInteger(totalPages) || totalPages < 1) throw new Error('This PDF has no pages to read.');
  const pages = new Set();
  for (const part of text.split(/[,;]/)) {
    const piece = part.trim();
    if (!piece) continue;
    // A bare "-" used to parse as the whole document.
    const match = piece.match(/^(\d+)\s*-\s*(\d+)?$/) || piece.match(/^-\s*(\d+)$/) || piece.match(/^(\d+)$/);
    if (!match) throw new Error(`"${piece}" is not a page or range. Use a form like 1-3, 5.`);
    let start; let end;
    if (piece.startsWith('-')) { start = 1; end = Number(match[1]); }
    else if (match.length === 2) { start = end = Number(match[1]); }
    else { start = match[1] ? Number(match[1]) : 1; end = match[2] ? Number(match[2]) : totalPages; }
    if (start < 1 || end < 1 || start > totalPages || end > totalPages) {
      throw new Error(`Pages must be between 1 and ${totalPages}. "${piece}" is outside that.`);
    }
    if (start > end) throw new Error(`"${piece}" starts after it ends. Write the smaller page first.`);
    for (let p = start; p <= end; p += 1) pages.add(p - 1);
  }
  if (!pages.size) throw new Error('Type the pages you want, for example 1-3, 5.');
  return [...pages].sort((a, b) => a - b);
}

/** Fit width/height inside a box, keeping the aspect ratio. Never upscales unless asked. */
export function fitDimensions(width, height, maxWidth, maxHeight, allowUpscale = false) {
  if (!(width > 0) || !(height > 0)) throw new Error('The image size could not be read.');
  if (!(maxWidth > 0) || !(maxHeight > 0)) throw new Error('Enter a maximum width and height above zero.');
  let scale = Math.min(maxWidth / width, maxHeight / height);
  if (!allowUpscale) scale = Math.min(scale, 1);
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)), scale };
}

/**
 * Find the best encode settings that land at or under targetBytes.
 * encode(quality, scale) must return a Promise of { size, ... } where a higher
 * quality or scale never makes the file smaller. Binary-searches quality first,
 * then shrinks dimensions and retries when even the lowest quality is too big.
 */
export async function fitToTargetBytes(encode, targetBytes, options = {}) {
  const minQuality = options.minQuality ?? 0.05;
  const maxQuality = options.maxQuality ?? 0.95;
  const minScale = options.minScale ?? 0.1;
  if (!(targetBytes > 0)) throw new Error('Choose a target size bigger than zero.');

  let best = null;
  let scale = 1;
  for (let round = 0; round < 8; round += 1) {
    const lowest = await encode(minQuality, scale);
    if (lowest.size > targetBytes) {
      best = lowest; // keep the smallest attempt so far
      if (scale <= minScale) break;
      scale = Math.max(minScale, scale * Math.sqrt(targetBytes / lowest.size) * 0.95);
      continue;
    }
    let lo = minQuality; let hi = maxQuality; let candidate = lowest;
    for (let i = 0; i < 10; i += 1) {
      const mid = (lo + hi) / 2;
      const attempt = await encode(mid, scale);
      if (attempt.size <= targetBytes) { candidate = attempt; lo = mid; } else { hi = mid; }
    }
    const top = await encode(maxQuality, scale);
    if (top.size <= targetBytes) candidate = top;
    return { ...candidate, targetBytes, reached: true };
  }
  return { ...best, targetBytes, reached: best ? best.size <= targetBytes : false };
}

export const PHOTO_PRESETS = [
  { id: 'passport-35x45', name: 'Passport photo 35 x 45 mm', width: 413, height: 531, note: 'Standard passport and visa size at 300 dpi.' },
  { id: 'portal-200x230', name: 'Online form photo 200 x 230 px', width: 200, height: 230, note: 'Common size for job and university portals.' },
  { id: 'portal-300x300', name: 'Square photo 300 x 300 px', width: 300, height: 300, note: 'Profile and application forms that ask for a square photo.' },
  { id: 'signature-300x100', name: 'Signature 300 x 100 px', width: 300, height: 100, note: 'Wide signature strip used by many exam and bank forms.' },
  { id: 'cnic-600x400', name: 'ID card photo 600 x 400 px', width: 600, height: 400, note: 'Clear ID card copy for uploads that ask for a photo of the card.' },
];

export function photoPreset(id) {
  return PHOTO_PRESETS.find((p) => p.id === id) || PHOTO_PRESETS[0];
}

/** Ready sizes people ask for by name, used by the resizer presets. */
export const SOCIAL_SIZES = [
  { id: 'instagram-square', name: 'Instagram square 1080 x 1080', width: 1080, height: 1080 },
  { id: 'instagram-portrait', name: 'Instagram portrait 1080 x 1350', width: 1080, height: 1350 },
  { id: 'story-reel', name: 'Story and reel cover 1080 x 1920', width: 1080, height: 1920 },
  { id: 'youtube-thumbnail', name: 'YouTube thumbnail 1280 x 720', width: 1280, height: 720 },
  { id: 'facebook-post', name: 'Facebook post 1200 x 630', width: 1200, height: 630 },
  { id: 'x-post', name: 'X post 1600 x 900', width: 1600, height: 900 },
  { id: 'linkedin-post', name: 'LinkedIn post 1200 x 627', width: 1200, height: 627 },
  { id: 'whatsapp-dp', name: 'WhatsApp display photo 500 x 500', width: 500, height: 500 },
];

/**
 * Work out the output size for every resizer mode.
 * mode: pixels (width, optional height), percent, longest-side, preset.
 * fit: keep-shape (fit inside), fill-crop (exact size, centre crop), stretch.
 * Returns { width, height, crop } where crop is a source rectangle or null.
 */
export function resizePlan(srcW, srcH, { mode = 'pixels', width = 0, height = 0, percent = 50, fit = 'keep-shape' } = {}) {
  if (!(srcW > 0) || !(srcH > 0)) throw new Error('The image size could not be read.');
  if (!['pixels', 'percent', 'longest-side'].includes(mode)) throw new Error('Choose how to resize: pixels, percent or longest side.');
  if (!['keep-shape', 'fill-crop', 'stretch'].includes(fit)) throw new Error('Choose how the image fills the new size.');
  let targetW; let targetH;
  if (mode === 'percent') {
    if (!(percent >= 1 && percent <= 400)) throw new Error('Choose a percentage between 1 and 400.');
    targetW = Math.max(1, Math.round(srcW * percent / 100));
    targetH = Math.max(1, Math.round(srcH * percent / 100));
    return { width: targetW, height: targetH, crop: null };
  }
  if (mode === 'longest-side') {
    if (!(width >= 1)) throw new Error('Enter the longest side in pixels.');
    const fitted = fitDimensions(srcW, srcH, width, width, true);
    return { width: fitted.width, height: fitted.height, crop: null };
  }
  if (!(width >= 1)) throw new Error('Enter a width of at least 1 pixel.');
  if (!height) {
    targetW = Math.max(1, Math.round(width));
    targetH = Math.max(1, Math.round(srcH * targetW / srcW));
    return { width: targetW, height: targetH, crop: null };
  }
  if (!(height >= 1)) throw new Error('Enter a height of at least 1 pixel, or 0 for automatic.');
  targetW = Math.max(1, Math.round(width)); targetH = Math.max(1, Math.round(height));
  if (fit === 'keep-shape') {
    const fitted = fitDimensions(srcW, srcH, targetW, targetH, true);
    return { width: fitted.width, height: fitted.height, crop: null };
  }
  if (fit === 'fill-crop') {
    const ratio = targetW / targetH;
    let sw = srcW; let sh = srcH;
    if (srcW / srcH > ratio) sw = Math.round(srcH * ratio); else sh = Math.round(srcW / ratio);
    // Extreme shapes can round a crop side to 0, which canvas rejects.
    sw = Math.min(srcW, Math.max(1, sw)); sh = Math.min(srcH, Math.max(1, sh));
    return {
      width: targetW, height: targetH,
      crop: {
        sx: Math.min(srcW - sw, Math.max(0, Math.round((srcW - sw) / 2))),
        sy: Math.min(srcH - sh, Math.max(0, Math.round((srcH - sh) / 2))),
        sw, sh,
      },
    };
  }
  return { width: targetW, height: targetH, crop: null }; // stretch
}

/**
 * EXIF orientation (1-8) of a JPEG, or 1 when there is none. Phone photos
 * often store the pixels sideways with orientation 6 or 8; embedding those
 * bytes straight into a PDF keeps them sideways, so callers re-encode
 * through a canvas (which applies the orientation) when this is not 1.
 */
export function jpegExifOrientation(bytes) {
  try {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return 1;
    let offset = 2;
    while (offset + 4 <= view.byteLength) {
      const marker = view.getUint16(offset);
      if ((marker & 0xff00) !== 0xff00) return 1;
      const length = view.getUint16(offset + 2);
      if (length < 2) return 1;
      if (marker === 0xffe1 && offset + 10 <= view.byteLength
        && view.getUint32(offset + 4) === 0x45786966) { // "Exif"
        const tiff = offset + 10;
        const little = view.getUint16(tiff) === 0x4949;
        const u16 = (at) => view.getUint16(at, little);
        const u32 = (at) => view.getUint32(at, little);
        const ifd = tiff + u32(tiff + 4);
        const entries = u16(ifd);
        for (let i = 0; i < entries; i += 1) {
          const entry = ifd + 2 + i * 12;
          if (u16(entry) === 0x0112) {
            const value = u16(entry + 8);
            return value >= 1 && value <= 8 ? value : 1;
          }
        }
        return 1;
      }
      offset += 2 + length;
    }
  } catch { return 1; }
  return 1;
}

/**
 * Page groups for the split tool.
 * mode: ranges (one file), each-page, every-n, odd, even, first-half, second-half.
 * Returns an array of 0-based index arrays, one per output file.
 */
export function splitPageGroups(totalPages, { mode = 'ranges', ranges = '', every = 2 } = {}) {
  if (!Number.isInteger(totalPages) || totalPages < 1) throw new Error('This PDF has no pages to read.');
  const all = Array.from({ length: totalPages }, (_, i) => i);
  if (mode === 'ranges') return [parsePageRanges(ranges, totalPages)];
  if (mode === 'each-page') return all.map((i) => [i]);
  if (mode === 'every-n') {
    if (!Number.isInteger(every) || every < 1) throw new Error('Choose how many pages go in each file, at least 1.');
    const groups = [];
    for (let i = 0; i < totalPages; i += every) groups.push(all.slice(i, i + every));
    return groups;
  }
  if (mode === 'odd' || mode === 'even') {
    const group = all.filter((i) => (mode === 'odd' ? i % 2 === 0 : i % 2 === 1));
    if (!group.length) throw new Error(`This PDF has no ${mode} pages.`);
    return [group];
  }
  if (mode === 'halves') {
    if (totalPages < 2) throw new Error('This PDF has only one page, so it cannot be split in half.');
    const mid = Math.ceil(totalPages / 2);
    return [all.slice(0, mid), all.slice(mid)];
  }
  throw new Error('Choose how to split the PDF.');
}
