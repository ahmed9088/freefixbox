// Solid background removal: pure pixel logic, no AI model.
// Makes pixels close to one plain background colour transparent, with a
// soft feathered edge. Honest scope: this works for product photos, logos
// and screenshots shot on a plain solid background. It cannot cut a person
// out of a busy photo; that needs an AI model (see Background Remover,
// still in testing for licence and size reasons).

const clamp255 = (v) => Math.max(0, Math.min(255, Math.round(v)));

/** Colour distance normalised to 0..1 (weighted, green counts most). */
export function colourDistance(a, b) {
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt(0.3 * dr * dr + 0.59 * dg * dg + 0.11 * db * db) / 255;
}

export function rgbToHex({ r, g, b }) {
  const part = (v) => clamp255(v).toString(16).padStart(2, '0');
  return `#${part(r)}${part(g)}${part(b)}`;
}

export function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!m) throw new Error('Enter a colour like #ffffff.');
  const n = parseInt(m[1], 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

/** Average colour of the four corners: the usual solid background colour. */
export function cornerColour(data, width, height, sample = 4) {
  if (!data || width < 1 || height < 1) throw new Error('Add an image first.');
  // Keep the sample proportional so a small image's subject never leaks in.
  const s = Math.max(1, Math.min(sample, Math.floor(Math.min(width, height) / 8) || 1));
  let r = 0; let g = 0; let b = 0; let count = 0;
  const corners = [[0, 0], [width - s, 0], [0, height - s], [width - s, height - s]];
  for (const [cx, cy] of corners) {
    for (let y = cy; y < cy + s; y += 1) {
      for (let x = cx; x < cx + s; x += 1) {
        const i = (y * width + x) * 4;
        if (data[i + 3] < 16) continue;
        r += data[i]; g += data[i + 1]; b += data[i + 2]; count += 1;
      }
    }
  }
  if (!count) throw new Error('The corners of this image are already transparent.');
  return { r: Math.round(r / count), g: Math.round(g / count), b: Math.round(b / count) };
}

/**
 * Remove a solid background colour from RGBA pixel data.
 * tolerance 0..100: how close a colour must be to count as background.
 * feather 0..100: width of the soft edge band beyond the tolerance.
 * output: 'transparent' keeps alpha, 'white' composites onto white.
 * Edge pixels are decontaminated (background colour un-mixed) so no halo
 * of the old background colour is left around the subject.
 */
export function removeSolidBackground(data, width, height, options = {}) {
  const {
    target, tolerance = 18, feather = 12, output = 'transparent',
  } = options;
  if (!data || data.length !== width * height * 4) {
    throw new Error('The image data could not be read. Try a JPG or PNG file.');
  }
  if (!target || ![target.r, target.g, target.b].every(Number.isFinite)) {
    throw new Error('Pick the background colour first, or click the background in the preview.');
  }
  if (output !== 'transparent' && output !== 'white') {
    throw new Error('Choose a transparent or white background for the result.');
  }
  if (!Number.isFinite(Number(tolerance)) || !Number.isFinite(Number(feather))) {
    throw new Error('Tolerance and feather must be numbers between 0 and 100.');
  }
  const inner = Math.max(0, Math.min(100, Number(tolerance))) / 100;
  const band = Math.max(0.001, Math.min(100, Number(feather))) / 100;
  const out = new Uint8ClampedArray(data);
  let removed = 0;
  let softened = 0;
  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3];
    if (alpha === 0) {
      removed += 1;
      // White output must be opaque white, not leftover transparency.
      if (output === 'white') { out[i] = 255; out[i + 1] = 255; out[i + 2] = 255; out[i + 3] = 255; }
      continue;
    }
    const d = colourDistance({ r: data[i], g: data[i + 1], b: data[i + 2] }, target);
    let keep; // 0 = background, 1 = subject
    if (d <= inner) keep = 0;
    else if (d >= inner + band) keep = 1;
    else {
      const t = (d - inner) / band;
      keep = t * t * (3 - 2 * t); // smoothstep feather
    }
    if (keep === 1) {
      // Semi-transparent subject pixels composite onto white in white mode.
      if (output === 'white' && alpha < 255) {
        const a = alpha / 255;
        out[i] = clamp255(a * data[i] + (1 - a) * 255);
        out[i + 1] = clamp255(a * data[i + 1] + (1 - a) * 255);
        out[i + 2] = clamp255(a * data[i + 2] + (1 - a) * 255);
        out[i + 3] = 255;
      }
      continue;
    }
    if (keep === 0) removed += 1; else softened += 1;
    // Un-mix the background colour from edge pixels: observed = keep*fg + (1-keep)*bg
    const fg = keep > 0.02
      ? {
        r: clamp255((data[i] - (1 - keep) * target.r) / keep),
        g: clamp255((data[i + 1] - (1 - keep) * target.g) / keep),
        b: clamp255((data[i + 2] - (1 - keep) * target.b) / keep),
      }
      : { r: data[i], g: data[i + 1], b: data[i + 2] };
    if (output === 'white') {
      const effective = keep * (alpha / 255);
      out[i] = clamp255(effective * fg.r + (1 - effective) * 255);
      out[i + 1] = clamp255(effective * fg.g + (1 - effective) * 255);
      out[i + 2] = clamp255(effective * fg.b + (1 - effective) * 255);
      out[i + 3] = 255;
    } else {
      out[i] = fg.r; out[i + 1] = fg.g; out[i + 2] = fg.b;
      out[i + 3] = Math.round(alpha * keep);
    }
  }
  const total = width * height;
  return {
    data: out,
    removedPixels: removed,
    softenedPixels: softened,
    removedPercent: total ? Math.round((removed / total) * 1000) / 10 : 0,
  };
}
