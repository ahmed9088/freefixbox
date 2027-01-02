// Creator tools logic: gradients, palettes, captions, hashtags, UTM links,
// social sizes, emojis and usernames. Pure and deterministic (random helpers
// accept a seed), so scripts can test every function without a browser.

const fail = (msg) => { throw new Error(msg); };
const clampInt = (v, min, max, label) => {
  const n = Math.floor(Number(v));
  if (!Number.isFinite(n)) fail(`Enter a valid number for ${label}.`);
  return Math.min(max, Math.max(min, n));
};

/* ---------------- Colour helpers ---------------- */

export function parseHex(hex) {
  const m = String(hex || '').trim().match(/^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/);
  if (!m) fail('Pick a colour like #0ea5e9.');
  let h = m[1].toLowerCase();
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  return `#${h}`;
}
export function hexToRgb(hex) {
  const h = parseHex(hex).slice(1);
  return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
}
export function hexToHsl(hex) {
  const { r, g, b } = hexToRgb(hex);
  const R = r / 255; const G = g / 255; const B = b / 255;
  const max = Math.max(R, G, B); const min = Math.min(R, G, B);
  const l = (max + min) / 2;
  let h = 0; let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === R) h = ((G - B) / d + (G < B ? 6 : 0)) * 60;
    else if (max === G) h = ((B - R) / d + 2) * 60;
    else h = ((R - G) / d + 4) * 60;
  }
  return { h: Math.round(h) % 360, s: Math.round(s * 100), l: Math.round(l * 100) };
}
export function hslToHex(h, s, l) {
  const H = ((Number(h) % 360) + 360) % 360;
  const S = Math.min(100, Math.max(0, Number(s))) / 100;
  const L = Math.min(100, Math.max(0, Number(l))) / 100;
  const c = (1 - Math.abs(2 * L - 1)) * S;
  const x = c * (1 - Math.abs(((H / 60) % 2) - 1));
  const m = L - c / 2;
  const [r, g, b] = H < 60 ? [c, x, 0] : H < 120 ? [x, c, 0] : H < 180 ? [0, c, x]
    : H < 240 ? [0, x, c] : H < 300 ? [x, 0, c] : [c, 0, x];
  return `#${[r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('')}`;
}
export function describeColour(hex) {
  const clean = parseHex(hex);
  const { r, g, b } = hexToRgb(clean);
  const { h, s, l } = hexToHsl(clean);
  return { hex: clean, rgb: `rgb(${r}, ${g}, ${b})`, hsl: `hsl(${h}, ${s}%, ${l}%)`, h, s, l };
}

/* ---------------- Gradient ---------------- */

export const GRADIENT_DIRECTIONS = [
  { id: 'to-right', label: 'Left to right', angle: 90 },
  { id: 'to-bottom', label: 'Top to bottom', angle: 180 },
  { id: 'to-bottom-right', label: 'Diagonal down', angle: 135 },
  { id: 'to-top-right', label: 'Diagonal up', angle: 45 },
  { id: 'to-left', label: 'Right to left', angle: 270 },
  { id: 'to-top', label: 'Bottom to top', angle: 0 },
];

export function gradientValue({ colors, type = 'linear', angle = 90 } = {}) {
  const stops = (colors || []).filter((c) => c && c.hex);
  if (stops.length < 2) fail('A gradient needs at least two colours.');
  const ordered = [...stops].sort((x, y) => {
    const sx = x.stop === '' || x.stop == null ? null : Number(x.stop);
    const sy = y.stop === '' || y.stop == null ? null : Number(y.stop);
    return sx == null || sy == null ? 0 : sx - sy;
  });
  const parts = ordered.map((c) => {
    const hex = parseHex(c.hex);
    const stop = c.stop === '' || c.stop == null ? null : clampInt(c.stop, 0, 100, 'colour stop');
    return stop == null ? hex : `${hex} ${stop}%`;
  }).join(', ');
  if (!Number.isFinite(Number(angle))) fail('Enter a gradient angle in degrees.');
  const a = ((Math.round(Number(angle)) % 360) + 360) % 360;
  if (type === 'radial') return `radial-gradient(circle, ${parts})`;
  if (type === 'conic') return `conic-gradient(from ${a}deg, ${parts})`;
  if (type === 'linear') return `linear-gradient(${a}deg, ${parts})`;
  return fail('Choose linear, radial or conic.');
}

