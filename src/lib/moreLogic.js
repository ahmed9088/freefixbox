// Wave 3 pure logic: text, developer, calculator and creator tools.
// Everything runs in the visitor's browser; nothing is sent anywhere.
// Plain JavaScript so scripts/test-tools.mjs can unit-test it with Node.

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
  const bytes = new TextEncoder().encode(text).length;
  return {
    characters: text.length,
    charactersNoSpaces: text.replace(/\s/g, '').length,
    words: text.trim() === '' ? 0 : text.trim().split(/\s+/).length,
    lines: text === '' ? 0 : text.split('\n').length,
    bytes,
  };
}

export function readingTime(text = '', wordsPerMinute = 200) {
  const wpm = Math.min(1000, Math.max(50, num(wordsPerMinute, 'reading speed')));
  const words = text.trim() === '' ? 0 : text.trim().split(/\s+/).length;
  const minutes = words / wpm;
  return { words, minutes: round(minutes, 2), seconds: Math.round(minutes * 60), speakingMinutes: round(words / 130, 2) };
}

export function sortLines(text = '', mode = 'az') {
  needText(text, 'your list, one item per line');
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const byText = (a, b) => a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true });
  switch (mode) {
    case 'az': lines.sort(byText); break;
    case 'za': lines.sort((a, b) => byText(b, a)); break;
    case 'length-asc': lines.sort((a, b) => a.length - b.length || byText(a, b)); break;
    case 'length-desc': lines.sort((a, b) => b.length - a.length || byText(a, b)); break;
    case 'numeric': lines.sort((a, b) => (parseFloat(a) || 0) - (parseFloat(b) || 0)); break;
    case 'reverse': lines.reverse(); break;
    case 'shuffle':
      for (let i = lines.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [lines[i], lines[j]] = [lines[j], lines[i]];
      }
      break;
    default: fail('Choose a sorting style from the list.');
  }
  return { text: lines.join('\n'), count: lines.length };
}

export function cleanSpaces(text = '', { blankLines = true } = {}) {
  needText(text);
  let out = text.replace(/\t/g, ' ').replace(/[ ]{2,}/g, ' ').replace(/[ ]+\n/g, '\n').replace(/\n[ ]+/g, '\n');
  if (blankLines) out = out.replace(/\n{3,}/g, '\n\n');
  out = out.trim();
  return { text: out, removed: text.length - out.length };
}

export function findReplace(text = '', find = '', replace = '', { caseSensitive = false, regex = false } = {}) {
  needText(text);
  if (find === '') fail('Type what you want to find.');
  let pattern;
  if (regex) {
    try { pattern = new RegExp(find, caseSensitive ? 'g' : 'gi'); }
    catch (e) { fail(`That search pattern is not valid. ${e.message}`); }
  } else {
    const escaped = find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    pattern = new RegExp(escaped, caseSensitive ? 'g' : 'gi');
  }
  const matches = (text.match(pattern) || []).length;
  return { text: regex ? text.replace(pattern, replace) : text.replace(pattern, () => replace), matches };
}

