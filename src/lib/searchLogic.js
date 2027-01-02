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
  barcode: ['barcode'],
  ean: ['barcode'],
  upc: ['barcode'],
  gtin: ['barcode'],
  label: ['barcode'],
  zakat: ['zakat', 'nisab'],
  // Common alternate spellings returned no results at all before.
  zakah: ['zakat'],
  zakaat: ['zakat'],
  nisab: ['zakat'],
  ramadan: ['zakat'],
  invoice: ['invoice', 'bill'],
  bill: ['invoice'],
  billing: ['invoice'],
  receipt: ['invoice'],
  caption: ['caption', 'instagram'],
  hashtag: ['hashtag'],
  age: ['age calculator'],
  marks: ['marks percentage', 'grade', 'cgpa'],
  salary: ['gst', 'loan', 'emi'],
  loan: ['loan', 'emi'],
  interest: ['compound interest', 'emi', 'loan'],
  // Plain "json" must land on the formatter, so it does not expand to
  // the CSV converter; "csv to json" still finds that tool by name.
  json: ['json'],
  csv: ['csv'],
  // Algorithm and format names people type instead of the tool name.
  // "md5" returned no results at all before, and "hex to rgb" ranked
  // tools with "to" in the name above the colour converter.
  md5: ['hash'],
  sha1: ['hash'],
  sha384: ['hash'],
  sha512: ['hash'],
  crc32: ['hash'],
  checksum: ['hash'],
  js: ['javascript'],
  hex: ['color'],
  rgb: ['color'],
  hsl: ['color'],
  minify: ['minifier'],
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

// Whole phrases whose words alone point at the wrong tools: "product
// code" ranked QR code tools above Barcode Generator, and "bill maker"
// / "receipt maker" ranked collage and passport makers above Invoice
// Generator, because maker and code are strong name words elsewhere.
// The same trap sent "text from image" to Extract Text from PDF,
// "merge photos" to Merge PDF (the collage tool did not appear at
// all), and "remove background" to the Background Remover that is
// still in testing instead of the live Remove Solid Background.
// Searching the exact name "background remover" still finds that
// tool first, labelled as in testing.
const PHRASE_SYNONYMS = {
  'product code': ['barcode'],
  'bill maker': ['invoice'],
  'receipt maker': ['invoice'],
  'text from image': ['image to text'],
  'text from photo': ['image to text'],
  'extract text from image': ['image to text'],
  'merge photos': ['collage'],
  'combine photos': ['collage'],
  'combine images': ['collage'],
  'join photos': ['collage'],
  'join images': ['collage'],
  'remove background': ['solid background'],
  'background remove': ['solid background'],
  'remove bg': ['solid background'],
  'transparent background': ['solid background'],
  'background transparent': ['solid background'],
  'make background transparent': ['solid background'],
  // The file size converter has a download/upload time mode, but
  // neither word is in its name, so "download time" opened the
  // time zone converter.
  'download time': ['file size'],
  'upload time': ['file size'],
};

// Conversion direction matters: "jpg to pdf" and "pdf to jpg" are
// opposite jobs, but word-by-word scoring ranked PDF to JPG first for
// both. Parse "X to Y" so the matching direction can be boosted and
// the reverse direction demoted. JPG, PNG and WebP are image formats,
// so "jpg to pdf" also matches the Image to PDF tool by name, and a
// format-to-format query matches the image converter that lists both
// formats in its description.
const IMAGE_FORMATS = new Set(['jpg', 'jpeg', 'png', 'webp']);

function conversionIntent(words) {
  const at = words.indexOf('to');
  if (at <= 0 || at >= words.length - 1) return null;
  const from = words[at - 1];
  const to = words[at + 1];
  return from === to ? null : { from, to };
}

function directionAliases(word) {
  if (word === 'jpeg') return ['jpeg', 'jpg', 'image'];
  return IMAGE_FORMATS.has(word) ? [word, 'image'] : [word];
}

// Words that carry no tool meaning. They used to score like any other
// word, so "a", "in", "to", "how to" and "free" each returned a full
// page of unrelated tools (every name containing the letter a, every
// "... to ..." tool, every tool keyworded "free"). They still count
// for exact-name phrases and conversion parsing ("jpg to pdf"), just
// not for word scoring. "free" and "online" are on nearly every
// tool's keywords, so they cannot tell tools apart either.
const STOP_WORDS = new Set([
  'a', 'an', 'the', 'to', 'for', 'in', 'on', 'of', 'with', 'and', 'or',
  'my', 'me', 'i', 'how', 'do', 'does', 'can', 'is', 'it', 'this', 'that',
  'free', 'online', 'tool', 'tools',
]);

// People type plurals: "hashtags" returned nothing while "hashtag"
// worked. Only the plain trailing s is folded, and words where the s
// is part of the word (css, business, status, this) are left alone.
function singular(word) {
  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (word.length > 3 && word.endsWith('s') && !/(ss|us|is)$/.test(word)) {
    return word.slice(0, -1);
  }
  return word;
}

