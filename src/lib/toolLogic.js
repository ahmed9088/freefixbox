// Pure, framework-free tool logic for FreeFixBox.
// Everything here runs in the visitor's browser. No input is ever sent anywhere.
// Kept as plain JavaScript so scripts/test-tools.mjs can unit-test it directly with Node.

const fail = (message) => { throw new Error(message); };
const num = (value, label) => {
  const n = Number(value);
  if (value === '' || value === null || value === undefined || !Number.isFinite(n)) fail(`Enter a valid number for ${label}.`);
  return n;
};
const round = (n, places = 2) => Math.round(n * 10 ** places) / 10 ** places;

/* ---------------- Text ---------------- */

// Titles and abbreviations whose full stop does not end a sentence
// ("Mr. Smith", "Ali vs. Ahmed"). "etc." is left out on purpose: it
// often does end one. Fig./No./Vol. are only protected before a number.
const SENTENCE_ABBREVIATIONS = /\b(Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|Hon|Rev|Gen|Sen|Gov|Supt|Det|Sgt|Capt|Lt|Col|Maj|vs|approx|dept|inc|ltd|corp|mt|ft|ave|blvd)\./gi;
const SENTENCE_NUMBERED_ABBREVIATIONS = /\b(No|Fig|Figs|Vol|pp|p)\.(?=\s*\d)/gi;

/**
 * Count sentences without being fooled by decimals (3.5), titles
 * (Dr. Khan), initials (J. R. R. Tolkien), closing quotes ("Stop.")
 * or Urdu sentence marks (۔ and ؟). Intl.Segmenter applies the Unicode
 * sentence boundary rules; the regex fallback covers older browsers.
 */