export function gradientExport(options = {}, format = 'css') {
  const value = gradientValue(options);
  switch (format) {
    case 'css': return `background: ${value};`;
    case 'variable': return `--gradient: ${value};\nbackground: var(--gradient);`;
    case 'scss': return `$gradient: ${value};\nbackground: $gradient;`;
    case 'tailwind': return `bg-[${value.replace(/\s+/g, '_')}]`;
    case 'value': return value;
    default: return fail('Choose an export format.');
  }
}

/** Seeded so tests (and a shared seed) reproduce the same gradient. */
export function randomGradient(seed = Math.floor(Math.random() * 1e9)) {
  let state = (Number(seed) >>> 0) || 1;
  const next = () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 4294967296; };
  const baseHue = Math.floor(next() * 360);
  const spread = [40, 90, 150, 180][Math.floor(next() * 4)];
  const colors = [0, 1].map((i) => ({
    hex: hslToHex(baseHue + i * spread, 65 + Math.floor(next() * 30), 45 + Math.floor(next() * 20)),
    stop: i * 100,
  }));
  if (next() > 0.6) colors.splice(1, 0, { hex: hslToHex(baseHue + spread / 2, 80, 60), stop: 50 });
  return { colors, angle: [45, 90, 135, 180][Math.floor(next() * 4)], seed: Number(seed) };
}

/* ---------------- Colour palette harmonies ---------------- */

export const HARMONY_TYPES = [
  { id: 'analogous', label: 'Analogous (neighbours)', offsets: [0, 30, 60, -30, -60] },
  { id: 'complementary', label: 'Complementary (opposite)', offsets: [0, 180] },
  { id: 'split', label: 'Split complementary', offsets: [0, 150, 210] },
  { id: 'triadic', label: 'Triadic (three corners)', offsets: [0, 120, 240] },
  { id: 'tetradic', label: 'Tetradic (rectangle)', offsets: [0, 60, 180, 240] },
  { id: 'square', label: 'Square (four corners)', offsets: [0, 90, 180, 270] },
  { id: 'monochromatic', label: 'Monochromatic (one hue)', offsets: [0] },
];

export function harmonyPalette(seed = '#0ea5e9', harmony = 'analogous', count = 5) {
  const type = HARMONY_TYPES.find((t) => t.id === harmony);
  if (!type) fail('Choose a harmony type.');
  const n = clampInt(count, 3, 10, 'how many colours');
  const base = hexToHsl(parseHex(seed));
  const sat = Math.max(35, base.s);
  const out = [];
  for (let i = 0; i < n; i += 1) {
    const offset = type.offsets[i % type.offsets.length];
    const cycle = Math.floor(i / type.offsets.length);
    // First pass keeps the seed lightness; later cycles step lighter/darker
    // so counts above the harmony size still give distinct, usable colours.
    const lightness = harmony === 'monochromatic'
      ? 18 + (64 * i) / Math.max(1, n - 1)
      : Math.min(82, Math.max(16, base.l + (cycle === 0 ? (i === 0 ? 0 : (i % 2 ? 10 : -8)) : (cycle % 2 ? 22 : -20))));
    const hex = i === 0 && harmony !== 'monochromatic' ? parseHex(seed) : hslToHex(base.h + offset, sat, lightness);
    if (!out.some((c) => c.hex === hex)) out.push({ ...describeColour(hex), role: i === 0 ? 'Base' : `Accent ${i}` });
  }
  // Top up if a very light/dark seed collapsed two stops together.
  let guard = 0;
  while (out.length < n && guard < 20) {
    guard += 1;
    const hex = hslToHex(base.h + guard * 24, sat, 25 + ((guard * 13) % 55));
    if (!out.some((c) => c.hex === hex)) out.push({ ...describeColour(hex), role: `Accent ${out.length}` });
  }
  return out;
}

export function paletteExport(colors, format = 'hex') {
  const list = (colors || []).map((c) => describeColour(typeof c === 'string' ? c : c.hex));
  if (!list.length) fail('Generate a palette first.');
  switch (format) {
    case 'hex': return list.map((c) => c.hex).join('\n');
    case 'css': return `:root {\n${list.map((c, i) => `  --color-${i + 1}: ${c.hex};`).join('\n')}\n}`;
    case 'scss': return list.map((c, i) => `$color-${i + 1}: ${c.hex};`).join('\n');
    case 'tailwind': return `colors: {\n${list.map((c, i) => `  brand${i + 1}: '${c.hex}',`).join('\n')}\n}`;
    case 'json': return JSON.stringify(list.map(({ hex, rgb, hsl }) => ({ hex, rgb, hsl })), null, 2);
    default: return fail('Choose an export format.');
  }
}