function expandQuery(query) {
  const rawWords = query.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const phrase = query.trim().toLowerCase().replace(/\s+/g, ' ');
  const phraseTerms = PHRASE_SYNONYMS[phrase] || [];
  // Conversion parsing keeps "to" but folds plurals, so "images to
  // pdf" reads the same as "image to pdf".
  const words = rawWords.map(singular);
  // "100kb" is one token but means the kb synonyms: exact size, compress.
  for (const word of [...words]) {
    const match = word.match(/^(\d+)(kb|mb)$/);
    if (match) words.push(match[2]);
  }
  const scoringWords = words.filter((word) => !STOP_WORDS.has(word));
  const terms = new Set(scoringWords);
  for (const word of scoringWords) {
    for (const synonym of SYNONYMS[word] || []) {
      synonym.split(' ').forEach((part) => terms.add(part));
      terms.add(synonym);
    }
  }
  return { phrase, words, scoringWords, terms: [...terms], phraseTerms };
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
  const { phrase, words, scoringWords, terms, phraseTerms } = expandQuery(query);
  const conversion = conversionIntent(words);
  const scored = [];
  for (const tool of pool) {
    const name = tool.name.toLowerCase();
    const slugWords = tool.slug.replace(/-/g, ' ');
    // Plurals fold on both sides, so "page numbers" still matches
    // the Numbers in a tool name and "hashtags" matches Hashtag.
    const nameWords = name.split(' ').map(singular);
    const slugWordList = slugWords.split(' ').map(singular);
    let score = 0;
    // Phrase bonuses need whole words: "background remove" is a
    // character prefix of "background remover", and the prefix and
    // substring bonuses together buried the live background tool
    // under the one still in testing. A query of only stop words
    // ("to", "free") earns no phrase bonus either, or every
    // "... to ..." tool would come back for it.
    if (scoringWords.length) {
      const phraseIn = (text) => text === phrase
        || text.startsWith(`${phrase} `)
        || text.includes(` ${phrase} `)
        || text.endsWith(` ${phrase}`);
      if (name === phrase || slugWords === phrase) score += 100;
      if (name.startsWith(`${phrase} `)) score += 40;
      if (phraseIn(name)) score += 30;
      if (phraseIn(slugWords)) score += 25;
      // A keyword written as the exact phrase people type ("minify
      // js", "instagram size") is deliberate, like a phrase synonym.
      // Without this, "instagram size" opened the caption formatter
      // and "minify js" did not reach the JavaScript minifier at all.
      if ((tool.keywords || []).some((k) => k.toLowerCase() === phrase)) score += 40;
    }
    for (const word of scoringWords) {
      if (nameWords.includes(word)) score += 12;
      // Substring matching needs a real word: a single letter is in
      // almost every name, which is how "a" returned a full page.
      else if (word.length >= 3 && name.includes(word)) score += 8;
      if (slugWordList.includes(word)) score += 8;
      if (word.length >= 2
        && (tool.keywords || []).some((k) => k.toLowerCase().includes(word))) score += 5;
    }
    for (const term of terms) {
      if (term.length <= 2) continue;
      // A synonym landing in the tool name or slug is a strong signal,
      // e.g. "iphone photo" -> heic, "lock pdf" -> protect.
      if (!scoringWords.includes(term) && (name.includes(term) || slugWords.includes(term))) score += 14;
    }
    // A whole-phrase synonym is deliberate, so it outweighs generic
    // name words like maker, code or merge on an unrelated tool.
    for (const term of phraseTerms) {
      if (name.includes(term) || slugWords.includes(term)) score += 40;
    }
    if (conversion) {
      const keywords = (tool.keywords || []).map((k) => k.toLowerCase());
      const haystacks = [name, slugWords, ...keywords];
      const hasDirection = (from, to) => directionAliases(from).some((f) =>
        directionAliases(to).some((t) =>
          haystacks.some((h) => h.includes(`${f} to ${t}`))));
      const mentions = (word) => directionAliases(word).some((alias) =>
        haystacks.some((h) => h.split(' ').includes(alias)));
      // A tool naming both sides of the conversion is a closer match
      // than one naming only a single side.
      if (mentions(conversion.from) && mentions(conversion.to)) score += 40;
      if (hasDirection(conversion.from, conversion.to)) score += 60;
      else if (hasDirection(conversion.to, conversion.from)) score -= 35;
      // Format-to-format image queries ("png to jpg") belong to the
      // converter whose description lists both formats.
      if (IMAGE_FORMATS.has(conversion.from) && IMAGE_FORMATS.has(conversion.to)
        && name.includes('converter')) {
        const description = tool.description.toLowerCase();
        const listed = (word) => description.includes(word)
          || (word === 'jpeg' && description.includes('jpg'));
        if (listed(conversion.from) && listed(conversion.to)) score += 60;
      }
    }
    // Description matches only break ties for tools that already matched on
    // name, slug or keywords. A description mention alone (for example the
    // .htaccess generator mentioning gzip compression) must not surface a
    // tool for "compress".
    if (score > 0) {
      for (const word of scoringWords) {
        if (tool.description.toLowerCase().includes(word)) score += 1;
      }
    }
    if (tool.status === 'live') score += 3;
    if (score > 3) scored.push({ tool, score });
  }
  // Equal scores go to the popular tools first, then alphabetical.
  // A bare "pdf" or "generator" ties across many tools, and purely
  // alphabetical order opened Add Page Numbers and Barcode Generator
  // ahead of the tools people actually come for.
  const popularRank = (slug) => {
    const at = POPULAR_SLUGS.indexOf(slug);
    return at === -1 ? POPULAR_SLUGS.length : at;
  };
  return scored
    .sort((a, b) => b.score - a.score
      || popularRank(a.tool.slug) - popularRank(b.tool.slug)
      || a.tool.name.localeCompare(b.tool.name))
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