export function countSentences(text = '') {
  const value = String(text);
  if (!/[\p{L}\p{N}]/u.test(value)) return 0;
  // Hide the full stops that cannot end a sentence behind a placeholder,
  // and flatten line breaks so a list or poem is not read as sentences.
  const prepared = value
    .replace(/\r?\n/g, ' ')
    .replace(SENTENCE_ABBREVIATIONS, '$1\uE000')
    .replace(SENTENCE_NUMBERED_ABBREVIATIONS, '$1\uE000')
    .replace(/(?<![\p{L}\p{N}])(\p{Lu})\.(?=\s+\p{Lu})/gu, '$1\uE000');
  try {
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
      return [...new Intl.Segmenter(undefined, { granularity: 'sentence' }).segment(prepared)]
        .filter((part) => /[\p{L}\p{N}]/u.test(part.segment)).length;
    }
  } catch { /* fall through to the regex count below */ }
  const guarded = prepared.replace(/(\d)\.(\d)/g, '$1\uE000$2');
  return guarded.split(/[.!?…۔؟।]+["'”’)\]}»]*/u)
    .filter((part) => /[\p{L}\p{N}]/u.test(part)).length;
}

export function countText(text = '', { wordsPerMinute = 200, speakingWordsPerMinute = 150 } = {}) {
  const wpm = Math.min(1000, Math.max(30, num(wordsPerMinute, 'reading speed')));
  const speakingWpm = Math.min(1000, Math.max(30, num(speakingWordsPerMinute, 'speaking speed')));
  const tokens = text.trim() === '' ? [] : text.trim().split(/\s+/);
  const words = tokens.length;
  const sentences = countSentences(text);
  const paragraphs = text.trim() === '' ? 0 : text.trim().split(/\n\s*\n/).filter(Boolean).length;
  const lines = text === '' ? 0 : text.split('\n').length;
  const cleaned = tokens.map((w) => w.replace(/[^\p{L}\p{N}'’-]/gu, '')).filter(Boolean);
  const longestWord = cleaned.reduce((best, w) => (w.length > best.length ? w : best), '');
  const readingSeconds = words === 0 ? 0 : Math.round((words / wpm) * 60);
  const speakingSeconds = words === 0 ? 0 : Math.round((words / speakingWpm) * 60);
  return {
    words,
    characters: text.length,
    charactersNoSpaces: text.replace(/\s/g, '').length,
    sentences,
    paragraphs,
    lines,
    readingMinutes: words === 0 ? 0 : Math.max(1, Math.round(words / wpm)),
    readingSeconds,
    speakingMinutes: words === 0 ? 0 : Math.max(1, Math.round(words / speakingWpm)),
    speakingSeconds,
    uniqueWords: new Set(cleaned.map((w) => w.toLowerCase())).size,
    averageWordLength: cleaned.length ? round(cleaned.reduce((sum, w) => sum + w.length, 0) / cleaned.length, 1) : 0,
    averageSentenceWords: sentences ? round(words / sentences, 1) : 0,
    longestWord,
  };
}

const STOP_WORDS = new Set('a an and are as at be by for from has have in is it its of on or that the to was were will with this these those i you he she we they'.split(' '));
/** Most frequent words: [{ word, count, percent }] sorted by count desc, then word asc. */
export function keywordFrequency(text = '', { limit = 10, excludeStopWords = true } = {}) {
  const max = Math.min(50, Math.max(1, Math.floor(num(limit, 'how many keywords'))));
  const tokens = (text.toLowerCase().match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)*/gu) || [])
    .filter((w) => w.length > 2 && (!excludeStopWords || !STOP_WORDS.has(w)));
  const counts = new Map();
  for (const word of tokens) counts.set(word, (counts.get(word) || 0) + 1);
  return [...counts.entries()]
    .map(([word, count]) => ({ word, count, percent: tokens.length ? round((count / tokens.length) * 100, 1) : 0 }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))
    .slice(0, max);
}

/** Progress toward a length target. unit: 'words' | 'characters' | 'charactersNoSpaces'. */
export function textTarget(text = '', { target, unit = 'words' } = {}) {
  const goal = Math.floor(num(target, 'target'));
  if (goal <= 0) fail('Enter a target above zero.');
  const stats = countText(text);
  if (!['words', 'characters', 'charactersNoSpaces'].includes(unit)) fail('Choose words or characters for the target.');
  const current = stats[unit];
  return {
    current,
    target: goal,
    unit,
    remaining: Math.max(0, goal - current),
    overBy: Math.max(0, current - goal),
    percent: Math.min(100, round((current / goal) * 100, 1)),
    met: current >= goal,
  };
}

// Letters NFKD does not decompose into ASCII. Without this map they are
// dropped by the token split below, which also cuts the word in two
// ("Straße" became "stra-e", "Łódź" became "odz").
const ASCII_FOLD = {
  ß: 'ss', ẞ: 'SS', æ: 'ae', Æ: 'Ae', œ: 'oe', Œ: 'Oe',
  ø: 'o', Ø: 'O', đ: 'd', Đ: 'D', ð: 'd', Ð: 'D',
  ł: 'l', Ł: 'L', þ: 'th', Þ: 'Th', ŋ: 'n', Ŋ: 'N',
  ħ: 'h', Ħ: 'H', ŧ: 't', Ŧ: 'T', ı: 'i',
};
/**
 * Fold text down to plain ASCII letters for identifier-style output
 * (camelCase, snake_case, slugs). An apostrophe between two letters is
 * part of the word, not a word break, so "don't" folds to "dont" and
 * "Ahmed's" to "ahmeds" instead of splitting into "don t" / "ahmed s".
 * Quoted words keep working: the outer quotes are not between letters.
 */
const foldToAscii = (text) => text
  .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[ßẞæÆœŒøØđĐðÐłŁþÞŋŊħĦŧŦı]/g, (c) => ASCII_FOLD[c])
  .replace(/(\p{L})['’‘ʼ](?=\p{L})/gu, '$1');

const caseTokens = (text) => foldToAscii(text)
  .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
  .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
  .toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const capitaliseToken = (w) => w.charAt(0).toUpperCase() + w.slice(1);

export function convertCase(text = '', mode = 'sentence', { trimLines = false, collapseSpaces = false } = {}) {
  let input = text;
  if (collapseSpaces) input = input.replace(/[ \t]+/g, ' ');
  if (trimLines) input = input.split('\n').map((line) => line.trim()).join('\n');
  const tokens = caseTokens(input);
  switch (mode) {
    case 'upper': return input.toUpperCase();
    case 'lower': return input.toLowerCase();
    case 'title': return input.toLowerCase().replace(/[\p{L}\p{N}]+(?:['’][\p{L}]+)*/gu, (w) => w.charAt(0).toUpperCase() + w.slice(1));
    case 'sentence': return input.toLowerCase().replace(/(^\s*[\p{L}])|([.!?]\s+[\p{L}])/gu, (m) => m.toUpperCase());
    case 'first': return input.replace(/^(\s*)(\p{L})/u, (_, space, c) => space + c.toUpperCase());
    case 'camel': return tokens.map((w, i) => (i === 0 ? w : capitaliseToken(w))).join('');
    case 'pascal': return tokens.map(capitaliseToken).join('');
    case 'snake': return tokens.join('_');
    case 'kebab': return tokens.join('-');
    case 'constant': return tokens.join('_').toUpperCase();
    case 'dot': return tokens.join('.');
    case 'path': return tokens.join('/');
    case 'train': return tokens.map(capitaliseToken).join('-');
    case 'toggle': return [...input].map((c) => (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase())).join('');
    case 'alternating': case 'alternating-upper': {
      // Alternate letters only, so spaces and punctuation do not use up a turn
      // ("a b c" becomes "a B c", not "a b c").
      let letterIndex = mode === 'alternating' ? 0 : 1;
      return [...input].map((c) => {
        if (!/\p{L}/u.test(c)) return c;
        const out = letterIndex % 2 ? c.toUpperCase() : c.toLowerCase();
        letterIndex += 1;
        return out;
      }).join('');
    }
    default: return fail('Choose a case style from the list.');
  }
}

const SLUG_STOP_WORDS = new Set('a an the and or of to in for on with at by from is are was were be been it its this that as'.split(' '));
export function slugify(text = '', { separator = '-', lowercase = true, maxLength = 0, removeStopWords = false, prefix = '', suffix = '' } = {}) {
  if (!['-', '_', '.', '/'].includes(separator)) fail('Choose a slug separator: -, _, . or /.');
  const limit = Math.floor(num(maxLength || 0, 'maximum slug length'));
  if (limit < 0) fail('Maximum slug length cannot be negative.');
  const escapeSep = separator.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const toSlug = (value, stripStops) => {
    let words = foldToAscii(value)
      .trim().split(/[^A-Za-z0-9]+/).filter(Boolean);
    if (stripStops) {
      const kept = words.filter((w) => !SLUG_STOP_WORDS.has(w.toLowerCase()));
      if (kept.length) words = kept; // never strip a title down to nothing
    }
    const joined = words.join(separator);
    return lowercase ? joined.toLowerCase() : joined;
  };
  let slug = [toSlug(prefix, false), toSlug(text, removeStopWords), toSlug(suffix, false)]
    .filter(Boolean).join(separator);
  if (limit > 0 && slug.length > limit) {
    const cut = slug.slice(0, limit);
    const boundary = cut.lastIndexOf(separator);
    slug = (boundary > 0 ? cut.slice(0, boundary) : cut).replace(new RegExp(`${escapeSep}+$`), '');
  }
  return slug;
}

/** One slug per non-empty input line. dedupe drops repeats; otherwise numberDuplicates suffixes -2, -3, ... */
export function makeSlugs(text = '', { dedupe = false, numberDuplicates = false, ...slugOptions } = {}) {
  const separator = slugOptions.separator || '-';
  const seen = new Map(); const used = new Set(); const out = [];
  for (const line of text.split('\n')) {
    if (line.trim() === '') continue;
    const slug = slugify(line, slugOptions);
    if (!slug) continue;
    const count = (seen.get(slug) || 0) + 1;
    seen.set(slug, count);
    if (count > 1 && dedupe) continue;
    let result = slug;
    if (numberDuplicates && (count > 1 || used.has(result))) {
      // Keep numbering until the slug is actually unused, so an input line
      // that already slugifies to "hello-2" cannot collide with a numbered
      // duplicate of "hello" (in either order).
      const limit = Math.floor(Number(slugOptions.maxLength) || 0);
      const candidate = (n) => {
        const suffix = `${separator}${n}`;
        const raw = slug + suffix;
        if (limit <= 0 || raw.length <= limit) return raw;
        const cut = slug.slice(0, Math.max(1, limit - suffix.length));
        const boundary = cut.lastIndexOf(separator);
        return (boundary > 0 ? cut.slice(0, boundary) : cut) + suffix;
      };
      let n = Math.max(2, count);
      result = candidate(n);
      while (used.has(result)) { n += 1; result = candidate(n); }
    }
    used.add(result);
    out.push(result);
  }
  return out;
}

export function dedupeLines(text = '', { caseSensitive = false, trim = true, removeEmpty = true, sort = 'none', keep = 'first' } = {}) {
  if (!['none', 'asc', 'desc', 'length-asc', 'length-desc', 'reverse'].includes(sort)) fail('Choose a sort order from the list.');
  if (!['first', 'last'].includes(keep)) fail('Choose whether to keep the first or last copy.');
  const byKey = new Map(); let duplicateLines = 0; let emptyRemoved = 0;
  text.split('\n').forEach((raw, index) => {
    const line = trim ? raw.trim() : raw;
    if (removeEmpty && line.trim() === '') { emptyRemoved += 1; return; }
    const key = caseSensitive ? line : line.toLowerCase();
    if (byKey.has(key)) {
      duplicateLines += 1;
      if (keep === 'last') byKey.set(key, { line, index });
      return;
    }
    byKey.set(key, { line, index });
  });
  let kept = [...byKey.values()].sort((a, b) => a.index - b.index).map((entry) => entry.line);
  const compare = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: caseSensitive ? 'variant' : 'base' });
  if (sort === 'asc') kept.sort(compare);
  else if (sort === 'desc') kept.sort((a, b) => compare(b, a));
  else if (sort === 'length-asc') kept.sort((a, b) => a.length - b.length || compare(a, b));
  else if (sort === 'length-desc') kept.sort((a, b) => b.length - a.length || compare(a, b));
  else if (sort === 'reverse') kept.reverse();
  return { text: kept.join('\n'), kept: kept.length, removed: duplicateLines + emptyRemoved, duplicateLines, emptyRemoved };
}

const LOREM = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat'.split(' ');
const LOREM_OPENING = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.';
/**
 * mode: 'paragraphs' (count paragraphs x sentencesPerParagraph), 'sentences',
 * 'words' (exactly count words), or 'list' (count short "- ..." lines).
 * Counts are clamped: paragraphs 1-20, sentences 1-100, words 1-1000, list 1-50.
 */
export function generateLorem({ mode = 'paragraphs', count = 3, sentencesPerParagraph = 4, seed: seedValue, startWithLorem = false, html = false } = {}) {
  if (!['paragraphs', 'sentences', 'words', 'list'].includes(mode)) fail('Choose paragraphs, sentences, words or a list.');
  const caps = { paragraphs: 20, sentences: 100, words: 1000, list: 50 };
  const n = Math.min(caps[mode], Math.max(1, Math.floor(num(count, 'how much placeholder text'))));
  const s = Math.min(12, Math.max(1, Math.floor(num(sentencesPerParagraph, 'sentences per paragraph'))));
  let seed = Number.isFinite(seedValue) ? Math.floor(Math.abs(seedValue)) % 2147483648 : Math.floor(Math.random() * 2147483647) + 1; const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const pickWords = (wordCount) => Array.from({ length: wordCount }, () => LOREM[Math.floor(rand() * LOREM.length)]);
  const sentence = () => pickWords(6 + Math.floor(rand() * 9)).join(' ').replace(/^./, (c) => c.toUpperCase()) + '.';
  const sentences = (total) => Array.from({ length: total }, (_, i) => (startWithLorem && i === 0 ? LOREM_OPENING : sentence()));
  let blocks;
  if (mode === 'paragraphs') {
    const all = sentences(n * s);
    blocks = Array.from({ length: n }, (_, i) => all.slice(i * s, (i + 1) * s).join(' '));
    return html ? blocks.map((b) => `<p>${b}</p>`).join('\n') : blocks.join('\n\n');
  }
  if (mode === 'sentences') {
    const text = sentences(n).join(' ');
    return html ? `<p>${text}</p>` : text;
  }
  if (mode === 'words') {
    const opening = LOREM.slice(0, 8);
    const words = startWithLorem
      ? [...opening.slice(0, n), ...(n > opening.length ? pickWords(n - opening.length) : [])]
      : pickWords(n);
    const text = words.join(' ').replace(/^./, (c) => c.toUpperCase()) + '.';
    return html ? `<p>${text}</p>` : text;
  }
  const items = Array.from({ length: n }, (_, i) => (startWithLorem && i === 0
    ? 'Lorem ipsum dolor sit amet.'
    : pickWords(3 + Math.floor(rand() * 5)).join(' ').replace(/^./, (c) => c.toUpperCase()) + '.'));
  return html ? `<ul>\n${items.map((item) => `<li>${item}</li>`).join('\n')}\n</ul>` : items.map((item) => `- ${item}`).join('\n');
}

export function loremIpsum(paragraphs = 3, sentencesPerParagraph = 4, seedValue) {
  return generateLorem({ mode: 'paragraphs', count: paragraphs, sentencesPerParagraph, seed: seedValue });
}

/* ---------------- Developer ---------------- */

/**
 * JSON.parse turns every number into a double, so a 64-bit ID such as
 * 12345678901234567890 silently came back as 12345678901234567000 from
 * the formatter and the JSON/CSV/YAML converters. Numbers a double
 * cannot hold exactly (integers past the safe range, more than 17
 * significant digits, or overflow like 1e999) are swapped for a
 * sentinel string before parsing and swapped back in the output, so
 * the digits the visitor pasted are the digits they get back. The
 * marker is lengthened until it does not occur in the source, so a
 * pasted string can never be mistaken for a protected number.
 */
export function needsExactNumberPreservation(token) {
  const text = String(token).trim();
  if (!/^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/.test(text)) return false;
  if (!Number.isFinite(Number(text))) return true;
  if (!/[.eE]/.test(text)) {
    const value = BigInt(text);
    return value > 9007199254740991n || value < -9007199254740991n;
  }
  const significant = text.replace(/^-/, '').split(/[eE]/)[0]
    .replace('.', '').replace(/^0+/, '').replace(/0+$/, '');
  return significant.length > 17;
}
export function createExactNumberGuard(source = '') {
  let marker = '\u0000freefixbox-exact-number-';
  while (String(source).includes(marker)
    || String(source).includes(JSON.stringify(marker).slice(1, -1))) marker += 'x';
  const values = [];
  const sentinelFor = (token) => {
    values.push(String(token));
    return `${marker}${values.length - 1}\u0000`;
  };
  // Replace exact numbers outside JSON strings with sentinel strings.
  // Anything that is not valid JSON stays invalid: a leading-zero
  // number, for example, still fails JSON.parse afterwards.
  const protectJsonText = (text) => {
    const input = String(text);
    let out = '';
    let i = 0;
    while (i < input.length) {
      const ch = input[i];
      if (ch === '"') {
        let j = i + 1;
        while (j < input.length && input[j] !== '"') {
          if (input[j] === '\\') j += 1;
          j += 1;
        }
        out += input.slice(i, Math.min(j + 1, input.length));
        i = j + 1;
      } else if (ch === '-' || (ch >= '0' && ch <= '9')) {
        const match = input.slice(i).match(/^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/);
        if (!match) { out += ch; i += 1; continue; }
        out += needsExactNumberPreservation(match[0])
          ? JSON.stringify(sentinelFor(match[0])) : match[0];
        i += match[0].length;
      } else {
        out += ch;
        i += 1;
      }
    }
    return out;
  };
  // Restore in JSON output (quoted sentinel), in a CSV cell holding
  // JSON text (quotes doubled by CSV escaping), or as a bare CSV cell.
  const restore = (output) => {
    let result = String(output);
    values.forEach((token, index) => {
      const sentinel = `${marker}${index}\u0000`;
      const escaped = JSON.stringify(sentinel).slice(1, -1);
      result = result.split(`""${escaped}""`).join(token)
        .split(`""${sentinel}""`).join(token)
        .split(JSON.stringify(sentinel)).join(token)
        .split(sentinel).join(token);
    });
    return result;
  };
  return { sentinelFor, protectJsonText, restore };
}

export function formatJson(text = '', indent = 2) {
  if (text.trim() === '') fail('Paste some JSON first.');
  const guard = createExactNumberGuard(text);
  let parsed;
  try { parsed = JSON.parse(guard.protectJsonText(text)); } catch (e) { fail(`That is not valid JSON. ${e.message}`); }
  const output = indent === 0 ? JSON.stringify(parsed) : JSON.stringify(parsed, null, indent);
  return guard.restore(output);
}

export function base64Encode(text = '') {
  const bytes = new TextEncoder().encode(text);
  let binary = ''; bytes.forEach((b) => { binary += String.fromCharCode(b); });
  return btoa(binary);
}
export function base64Decode(text = '') {
  const clean = text.trim().replace(/\s+/g, '');
  if (clean === '') fail('Paste Base64 text first.');
  let binary;
  try { binary = atob(clean); } catch { fail('That is not valid Base64. Check for missing or extra characters.'); }
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { fail('That Base64 does not decode to readable text.'); }
}

export function urlEncode(text = '') { return encodeURIComponent(text); }
export function urlDecode(text = '') {
  try { return decodeURIComponent(text.trim()); }
  catch { return fail('That text has an invalid % escape, so it cannot be decoded.'); }
}

export function generateUuids(count = 5) {
  const n = Math.min(100, Math.max(1, Math.floor(num(count, 'how many UUIDs'))));
  return Array.from({ length: n }, () => crypto.randomUUID());
}

export function generatePassword({ length = 16, lower = true, upper = true, digits = true, symbols = true } = {}) {
  const len = Math.min(128, Math.max(4, Math.floor(num(length, 'password length'))));
  const sets = [lower && 'abcdefghijkmnpqrstuvwxyz', upper && 'ABCDEFGHJKLMNPQRSTUVWXYZ', digits && '23456789', symbols && '!@#$%^&*()-_=+[]{}<>?'].filter(Boolean);
  if (sets.length === 0) fail('Tick at least one character type.');
  const all = sets.join('');
  const pick = (pool) => pool[crypto.getRandomValues(new Uint32Array(1))[0] % pool.length];
  const chars = sets.map(pick); // guarantee every chosen type appears
  while (chars.length < len) chars.push(pick(all));
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  const entropy = Math.round(len * Math.log2(all.length));
  return { password: chars.join(''), entropyBits: entropy, strength: entropy < 50 ? 'Weak' : entropy < 80 ? 'Fair' : entropy < 110 ? 'Strong' : 'Very strong' };
}

export function timestampToDate(value) {
  const raw = String(value).trim();
  if (raw === '') fail('Enter a Unix timestamp, for example 1735689600.');
  const n = num(raw, 'timestamp');
  const ms = Math.abs(n) < 1e11 ? n * 1000 : n; // seconds vs milliseconds (12-digit values are ms, incl. pre-2001)
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) fail('That timestamp is out of range.');
  return { iso: date.toISOString(), local: date.toLocaleString(), utc: date.toUTCString(), seconds: Math.floor(ms / 1000), milliseconds: ms };
}
export function dateToTimestamp(value) {
  if (!value) fail('Pick a date and time first.');
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) fail('That date could not be read.');
  return { seconds: Math.floor(date.getTime() / 1000), milliseconds: date.getTime(), iso: date.toISOString() };
}

/* ---------------- Creator ---------------- */

export function makeHashtags(text = '', limit = 30) {
  // Same apostrophe rule as generateHashtags: "don't" is #dont, not #don.
  const words = text.toLowerCase().replace(/([a-z0-9])['’‘ʼ](?=[a-z0-9])/g, '$1')
    .replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length > 2);
  const tags = [...new Set(words)].slice(0, Math.min(50, Math.max(1, limit))).map((w) => `#${w}`);
  if (tags.length === 0) fail('Type a topic or a few keywords first.');
  return tags;
}

export function makeYoutubeTitles(topic = '') {
  const t = topic.trim().replace(/\s+/g, ' ');
  if (t === '') fail('Type your video topic first.');
  const T = t.replace(/^./, (c) => c.toUpperCase());
  return [
    `${T} Explained Simply (Beginner Friendly)`,
    `How to ${t} Step by Step`,
    `I Tried ${t} for 30 Days. Here Is What Happened`,
    `7 ${T} Mistakes Beginners Always Make`,
    `${T}: The Complete Guide Nobody Shares`,
    `Stop Doing ${t} Wrong. Do This Instead`,
    `${T} in 10 Minutes (Full Tutorial)`,
    `Why Everyone Is Talking About ${t}`,
    `${T} Tips That Actually Work in 2026`,
    `Before You Start ${t}, Watch This`,
  ];
}

/* ---------------- Calculators ---------------- */

export function percentage(mode, a, b) {
  const x = num(a, 'the first number'); const y = num(b, 'the second number');
  switch (mode) {
    case 'of': return { result: round((x / 100) * y), sentence: `${x}% of ${y} is ${round((x / 100) * y)}.` };
    case 'isWhatPercent':
      if (y === 0) fail('The second number cannot be zero.');
      return { result: round((x / y) * 100), sentence: `${x} is ${round((x / y) * 100)}% of ${y}.` };
    case 'change':
      if (x === 0) fail('The starting number cannot be zero.');
      return { result: round(((y - x) / Math.abs(x)) * 100), sentence: `From ${x} to ${y} is a ${round(((y - x) / Math.abs(x)) * 100)}% change.` };
    default: return fail('Choose a calculation type.');
  }
}

export function ageFrom(dobValue, onValue) {
  if (!dobValue) fail('Enter your date of birth.');
  const dob = new Date(`${dobValue}T00:00:00`);
  const on = onValue ? new Date(`${onValue}T00:00:00`) : new Date();
  if (Number.isNaN(dob.getTime())) fail('That date of birth could not be read.');
  if (dob > on) fail('Date of birth cannot be in the future.');
  let years = on.getFullYear() - dob.getFullYear();
  let months = on.getMonth() - dob.getMonth();
  let days = on.getDate() - dob.getDate();
  if (days < 0) { months -= 1; days += new Date(on.getFullYear(), on.getMonth(), 0).getDate(); }
  if (months < 0) { years -= 1; months += 12; }
  const totalDays = Math.floor((on - dob) / 86400000);
  const nextBirthday = new Date(on.getFullYear(), dob.getMonth(), dob.getDate());
  if (nextBirthday < new Date(on.getFullYear(), on.getMonth(), on.getDate())) nextBirthday.setFullYear(on.getFullYear() + 1);
  return { years, months, days, totalDays, totalWeeks: Math.floor(totalDays / 7), daysToNextBirthday: Math.ceil((nextBirthday - new Date(on.getFullYear(), on.getMonth(), on.getDate())) / 86400000) };
}

export function bmi(weightKg, heightCm) {
  const w = num(weightKg, 'weight'); const h = num(heightCm, 'height');
  if (w <= 0 || h <= 0) fail('Weight and height must be more than zero.');
  const value = round(w / (h / 100) ** 2, 1);
  const category = value < 18.5 ? 'Underweight' : value < 25 ? 'Healthy weight' : value < 30 ? 'Overweight' : 'Obese';
  return { bmi: value, category, healthyRangeKg: [round(18.5 * (h / 100) ** 2, 1), round(24.9 * (h / 100) ** 2, 1)] };
}

export function emi(principal, annualRatePercent, months) {
  const p = num(principal, 'loan amount'); const rate = num(annualRatePercent, 'interest rate'); const n = Math.floor(num(months, 'number of months'));
  if (p <= 0) fail('Loan amount must be more than zero.');
  if (rate < 0) fail('Interest rate cannot be negative.');
  if (n <= 0 || n > 600) fail('Months must be between 1 and 600.');
  const r = rate / 1200;
  const monthly = r === 0 ? p / n : (p * r * (1 + r) ** n) / ((1 + r) ** n - 1);
  return { monthly: round(monthly), totalPaid: round(monthly * n), totalInterest: round(monthly * n - p) };
}

export const UNIT_GROUPS = {
  length: { label: 'Length', base: 'metre', units: { millimetre: 0.001, centimetre: 0.01, metre: 1, kilometre: 1000, inch: 0.0254, foot: 0.3048, yard: 0.9144, mile: 1609.344 } },
  weight: { label: 'Weight', base: 'kilogram', units: { gram: 0.001, kilogram: 1, tonne: 1000, ounce: 0.028349523125, pound: 0.45359237 } },
  data: { label: 'Data size', base: 'byte', units: { byte: 1, kilobyte: 1000, megabyte: 1e6, gigabyte: 1e9, terabyte: 1e12, kibibyte: 1024, mebibyte: 1048576, gibibyte: 1073741824 } },
  time: { label: 'Time', base: 'second', units: { second: 1, minute: 60, hour: 3600, day: 86400, week: 604800 } },
  area: { label: 'Area', base: 'square metre', units: { 'square metre': 1, 'square kilometre': 1e6, 'square foot': 0.09290304, acre: 4046.8564224, hectare: 10000 } },
};
export function convertUnit(group, from, to, value) {
  const g = UNIT_GROUPS[group];
  if (!g) fail('Choose a measurement type.');
  if (!(from in g.units) || !(to in g.units)) fail('Choose both units from the lists.');
  const v = num(value, 'the value');
  return round((v * g.units[from]) / g.units[to], 6);
}
export function convertTemperature(from, to, value) {
  const v = num(value, 'the temperature');
  const celsius = from === 'celsius' ? v : from === 'fahrenheit' ? ((v - 32) * 5) / 9 : v - 273.15;
  if (celsius < -273.15) fail('That is below absolute zero, so it cannot exist.');
  return round(to === 'celsius' ? celsius : to === 'fahrenheit' ? (celsius * 9) / 5 + 32 : celsius + 273.15, 4);
}

export function gpa(rows) {
  // rows: [{gradePoint, credits}]
  let points = 0; let credits = 0;
  for (const row of rows) {
    if (row.gradePoint === '' || row.credits === '') continue;
    const gp = num(row.gradePoint, 'grade point'); const cr = num(row.credits, 'credit hours');
    if (gp < 0 || gp > 4) fail('Grade points must be between 0 and 4.0.');
    if (cr <= 0) fail('Credit hours must be more than zero.');
    points += gp * cr; credits += cr;
  }
  if (credits === 0) fail('Add at least one subject with grade points and credit hours.');
  return { gpa: round(points / credits, 2), totalCredits: credits, totalPoints: round(points, 2) };
}

/* ---------------- Colour ---------------- */

// Alpha is part of the colour, not decoration: rgba(255, 0, 0, 0) is a
// fully transparent red, and dropping the alpha silently turned it into
// opaque #ff0000 in every output. It is carried through as `a` (0 to 1)
// and written back as 8-digit hex / rgba() / hsla() when below 1. An
// alpha outside 0 to 1 (or 0% to 100%) is an error, never clamped away.
const ALPHA = String.raw`(\d+(?:\.\d+)?%|\d*\.\d+|\d+)`;
function parseAlpha(raw) {
  if (raw === undefined) return 1;
  const a = raw.endsWith('%') ? Number(raw.slice(0, -1)) / 100 : Number(raw);
  if (!(a >= 0 && a <= 1)) fail('Transparency (alpha) must be between 0 and 1, or 0% and 100%.');
  return a;
}

export function parseColor(input = '') {
  const text = input.trim().toLowerCase();
  let m = text.match(/^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/);
  if (m) {
    let hex = m[1];
    if (hex.length <= 4) hex = [...hex].map((c) => c + c).join('');
    return {
      r: parseInt(hex.slice(0, 2), 16), g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16),
      a: hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1,
    };
  }
  m = text.match(new RegExp(`^rgba?\\(\\s*(\\d{1,3})[,\\s]+(\\d{1,3})[,\\s]+(\\d{1,3})(?:\\s*[,/]\\s*${ALPHA})?\\s*\\)$`));
  if (m) {
    const [r, g, b] = m.slice(1, 4).map(Number);
    if ([r, g, b].some((v) => v > 255)) fail('RGB values must be between 0 and 255.');
    return { r, g, b, a: parseAlpha(m[4]) };
  }
  m = text.match(new RegExp(`^hsla?\\(\\s*(\\d{1,3})(?:deg)?[,\\s]+(\\d{1,3})%[,\\s]+(\\d{1,3})%(?:\\s*[,/]\\s*${ALPHA})?\\s*\\)$`));
  if (m) {
    if (Number(m[1]) > 360 || Number(m[2]) > 100 || Number(m[3]) > 100) {
      fail('HSL hue must be 0 to 360, and saturation and lightness must be 0% to 100%.');
    }
    const h = (Number(m[1]) % 360) / 360; const s = Number(m[2]) / 100; const l = Number(m[3]) / 100;
    const f = (n) => { const k = (n + h * 12) % 12; const a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
    return { r: f(0), g: f(8), b: f(4), a: parseAlpha(m[4]) };
  }
  return fail('Enter a colour like #0b7fc1, rgb(11, 127, 193) or hsl(201, 89%, 40%).');
}

export function describeColor(input) {
  const { r, g, b, a } = parseColor(input);
  const alphaByte = Math.round(a * 255).toString(16).padStart(2, '0');
  const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}${a < 1 ? alphaByte : ''}`;
  const max = Math.max(r, g, b) / 255; const min = Math.min(r, g, b) / 255;
  const l = (max + min) / 2; const d = max - min;
  let h = 0;
  if (d !== 0) {
    const [rn, gn, bn] = [r / 255, g / 255, b / 255];
    if (max === rn) h = ((gn - bn) / d) % 6; else if (max === gn) h = (bn - rn) / d + 2; else h = (rn - gn) / d + 4;
    h = Math.round(h * 60); if (h < 0) h += 360;
  }
  const s = d === 0 ? 0 : Math.round((d / (1 - Math.abs(2 * l - 1))) * 100);
  // Show alpha to 3 decimals, so #ff000080 reads back as 0.502 and the
  // 8-digit hex round-trips exactly instead of drifting to 0.5.
  const alpha = Math.round(a * 1000) / 1000;
  return {
    hex,
    rgb: a < 1 ? `rgba(${r}, ${g}, ${b}, ${alpha})` : `rgb(${r}, ${g}, ${b})`,
    hsl: a < 1 ? `hsla(${h}, ${s}%, ${Math.round(l * 100)}%, ${alpha})` : `hsl(${h}, ${s}%, ${Math.round(l * 100)}%)`,
    r, g, b, a: alpha,
  };
}
