// Pure file-tool logic, shared by the browser components and the Node tests.

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function baseName(name) {
  const clean = String(name || 'file').split(/[\\/]/).pop() || 'file';
  const dot = clean.lastIndexOf('.');
  return (dot > 0 ? clean.slice(0, dot) : clean).replace(/[^\w\- ]+/g, '').trim() || 'file';
}

export function downloadName(original, suffix, ext) {
  return `${baseName(original)}-${suffix}.${ext.replace(/^\./, '')}`;
}

/** Parse "1-3, 5, 8-" style page ranges into sorted unique 0-based indices. */
export function parsePageRanges(input, totalPages) {
  const text = String(input || '').trim();
  if (!text) throw new Error('Type the pages you want, for example 1-3, 5.');
  if (!Number.isInteger(totalPages) || totalPages < 1) throw new Error('This PDF has no pages to read.');
  const pages = new Set();
  for (const part of text.split(',')) {
    const piece = part.trim();
    if (!piece) continue;
    const match = piece.match(/^(\d+)?\s*-\s*(\d+)?$/) || piece.match(/^(\d+)$/);
    if (!match) throw new Error(`"${piece}" is not a page or range. Use a form like 1-3, 5.`);
    let start; let end;
    if (match.length === 2) { start = end = Number(match[1]); }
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
    targetW = Math.round(width);
    targetH = Math.max(1, Math.round(srcH * width / srcW));
    return { width: targetW, height: targetH, crop: null };
  }
  targetW = Math.round(width); targetH = Math.round(height);
  if (fit === 'keep-shape') {
    const fitted = fitDimensions(srcW, srcH, targetW, targetH, true);
    return { width: fitted.width, height: fitted.height, crop: null };
  }
  if (fit === 'fill-crop') {
    const ratio = targetW / targetH;
    let sw = srcW; let sh = srcH;
    if (srcW / srcH > ratio) sw = Math.round(srcH * ratio); else sh = Math.round(srcW / ratio);
    return {
      width: targetW, height: targetH,
      crop: { sx: Math.round((srcW - sw) / 2), sy: Math.round((srcH - sh) / 2), sw, sh },
    };
  }
  return { width: targetW, height: targetH, crop: null }; // stretch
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
