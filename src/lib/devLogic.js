/* Developer-tool logic: pure, testable, runs entirely on the device. */
const fail = (m) => { throw new Error(m); };
const clampInt = (v, min, max, label) => {
  const n = Math.floor(Number(v));
  if (!Number.isFinite(n) || n < min || n > max) fail(`${label} must be between ${min} and ${max}.`);
  return n;
};
/** Unbiased random integer in [0, max) via rejection sampling. */
export function randomInt(max) {
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  do { crypto.getRandomValues(buf); } while (buf[0] >= limit);
  return buf[0] % max;
}
const randomBytes = (n) => crypto.getRandomValues(new Uint8Array(n));

/* ---------------- JSON ---------------- */
function sortDeep(value) {
  if (Array.isArray(value)) return value.map(sortDeep);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map((k) => [k, sortDeep(value[k])]));
  }
  return value;
}
function jsonStats(value, depth = 1) {
  let keys = 0; let nodes = 1; let maxDepth = depth;
  const walk = (v, d) => {
    maxDepth = Math.max(maxDepth, d);
    if (Array.isArray(v)) v.forEach((item) => { nodes += 1; walk(item, d + 1); });
    else if (v && typeof v === 'object') Object.values(v).forEach((item) => { keys += 1; nodes += 1; walk(item, d + 1); });
  };
  walk(value, depth);
  const type = Array.isArray(value) ? `array with ${value.length} item${value.length === 1 ? '' : 's'}`
    : value && typeof value === 'object' ? `object with ${Object.keys(value).length} top-level key${Object.keys(value).length === 1 ? '' : 's'}`
    : value === null ? 'null' : typeof value;
  return { type, keys, nodes, maxDepth };
}
/** mode: format | minify | validate. indent: 2 | 4 | tab. */
export function processJson(text = '', { mode = 'format', indent = 2, sortKeys = false } = {}) {
  if (!String(text).trim()) fail('Paste some JSON first.');
  let parsed;
  try { parsed = JSON.parse(text); } catch (e) { fail(`That is not valid JSON. ${e.message}`); }
  const value = sortKeys ? sortDeep(parsed) : parsed;
  const stats = jsonStats(parsed);
  if (mode === 'validate') {
    return { output: ['Valid JSON.', `Top level: ${stats.type}.`, `Total keys: ${stats.keys}.`, `Total values: ${stats.nodes}.`, `Deepest nesting: ${stats.maxDepth} level${stats.maxDepth === 1 ? '' : 's'}.`, `Input size: ${new TextEncoder().encode(text).length} bytes.`].join('\n'), stats };
  }
  const pad = indent === 'tab' ? '\t' : clampInt(indent, 0, 8, 'Indent');
  const output = mode === 'minify' ? JSON.stringify(value) : JSON.stringify(value, null, pad);
  return { output, stats };
}

/* ---------------- Base64 ---------------- */
export function bytesToBase64(bytes, { urlSafe = false, padding = true } = {}) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  let out = btoa(binary);
  if (urlSafe) out = out.replace(/\+/g, '-').replace(/\//g, '_');
  if (!padding) out = out.replace(/=+$/, '');
  return out;
}
export function base64ToBytes(text = '') {
  const clean = String(text).trim().replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  if (!clean) fail('Paste Base64 first.');
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(clean) || clean.replace(/=+$/, '').length % 4 === 1) {
    fail('That is not valid Base64. Check for missing or extra characters.');
  }
  const padded = clean.padEnd(Math.ceil(clean.length / 4) * 4, '=');
  let binary;
  try { binary = atob(padded); } catch { fail('That is not valid Base64. Check for missing or extra characters.'); }
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}
export function base64Text(text = '', { direction = 'encode', urlSafe = false, padding = true, wrap = 0 } = {}) {
  if (direction === 'encode') {
    let out = bytesToBase64(new TextEncoder().encode(text), { urlSafe, padding });
    if (wrap > 0) out = out.replace(new RegExp(`(.{${wrap}})`, 'g'), '$1\n').trimEnd();
    return out;
  }
  const bytes = base64ToBytes(text);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { fail('That Base64 decodes to binary data, not readable text. Use the download button to save it as a file.'); }
}

