// Instant tool search with everyday synonyms. Pure logic, unit tested.
// People search the way they talk ("photo choti karni hai" is out of scope,
// the site is English only, but "make photo smaller", "lock pdf",
// "iphone photo" must land on the right tool).

export const SYNONYMS = {
  smaller: ['compress', 'resize', 'exact size'],
  shrink: ['compress', 'resize'],
  reduce: ['compress'],
  kb: ['exact size', 'compress'],
  photo: ['image'],
  picture: ['image'],
  iphone: ['heic'],
  heif: ['heic'],
  lock: ['protect', 'password'],
  password: ['protect', 'password generator'],
  unlock: ['protect'],
  text: ['ocr', 'extract text', 'word counter'],
  scan: ['document scanner', 'ocr'],
  ocr: ['image to text'],
  merge: ['merge pdf', 'collage'],
  join: ['merge'],
  combine: ['merge'],
  split: ['split pdf'],
  sign: ['sign pdf', 'signature'],
  signature: ['signature', 'sign pdf'],
  qr: ['qr code'],
  barcode: ['qr code'],
  caption: ['caption', 'instagram'],
  hashtag: ['hashtag'],
  age: ['age calculator'],
  marks: ['marks percentage', 'grade', 'cgpa'],
  salary: ['gst', 'loan', 'emi'],
  loan: ['loan', 'emi'],
  interest: ['compound interest', 'emi', 'loan'],
  json: ['json', 'csv to json'],
  csv: ['csv'],
  colour: ['color'],
  color: ['color', 'palette', 'gradient'],
  background: ['background remover', 'blur'],
  remove: ['remove', 'background remover'],
  convert: ['converter', 'convert'],
  word: ['word counter', 'number to words'],
  count: ['counter'],
  passport: ['passport photo'],
  form: ['online forms', 'exact size'],
  portal: ['online forms', 'exact size'],
  student: ['cgpa', 'gpa', 'marks', 'attendance', 'citation'],
  whatsapp: ['whatsapp'],
  youtube: ['youtube', 'social media'],
  instagram: ['instagram', 'caption', 'hashtag'],
  favicon: ['favicon'],
  metadata: ['metadata'],
  watermark: ['watermark'],
  rotate: ['rotate'],
  crop: ['crop'],
  blur: ['blur'],
  emoji: ['emoji'],
  voice: ['voice notes', 'text to speech'],
  speech: ['text to speech', 'voice notes'],
  base64: ['base64'],
  hash: ['hash'],
  uuid: ['uuid'],
  cron: ['cron'],
  regex: ['regex'],
  slug: ['slug'],
  lorem: ['lorem'],
  diff: ['diff'],
  compare: ['diff'],
  duplicate: ['duplicate'],
  case: ['case converter'],
  uppercase: ['case converter'],
  lowercase: ['case converter'],
};

/** Hand-picked popular tools, in display order. Real registry slugs only. */
export const POPULAR_SLUGS = [
  'compress-image-to-exact-size',
  'image-compressor',
  'merge-pdf',
  'image-to-text',
  'heic-to-jpg',
  'protect-pdf',
  'compress-pdf-to-exact-size',
  'qr-code-generator',
  'passport-photo-maker',
  'word-counter',
  'password-generator',
  'photo-size-for-online-forms',
];

function expandQuery(query) {
  const words = query.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  // "100kb" is one token but means the kb synonyms: exact size, compress.
  for (const word of [...words]) {
    const match = word.match(/^(\d+)(kb|mb)$/);
    if (match) words.push(match[2]);
  }
  const terms = new Set(words);
  for (const word of words) {
    for (const synonym of SYNONYMS[word] || []) {
      synonym.split(' ').forEach((part) => terms.add(part));
      terms.add(synonym);
    }
  }
  return { phrase: query.trim().toLowerCase(), words, terms: [...terms] };
}

/**
 * Rank registry tools for a query. Live tools rank above migrating ones;
 * an empty query returns the popular list order.
 */
export function searchTools(tools, query, limit = 24) {
  const live = tools.filter((t) => t.status === 'live');
  const pool = [...live, ...tools.filter((t) => t.status !== 'live')];
  if (!query.trim()) {
    const bySlug = new Map(pool.map((t) => [t.slug, t]));
    return POPULAR_SLUGS.map((slug) => bySlug.get(slug)).filter(Boolean).slice(0, limit);
  }
  const { phrase, words, terms } = expandQuery(query);
  const scored = [];
  for (const tool of pool) {
    const name = tool.name.toLowerCase();
    const slugWords = tool.slug.replace(/-/g, ' ');
    let score = 0;
    if (name === phrase || slugWords === phrase) score += 100;
    if (name.startsWith(phrase)) score += 40;
    if (name.includes(phrase)) score += 30;
    if (slugWords.includes(phrase)) score += 25;
    for (const word of words) {
      if (name.split(' ').includes(word)) score += 12;
      else if (name.includes(word)) score += 8;
      if (slugWords.split(' ').includes(word)) score += 8;
      if ((tool.keywords || []).some((k) => k.toLowerCase().includes(word))) score += 5;
    }
    for (const term of terms) {
      if (term.length <= 2) continue;
      // A synonym landing in the tool name or slug is a strong signal,
      // e.g. "iphone photo" -> heic, "lock pdf" -> protect.
      if (!words.includes(term) && (name.includes(term) || slugWords.includes(term))) score += 14;
    }
    // Description matches only break ties for tools that already matched on
    // name, slug or keywords. A description mention alone (for example the
    // .htaccess generator mentioning gzip compression) must not surface a
    // tool for "compress".
    if (score > 0) {
      for (const word of words) {
        if (tool.description.toLowerCase().includes(word)) score += 1;
      }
    }
    if (tool.status === 'live') score += 3;
    if (score > 3) scored.push({ tool, score });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.tool.name.localeCompare(b.tool.name))
    .slice(0, limit)
    .map((entry) => entry.tool);
}

export const FAVOURITES_KEY = 'freefixbox:favourites';
export const RECENT_KEY = 'freefixbox:recent';
export const MAX_RECENT = 8;

/** Pure list helpers so storage behaviour is unit tested without a browser. */
export function toggleFavourite(list, slug) {
  return list.includes(slug) ? list.filter((s) => s !== slug) : [slug, ...list];
}
export function pushRecent(list, slug, max = MAX_RECENT) {
  return [slug, ...list.filter((s) => s !== slug)].slice(0, max);
}
export function parseStoredList(raw) {
  try {
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}
