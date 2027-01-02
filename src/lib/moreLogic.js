// Wave 3 pure logic: text, developer, calculator and creator tools.
// Everything runs in the visitor's browser; nothing is sent anywhere.
// Plain JavaScript so scripts/test-tools.mjs can unit-test it with Node.

import { countSentences, createExactNumberGuard, needsExactNumberPreservation } from './toolLogic.js';

const fail = (message) => { throw new Error(message); };
const num = (value, label) => {
  const n = Number(value);
  if (value === '' || value === null || value === undefined || !Number.isFinite(n)) fail(`Enter a valid number for ${label}.`);
  return n;
};
const round = (n, places = 2) => Math.round(n * 10 ** places) / 10 ** places;
const needText = (text, what = 'some text') => { if (!text || !String(text).trim()) fail(`Paste ${what} first.`); return String(text); };

/* ---------------- Text ---------------- */

export function characterStats(text = '') {
  const value = String(text);
  const bytes = new TextEncoder().encode(value).length;
  const words = value.trim() === '' ? [] : value.trim().split(/\s+/);
  // Graphemes are what a reader sees as one character (emoji, joined letters).
  let graphemes = value.length;
  try {
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
      graphemes = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(value)].length;
    }
  } catch { graphemes = value.length; }
  // Same sentence rules as the word counter, so both tools agree.
  const sentences = countSentences(value);
  return {
    characters: value.length,
    charactersNoSpaces: value.replace(/\s/g, '').length,
    graphemes,
    words: words.length,
    uniqueWords: new Set(words.map((w) => w.toLowerCase().replace(/[^\p{L}\p{N}'’-]/gu, '')).filter(Boolean)).size,
    sentences,
    paragraphs: value.trim() === '' ? 0 : value.trim().split(/\n\s*\n/).filter((p) => p.trim()).length,
    lines: value === '' ? 0 : value.split('\n').length,
    spaces: (value.match(/ /g) || []).length,
    letters: (value.match(/\p{L}/gu) || []).length,
    digits: (value.match(/\p{N}/gu) || []).length,
    longestWord: words.map((w) => w.replace(/[^\p{L}\p{N}'’-]/gu, '')).filter(Boolean)
      .reduce((best, w) => (w.length > best.length ? w : best), ''),
    averageWordLength: (() => {
      const cleaned = words.map((w) => w.replace(/[^\p{L}\p{N}'’-]/gu, '')).filter(Boolean);
      return cleaned.length ? round(cleaned.join('').length / cleaned.length, 1) : 0;
    })(),
    bytes,
  };
}

export function readingTime(text = '', wordsPerMinute = 200, { speakingWpm = 130 } = {}) {
  const wpm = Math.min(1000, Math.max(50, num(wordsPerMinute, 'reading speed')));
  const speakWpm = Math.min(400, Math.max(50, num(speakingWpm, 'speaking speed')));
  const words = text.trim() === '' ? 0 : text.trim().split(/\s+/).length;
  const minutes = words / wpm;
  const stats = characterStats(text);
  return {
    words, minutes: round(minutes, 2), seconds: Math.round(minutes * 60),
    speakingMinutes: round(words / speakWpm, 2), speakingSeconds: Math.round((words / speakWpm) * 60),
    // A realistic range around the chosen pace, not a single false-precision number.
    fastMinutes: round(words / Math.min(1000, wpm * 1.25), 2),
    slowMinutes: round(words / Math.max(50, wpm * 0.75), 2),
    sentences: stats.sentences, paragraphs: stats.paragraphs, characters: stats.characters,
    wordsPerMinute: wpm, speakingWpm: speakWpm,
  };
}

export function sortLines(text = '', mode = 'az', { dedupe = false, caseSensitive = false } = {}) {
  needText(text, 'your list, one item per line');
  let lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const originalCount = lines.length;
  if (dedupe) {
    const seen = new Set();
    lines = lines.filter((line) => {
      const key = caseSensitive ? line : line.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key); return true;
    });
  }
  const byText = (a, b) => a.localeCompare(b, undefined, {
    sensitivity: caseSensitive ? 'variant' : 'base', numeric: true,
  });
  const numberIn = (line) => {
    // Leading-dot decimals and exponent forms count at full value: ".5 kg"
    // is 0.5, not 5, "-.5" keeps its sign, and "1e3" is 1000, not 1.
    const match = line.replace(/,/g, '')
      .match(/-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?/);
    return match ? Number(match[0]) : null;
  };
  const dateIn = (line) => {
    const time = Date.parse(line);
    return Number.isNaN(time) ? null : time;
  };
  // Lines with no number/date go last in both directions. Comparing
  // Infinity with Infinity gives NaN, which corrupts the whole sort.
  const byValue = (valueOf, direction) => (a, b) => {
    const va = valueOf(a); const vb = valueOf(b);
    if (va === null && vb === null) return byText(a, b);
    if (va === null) return 1;
    if (vb === null) return -1;
    return direction * (va - vb) || byText(a, b);
  };
  switch (mode) {
    case 'az': lines.sort(byText); break;
    case 'za': lines.sort((a, b) => byText(b, a)); break;
    case 'length-asc': lines.sort((a, b) => a.length - b.length || byText(a, b)); break;
    case 'length-desc': lines.sort((a, b) => b.length - a.length || byText(a, b)); break;
    case 'numeric': lines.sort(byValue(numberIn, 1)); break;
    case 'numeric-desc': lines.sort(byValue(numberIn, -1)); break;
    case 'date-asc': lines.sort(byValue(dateIn, 1)); break;
    case 'date-desc': lines.sort(byValue(dateIn, -1)); break;
    case 'last-word': lines.sort((a, b) => byText(a.split(/\s+/).at(-1), b.split(/\s+/).at(-1)) || byText(a, b)); break;
    case 'reverse': lines.reverse(); break;
    case 'shuffle':
      for (let i = lines.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [lines[i], lines[j]] = [lines[j], lines[i]];
      }
      break;
    default: fail('Choose a sorting style from the list.');
  }
  return { text: lines.join('\n'), count: lines.length, originalCount, duplicatesRemoved: originalCount - lines.length };
}

export function cleanSpaces(text = '', { blankLines = true } = {}) {
  needText(text);
  let out = text.replace(/\t/g, ' ').replace(/[ ]{2,}/g, ' ').replace(/[ ]+\n/g, '\n').replace(/\n[ ]+/g, '\n');
  if (blankLines) out = out.replace(/\n{3,}/g, '\n\n');
  out = out.trim();
  return { text: out, removed: text.length - out.length };
}

export function findReplace(text = '', find = '', replace = '', {
  caseSensitive = false, regex = false, wholeWord = false, firstOnly = false,
} = {}) {
  needText(text);
  if (find === '') fail('Type what you want to find.');
  const flags = `${firstOnly ? '' : 'g'}${caseSensitive ? '' : 'i'}${regex ? 'm' : ''}`;
  let source = regex ? find : find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (wholeWord) source = `(?<![\\p{L}\\p{N}_])(?:${source})(?![\\p{L}\\p{N}_])`;
  let pattern;
  try { pattern = new RegExp(source, wholeWord ? `${flags}u` : flags); }
  catch (e) { fail(regex ? `That search pattern is not valid. ${e.message}` : 'That search text could not be used.'); }
  const all = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`);
  const totalMatches = (text.match(all) || []).length;
  const matches = firstOnly ? Math.min(1, totalMatches) : totalMatches;
  // Plain mode must insert the replacement literally ($100 stays $100);
  // regex mode keeps $1, $& and friends working.
  return { text: regex ? text.replace(pattern, replace) : text.replace(pattern, () => replace), matches, totalMatches };
}

export function extractContacts(text = '', { sort = false } = {}) {
  needText(text, 'text that contains emails or links');
  const unique = (list) => [...new Set(list)];
  const emails = unique((text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || []).map((e) => e.toLowerCase()));
  const urls = unique((text.match(/\b(?:https?:\/\/|www\.)[^\s<>"')\]]+/gi) || []).map((u) => u.replace(/[.,;!?]+$/, '')));
  // Phone-like runs: optional +, then 7 to 15 digits with spaces, dashes or brackets.
  const phones = unique((text.match(/\+?\d[\d\s()-]{5,}\d/g) || [])
    .map((p) => p.trim().replace(/\s+/g, ' '))
    .filter((p) => {
      const d = p.replace(/\D/g, '');
      // A date like 2027-01-02 is 8 digits with dashes, not a phone number.
      if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/.test(p) || /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}$/.test(p)) return false;
      return d.length >= 7 && d.length <= 15;
    }));
  const hashtags = unique((text.match(/#[\p{L}\p{N}_]+/gu) || []).map((h) => h.toLowerCase()));
  const mentions = unique((text.match(/(?<![\w.])@[\p{L}\p{N}_.]+/gu) || []).map((m) => m.replace(/\.+$/, '').toLowerCase()));
  const domains = unique([
    ...emails.map((e) => e.split('@')[1]),
    ...urls.map((u) => { try { return new URL(u.startsWith('www.') ? `https://${u}` : u).hostname; } catch { return ''; } }),
  ].filter(Boolean));
  if (!emails.length && !urls.length && !phones.length && !hashtags.length && !mentions.length) {
    fail('No email addresses or links found in that text.');
  }
  const result = { emails, urls, phones, hashtags, mentions, domains };
  if (sort) for (const key of Object.keys(result)) result[key] = [...result[key]].sort((a, b) => a.localeCompare(b));
  return result;
}

export function wordFrequency(text = '', limit = 30) {
  needText(text);
  const words = text.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'-]*/gu) || [];
  if (!words.length) fail('No words found in that text.');
  const counts = new Map();
  for (const w of words) counts.set(w, (counts.get(w) || 0) + 1);
  const top = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, Math.min(200, Math.max(1, Math.floor(num(limit, 'how many words')))))
    .map(([word, count]) => ({ word, count, percent: round((count / words.length) * 100, 2) }));
  return { total: words.length, unique: counts.size, top };
}

/** Line diff with an LCS table; capped so huge inputs cannot freeze the page. */
export function diffLines(a = '', b = '', { ignoreCase = false, ignoreWhitespace = false } = {}) {
  // An empty side is zero lines, not one empty line.
  const left = a === '' ? [] : a.split('\n');
  const right = b === '' ? [] : b.split('\n');
  if (left.length > 2000 || right.length > 2000) fail('Please compare at most 2,000 lines on each side.');
  const key = (line) => {
    let value = line;
    if (ignoreWhitespace) value = value.trim().replace(/\s+/g, ' ');
    if (ignoreCase) value = value.toLowerCase();
    return value;
  };
  const leftKeys = left.map(key); const rightKeys = right.map(key);
  const m = left.length; const n = right.length;
  const dp = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      dp[i][j] = leftKeys[i] === rightKeys[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const rows = []; let i = 0; let j = 0; let added = 0; let removed = 0; let same = 0;
  while (i < m && j < n) {
    if (leftKeys[i] === rightKeys[j]) { rows.push({ type: 'same', text: left[i] }); i += 1; j += 1; same += 1; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { rows.push({ type: 'removed', text: left[i] }); i += 1; removed += 1; }
    else { rows.push({ type: 'added', text: right[j] }); j += 1; added += 1; }
  }
  while (i < m) { rows.push({ type: 'removed', text: left[i] }); i += 1; removed += 1; }
  while (j < n) { rows.push({ type: 'added', text: right[j] }); j += 1; added += 1; }
  const total = Math.max(m, n);
  return {
    rows, added, removed, same,
    similarity: total === 0 ? 100 : round((same / total) * 100, 1),
    identical: added === 0 && removed === 0,
  };
}

export function romanNumeral(value, direction = 'to-roman') {
  if (direction === 'to-roman') {
    const n = num(value, 'the number');
    if (!Number.isInteger(n)) fail('Roman numerals need a whole number, with no decimal part.');
    if (n < 1 || n > 3999) fail('Roman numerals here cover 1 to 3,999.');
    const table = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
    let rest = n; let out = '';
    for (const [v, s] of table) { while (rest >= v) { out += s; rest -= v; } }
    return out;
  }
  const text = String(value || '').trim().toUpperCase();
  if (!/^[IVXLCDM]+$/.test(text)) fail('Type a Roman numeral using I, V, X, L, C, D and M.');
  const values = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  let total = 0;
  for (let i = 0; i < text.length; i += 1) {
    const cur = values[text[i]]; const next = values[text[i + 1]] || 0;
    total += cur < next ? -cur : cur;
  }
  if (total < 1 || total > 3999 || romanNumeral(total, 'to-roman') !== text) fail('That is not a standard Roman numeral. Check the order of the letters.');
  return String(total);
}

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
function underThousand(n) {
  const parts = [];
  if (n >= 100) { parts.push(`${ONES[Math.floor(n / 100)]} hundred`); n %= 100; }
  if (n >= 20) { parts.push(TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : '')); }
  else if (n > 0) parts.push(ONES[n]);
  return parts.join(' ');
}
export function numberToWords(value) {
  const n = num(value, 'the number');
  if (!Number.isInteger(n)) fail('Please enter a whole number.');
  if (Math.abs(n) > 999999999999) fail('This tool covers numbers up to 999,999,999,999.');
  if (n === 0) return 'zero';
  const scales = [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']];
  let rest = Math.abs(n); const parts = [];
  for (const [scale, label] of scales) {
    if (rest >= scale) { parts.push(`${underThousand(Math.floor(rest / scale))} ${label}`); rest %= scale; }
  }
  if (rest > 0) parts.push(underThousand(rest));
  return (n < 0 ? 'minus ' : '') + parts.join(' ');
}

/* ---------------- Developer ---------------- */

const CSV_DELIMITERS = { comma: ',', semicolon: ';', tab: '\t', pipe: '|' };
function csvDelimiter(text, choice = 'auto') {
  if (choice !== 'auto') {
    if (!(choice in CSV_DELIMITERS)) fail('Choose a separator from the list.');
    return CSV_DELIMITERS[choice];
  }
  const firstLine = text.split(/\r?\n/, 1)[0] || '';
  let best = ','; let bestCount = -1;
  for (const delimiter of Object.values(CSV_DELIMITERS)) {
    const count = firstLine.split(delimiter).length - 1;
    if (count > bestCount) { best = delimiter; bestCount = count; }
  }
  return best;
}
function parseCsvRows(text, delimiter = ',') {
  const rows = []; let row = []; let cell = ''; let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i += 1; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === delimiter) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i += 1;
      row.push(cell); cell = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else cell += c;
  }
  if (quoted) fail('A quoted CSV cell is never closed. Check the double quotes.');
  row.push(cell);
  if (row.length > 1 || row[0] !== '') rows.push(row);
  return rows;
}
function inferCsvValue(value, guard) {
  const trimmed = value.trim();
  if (trimmed === '') return null;
  if (/^(true|false)$/i.test(trimmed)) return trimmed.toLowerCase() === 'true';
  // Keep codes like 0300 and 1e5 as text; only plain decimals become numbers.
  // A long ID stays exact via the guard instead of rounding as a double.
  if (/^-?(0|[1-9]\d*)(\.\d+)?$/.test(trimmed)) {
    return needsExactNumberPreservation(trimmed) ? guard.sentinelFor(trimmed) : Number(trimmed);
  }
  return value;
}

export function csvToJson(text = '', { delimiter = 'auto', header = true, inferTypes = false, pretty = true } = {}) {
  needText(text, 'CSV data with a header row');
  const rows = parseCsvRows(text.trim(), csvDelimiter(text.trim(), delimiter));
  const guard = createExactNumberGuard(text);
  const convert = (value) => (inferTypes ? inferCsvValue(value, guard) : value);
  const stringify = (value) => guard.restore(JSON.stringify(value, null, pretty ? 2 : 0));
  if (!header) {
    if (!rows.length) fail('Add at least one row of data.');
    const width = rows[0].length;
    rows.forEach((row, index) => {
      if (row.length !== width) fail(`Row ${index + 1} has ${row.length} cells but the first row has ${width}.`);
    });
    return stringify(rows.map((row) => row.map(convert)));
  }
  if (rows.length < 2) fail('Add a header row and at least one data row.');
  const headers = rows[0].map((h) => h.trim());
  if (headers.some((h) => h === '')) fail('Every column needs a header name in the first row.');
  if (new Set(headers).size !== headers.length) fail('Header names must be different, or later columns overwrite earlier ones.');
  const objects = rows.slice(1).map((row, index) => {
    if (row.length !== headers.length) fail(`Row ${index + 2} has ${row.length} cells but the header has ${headers.length}.`);
    return Object.fromEntries(headers.map((h, i) => [h, convert(row[i])]));
  });
  return stringify(objects);
}

export function jsonToCsv(text = '', { delimiter = 'comma', flatten = false } = {}) {
  needText(text, 'a JSON array of objects');
  const guard = createExactNumberGuard(text);
  let parsed;
  try { parsed = JSON.parse(guard.protectJsonText(text)); } catch (e) { fail(`That is not valid JSON. ${e.message}`); }
  if (!Array.isArray(parsed) || !parsed.length || parsed.some((x) => typeof x !== 'object' || x === null || Array.isArray(x))) {
    fail('Paste a JSON array of objects, like [{"name":"Ali","marks":90}].');
  }
  const sep = csvDelimiter('', delimiter === 'auto' ? 'comma' : delimiter);
  // Records have no prototype: a column named "toString" or "constructor"
  // that is missing from a row must read as an empty cell, not inherit
  // Object.prototype's function into the CSV, and a "__proto__" column
  // must stay a real column instead of setting the record's prototype
  // and vanishing from the headers.
  const flattenObject = (obj, prefix = '', out = Object.create(null)) => {
    for (const [key, value] of Object.entries(obj)) {
      const path = prefix ? `${prefix}.${key}` : key;
      if (flatten && value !== null && typeof value === 'object' && !Array.isArray(value)
        && Object.keys(value).length) {
        flattenObject(value, path, out);
      } else {
        // Flattening can make two fields land on one column, for example
        // {"a":{"b":1},"a.b":2}. Refuse rather than silently overwrite
        // one value with the other, same as duplicate CSV headers above.
        // An empty nested object keeps its column as {} instead of
        // disappearing when flattening finds no fields inside it.
        if (Object.hasOwn(out, path)) {
          fail(`Flattening makes two fields share the "${path}" column, so one value would overwrite the other. Rename one field, or turn flatten off.`);
        }
        out[path] = Array.isArray(value) ? value.map((v) => (typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v ?? ''))).join('; ') : value;
      }
    }
    return out;
  };
  const records = parsed.map((obj) => flattenObject(obj));
  const headers = [...new Set(records.flatMap((obj) => Object.keys(obj)))];
  if (!headers.length) fail('Those objects are empty, so there are no columns to write. Add fields like {"name":"Ali"}.');
  const needsQuote = new RegExp(`["\\n\\r${sep === '\t' ? '\\t' : sep.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}]`);
  const cell = (v) => {
    let s = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
    // Spreadsheet formula injection: this CSV is made for Excel and Google
    // Sheets, which run a text cell starting (after spaces or tabs) with
    // =, +, - or @ as a formula, so untrusted JSON could execute in the
    // sheet of whoever opens or pastes the file. A leading apostrophe is
    // the spreadsheet text marker and keeps the value visible as text.
    // JSON numbers stay numeric, and a plain numeric string like "-5"
    // reads as that number rather than a formula, so both are left alone.
    if (typeof v === 'string' && /^[ \t\r]*[=+\-@]/.test(s) && !/^[ \t\r]*[+-]?(?:\d+(?:\.\d+)?|\.\d+)[ \t\r]*$/.test(s)) {
      s = `'${s}`;
    }
    return needsQuote.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return guard.restore([headers.map(cell).join(sep), ...records.map((obj) => headers.map((h) => cell(obj[h])).join(sep))].join('\n'));
}

export function decodeJwt(token = '') {
  const parts = String(token).trim().split('.');
  if (parts.length !== 3) fail('A JWT has three parts separated by dots. Paste the whole token.');
  const decode = (part, label) => {
    try {
      const base64 = part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '=');
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      return JSON.parse(new TextDecoder().decode(bytes));
    } catch { return fail(`The ${label} part of that token cannot be decoded.`); }
  };
  const header = decode(parts[0], 'header');
  const payload = decode(parts[1], 'payload');
  const notes = [];
  const now = Math.floor(Date.now() / 1000);
  if (payload.exp) notes.push(payload.exp < now ? `Expired on ${new Date(payload.exp * 1000).toISOString()}.` : `Expires on ${new Date(payload.exp * 1000).toISOString()}.`);
  if (payload.iat) notes.push(`Issued on ${new Date(payload.iat * 1000).toISOString()}.`);
  if (header.alg) notes.push(`Signing algorithm: ${header.alg}. This tool decodes only; it does not verify the signature.`);
  return { header, payload, notes };
}

export function testRegex(pattern = '', flags = 'g', text = '', { replaceWith = null } = {}) {
  if (!pattern) fail('Type a regular expression pattern first.');
  needText(text, 'text to test against');
  const cleanFlags = [...new Set(String(flags).replace(/[^gimsuydv]/g, ''))].join('');
  let re;
  try { re = new RegExp(pattern, cleanFlags.includes('g') ? cleanFlags : `${cleanFlags}g`); }
  catch (e) { fail(`That pattern is not valid. ${e.message}`); }
  const matches = [];
  let match;
  while ((match = re.exec(text)) !== null && matches.length < 500) {
    matches.push({
      match: match[0], index: match.index, end: match.index + match[0].length,
      groups: match.slice(1), namedGroups: match.groups ? { ...match.groups } : {},
    });
    if (match[0] === '') re.lastIndex += 1;
  }
  const truncated = matches.length >= 500 && re.exec(text) !== null;
  const result = { count: matches.length, matches, truncated, flags: re.flags };
  if (replaceWith !== null && replaceWith !== undefined) {
    re.lastIndex = 0;
    result.replaced = text.replace(re, String(replaceWith));
  }
  return result;
}

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export function htmlEntities(text = '', direction = 'encode') {
  needText(text);
  if (direction === 'encode') return text.replace(/[&<>"']/g, (c) => ENTITIES[c]);
  // Named references are case-sensitive: &Eacute; is É, not é, and a
  // made-up casing like &EACUTE; is not an entity at all, so the lookup
  // must not lowercase the name. The capitalised accented letters and
  // the uppercase AMP/LT/GT/QUOT/COPY/REG forms are real entities.
  const named = { amp: '&', AMP: '&', lt: '<', LT: '<', gt: '>', GT: '>', quot: '"', QUOT: '"', apos: "'", nbsp: '\u00a0', copy: '©', COPY: '©', reg: '®', REG: '®', trade: '™', hellip: '…', mdash: '—', ndash: '–', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', laquo: '«', raquo: '»', deg: '°', plusmn: '±', times: '×', divide: '÷', frac12: '½', sup2: '²', sup3: '³', micro: 'µ', para: '¶', sect: '§', middot: '·', bull: '•', dagger: '†', permil: '‰', euro: '€', pound: '£', yen: '¥', cent: '¢', curren: '¤', agrave: 'à', Agrave: 'À', aacute: 'á', Aacute: 'Á', acirc: 'â', Acirc: 'Â', atilde: 'ã', Atilde: 'Ã', auml: 'ä', Auml: 'Ä', aring: 'å', Aring: 'Å', aelig: 'æ', AElig: 'Æ', ccedil: 'ç', Ccedil: 'Ç', egrave: 'è', Egrave: 'È', eacute: 'é', Eacute: 'É', ecirc: 'ê', Ecirc: 'Ê', euml: 'ë', Euml: 'Ë', igrave: 'ì', Igrave: 'Ì', iacute: 'í', Iacute: 'Í', icirc: 'î', Icirc: 'Î', iuml: 'ï', Iuml: 'Ï', ntilde: 'ñ', Ntilde: 'Ñ', ograve: 'ò', Ograve: 'Ò', oacute: 'ó', Oacute: 'Ó', ocirc: 'ô', Ocirc: 'Ô', otilde: 'õ', Otilde: 'Õ', ouml: 'ö', Ouml: 'Ö', oslash: 'ø', Oslash: 'Ø', ugrave: 'ù', Ugrave: 'Ù', uacute: 'ú', Uacute: 'Ú', ucirc: 'û', Ucirc: 'Û', uuml: 'ü', Uuml: 'Ü', yacute: 'ý', Yacute: 'Ý', yuml: 'ÿ', Yuml: 'Ÿ', szlig: 'ß' };
  return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (whole, body) => {
    if (body[0] === '#') {
      const code = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    }
    return named[body] ?? whole;
  });
}

const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => ENTITIES[c]);
/** Small, safe Markdown subset. Input is escaped first, so no raw HTML can run. */
export function markdownToHtml(md = '', { headingIds = false, blockRemoteImages = false } = {}) {
  needText(md, 'Markdown text');
  const inline = (s) => {
    // Park code spans first so ** inside `code` stays literal.
    const codeSpans = [];
    const parked = escapeHtml(s).replace(/`([^`]+)`/g, (whole, code) => {
      codeSpans.push(code);
      return `\u0000${codeSpans.length - 1}\u0000`;
    });
    return parked
      .replace(/!\[([^\]]*)\]\(((?:https?:|\/|\.\/|\.\.\/|#)[^)\s]*)\)/g, (whole, alt, src) => (
        // Preview only: never fetch a remote image the user pasted, so the
        // preview makes no third-party request. HTML output is unchanged.
        blockRemoteImages && /^https?:/i.test(src)
          ? `<span>[Image not loaded in preview${alt ? `: ${alt}` : ''}]</span>`
          : `<img src="${src}" alt="${alt}" loading="lazy" referrerpolicy="no-referrer">`
      ))
      .replace(/\[([^\]]+)\]\(((?:https?:|mailto:|\/|\.\/|\.\.\/|#)[^)\s]*)\)/g, '<a href="$2" rel="noopener noreferrer">$1</a>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/~~([^~]+)~~/g, '<del>$1</del>')
      .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
      // Underscore emphasis needs word boundaries, so snake_case_name stays literal.
      .replace(/(^|[^\p{L}\p{N}_])_([^_\n]+)_(?![\p{L}\p{N}_])/gu, '$1<em>$2</em>')
      .replace(/\u0000(\d+)\u0000/g, (whole, i) => `<code>${codeSpans[Number(i)]}</code>`);
  };
  const slug = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');
  const tableCells = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  const isTableDivider = (line) => /^\|?[\s:|-]+\|?$/.test(line.trim()) && line.includes('-');
  const lines = md.split('\n');
  const out = []; let list = null; let code = null;
  const closeList = () => { if (list) { out.push(`</${list}>`); list = null; } };
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (line.trim().startsWith('```')) {
      if (code === null) { closeList(); code = []; }
      else { out.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`); code = null; }
      continue;
    }
    if (code !== null) { code.push(line); continue; }
    // Pipe table: header row, divider row, then body rows.
    if (line.includes('|') && index + 1 < lines.length && isTableDivider(lines[index + 1])) {
      closeList();
      const headers = tableCells(line);
      const aligns = tableCells(lines[index + 1]).map((cell) => (
        cell.startsWith(':') && cell.endsWith(':') ? 'center' : cell.endsWith(':') ? 'right' : 'left'
      ));
      const align = (i) => (aligns[i] && aligns[i] !== 'left' ? ` style="text-align:${aligns[i]}"` : '');
      out.push('<table><thead><tr>', ...headers.map((h, i) => `<th${align(i)}>${inline(h)}</th>`), '</tr></thead><tbody>');
      index += 2;
      while (index < lines.length && lines[index].includes('|') && lines[index].trim() !== '') {
        const cells = tableCells(lines[index]);
        out.push('<tr>', ...headers.map((_, i) => `<td${align(i)}>${inline(cells[i] || '')}</td>`), '</tr>');
        index += 1;
      }
      index -= 1;
      out.push('</tbody></table>');
      continue;
    }
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    const task = line.match(/^\s*[-*]\s+\[([ xX])\]\s+(.*)$/);
    const bullet = line.match(/^\s*[-*]\s+(.*)$/);
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (heading) {
      closeList();
      // Headings are demoted one level so the preview sits under the page title.
      const level = Math.min(6, heading[1].length + 1);
      const id = headingIds && slug(heading[2]) ? ` id="${slug(heading[2])}"` : '';
      out.push(`<h${level}${id}>${inline(heading[2])}</h${level}>`);
    } else if (task || bullet || numbered) {
      const kind = numbered && !task ? 'ol' : 'ul';
      if (list !== kind) { closeList(); out.push(`<${kind}>`); list = kind; }
      if (task) {
        const checked = task[1].toLowerCase() === 'x';
        out.push(`<li><input type="checkbox" disabled${checked ? ' checked' : ''}> ${inline(task[2])}</li>`);
      } else out.push(`<li>${inline((bullet || numbered)[1])}</li>`);
    } else if (line.trim() === '') closeList();
    else if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { closeList(); out.push('<hr>'); }
    else if (line.startsWith('> ')) { closeList(); out.push(`<blockquote>${inline(line.slice(2))}</blockquote>`); }
    else { closeList(); out.push(`<p>${inline(line)}</p>`); }
  }
  if (code !== null) out.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`);
  closeList();
  return out.join('\n');
}

const CRON_RANGES = [[0, 59, 'minute'], [0, 23, 'hour'], [1, 31, 'day of month'], [1, 12, 'month'], [0, 7, 'day of week']];
function cronField(field, [min, max, label]) {
  const values = new Set();
  for (const part of field.split(',')) {
    const [range, stepText] = part.split('/');
    const step = stepText === undefined ? 1 : Number(stepText);
    if (!Number.isInteger(step) || step < 1) fail(`The ${label} field has an invalid step.`);
    let lo; let hi;
    if (range === '*') { lo = min; hi = max; }
    else if (range.includes('-')) { [lo, hi] = range.split('-').map(Number); }
    else { lo = Number(range); hi = stepText === undefined ? lo : max; }
    if (!Number.isInteger(lo) || !Number.isInteger(hi) || lo < min || hi > max || lo > hi) {
      fail(`The ${label} field must be between ${min} and ${max}.`);
    }
    for (let v = lo; v <= hi; v += step) values.add(label === 'day of week' && v === 7 ? 0 : v);
  }
  return values;
}
export function explainCron(expression = '', from = new Date()) {
  const fields = String(expression).trim().split(/\s+/);
  if (fields.length !== 5) fail('A cron expression has five fields: minute hour day month weekday. For example 30 9 * * 1-5.');
  const sets = fields.map((f, i) => cronField(f, CRON_RANGES[i]));
  const [minutes, hours, dom, months, dow] = sets;
  const domRestricted = fields[2] !== '*'; const dowRestricted = fields[4] !== '*';
  const next = [];
  const cursor = new Date(from); cursor.setSeconds(0, 0); cursor.setMinutes(cursor.getMinutes() + 1);
  for (let guard = 0; guard < 600000 && next.length < 5; guard += 1) {
    const dayMatch = domRestricted && dowRestricted
      ? dom.has(cursor.getDate()) || dow.has(cursor.getDay())
      : dom.has(cursor.getDate()) && dow.has(cursor.getDay());
    if (minutes.has(cursor.getMinutes()) && hours.has(cursor.getHours()) && months.has(cursor.getMonth() + 1) && dayMatch) {
      next.push(new Date(cursor));
    }
    cursor.setMinutes(cursor.getMinutes() + 1);
  }
  if (!next.length) fail('No run time found in the next year. Check the day and month fields.');
  const list = (set, all) => (set.size >= all ? 'every' : [...set].sort((a, b) => a - b).join(', '));
  const summary = `Runs at minute ${list(minutes, 60)} of hour ${list(hours, 24)}, on day of month ${list(dom, 31)}, in month ${list(months, 12)}, on weekday ${list(dow, 7)} (0 is Sunday). Times below use your device time zone.`;
  return { summary, next: next.map((d) => d.toISOString()) };
}

export function metaTags({ title = '', description = '', url = '', image = '', type = 'website' } = {}) {
  if (!title.trim()) fail('Enter the page title.');
  if (!description.trim()) fail('Enter the page description.');
  const lines = [
    `<title>${escapeHtml(title.trim())}</title>`,
    `<meta name="description" content="${escapeHtml(description.trim())}">`,
    '<meta name="robots" content="index, follow">',
  ];
  if (url.trim()) lines.push(`<link rel="canonical" href="${escapeHtml(url.trim())}">`);
  lines.push(
    `<meta property="og:title" content="${escapeHtml(title.trim())}">`,
    `<meta property="og:description" content="${escapeHtml(description.trim())}">`,
    `<meta property="og:type" content="${escapeHtml(type)}">`,
  );
  if (url.trim()) lines.push(`<meta property="og:url" content="${escapeHtml(url.trim())}">`);
  if (image.trim()) lines.push(`<meta property="og:image" content="${escapeHtml(image.trim())}">`);
  lines.push(
    `<meta name="twitter:card" content="${image.trim() ? 'summary_large_image' : 'summary'}">`,
    `<meta name="twitter:title" content="${escapeHtml(title.trim())}">`,
    `<meta name="twitter:description" content="${escapeHtml(description.trim())}">`,
  );
  return lines.join('\n');
}

export function robotsTxt({
  sitemap = '', disallow = '', allow = '', allowAll = true,
  userAgent = '*', crawlDelay = '', blockAll = false,
} = {}) {
  const agent = String(userAgent).trim() || '*';
  if (/[\r\n]/.test(agent)) fail('The user-agent must be one line, like * or Googlebot.');
  const lines = [`User-agent: ${agent}`];
  const pathLine = (directive, path) => `${directive}: ${path.startsWith('/') ? path : `/${path}`}`;
  if (blockAll) {
    lines.push('Disallow: /');
  } else {
    if (allowAll) lines.push('Allow: /');
    for (const path of String(allow).split('\n').map((p) => p.trim()).filter(Boolean)) lines.push(pathLine('Allow', path));
    for (const path of String(disallow).split('\n').map((p) => p.trim()).filter(Boolean)) lines.push(pathLine('Disallow', path));
  }
  if (String(crawlDelay).trim() !== '') {
    const delay = num(crawlDelay, 'the crawl delay');
    if (delay < 0 || delay > 86400) fail('Crawl delay is in seconds, between 0 and 86400.');
    lines.push(`Crawl-delay: ${delay}`);
  }
  const maps = String(sitemap).split('\n').map((s) => s.trim()).filter(Boolean);
  for (const map of maps) {
    if (!/^https?:\/\/\S+$/.test(map)) fail('Each sitemap must be a full URL, like https://example.com/sitemap.xml.');
  }
  if (maps.length) lines.push('', ...maps.map((map) => `Sitemap: ${map}`));
  return lines.join('\n');
}

/* ---------------- Calculators and student ---------------- */

export function discount(price, percent) {
  const p = num(price, 'the original price'); const d = num(percent, 'the discount percent');
  if (p < 0) fail('The price cannot be negative.');
  if (d < 0 || d > 100) fail('The discount must be between 0 and 100 percent.');
  const saving = (p * d) / 100;
  return { saving: round(saving), final: round(p - saving) };
}

export function compoundInterest(principal, annualRate, years, compoundsPerYear = 12, monthlyDeposit = 0) {
  const p = num(principal, 'the starting amount');
  const r = num(annualRate, 'the yearly interest rate') / 100;
  const t = num(years, 'the number of years');
  const n = Math.max(1, Math.floor(num(compoundsPerYear, 'compounds per year')));
  const deposit = num(monthlyDeposit || 0, 'the monthly deposit');
  if (p < 0 || t <= 0 || t > 100 || deposit < 0) fail('Check the amounts: years must be above zero and amounts cannot be negative.');
  let balance = p;
  const months = Math.round(t * 12);
  for (let month = 1; month <= months; month += 1) {
    balance += deposit;
    if (month % Math.max(1, Math.round(12 / n)) === 0 || n >= 12) balance *= 1 + r / n;
  }
  const contributed = p + deposit * months;
  return { final: round(balance), contributed: round(contributed), interest: round(balance - contributed) };
}

const gradeBand = (percent) => (percent >= 90 ? 'A+' : percent >= 80 ? 'A' : percent >= 70 ? 'B' : percent >= 60 ? 'C' : percent >= 50 ? 'D' : percent >= 40 ? 'E' : 'F');

export function marksPercentage(obtained, total) {
  const o = num(obtained, 'marks obtained'); const t = num(total, 'total marks');
  if (t <= 0) fail('Total marks must be above zero.');
  if (o < 0 || o > t) fail('Marks obtained cannot be below zero or above the total.');
  const percent = (o / t) * 100;
  return { percent: round(percent), grade: gradeBand(percent), lost: round(t - o), obtained: o, total: t };
}

/** One subject per line: "Math 80/100", "English, 72, 100" or just "80/100". */
export function marksSubjects(text = '') {
  needText(text, 'your subjects, one per line, like Math 80/100');
  const subjects = [];
  for (const [index, raw] of text.split('\n').entries()) {
    const line = raw.trim();
    if (!line) continue;
    if (/-\s*\d+(?:\.\d+)?\s*(\/|,)/.test(line)) {
      fail(`Line ${index + 1}: marks cannot be negative. Write it like Math 80/100.`);
    }
    const slash = line.match(/^(.*?)[\s:,-]*((?:\d+(?:\.\d+)?)|(?:\.\d+))\s*\/\s*((?:\d+(?:\.\d+)?)|(?:\.\d+))$/);
    const comma = line.match(/^(.*?)[,:]\s*((?:\d+(?:\.\d+)?)|(?:\.\d+))\s*,\s*((?:\d+(?:\.\d+)?)|(?:\.\d+))$/);
    const match = slash || comma;
    if (!match) fail(`Line ${index + 1} is not clear. Write it like Math 80/100.`);
    const obtained = Number(match[2]); const total = Number(match[3]);
    if (total <= 0 || obtained < 0 || obtained > total) fail(`Line ${index + 1}: marks obtained cannot be below zero or above the total.`);
    subjects.push({
      name: match[1].trim() || `Subject ${subjects.length + 1}`,
      obtained, total, percent: round((obtained / total) * 100), grade: gradeBand((obtained / total) * 100),
    });
  }
  if (!subjects.length) fail('Add at least one subject, like Math 80/100.');
  const obtained = subjects.reduce((sum, s) => sum + s.obtained, 0);
  const total = subjects.reduce((sum, s) => sum + s.total, 0);
  const percent = (obtained / total) * 100;
  const best = subjects.reduce((a, b) => (b.percent > a.percent ? b : a));
  const weakest = subjects.reduce((a, b) => (b.percent < a.percent ? b : a));
  return { subjects, obtained, total, percent: round(percent), grade: gradeBand(percent), best, weakest };
}

/** Marks still needed, overall or in the remaining paper, to reach a target percent. */
export function marksNeeded({ total, targetPercent, obtainedSoFar = 0, remainingTotal = '' } = {}) {
  const t = num(total, 'total marks');
  const target = num(targetPercent, 'the target percentage');
  const soFar = num(obtainedSoFar || 0, 'marks obtained so far');
  if (t <= 0) fail('Total marks must be above zero.');
  if (target < 0 || target > 100) fail('The target must be between 0 and 100 percent.');
  if (soFar < 0 || soFar > t) fail('Marks obtained so far cannot be below zero or above the total.');
  const neededTotal = Math.ceil(((target / 100) * t) * 100) / 100;
  const stillNeeded = Math.max(0, round(neededTotal - soFar));
  const result = { neededTotal: round(neededTotal), stillNeeded, alreadyMet: stillNeeded === 0, targetPercent: target, total: t };
  if (String(remainingTotal).trim() !== '') {
    const remaining = num(remainingTotal, 'marks in the remaining paper');
    if (remaining <= 0) fail('Remaining marks must be above zero.');
    if (remaining > t) fail('Marks in the remaining paper cannot be more than the total marks.');
    result.remainingTotal = remaining;
    result.possible = stillNeeded <= remaining;
    result.percentOfRemaining = round((stillNeeded / remaining) * 100);
  }
  return result;
}

export function cgpa(semesters) {
  const rows = (semesters || [])
    .map((row, index) => ({ row: row || {}, index }))
    .filter(({ row }) => String(row.gpa ?? '').trim() !== '' || String(row.credits ?? '').trim() !== '');
  if (!rows.length) fail('Add at least one semester with its GPA and credit hours.');
  let points = 0; let credits = 0;
  for (const { row, index: i } of rows) {
    const g = num(row.gpa, `semester ${i + 1} GPA`); const c = num(row.credits, `semester ${i + 1} credit hours`);
    if (g < 0 || g > 4) fail(`Semester ${i + 1} GPA must be between 0 and 4.`);
    if (c <= 0) fail(`Semester ${i + 1} credit hours must be above zero.`);
    points += g * c; credits += c;
  }
  const value = points / credits;
  return {
    cgpa: round(value), totalCredits: credits, semesters: rows.length,
    percentage: round((value / 4) * 100), grade: gradeBand((value / 4) * 100),
  };
}

export const GRADE_POINTS = { 'A+': 4, A: 4, 'A-': 3.7, 'B+': 3.3, B: 3, 'B-': 2.7, 'C+': 2.3, C: 2, 'C-': 1.7, 'D+': 1.3, D: 1, 'D-': 0.7, F: 0 };
/** Course mode: rows of { grade: 'A' | '3.7', credits } for one term or a whole degree. */
export function cgpaFromCourses(courses) {
  const rows = (courses || [])
    .map((row, index) => ({ row: row || {}, index }))
    .filter(({ row }) => String(row.grade ?? '').trim() !== '' || String(row.credits ?? '').trim() !== '');
  if (!rows.length) fail('Add at least one course with its grade and credit hours.');
  let points = 0; let credits = 0;
  for (const { row, index } of rows) {
    const gradeText = String(row.grade ?? '').trim().toUpperCase();
    const point = gradeText in GRADE_POINTS ? GRADE_POINTS[gradeText] : num(gradeText, `course ${index + 1} grade`);
    if (point < 0 || point > 4) fail(`Course ${index + 1}: use a letter grade like A or B+, or grade points between 0 and 4.`);
    const c = num(row.credits, `course ${index + 1} credit hours`);
    if (c <= 0) fail(`Course ${index + 1} credit hours must be above zero.`);
    points += point * c; credits += c;
  }
  const value = points / credits;
  return {
    cgpa: round(value), totalCredits: credits, courses: rows.length,
    percentage: round((value / 4) * 100), grade: gradeBand((value / 4) * 100),
  };
}

/** What GPA is needed over the remaining credits to finish at a target CGPA. */
export function cgpaTarget({ currentCgpa, completedCredits, remainingCredits, targetCgpa } = {}) {
  const current = num(currentCgpa, 'your current CGPA');
  const done = num(completedCredits, 'completed credit hours');
  const remaining = num(remainingCredits, 'remaining credit hours');
  const target = num(targetCgpa, 'the target CGPA');
  if (current < 0 || current > 4 || target < 0 || target > 4) fail('CGPA values must be between 0 and 4.');
  if (done < 0 || remaining <= 0) fail('Remaining credit hours must be above zero.');
  const required = (target * (done + remaining) - current * done) / remaining;
  return {
    requiredGpa: round(required), possible: required <= 4, alreadySecured: required <= 0,
    bestPossible: round((current * done + 4 * remaining) / (done + remaining)),
    targetCgpa: target, totalCredits: done + remaining,
  };
}

export function dateDifference(fromValue, toValue) {
  const from = new Date(`${fromValue}T00:00:00Z`); const to = new Date(`${toValue}T00:00:00Z`);
  if (!fromValue || Number.isNaN(from.getTime())) fail('Choose the first date.');
  if (!toValue || Number.isNaN(to.getTime())) fail('Choose the second date.');
  const days = Math.round(Math.abs(to - from) / 86400000);
  const [start, end] = to >= from ? [from, to] : [to, from];
  let monthsTotal = (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + (end.getUTCMonth() - start.getUTCMonth());
  // Anchor date: start + monthsTotal months, clamping day to month length.
  const anchor = (m) => {
    const y = start.getUTCFullYear() + Math.floor((start.getUTCMonth() + m) / 12);
    const mo = (start.getUTCMonth() + m) % 12;
    const lastDay = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
    return Date.UTC(y, mo, Math.min(start.getUTCDate(), lastDay));
  };
  if (anchor(monthsTotal) > end.getTime()) monthsTotal -= 1;
  const years = Math.floor(monthsTotal / 12);
  const months = monthsTotal % 12;
  return { days, weeks: Math.floor(days / 7), extraDays: days % 7, years, months, direction: to >= from ? 'later' : 'earlier' };
}

const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));
const COMMON_RATIOS = [[1, 1], [4, 3], [3, 2], [16, 9], [16, 10], [21, 9], [3, 4], [2, 3], [9, 16], [4, 5], [5, 4], [2, 1], [1, 2]];
export function aspectRatio(width, height, newWidth = '', newHeight = '') {
  const w = num(width, 'the width'); const h = num(height, 'the height');
  if (w <= 0 || h <= 0) fail('Width and height must be above zero.');
  const divisor = Number.isInteger(w) && Number.isInteger(h) ? gcd(w, h) : 1;
  const decimal = w / h;
  const nearest = COMMON_RATIOS.reduce((best, [rw, rh]) => (
    Math.abs(Math.log(decimal / (rw / rh))) < Math.abs(Math.log(decimal / (best[0] / best[1]))) ? [rw, rh] : best
  ));
  const result = {
    ratio: `${round(w / divisor, 2)}:${round(h / divisor, 2)}`, decimal: round(decimal, 4),
    orientation: w > h ? 'landscape' : w < h ? 'portrait' : 'square',
    nearestCommon: `${nearest[0]}:${nearest[1]}`,
    megapixels: round((w * h) / 1e6, 2),
  };
  if (String(newWidth).trim() !== '') {
    const nw = num(newWidth, 'the new width');
    if (nw <= 0) fail('The new width must be above zero.');
    result.newHeight = round((nw * h) / w, 2);
    result.scalePercent = round((nw / w) * 100, 1);
  }
  if (String(newHeight).trim() !== '') {
    const nh = num(newHeight, 'the new height');
    if (nh <= 0) fail('The new height must be above zero.');
    result.newWidth = round((nh * w) / h, 2);
    result.scalePercent = round((nh / h) * 100, 1);
  }
  return result;
}

/** Largest size with the same ratio that fits inside a box (for thumbnails, uploads). */
export function aspectFit(width, height, maxWidth, maxHeight, { allowUpscale = false } = {}) {
  const w = num(width, 'the width'); const h = num(height, 'the height');
  const maxW = num(maxWidth, 'the maximum width'); const maxH = num(maxHeight, 'the maximum height');
  if (w <= 0 || h <= 0 || maxW <= 0 || maxH <= 0) fail('All sizes must be above zero.');
  let scale = Math.min(maxW / w, maxH / h);
  if (!allowUpscale) scale = Math.min(1, scale);
  return {
    width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)),
    scalePercent: round(scale * 100, 1), ratio: aspectRatio(w, h).ratio,
  };
}

export const FILE_SIZE_UNITS = {
  B: 1, KB: 1000, MB: 1000 ** 2, GB: 1000 ** 3, TB: 1000 ** 4, PB: 1000 ** 5,
  KiB: 1024, MiB: 1024 ** 2, GiB: 1024 ** 3, TiB: 1024 ** 4,
};
export function humanFileSize(bytes) {
  const b = num(bytes, 'the size in bytes');
  if (b < 0) fail('File size cannot be negative.');
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  let value = b; let unit = 0;
  while (value >= 1000 && unit < units.length - 1) { value /= 1000; unit += 1; }
  let shown = round(value, value >= 100 || unit === 0 ? 0 : 2);
  if (shown >= 1000 && unit < units.length - 1) { shown = round(shown / 1000, 2); unit += 1; }
  return `${shown} ${units[unit]}`;
}
export function convertFileSize(value, from, to) {
  const v = num(value, 'the file size');
  if (v < 0) fail('File size cannot be negative.');
  if (!(from in FILE_SIZE_UNITS) || !(to in FILE_SIZE_UNITS)) fail('Choose both units from the lists.');
  const bytes = v * FILE_SIZE_UNITS[from];
  const all = Object.fromEntries(Object.entries(FILE_SIZE_UNITS).map(([unit, size]) => [unit, bytes / size]));
  return { result: bytes / FILE_SIZE_UNITS[to], bytes, bits: bytes * 8, all, human: humanFileSize(bytes) };
}

/** Transfer time for a file at a connection speed in megabits per second. */
export function downloadTime(value, unit, megabitsPerSecond) {
  const { bytes, human } = convertFileSize(value, unit, 'B');
  const mbps = num(megabitsPerSecond, 'the speed in Mbps');
  if (mbps <= 0) fail('Speed must be above zero Mbps.');
  const seconds = (bytes * 8) / (mbps * 1e6);
  const whole = Math.round(seconds);
  const label = whole < 60 ? `${whole} sec`
    : whole < 3600 ? `${Math.floor(whole / 60)} min ${whole % 60} sec`
      : `${Math.floor(whole / 3600)} hr ${Math.floor((whole % 3600) / 60)} min`;
  return { seconds: round(seconds, 1), label, human, megabits: round((bytes * 8) / 1e6, 2) };
}

/* ---------------- Creator ---------------- */

export function whatsappLink(phone = '', message = '') {
  if (/[a-zA-Z]/.test(String(phone))) fail('Phone numbers cannot contain letters or extensions. Enter the full number with country code, for example +92 300 1234567.');
  let digits = String(phone).replace(/[^\d]/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0') || digits.length < 10 || digits.length > 15) fail('Enter the full number with country code, for example +92 300 1234567. Local numbers starting with 0 will not work.');
  return `https://wa.me/${digits}${message.trim() ? `?text=${encodeURIComponent(message.trim())}` : ''}`;
}

export function usernames(name = '', count = 12) {
  const base = String(name).toLowerCase().replace(/[^a-z0-9 ]/g, '').trim().split(/\s+/).filter(Boolean);
  if (!base.length) fail('Type your name or a keyword first.');
  const joined = base.join(''); const dotted = base.join('.'); const underscored = base.join('_');
  const suffixes = ['', 'official', 'hq', 'hub', 'studio', 'daily', 'creates', 'works', 'pk', 'x', '01', '07', '99'];
  const ideas = new Set();
  for (const core of [joined, dotted, underscored]) for (const suffix of suffixes) ideas.add(suffix ? `${core}${core.includes('.') || core.includes('_') ? '' : ''}${suffix}` : core);
  for (const prefix of ['the', 'its', 'hey', 'iam']) ideas.add(`${prefix}${joined}`);
  return [...ideas].slice(0, Math.min(40, Math.max(1, Math.floor(num(count, 'how many ideas')))));
}

/** One number per line; bad lines are reported, good ones still produce links. */
export function whatsappLinks(text = '', message = '') {
  needText(text, 'WhatsApp numbers, one per line, with country code');
  const links = []; const errors = [];
  for (const [index, raw] of text.split('\n').entries()) {
    const phone = raw.trim();
    if (!phone) continue;
    try { links.push({ phone, link: whatsappLink(phone, message) }); }
    catch (e) { errors.push({ line: index + 1, phone, message: e.message }); }
  }
  if (!links.length && !errors.length) fail('Add at least one number with its country code.');
  return { links, errors };
}

export const BIO_LIMITS = { instagram: 150, x: 160, tiktok: 80, linkedin: 220, general: 280 };
export function bioIdeas({
  name = '', role = '', city = '', tone = 'professional', platform = 'general', skill = '', cta = '',
} = {}) {
  if (!name.trim() || !role.trim()) fail('Enter your name and what you do.');
  if (!(platform in BIO_LIMITS)) fail('Choose a platform from the list.');
  const place = city.trim() ? ` in ${city.trim()}` : '';
  const skillPart = skill.trim() ? ` · ${skill.trim()}` : '';
  const ctaPart = cta.trim() ? ` ${/[.!?]$/.test(cta.trim()) ? cta.trim() : `${cta.trim()}.`}` : '';
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const sets = {
    professional: [
      `${name.trim()} | ${cap(role.trim())}${place}${skillPart}. Helping brands and people grow with honest work.${ctaPart}`,
      `${cap(role.trim())}${place}${skillPart}. Open for projects and collaborations.${ctaPart}`,
      `I am ${name.trim()}, a ${role.trim()}${place}. Quality work, clear communication, on-time delivery.${ctaPart}`,
    ],
    friendly: [
      `Hi, I am ${name.trim()}! ${cap(role.trim())}${place}${skillPart}. Let us build something good together.${ctaPart}`,
      `${cap(role.trim())} by day, learner always${place}. Say hello in the messages.${ctaPart}`,
      `${name.trim()} here. I help people as a ${role.trim()}${place}, one project at a time.${ctaPart}`,
    ],
    creative: [
      `${name.trim()} — turning ideas into results as a ${role.trim()}${place}${skillPart}.${ctaPart}`,
      `Less talk, more building. ${cap(role.trim())}${place}${skillPart}.${ctaPart}`,
      `${cap(role.trim())}${place}. I make the complicated feel simple.${ctaPart}`,
    ],
    short: [
      `${name.trim()} · ${role.trim()}${place}${skillPart}`,
      `${cap(role.trim())}${place} · DM for work`,
      `${name.trim()} | ${role.trim()} | Open to work`,
    ],
  };
  if (!(sets[tone])) fail('Choose a tone from the list.');
  const limit = BIO_LIMITS[platform];
  // Trim at a word boundary so a bio never ends mid-word on the platform.
  return sets[tone].map((bio) => {
    if ([...bio].length <= limit) return bio;
    // Cut by code point so an emoji is never split into a lone surrogate.
    const cut = [...bio].slice(0, limit).join('');
    const lastSpace = cut.lastIndexOf(' ');
    let trimmed = (lastSpace > limit * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s|·,-]+$/, '');
    // Avoid ending on a stub of the last sentence ("... React. DM").
    const lastSentence = trimmed.lastIndexOf('. ');
    if (lastSentence > limit * 0.5 && trimmed.length - lastSentence < 24) trimmed = trimmed.slice(0, lastSentence + 1);
    return trimmed;
  });
}

export function gradientCss(from = '#0ea5e9', to = '#1e3a8a', angle = 90) {
  const hex = /^#[0-9a-fA-F]{6}$/;
  if (!hex.test(from) || !hex.test(to)) fail('Pick both colours with the colour inputs.');
  const a = ((Math.round(num(angle, 'the angle')) % 360) + 360) % 360;
  return `background: linear-gradient(${a}deg, ${from}, ${to});`;
}

export function colorPalette(seed = '#0ea5e9', count = 5) {
  const match = String(seed).match(/^#([0-9a-fA-F]{6})$/);
  if (!match) fail('Pick a starting colour.');
  const n = Math.min(8, Math.max(3, Math.floor(num(count, 'how many colours'))));
  const int = parseInt(match[1], 16);
  let r = (int >> 16) / 255; let g = ((int >> 8) & 255) / 255; let b = (int & 255) / 255;
  const max = Math.max(r, g, b); const min = Math.min(r, g, b); const lightness = (max + min) / 2;
  let hue = 0; let saturation = 0;
  if (max !== min) {
    const d = max - min;
    saturation = lightness > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) hue = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) hue = ((b - r) / d + 2) * 60;
    else hue = ((r - g) / d + 4) * 60;
  }
  const toHex = (h, s, l) => {
    const c = (1 - Math.abs(2 * l - 1)) * s; const x = c * (1 - Math.abs(((h / 60) % 2) - 1)); const m = l - c / 2;
    const [rr, gg, bb] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return `#${[rr, gg, bb].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('')}`;
  };
  const sat = Math.max(0.35, saturation);
  return Array.from({ length: n }, (_, i) => {
    const l = 0.18 + (0.68 * i) / Math.max(1, n - 1);
    return toHex((hue + i * 14) % 360, sat, l);
  });
}