/* ---------------- UUID ---------------- */
const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
function uuidV4() {
  const b = randomBytes(16); b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80; return b;
}
function uuidV7() {
  const b = randomBytes(16); const ms = Date.now();
  b[0] = (ms / 2 ** 40) & 0xff; b[1] = (ms / 2 ** 32) & 0xff; b[2] = (ms / 2 ** 24) & 0xff;
  b[3] = (ms / 2 ** 16) & 0xff; b[4] = (ms / 2 ** 8) & 0xff; b[5] = ms & 0xff;
  b[6] = (b[6] & 0x0f) | 0x70; b[8] = (b[8] & 0x3f) | 0x80; return b;
}
function uuidV1() {
  const ts = BigInt(Date.now()) * 10000n + 122192928000000000n; // 100ns ticks since 1582
  const b = randomBytes(16);
  const low = Number(ts & 0xffffffffn); const mid = Number((ts >> 32n) & 0xffffn); const hi = Number((ts >> 48n) & 0x0fffn);
  b[0] = low >>> 24; b[1] = low >>> 16; b[2] = low >>> 8; b[3] = low;
  b[4] = mid >> 8; b[5] = mid; b[6] = 0x10 | (hi >> 8); b[7] = hi;
  b[8] = (b[8] & 0x3f) | 0x80; b[10] |= 0x01; // random node, multicast bit set (not a real MAC)
  return b;
}
/** version: 1 | 4 | 7 | nil. format: standard | upper | no-hyphens | braces | urn. */
export function generateUuidsDev({ count = 5, version = '4', format = 'standard' } = {}) {
  const n = clampInt(count, 1, 100, 'How many UUIDs');
  const make = version === '1' ? uuidV1 : version === '7' ? uuidV7
    : version === 'nil' ? () => new Uint8Array(16) : uuidV4;
  return Array.from({ length: n }, () => {
    const h = hex(make());
    const id = `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
    if (format === 'upper') return id.toUpperCase();
    if (format === 'no-hyphens') return id.replace(/-/g, '');
    if (format === 'braces') return `{${id}}`;
    if (format === 'urn') return `urn:uuid:${id}`;
    return id;
  });
}

/* ---------------- Password / passphrase / PIN ---------------- */
const WORDS = ('apple river mountain silver garden window planet coffee bridge tiger ocean forest lemon marble velvet harbor ' +
  'candle rocket meadow copper island puzzle thunder willow crystal desert falcon ginger honey ivory jungle kite ladder ' +
  'magnet nectar olive pepper quartz ribbon saddle temple umbrella valley walnut yellow zephyr anchor beacon cactus dolphin ' +
  'ember fjord glacier harvest inkwell juniper kettle lagoon meteor nutmeg orchard pebble quiver raven saffron tundra urban ' +
  'violet whisper xenon yonder zinc almond breeze canyon dagger eclipse feather granite horizon indigo jasmine kelp lantern ' +
  'mango nomad oasis pollen quill ripple solar topaz unity voyage willow2 xenial yarrow zenith atlas birch cobalt dune ' +
  'elm flint grove hazel iris jade krill lotus mistral north onyx pine quest ridge slate thistle umbra vale wren ' +
  'yarn zeal acorn basin cedar drift estuary fern garnet heath inlet jasper knoll larch morrow notch opal prairie').split(' ');
const strengthOf = (bits) => (bits < 40 ? 'Weak' : bits < 65 ? 'Fair' : bits < 100 ? 'Strong' : 'Very strong');
/** mode: password | passphrase | pin. Returns { secrets, entropyBits, strength } (entropy per secret). */
export function generateSecrets({ mode = 'password', count = 1, length = 16, lower = true, upper = true, digits = true,
  symbols = true, excludeAmbiguous = false, words = 5, separator = '-', capitalize = true, addNumber = true } = {}) {
  const n = clampInt(count, 1, 20, 'How many to generate');
  if (mode === 'pin') {
    const len = clampInt(length, 4, 12, 'PIN length');
    const secrets = Array.from({ length: n }, () => Array.from({ length: len }, () => randomInt(10)).join(''));
    const bits = Math.round(len * Math.log2(10));
    return { secrets, entropyBits: bits, strength: strengthOf(bits) };
  }
  if (mode === 'passphrase') {
    const w = clampInt(words, 3, 10, 'Words per passphrase');
    const secrets = Array.from({ length: n }, () => {
      const picked = Array.from({ length: w }, () => {
        const word = WORDS[randomInt(WORDS.length)].replace(/\d+$/, '');
        return capitalize ? word[0].toUpperCase() + word.slice(1) : word;
      });
      if (addNumber) picked.push(String(randomInt(100)));
      return picked.join(separator);
    });
    const bits = Math.round(w * Math.log2(WORDS.length) + (addNumber ? Math.log2(100) : 0));
    return { secrets, entropyBits: bits, strength: strengthOf(bits) };
  }
  const len = clampInt(length, 4, 128, 'Password length');
  let sets = [lower && 'abcdefghijkmnpqrstuvwxyz', upper && 'ABCDEFGHJKLMNPQRSTUVWXYZ',
    digits && '23456789', symbols && '!@#$%^&*()-_=+[]{}<>?'].filter(Boolean);
  if (!excludeAmbiguous) sets = [lower && 'abcdefghijklmnopqrstuvwxyz', upper && 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    digits && '0123456789', symbols && '!@#$%^&*()-_=+[]{}<>?'].filter(Boolean);
  if (!sets.length) fail('Tick at least one character type.');
  if (len < sets.length) fail('Length is shorter than the number of character types ticked.');
  const all = sets.join('');
  const secrets = Array.from({ length: n }, () => {
    const chars = sets.map((s) => s[randomInt(s.length)]);
    while (chars.length < len) chars.push(all[randomInt(all.length)]);
    for (let i = chars.length - 1; i > 0; i -= 1) { const j = randomInt(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
    return chars.join('');
  });
  const bits = Math.round(len * Math.log2(all.length));
  return { secrets, entropyBits: bits, strength: strengthOf(bits) };
}

/* ---------------- URL encoding ---------------- */
/** kind: component | full | form. direction: encode | decode. */
export function urlCodec(text = '', { direction = 'encode', kind = 'component' } = {}) {
  if (direction === 'encode') {
    if (kind === 'full') return encodeURI(text);
    if (kind === 'form') return new URLSearchParams([['x', text]]).toString().slice(2);
    return encodeURIComponent(text);
  }
  try {
    if (kind === 'form') return decodeURIComponent(String(text).replace(/\+/g, ' '));
    return kind === 'full' ? decodeURI(text) : decodeURIComponent(text);
  } catch { fail('That text has an invalid % escape, so it cannot be decoded.'); }
}
export function urlParts(text = '') {
  try {
    const u = new URL(text.trim());
    const params = [...u.searchParams.entries()].map(([k, v]) => `  ${k} = ${v}`).join('\n');
    return [`Protocol: ${u.protocol}`, `Host: ${u.host}`, `Path: ${u.pathname}`,
      u.search ? `Query parameters:\n${params}` : 'Query parameters: none',
      u.hash ? `Fragment: ${u.hash}` : 'Fragment: none'].join('\n');
  } catch { return ''; }
}

/* ---------------- JWT ---------------- */
const CLAIM_LABELS = { iss: 'Issuer', sub: 'Subject', aud: 'Audience', exp: 'Expires', nbf: 'Not valid before',
  iat: 'Issued at', jti: 'Token ID', name: 'Name', email: 'Email', role: 'Role', scope: 'Scope' };
export function decodeJwtDetailed(token = '', nowSeconds = Math.floor(Date.now() / 1000)) {
  const parts = String(token).trim().split('.');
  if (parts.length !== 3) fail('A JWT has three parts separated by dots. Paste the whole token.');
  const decodeJson = (part, label) => {
    try { return JSON.parse(new TextDecoder().decode(base64ToBytes(part))); }
    catch { fail(`The ${label} part of that token cannot be decoded.`); }
  };
  const header = decodeJson(parts[0], 'header');
  const payload = decodeJson(parts[1], 'payload');
  let signatureBytes = 0;
  try { signatureBytes = parts[2] ? base64ToBytes(parts[2]).length : 0; } catch { fail('The signature part is not valid Base64URL.'); }
  const claims = Object.entries(payload).map(([key, value]) => {
    const label = CLAIM_LABELS[key] ? `${key} (${CLAIM_LABELS[key]})` : key;
    if (['exp', 'nbf', 'iat'].includes(key) && typeof value === 'number') {
      const when = new Date(value * 1000);
      const rel = key === 'exp' ? (value < nowSeconds ? ', expired' : ', still valid') : '';
      return `${label}: ${when.toISOString()} (${when.toLocaleString()} your time${rel})`;
    }
    return `${label}: ${typeof value === 'object' ? JSON.stringify(value) : value}`;
  });
  const notes = [];
  if (header.alg) notes.push(`Signing algorithm: ${header.alg}.${header.alg === 'none' ? ' Warning: alg none means unsigned, never accept it.' : ''}`);
  if (header.typ) notes.push(`Token type: ${header.typ}.`);
  if (header.kid) notes.push(`Key ID: ${header.kid}.`);
  if (typeof payload.exp === 'number') notes.push(payload.exp < nowSeconds ? 'This token has expired.' : 'This token has not expired yet (expiry only, signature not checked).');
  notes.push('Decoding is not signature verification. Never trust a token just because it decodes.');
  return { header, payload, signature: parts[2], signatureBytes, claims, notes };
}

/* ---------------- Hashing (MD5 + CRC32 pure JS; SHA via WebCrypto in UI) ---------------- */
const MD5_S = [7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,
  4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
const MD5_K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32));
export function md5Bytes(input) {
  const bytes = [...input];
  const bitLen = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  for (let i = 0; i < 8; i += 1) bytes.push(Math.floor(bitLen / 2 ** (8 * i)) % 256);
  let [a0, b0, c0, d0] = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476];
  const rot = (x, c) => ((x << c) | (x >>> (32 - c))) >>> 0;
  for (let chunk = 0; chunk < bytes.length; chunk += 64) {
    const m = Array.from({ length: 16 }, (_, i) => (bytes[chunk + i * 4] | (bytes[chunk + i * 4 + 1] << 8)
      | (bytes[chunk + i * 4 + 2] << 16) | (bytes[chunk + i * 4 + 3] << 24)) >>> 0);
    let [a, b, c, d] = [a0, b0, c0, d0];
    for (let i = 0; i < 64; i += 1) {
      let f; let g;
      if (i < 16) { f = (b & c) | (~b & d); g = i; }
      else if (i < 32) { f = (d & b) | (~d & c); g = (5 * i + 1) % 16; }
      else if (i < 48) { f = b ^ c ^ d; g = (3 * i + 5) % 16; }
      else { f = c ^ (b | ~d); g = (7 * i) % 16; }
      const sum = (a + (f >>> 0) + MD5_K[i] + m[g]) >>> 0;
      [a, b, c, d] = [d, (b + rot(sum, MD5_S[i])) >>> 0, b, c];
    }
    a0 = (a0 + a) >>> 0; b0 = (b0 + b) >>> 0; c0 = (c0 + c) >>> 0; d0 = (d0 + d) >>> 0;
  }
  const out = new Uint8Array(16);
  [a0, b0, c0, d0].forEach((word, i) => { for (let j = 0; j < 4; j += 1) out[i * 4 + j] = (word >>> (8 * j)) & 0xff; });
  return out;
}
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0;
});
export function crc32Bytes(input) {
  let crc = 0xffffffff;
  for (const byte of input) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  const value = (crc ^ 0xffffffff) >>> 0;
  return Uint8Array.from([value >>> 24, value >>> 16, value >>> 8, value].map((b) => b & 0xff));
}
export const HASH_ALGORITHMS = ['MD5', 'SHA-1', 'SHA-256', 'SHA-384', 'SHA-512', 'CRC32'];
/** Returns { algo: Uint8Array }. SHA needs WebCrypto (secure context). */
export async function hashBytes(bytes, algorithms = ['SHA-256']) {
  const out = {};
  for (const algo of algorithms) {
    if (algo === 'MD5') out[algo] = md5Bytes(bytes);
    else if (algo === 'CRC32') out[algo] = crc32Bytes(bytes);
    else {
      if (!globalThis.crypto?.subtle) fail('SHA hashing needs a secure browser context (https or localhost). MD5 and CRC32 still work.');
      out[algo] = new Uint8Array(await crypto.subtle.digest(algo, bytes));
    }
  }
  return out;
}
export function formatDigest(bytes, format = 'hex') {
  if (format === 'base64') return bytesToBase64(bytes);
  if (format === 'base64url') return bytesToBase64(bytes, { urlSafe: true, padding: false });
  const h = hex(bytes);
  return format === 'upper' ? h.toUpperCase() : h;
}

/* ---------------- Cron ---------------- */
export const CRON_PRESETS = [
  ['Every minute', '* * * * *'], ['Every 5 minutes', '*/5 * * * *'], ['Every hour', '0 * * * *'],
  ['Daily at midnight', '0 0 * * *'], ['Weekdays at 9:30 AM', '30 9 * * 1-5'],
  ['Weekly, Monday 9 AM', '0 9 * * 1'], ['Monthly, 1st at midnight', '0 0 1 * *'],
  ['Yearly, 1 January', '0 0 1 1 *'], ['Twice a day, 9 AM and 9 PM', '0 9,21 * * *'],
];
const CRON_ALIASES = { '@yearly': '0 0 1 1 *', '@annually': '0 0 1 1 *', '@monthly': '0 0 1 * *',
  '@weekly': '0 0 * * 0', '@daily': '0 0 * * *', '@midnight': '0 0 * * *', '@hourly': '0 * * * *' };
const MONTH_NAMES = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const DAY_NAMES = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
const CRON_FIELDS = [
  { label: 'Minute', min: 0, max: 59 }, { label: 'Hour', min: 0, max: 23 },
  { label: 'Day of month', min: 1, max: 31 }, { label: 'Month', min: 1, max: 12, names: MONTH_NAMES },
  { label: 'Day of week', min: 0, max: 7, names: DAY_NAMES },
];
function cronFieldValues(field, spec) {
  const values = new Set();
  const parse = (token) => {
    const named = spec.names?.[token.toLowerCase()];
    const n = named ?? Number(token);
    if (!Number.isInteger(n) || n < spec.min || n > spec.max) fail(`"${token}" is not valid for ${spec.label.toLowerCase()} (${spec.min} to ${spec.max}).`);
    return n;
  };
  for (const part of field.split(',')) {
    const [range, stepText] = part.split('/');
    const step = stepText === undefined ? 1 : Number(stepText);
    if (!Number.isInteger(step) || step < 1) fail(`Step "${stepText}" in ${spec.label.toLowerCase()} must be a positive number.`);
    let lo; let hi;
    if (range === '*' || range === '?') { lo = spec.min; hi = spec.max; }
    else if (range.includes('-')) { [lo, hi] = range.split('-').map(parse); }
    else { lo = parse(range); hi = stepText === undefined ? lo : spec.max; }
    if (lo > hi) fail(`Range "${range}" in ${spec.label.toLowerCase()} starts after it ends.`);
    for (let v = lo; v <= hi; v += step) values.add(spec.label === 'Day of week' && v === 7 ? 0 : v);
  }
  return values;
}
const MONTH_LABELS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DAY_LABELS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
function describeField(field, spec, values) {
  if (field === '*' || field === '?') return `every ${spec.label.toLowerCase()}`;
  const names = spec.label === 'Month' ? MONTH_LABELS.map((m, i) => [i + 1, m])
    : spec.label === 'Day of week' ? DAY_LABELS.map((d, i) => [i, d]) : null;
  const list = [...values].sort((a, b) => a - b)
    .map((v) => (names ? names.find(([n]) => n === v)[1] : v)).join(', ');
  return `${spec.label}: ${list}`;
}
/** Supports lists, ranges, steps, JAN/MON names, ? and @daily style aliases. */
export function explainCronDev(expression = '', { from = new Date(), count = 5 } = {}) {
  const raw = String(expression).trim().toLowerCase();
  const expanded = CRON_ALIASES[raw] ?? raw;
  const fields = expanded.split(/\s+/).filter(Boolean);
  if (fields.length !== 5) fail('A cron expression has five fields: minute hour day month weekday. For example 30 9 * * 1-5. Aliases like @daily also work.');
  const sets = fields.map((f, i) => cronFieldValues(f, CRON_FIELDS[i]));
  const [minutes, hours, dom, months, dow] = sets;
  const domRestricted = fields[2] !== '*' && fields[2] !== '?';
  const dowRestricted = fields[4] !== '*' && fields[4] !== '?';
  const wanted = clampInt(count, 1, 20, 'Next runs to show');
  const next = [];
  const cursor = new Date(from); cursor.setSeconds(0, 0); cursor.setMinutes(cursor.getMinutes() + 1);
  for (let guard = 0; guard < 2200000 && next.length < wanted; guard += 1) {
    const dayMatch = domRestricted && dowRestricted
      ? dom.has(cursor.getDate()) || dow.has(cursor.getDay())
      : dom.has(cursor.getDate()) && dow.has(cursor.getDay());
    if (minutes.has(cursor.getMinutes()) && hours.has(cursor.getHours()) && months.has(cursor.getMonth() + 1) && dayMatch) {
      next.push(new Date(cursor));
    }
    cursor.setMinutes(cursor.getMinutes() + 1);
  }
  if (!next.length) fail('No run time found in the next four years. Check the day and month fields, for example 31 February never happens.');
  const breakdown = fields.map((f, i) => describeField(f, CRON_FIELDS[i], sets[i]));
  const everyMinute = fields[0] === '*' && fields[1] === '*';
  const summary = everyMinute && !domRestricted && !dowRestricted && fields[3] === '*'
    ? 'Runs every minute.'
    : `Runs when all of these match: ${breakdown.join('; ')}.${domRestricted && dowRestricted ? ' Note: with both day fields restricted, cron runs when either day matches.' : ''} Times use your device time zone.`;
  return { summary, breakdown, next: next.map((d) => d.toISOString()) };
}

/* ---------------- Meta tags ---------------- */
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** preset: website | article | product | profile | video. set: all | basic | opengraph | twitter. */
export function generateMetaTags({ title = '', description = '', url = '', image = '', siteName = '',
  author = '', twitterHandle = '', themeColor = '', locale = 'en_US', preset = 'website',
  set = 'all', indexable = true } = {}) {
  if (!title.trim()) fail('Enter the page title.');
  if (!description.trim()) fail('Enter the page description.');
  const t = escapeHtml(title.trim()); const d = escapeHtml(description.trim());
  const u = escapeHtml(url.trim()); const img = escapeHtml(image.trim());
  const warnings = [];
  if (title.trim().length > 60) warnings.push(`Title is ${title.trim().length} characters; search results often cut titles after about 60.`);
  if (description.trim().length > 160) warnings.push(`Description is ${description.trim().length} characters; search results often cut it after about 160.`);
  if (description.trim().length < 50) warnings.push('Description is quite short; 120 to 160 characters usually works better.');
  if (url.trim() && !/^https?:\/\//i.test(url.trim())) warnings.push('Page URL should start with https:// for canonical and social tags.');
  if (image.trim() && !/^https?:\/\//i.test(image.trim())) warnings.push('Share image should be a full https:// URL or social previews will fail.');
  if (!image.trim()) warnings.push('No share image: social previews will have no picture. 1200 x 630 pixels works best.');
  const basic = [`<title>${t}</title>`, `<meta name="description" content="${d}">`,
    `<meta name="robots" content="${indexable ? 'index, follow' : 'noindex, nofollow'}">`];
  if (author.trim()) basic.push(`<meta name="author" content="${escapeHtml(author.trim())}">`);
  if (themeColor.trim()) basic.push(`<meta name="theme-color" content="${escapeHtml(themeColor.trim())}">`);
  if (u) basic.push(`<link rel="canonical" href="${u}">`);
  const og = [`<meta property="og:type" content="${preset}">`, `<meta property="og:title" content="${t}">`,
    `<meta property="og:description" content="${d}">`];
  if (u) og.push(`<meta property="og:url" content="${u}">`);
  if (img) og.push(`<meta property="og:image" content="${img}">`);
  if (siteName.trim()) og.push(`<meta property="og:site_name" content="${escapeHtml(siteName.trim())}">`);
  if (locale.trim()) og.push(`<meta property="og:locale" content="${escapeHtml(locale.trim())}">`);
  if (preset === 'article' && author.trim()) og.push(`<meta property="article:author" content="${escapeHtml(author.trim())}">`);
  const twitter = [`<meta name="twitter:card" content="${img ? 'summary_large_image' : 'summary'}">`,
    `<meta name="twitter:title" content="${t}">`, `<meta name="twitter:description" content="${d}">`];
  if (img) twitter.push(`<meta name="twitter:image" content="${img}">`);
  if (twitterHandle.trim()) {
    const handle = twitterHandle.trim().startsWith('@') ? twitterHandle.trim() : `@${twitterHandle.trim()}`;
    twitter.push(`<meta name="twitter:site" content="${escapeHtml(handle)}">`);
  }
  const groups = { basic, opengraph: og, twitter };
  const lines = set === 'all' ? [...basic, '', ...og, '', ...twitter] : groups[set] ?? [...basic, '', ...og, '', ...twitter];
  return { tags: lines.join('\n'), warnings };
}

/* ---------------- CSS beautify ---------------- */
/** mode handled by caller for minify; this formats with indent '2' | '4' | 'tab'. */
export function beautifyCss(css = '', { indent = '2' } = {}) {
  const input = String(css);
  if (!input.trim()) fail('Paste some CSS first.');
  const pad = indent === 'tab' ? '\t' : ' '.repeat(clampInt(indent, 1, 8, 'Indent'));
  const tokens = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) { i += 1; continue; }
    if (input.startsWith('/*', i)) {
      const end = input.indexOf('*/', i + 2);
      tokens.push({ type: 'comment', value: input.slice(i, end === -1 ? input.length : end + 2) });
      i = end === -1 ? input.length : end + 2; continue;
    }
    if (ch === '"' || ch === "'") {
      let j = i + 1;
      while (j < input.length && input[j] !== ch) { if (input[j] === '\\') j += 1; j += 1; }
      tokens.push({ type: 'text', value: input.slice(i, j + 1) }); i = j + 1; continue;
    }
    if ('{};:'.includes(ch)) { tokens.push({ type: ch, value: ch }); i += 1; continue; }
    let j = i;
    while (j < input.length && !/[\s{};:"']/.test(input[j]) && !input.startsWith('/*', j)) j += 1;
    tokens.push({ type: 'text', value: input.slice(i, j) }); i = j;
  }
  const lines = [];
  let depth = 0; let line = '';
  const flush = () => { if (line.trim()) lines.push(pad.repeat(depth) + line.trim()); line = ''; };
  for (let k = 0; k < tokens.length; k += 1) {
    const tok = tokens[k];
    if (tok.type === '{') { line += ' {'; flush(); depth += 1; }
    else if (tok.type === '}') { if (depth > 0 && line.includes(': ') && !line.trimEnd().endsWith(';')) line += ';'; flush(); depth = Math.max(0, depth - 1); lines.push(`${pad.repeat(depth)}}`); }
    else if (tok.type === ';') { line += ';'; flush(); }
    else if (tok.type === ':') { line += ': '; }
    else if (tok.type === 'comment') { flush(); lines.push(pad.repeat(depth) + tok.value); }
    else { line += (line && !line.endsWith(' ') && !line.endsWith('(') ? ' ' : '') + tok.value; }
  }
  flush();
  if (depth !== 0) fail('That CSS has unbalanced braces. Check for a missing closing }.');
  return lines.join('\n');
}