/* ---------------- Hashtags ---------------- */

const GENERIC_TAGS = ['viral', 'trending', 'explore', 'fyp', 'instagood', 'daily', 'creator', 'community'];
export function generateHashtags(text, { count = 15, style = 'lower', separator = 'space', generic = false } = {}) {
  if (!['lower', 'camel', 'upper'].includes(style)) fail('Choose a hashtag style.');
  if (!['space', 'lines', 'comma'].includes(separator)) fail('Choose how hashtags are separated.');
  // An apostrophe between two letters or digits is part of the word, not a
  // word break, so "don't" tags as #dont and "90's" as #90s instead of
  // splitting into #don / #90. Outer quotes ('quoted', believin') are not
  // between letters, so they still separate as before.
  const words = [...new Set(String(text || '').toLowerCase()
    .replace(/([\p{L}\p{N}])['’‘ʼ](?=[\p{L}\p{N}])/gu, '$1')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((w) => [...w].length > 1))];
  if (!words.length) fail('Type a topic or a few keywords first.');
  const n = clampInt(count, 1, 30, 'how many hashtags');
  // Keep each tag as parts so CamelCase can capitalise every part,
  // including suffix combos like streetFoodTips and loveStreetFood.
  const combos = [];
  for (const w of words) combos.push([w]);
  for (let i = 0; i + 1 < words.length; i += 1) combos.push([words[i], words[i + 1]]);
  if (words.length > 2) combos.push(words);
  for (const w of words) combos.push([w, 'tips'], [w, 'daily'], ['love', w]);
  if (generic) combos.push(...GENERIC_TAGS.map((t) => [t]));
  const seen = new Set();
  const styled = [];
  for (const parts of combos) {
    const joined = parts.join('');
    if (seen.has(joined)) continue;
    seen.add(joined);
    const body = style === 'camel'
      ? parts.map((w, i) => (i === 0 ? w : w[0].toUpperCase() + w.slice(1))).join('')
      : style === 'upper' ? joined.toUpperCase() : joined;
    styled.push(`#${body}`);
    if (styled.length >= n) break;
  }
  return { tags: styled, text: styled.join(separator === 'lines' ? '\n' : separator === 'comma' ? ', ' : ' ') };
}

/* ---------------- Captions ---------------- */

const CAPTION_CTAS = {
  none: '', question: 'What do you think? Tell me in the comments.',
  save: 'Save this for later so you do not lose it.',
  share: 'Share this with someone who needs to see it.',
  follow: 'Follow for more like this, every day.',
};
export function captionOptions({ topic, tone = 'friendly', platform = 'instagram', length = 'medium', emoji = true, hashtagCount = 5, cta = 'question' } = {}) {
  const t = String(topic || '').trim().replace(/\s+/g, ' ');
  if (t.length < 2) fail('Write what the post is about first.');
  const cap = t[0].toUpperCase() + t.slice(1);
  const banks = {
    friendly: [`${cap}. Some moments are small, but they stay with you.`, `Just ${t}, and honestly, that is enough for today.`, `${cap} with my favourite people. Grateful for days like this.`],
    funny: [`${cap}. 10/10, would do again, no notes.`, `Nobody: ... Absolutely nobody: ... Me: ${t}.`, `${cap}. Adulting can wait until tomorrow.`],
    professional: [`${cap}. Small steps, done consistently, build real results.`, `Sharing a look at ${t}, and what we learned along the way.`, `${cap}. Thank you to everyone who made this possible.`],
    motivational: [`${cap}. Start where you are, use what you have.`, `Nobody claps in the beginning. Keep going: ${t}.`, `Small progress is still progress. ${cap}.`],
    poetic: [`${cap}, and the day felt a little softer.`, `Some stories begin quietly. This one began with ${t}.`, `${cap}. Hold on to the light while it lasts.`],
  };
  const list = banks[tone] || fail('Choose a tone from the list.');
  if (!['short', 'medium', 'long'].includes(length)) fail('Choose a caption length.');
  if (!(cta in CAPTION_CTAS)) fail('Choose a call to action.');
  const marks = { instagram: '✨', tiktok: '🔥', linkedin: '', x: '', youtube: '▶️', facebook: '💙' };
  const limit = { instagram: 2200, tiktok: 2200, linkedin: 3000, x: 280, youtube: 5000, facebook: 63206 }[platform];
  if (!limit) fail('Choose a platform from the list.');
  let tags = '';
  if (hashtagCount > 0 && platform !== 'linkedin') {
    // A topic with no hashtag-able words (symbols, emoji) still gets captions.
    try { tags = generateHashtags(t, { count: Math.min(30, hashtagCount) }).text; } catch { tags = ''; }
  }
  return list.map((line) => {
    let body = length === 'short' ? line.split('.')[0] + '.' : line;
    if (length === 'long') body += ` It is easy to rush past things like this, but slowing down for ${t} reminded me why the small details matter.`;
    if (emoji && marks[platform]) body = `${marks[platform]} ${body}`;
    const parts = [body];
    if (CAPTION_CTAS[cta]) parts.push(CAPTION_CTAS[cta]);
    if (tags) parts.push(tags);
    const text = parts.join('\n\n');
    return { text, characters: [...text].length, limit, overLimit: [...text].length > limit };
  });
}

export function youtubeTitleOptions(topic, { style = 'mixed', count = 10, year = new Date().getFullYear() } = {}) {
  const t = String(topic || '').trim().replace(/\s+/g, ' ');
  if (!t) fail('Type your video topic first.');
  const T = t[0].toUpperCase() + t.slice(1);
  const banks = {
    howto: [`How to ${t} Step by Step`, `${T} for Beginners, Full Walkthrough`, `How I ${t} (And How You Can Too)`, `${T} Explained Simply`],
    listicle: [`7 ${T} Mistakes Beginners Always Make`, `5 ${T} Tips That Actually Work in ${year}`, `10 Things Nobody Tells You About ${t}`, `3 ${T} Tricks in 60 Seconds`],
    curiosity: [`I Tried ${t} for 30 Days. Here Is What Happened`, `Why Everyone Is Talking About ${t}`, `Stop Doing ${t} Wrong. Do This Instead`, `The ${T} Secret Nobody Shares`],
    tutorial: [`${T} in 10 Minutes (Full Tutorial)`, `${T}: The Complete Guide`, `${T} Crash Course, Zero to Done`, `Master ${t} This Weekend`],
  };
  const pool = style === 'mixed' ? [...banks.howto, ...banks.listicle, ...banks.curiosity, ...banks.tutorial]
    : banks[style] || fail('Choose a title style.');
  return pool.slice(0, clampInt(count, 1, pool.length, 'how many titles'));
}

/* ---------------- UTM builder ---------------- */

export const UTM_PRESETS = [
  { id: 'custom', label: 'Custom (type your own)', source: '', medium: '', content: '' },
  { id: 'instagram-bio', label: 'Instagram bio link', source: 'instagram', medium: 'social', content: 'bio_link' },
  { id: 'instagram-story', label: 'Instagram story', source: 'instagram', medium: 'social', content: 'story' },
  { id: 'facebook-post', label: 'Facebook post', source: 'facebook', medium: 'social', content: 'post' },
  { id: 'youtube-description', label: 'YouTube description', source: 'youtube', medium: 'video', content: 'description' },
  { id: 'whatsapp-share', label: 'WhatsApp share', source: 'whatsapp', medium: 'social', content: 'share' },
  { id: 'newsletter', label: 'Email newsletter', source: 'newsletter', medium: 'email', content: 'footer' },
  { id: 'google-ads', label: 'Google Ads', source: 'google', medium: 'cpc', content: '' },
  { id: 'qr-poster', label: 'QR code on a poster', source: 'poster', medium: 'qr', content: 'shop_counter' },
];

const utmClean = (v, lower) => {
  const s = String(v || '').trim().replace(/\s+/g, '_');
  return lower ? s.toLowerCase() : s;
};
export function buildUtm({ url, source, medium, campaign, term = '', content = '', lowercase = true } = {}) {
  const raw = String(url || '').trim();
  if (!raw) fail('Enter the page URL first.');
  let parsed;
  try { parsed = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`); }
  catch { fail('That does not look like a valid URL.'); }
  const params = {};
  for (const [key, value, required] of [
    ['utm_source', source, true], ['utm_medium', medium, true], ['utm_campaign', campaign, true],
    ['utm_term', term, false], ['utm_content', content, false],
  ]) {
    const clean = utmClean(value, lowercase);
    if (required && !clean) fail(`Fill in ${key.replace('utm_', '')} so the link can be tracked.`);
    if (clean) { parsed.searchParams.set(key, clean); params[key] = clean; }
    else parsed.searchParams.delete(key);
  }
  return { url: parsed.toString(), params };
}

/* ---------------- Social media sizes ---------------- */

export const SOCIAL_SIZE_CATALOG = [
  ['Instagram', 'Square post', 1080, 1080], ['Instagram', 'Portrait post', 1080, 1350],
  ['Instagram', 'Landscape post', 1080, 566], ['Instagram', 'Story / reel', 1080, 1920],
  ['Instagram', 'Profile photo', 320, 320],
  ['Facebook', 'Post image', 1200, 630], ['Facebook', 'Cover photo', 1640, 924],
  ['Facebook', 'Story', 1080, 1920], ['Facebook', 'Profile photo', 720, 720],
  ['X (Twitter)', 'Post image', 1600, 900], ['X (Twitter)', 'Header', 1500, 500],
  ['X (Twitter)', 'Profile photo', 400, 400],
  ['LinkedIn', 'Post image', 1200, 627], ['LinkedIn', 'Banner', 1584, 396],
  ['LinkedIn', 'Profile photo', 400, 400], ['LinkedIn', 'Company logo', 300, 300],
  ['YouTube', 'Thumbnail', 1280, 720], ['YouTube', 'Banner', 2560, 1440],
  ['YouTube', 'Shorts cover', 1080, 1920], ['YouTube', 'Profile photo', 800, 800],
  ['TikTok', 'Video cover', 1080, 1920], ['TikTok', 'Profile photo', 200, 200],
  ['Pinterest', 'Standard pin', 1000, 1500], ['Pinterest', 'Square pin', 1000, 1000],
  ['Pinterest', 'Long pin', 1000, 2100],
  ['WhatsApp', 'Status', 1080, 1920], ['WhatsApp', 'Profile photo', 500, 500],
  ['Snapchat', 'Story / spotlight', 1080, 1920],
  ['Threads', 'Post image', 1080, 1350], ['Threads', 'Profile photo', 320, 320],
  ['Telegram', 'Post image', 1280, 720], ['Telegram', 'Profile photo', 512, 512],
  ['Discord', 'Banner', 960, 540], ['Discord', 'Avatar', 512, 512],
  ['Twitch', 'Offline banner', 1920, 1080], ['Twitch', 'Profile banner', 1200, 480],
].map(([platform, name, width, height]) => ({ platform, name: `${platform} ${name.toLowerCase()}`, label: name, width, height }));

export function checkSocialSizeV2(width, height, { platform = 'all', limit = 6 } = {}) {
  const w = Number(width); const h = Number(height);
  if (!Number.isInteger(w) || !Number.isInteger(h) || w <= 0 || h <= 0) fail('Enter the image width and height in whole pixels.');
  const ratio = w / h;
  const pool = SOCIAL_SIZE_CATALOG.filter((s) => platform === 'all' || s.platform === platform);
  if (!pool.length) fail('Choose a platform from the list.');
  const matches = pool.map((s) => {
    const targetRatio = s.width / s.height;
    // Fraction of the image kept after centre-cropping to the target ratio.
    const kept = Math.min(ratio, targetRatio) / Math.max(ratio, targetRatio);
    return {
      ...s, exact: s.width === w && s.height === h,
      bigEnough: w >= s.width && h >= s.height,
      cropPercent: Math.round((1 - kept) * 100),
      ratioDiff: Math.abs(targetRatio - ratio),
    };
  }).sort((a, b) => Number(b.exact) - Number(a.exact)
    || a.ratioDiff - b.ratioDiff
    || Math.abs(a.width - w) + Math.abs(a.height - h) - (Math.abs(b.width - w) + Math.abs(b.height - h)))
    .slice(0, clampInt(limit, 1, 20, 'how many matches'))
    .map(({ ratioDiff, ...rest }) => rest);
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const d = gcd(w, h) || 1;
  return {
    width: w, height: h, aspectRatio: Math.round(ratio * 100) / 100,
    ratioText: `${w / d}:${h / d}`,
    megapixels: Math.round((w * h) / 10000) / 100, matches,
  };
}

/* ---------------- Emojis ---------------- */

export const EMOJI_CATEGORIES = [
  { name: 'Smileys', emojis: [['😀', 'grinning smile happy'], ['😂', 'joy laugh tears funny'], ['🤣', 'rolling laughing funny'], ['😊', 'blush happy smile'], ['😍', 'heart eyes love'], ['🥰', 'smiling hearts love'], ['😘', 'kiss love'], ['😎', 'cool sunglasses'], ['🤔', 'thinking hmm'], ['😴', 'sleepy tired'], ['🥳', 'party celebration birthday'], ['😢', 'cry sad tear'], ['😭', 'sob crying sad'], ['😡', 'angry mad'], ['🥺', 'pleading cute please'], ['😇', 'angel innocent'], ['😉', 'wink'], ['😅', 'sweat smile relief'], ['🤗', 'hug'], ['🫡', 'salute respect'], ['🤩', 'star struck wow'], ['😋', 'yum tasty delicious']] },
  { name: 'Gestures and hearts', emojis: [['👍', 'thumbs up yes good'], ['👎', 'thumbs down no'], ['👏', 'clap applause bravo'], ['🙏', 'pray thanks please dua'], ['💪', 'muscle strong power'], ['✌️', 'peace victory'], ['🤝', 'handshake deal agreement'], ['👋', 'wave hello hi'], ['🫶', 'heart hands love'], ['❤️', 'red heart love'], ['💙', 'blue heart'], ['💚', 'green heart'], ['🖤', 'black heart'], ['🤍', 'white heart'], ['💔', 'broken heart sad'], ['💯', 'hundred percent perfect'], ['🔥', 'fire hot trending'], ['✨', 'sparkles magic shiny'], ['⭐', 'star favourite'], ['🎉', 'party popper celebration'], ['✅', 'check tick done yes'], ['❌', 'cross no wrong']] },
  { name: 'Food and drink', emojis: [['☕', 'coffee chai tea'], ['🍵', 'tea green chai'], ['🍔', 'burger fast food'], ['🍕', 'pizza'], ['🍟', 'fries'], ['🍗', 'chicken leg'], ['🍚', 'rice biryani'], ['🍰', 'cake slice'], ['🎂', 'birthday cake'], ['🍎', 'apple fruit'], ['🍌', 'banana fruit'], ['🥭', 'mango fruit'], ['🍇', 'grapes fruit'], ['🥤', 'soda drink cup'], ['🧋', 'bubble tea boba'], ['🍫', 'chocolate'], ['🍩', 'donut doughnut'], ['🌶️', 'chilli spicy mirchi'], ['🍋', 'lemon'], ['🥚', 'egg anda'], ['🍦', 'ice cream'], ['🥘', 'curry karahi food']] },
  { name: 'Travel and places', emojis: [['✈️', 'plane flight travel'], ['🚗', 'car drive'], ['🏍️', 'motorbike bike'], ['🏠', 'house home'], ['🏙️', 'city buildings'], ['🌍', 'earth world globe'], ['🏖️', 'beach sea'], ['⛰️', 'mountain pahar'], ['🌙', 'moon night chand'], ['☀️', 'sun sunny'], ['🌧️', 'rain barish'], ['❄️', 'snow cold winter'], ['📍', 'pin location'], ['🗺️', 'map'], ['🎒', 'backpack school bag'], ['🧳', 'suitcase luggage travel'], ['🚀', 'rocket launch space'], ['⛺', 'tent camping'], ['🌴', 'palm tree'], ['🌸', 'cherry blossom flower'], ['🌹', 'rose flower gulab'], ['🕌', 'mosque masjid']] },
  { name: 'Work and study', emojis: [['💻', 'laptop computer code'], ['📱', 'phone mobile'], ['📚', 'books study parhai'], ['✏️', 'pencil write'], ['📝', 'note memo write'], ['🎓', 'graduation student degree'], ['💼', 'briefcase job work'], ['📈', 'chart growth up'], ['💰', 'money bag paisa'], ['💸', 'money flying spend'], ['🛒', 'shopping cart'], ['📦', 'box package delivery'], ['🔧', 'wrench fix tool'], ['⚙️', 'gear settings'], ['💡', 'idea bulb light'], ['📷', 'camera photo'], ['🎥', 'video camera film'], ['🎵', 'music note song'], ['🎧', 'headphones music'], ['🏆', 'trophy winner cup'], ['⏰', 'alarm clock time'], ['📌', 'pushpin pin note']] },
  { name: 'Animals and nature', emojis: [['🐶', 'dog puppy kutta'], ['🐱', 'cat kitten billi'], ['🐰', 'rabbit bunny'], ['🦁', 'lion sher'], ['🐼', 'panda bear'], ['🐵', 'monkey bandar'], ['🦋', 'butterfly titli'], ['🐝', 'bee honey'], ['🌻', 'sunflower'], ['🌿', 'herb leaf green'], ['🍂', 'fallen leaves autumn'], ['🌊', 'wave ocean sea'], ['⚡', 'lightning bolt fast bijli'], ['🌈', 'rainbow'], ['🐴', 'horse ghora'], ['🐦', 'bird chirya'], ['🐠', 'fish machli'], ['🌳', 'tree darakht'], ['🔴', 'red circle'], ['🟢', 'green circle'], ['🔵', 'blue circle'], ['➡️', 'right arrow next']] },
  { name: 'Objects and symbols', emojis: [['🎁', 'gift present tohfa'], ['🎈', 'balloon party'], ['👑', 'crown king queen'], ['💎', 'gem diamond jewel'], ['🔑', 'key chabi'], ['🔒', 'lock secure'], ['📣', 'megaphone announce'], ['💬', 'speech bubble chat'], ['❓', 'question mark'], ['❗', 'exclamation important'], ['💤', 'sleep zzz'], ['🎯', 'target goal aim'], ['🧠', 'brain mind'], ['👀', 'eyes look see'], ['🙌', 'raised hands celebrate'], ['🤲', 'palms dua pray'], ['☪️', 'crescent star islam'], ['🕋', 'kaaba makkah'], ['🇵🇰', 'pakistan flag'], ['🏏', 'cricket bat ball'], ['⚽', 'football soccer'], ['🎮', 'game controller gaming']] },
];

export function searchEmojisV2(query = '', category = 'all') {
  const words = String(query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  return EMOJI_CATEGORIES
    .filter((g) => category === 'all' || g.name === category)
    .map((g) => ({
      name: g.name,
      emojis: g.emojis.filter(([emoji, terms]) => words.every((w) => terms.includes(w) || emoji === w)),
    }))
    .filter((g) => g.emojis.length);
}

/* ---------------- Usernames ---------------- */

export function usernameStyles(name, { style = 'mixed', separator = 'none', numbers = false, count = 20 } = {}) {
  const parts = String(name || '').toLowerCase().replace(/[^a-z0-9 ]/g, '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) fail('Type your name or a keyword first.');
  if (!['none', 'dot', 'underscore'].includes(separator)) fail('Choose what goes between words.');
  const joined = parts.join('');
  const sep = separator === 'dot' ? '.' : separator === 'underscore' ? '_' : '';
  const dotted = parts.join(sep);
  const withSuffix = (suffix) => (sep && parts.length > 1 ? `${dotted}${sep}${suffix}` : `${joined}${suffix}`);
  const withPrefix = (prefix) => (sep && parts.length > 1 ? `${prefix}${sep}${dotted}` : `${prefix}${joined}`);
  const banks = {
    professional: [dotted, withSuffix('official'), withSuffix('hq'), withSuffix('studio'), withSuffix('works'), withPrefix('the'), withSuffix('consulting'), withSuffix('digital')],
    creative: [withPrefix('its'), withPrefix('hey'), withSuffix('creates'), withSuffix('daily'), withPrefix('iam'), withSuffix('x'), withPrefix('by'), withSuffix('verse')],
    short: [joined.slice(0, 12), parts[0], `${parts[0]}${parts[1] ? parts[1][0] : ''}`, `${parts[0][0]}${parts.slice(1).join('')}`, `${joined}pk`],
    gaming: [withSuffix('plays'), withSuffix('gg'), `x${joined}x`, withSuffix('op'), withSuffix('yt'), withSuffix('live'), `${withPrefix('its')}${sep}gaming`],
    business: [withSuffix('store'), withSuffix('shop'), withSuffix('hub'), withSuffix('pk'), withPrefix('shop'), withSuffix('online'), withSuffix('mart')],
  };
  const pool = style === 'mixed' ? Object.values(banks).flat() : banks[style] || fail('Choose a username style.');
  const ideas = new Set();
  const add = (base) => {
    // Platform-safe: letters/digits/dot/underscore, no leading/trailing dot,
    // no double dots, 3 to 30 characters (Instagram's limits).
    const clean = String(base).replace(/[^a-z0-9._]/g, '').replace(/\.{2,}/g, '.').replace(/^[._]+|[._]+$/g, '');
    if (clean.length < 3 || clean.length > 30) return;
    ideas.add(clean);
    if (numbers) for (const n of ['01', '07', '99', '2027']) {
      const withNum = `${clean}${n}`;
      if (withNum.length <= 30) ideas.add(withNum);
    }
  };
  for (const base of pool) add(base);
  if (!ideas.size) {
    // Very long names overflow every styled variant; truncate the base so
    // the tool still returns usable ideas instead of an empty list.
    for (const suffix of ['', 'official', 'hq', 'studio', 'pk', 'x']) {
      add(joined.slice(0, 30 - suffix.length) + suffix);
    }
    add(joined.slice(0, 12));
  }
  return [...ideas].slice(0, clampInt(count, 1, 40, 'how many ideas'));
}

/* ---------------- QR payloads (all modes) ---------------- */

const qrPhone = (phone, { required = true } = {}) => {
  const raw = String(phone || '').trim();
  if (!raw) {
    if (required) fail('Type the phone number with country code.');
    return '';
  }
  if (/[a-zA-Z]/.test(raw)) fail('Phone numbers cannot contain letters or extensions. Type digits with country code, for example +92 300 1234567.');
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) fail('Type the phone number with country code, for example +92 300 1234567.');
  return `${raw.startsWith('+') ? '+' : ''}${digits}`;
};

/**
 * Build the text a QR code should hold for each mode.
 * Returns '' when the mode's main field is still empty (nothing to show yet),
 * and throws a readable error for filled-in but invalid details.
 */
export function qrPayload(mode, fields = {}) {
  const text = String(fields.text || '').trim();
  const message = String(fields.message || '').trim();
  switch (mode) {
    case 'url':
    case 'image': {
      if (!text) return '';
      const url = /^https?:\/\//i.test(text) ? text : `https://${text}`;
      try { new URL(url); } catch { fail('That does not look like a valid link.'); }
      if (/\s/.test(text)) fail('Links cannot contain spaces. Check the link and try again.');
      return url;
    }
    case 'text':
      return text;
    case 'whatsapp': {
      if (!String(fields.phone || '').trim()) return '';
      const digits = qrPhone(fields.phone).replace('+', '');
      if (digits.startsWith('0')) fail('Type the WhatsApp number with country code, for example +92 300 1234567. Local numbers starting with 0 will not work.');
      return `https://wa.me/${digits}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
    }
    case 'wifi': {
      const ssid = String(fields.ssid || '').trim();
      if (!ssid) return '';
      const security = fields.security || 'WPA';
      if (!['WPA', 'WEP', 'nopass'].includes(security)) fail('Choose the Wi-Fi security type.');
      const password = String(fields.password || '');
      if (security !== 'nopass' && !password) fail('Type the Wi-Fi password, or choose "No password" for an open network.');
      const escape = (v) => String(v).replace(/([\\;,":])/g, '\\$1');
      const parts = [`T:${security}`, `S:${escape(ssid)}`];
      if (security !== 'nopass') parts.push(`P:${escape(password)}`);
      if (fields.hidden) parts.push('H:true');
      return `WIFI:${parts.join(';')};;`;
    }
    case 'email': {
      const email = String(fields.email || '').trim();
      if (!email) return '';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('That email address does not look right.');
      const params = new URLSearchParams();
      if (String(fields.subject || '').trim()) params.set('subject', String(fields.subject).trim());
      if (message) params.set('body', message);
      const query = params.toString();
      return `mailto:${email}${query ? `?${query}` : ''}`;
    }
    case 'sms': {
      if (!String(fields.phone || '').trim()) return '';
      return `sms:${qrPhone(fields.phone)}${message ? `?&body=${encodeURIComponent(message)}` : ''}`;
    }
    case 'phone': {
      if (!String(fields.phone || '').trim()) return '';
      return `tel:${qrPhone(fields.phone)}`;
    }
    case 'location': {
      const latRaw = String(fields.lat ?? '').trim();
      const lngRaw = String(fields.lng ?? '').trim();
      if (!latRaw && !lngRaw) return '';
      const lat = Number(latRaw); const lng = Number(lngRaw);
      if (!latRaw || !lngRaw || !Number.isFinite(lat) || !Number.isFinite(lng)
        || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        fail('Enter latitude between -90 and 90 and longitude between -180 and 180.');
      }
      return `geo:${lat},${lng}`;
    }
    case 'vcard': {
      const name = String(fields.name || '').trim();
      if (!name) return '';
      const escape = (v) => String(v).trim().replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([;,])/g, '\\$1');
      const lines = ['BEGIN:VCARD', 'VERSION:3.0', `FN:${escape(name)}`];
      const phone = qrPhone(fields.phone, { required: false });
      if (phone) lines.push(`TEL:${phone}`);
      const email = String(fields.email || '').trim();
      if (email) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('That email address does not look right.');
        lines.push(`EMAIL:${escape(email)}`);
      }
      if (text) lines.push(`URL:${escape(text)}`);
      lines.push('END:VCARD');
      return lines.join('\n');
    }
    default:
      return fail('Choose a QR code type.');
  }
}