export function extractContacts(text = '') {
  needText(text, 'text that contains emails or links');
  const emails = [...new Set((text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || []).map((e) => e.toLowerCase()))];
  const urls = [...new Set((text.match(/\b(?:https?:\/\/|www\.)[^\s<>"')\]]+/gi) || []).map((u) => u.replace(/[.,;]+$/, '')))];
  if (!emails.length && !urls.length) fail('No email addresses or links found in that text.');
  return { emails, urls };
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
export function diffLines(a = '', b = '') {
  const left = a.split('\n'); const right = b.split('\n');
  if (left.length > 2000 || right.length > 2000) fail('Please compare at most 2,000 lines on each side.');
  const m = left.length; const n = right.length;
  const dp = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      dp[i][j] = left[i] === right[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const rows = []; let i = 0; let j = 0; let added = 0; let removed = 0; let same = 0;
  while (i < m && j < n) {
    if (left[i] === right[j]) { rows.push({ type: 'same', text: left[i] }); i += 1; j += 1; same += 1; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { rows.push({ type: 'removed', text: left[i] }); i += 1; removed += 1; }
    else { rows.push({ type: 'added', text: right[j] }); j += 1; added += 1; }
  }
  while (i < m) { rows.push({ type: 'removed', text: left[i] }); i += 1; removed += 1; }
  while (j < n) { rows.push({ type: 'added', text: right[j] }); j += 1; added += 1; }
  return { rows, added, removed, same };
}

export function romanNumeral(value, direction = 'to-roman') {
  if (direction === 'to-roman') {
    const n = Math.floor(num(value, 'the number'));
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

function parseCsvRows(text) {
  const rows = []; let row = []; let cell = ''; let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i += 1; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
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

export function csvToJson(text = '') {
  needText(text, 'CSV data with a header row');
  const rows = parseCsvRows(text.trim());
  if (rows.length < 2) fail('Add a header row and at least one data row.');
  const headers = rows[0].map((h) => h.trim());
  if (headers.some((h) => h === '')) fail('Every column needs a header name in the first row.');
  const objects = rows.slice(1).map((row, index) => {
    if (row.length !== headers.length) fail(`Row ${index + 2} has ${row.length} cells but the header has ${headers.length}.`);
    return Object.fromEntries(headers.map((h, i) => [h, row[i]]));
  });
  return JSON.stringify(objects, null, 2);
}

export function jsonToCsv(text = '') {
  needText(text, 'a JSON array of objects');
  let parsed;
  try { parsed = JSON.parse(text); } catch (e) { fail(`That is not valid JSON. ${e.message}`); }
  if (!Array.isArray(parsed) || !parsed.length || parsed.some((x) => typeof x !== 'object' || x === null || Array.isArray(x))) {
    fail('Paste a JSON array of objects, like [{"name":"Ali","marks":90}].');
  }
  const headers = [...new Set(parsed.flatMap((obj) => Object.keys(obj)))];
  const cell = (v) => {
    const s = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.join(','), ...parsed.map((obj) => headers.map((h) => cell(obj[h])).join(','))].join('\n');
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

export function testRegex(pattern = '', flags = 'g', text = '') {
  if (!pattern) fail('Type a regular expression pattern first.');
  needText(text, 'text to test against');
  const cleanFlags = [...new Set(flags.replace(/[^gimsuy]/g, ''))].join('');
  let re;
  try { re = new RegExp(pattern, cleanFlags.includes('g') ? cleanFlags : `${cleanFlags}g`); }
  catch (e) { fail(`That pattern is not valid. ${e.message}`); }
  const matches = [];
  let match;
  while ((match = re.exec(text)) !== null && matches.length < 500) {
    matches.push({ match: match[0], index: match.index, groups: match.slice(1) });
    if (match[0] === '') re.lastIndex += 1;
  }
  return { count: matches.length, matches };
}

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export function htmlEntities(text = '', direction = 'encode') {
  needText(text);
  if (direction === 'encode') return text.replace(/[&<>"']/g, (c) => ENTITIES[c]);
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', copy: '©', reg: '®', hellip: '…', mdash: '—', ndash: '–', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“' };
  return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (whole, body) => {
    if (body[0] === '#') {
      const code = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    }
    return named[body.toLowerCase()] ?? whole;
  });
}

const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => ENTITIES[c]);
/** Small, safe Markdown subset. Input is escaped first, so no raw HTML can run. */
export function markdownToHtml(md = '') {
  needText(md, 'Markdown text');
  const inline = (s) => escapeHtml(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" rel="noopener noreferrer">$1</a>');
  const out = []; let list = null; let code = null;
  const closeList = () => { if (list) { out.push(`</${list}>`); list = null; } };
  for (const line of md.split('\n')) {
    if (line.trim().startsWith('```')) {
      if (code === null) { closeList(); code = []; }
      else { out.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`); code = null; }
      continue;
    }
    if (code !== null) { code.push(line); continue; }
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    const bullet = line.match(/^\s*[-*]\s+(.*)$/);
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (heading) { closeList(); const level = Math.min(6, heading[1].length + 1); out.push(`<h${level}>${inline(heading[2])}</h${level}>`); }
    else if (bullet || numbered) {
      const kind = bullet ? 'ul' : 'ol';
      if (list !== kind) { closeList(); out.push(`<${kind}>`); list = kind; }
      out.push(`<li>${inline((bullet || numbered)[1])}</li>`);
    } else if (line.trim() === '') closeList();
    else if (line.trim() === '---') { closeList(); out.push('<hr>'); }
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

export function robotsTxt({ sitemap = '', disallow = '', allowAll = true } = {}) {
  const lines = ['User-agent: *'];
  if (allowAll) lines.push('Allow: /');
  for (const path of String(disallow).split('\n').map((p) => p.trim()).filter(Boolean)) {
    lines.push(`Disallow: ${path.startsWith('/') ? path : `/${path}`}`);
  }
  if (sitemap.trim()) lines.push('', `Sitemap: ${sitemap.trim()}`);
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

export function marksPercentage(obtained, total) {
  const o = num(obtained, 'marks obtained'); const t = num(total, 'total marks');
  if (t <= 0) fail('Total marks must be above zero.');
  if (o < 0 || o > t) fail('Marks obtained cannot be below zero or above the total.');
  const percent = (o / t) * 100;
  const grade = percent >= 90 ? 'A+' : percent >= 80 ? 'A' : percent >= 70 ? 'B' : percent >= 60 ? 'C' : percent >= 50 ? 'D' : percent >= 40 ? 'E' : 'F';
  return { percent: round(percent), grade, lost: round(t - o) };
}

export function cgpa(semesters) {
  const rows = (semesters || []).filter((s) => String(s.gpa).trim() !== '' || String(s.credits).trim() !== '');
  if (!rows.length) fail('Add at least one semester with its GPA and credit hours.');
  let points = 0; let credits = 0;
  for (const [i, row] of rows.entries()) {
    const g = num(row.gpa, `semester ${i + 1} GPA`); const c = num(row.credits, `semester ${i + 1} credit hours`);
    if (g < 0 || g > 4) fail(`Semester ${i + 1} GPA must be between 0 and 4.`);
    if (c <= 0) fail(`Semester ${i + 1} credit hours must be above zero.`);
    points += g * c; credits += c;
  }
  return { cgpa: round(points / credits), totalCredits: credits, semesters: rows.length };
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
export function aspectRatio(width, height, newWidth = '') {
  const w = num(width, 'the width'); const h = num(height, 'the height');
  if (w <= 0 || h <= 0) fail('Width and height must be above zero.');
  const divisor = Number.isInteger(w) && Number.isInteger(h) ? gcd(w, h) : 1;
  const result = { ratio: `${round(w / divisor, 2)}:${round(h / divisor, 2)}`, decimal: round(w / h, 4) };
  if (String(newWidth).trim() !== '') {
    const nw = num(newWidth, 'the new width');
    if (nw <= 0) fail('The new width must be above zero.');
    result.newHeight = round((nw * h) / w, 2);
  }
  return result;
}

export const FILE_SIZE_UNITS = { B: 1, KB: 1000, MB: 1000 ** 2, GB: 1000 ** 3, TB: 1000 ** 4, KiB: 1024, MiB: 1024 ** 2, GiB: 1024 ** 3 };
export function convertFileSize(value, from, to) {
  const v = num(value, 'the file size');
  if (v < 0) fail('File size cannot be negative.');
  if (!(from in FILE_SIZE_UNITS) || !(to in FILE_SIZE_UNITS)) fail('Choose both units from the lists.');
  const bytes = v * FILE_SIZE_UNITS[from];
  return { result: bytes / FILE_SIZE_UNITS[to], bytes, bits: bytes * 8 };
}

/* ---------------- Creator ---------------- */

export function whatsappLink(phone = '', message = '') {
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

export function bioIdeas({ name = '', role = '', city = '', tone = 'professional' } = {}) {
  if (!name.trim() || !role.trim()) fail('Enter your name and what you do.');
  const place = city.trim() ? ` in ${city.trim()}` : '';
  const sets = {
    professional: [
      `${name.trim()} | ${role.trim()}${place}. Helping brands and people grow with honest work.`,
      `${role.trim()}${place}. Open for projects and collaborations.`,
      `I am ${name.trim()}, a ${role.trim()}${place}. Quality work, clear communication, on-time delivery.`,
    ],
    friendly: [
      `Hi, I am ${name.trim()}! ${role.trim()}${place}. Let us build something good together.`,
      `${role.trim()} by day, learner always${place}. Say hello in the messages.`,
      `${name.trim()} here. I help people as a ${role.trim()}${place}, one project at a time.`,
    ],
    short: [
      `${name.trim()} · ${role.trim()}${place}`,
      `${role.trim()}${place} · DM for work`,
      `${name.trim()} | ${role.trim()} | Open to work`,
    ],
  };
  return sets[tone] || fail('Choose a tone from the list.');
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
