/* Developer-tool logic: pure, testable, runs entirely on the device. */
import { createExactNumberGuard } from './toolLogic.js';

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
  // Stats come from the plain parse so a lone big integer still reads
  // as a number; the output parse protects exact digits (see
  // createExactNumberGuard) so 64-bit IDs are not rounded.
  const guard = createExactNumberGuard(text);
  const exact = JSON.parse(guard.protectJsonText(text));
  const value = sortKeys ? sortDeep(exact) : exact;
  const stats = jsonStats(parsed);
  if (mode === 'validate') {
    return { output: ['Valid JSON.', `Top level: ${stats.type}.`, `Total keys: ${stats.keys}.`, `Total values: ${stats.nodes}.`, `Deepest nesting: ${stats.maxDepth} level${stats.maxDepth === 1 ? '' : 's'}.`, `Input size: ${new TextEncoder().encode(text).length} bytes.`].join('\n'), stats };
  }
  const pad = indent === 'tab' ? '\t' : clampInt(indent, 0, 8, 'Indent');
  const output = guard.restore(mode === 'minify' ? JSON.stringify(value) : JSON.stringify(value, null, pad));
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
  // Accept a whole data URL too, since the file encoder can produce one.
  const withoutPrefix = String(text).trim().replace(/^data:[^,]*;base64,/i, '');
  const clean = withoutPrefix.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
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
  'mango nomad oasis pollen quill ripple solar topaz unity voyage wisteria xenial yarrow zenith atlas birch cobalt dune ' +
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
  if (!header || typeof header !== 'object' || Array.isArray(header)) fail('The header part of that token is not a JSON object, so it is not a valid JWT.');
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) fail('The payload part of that token is not a JSON object, so it is not a valid JWT.');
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
    if (part === '') fail(`The ${spec.label.toLowerCase()} field has an empty item. Remove the extra comma.`);
    const segments = part.split('/');
    if (segments.length > 2 || segments.some((seg) => seg === '')) {
      fail(`"${part}" is not valid for ${spec.label.toLowerCase()}. Use a value, a range like 1-5, or a step like */5.`);
    }
    const [range, stepText] = segments;
    const step = stepText === undefined ? 1 : Number(stepText);
    if (!Number.isInteger(step) || step < 1) fail(`Step "${stepText}" in ${spec.label.toLowerCase()} must be a positive number.`);
    let lo; let hi;
    if (range === '*' || (range === '?' && (spec.label === 'Day of month' || spec.label === 'Day of week'))) { lo = spec.min; hi = spec.max; }
    else if (range.includes('-')) {
      const bounds = range.split('-');
      if (bounds.length !== 2 || bounds.some((b) => b === '')) fail(`Range "${range}" in ${spec.label.toLowerCase()} is not valid. Use a range like 1-5.`);
      [lo, hi] = bounds.map(parse);
    }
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
  // Search day by day, then the matching times within the day, so rare
  // schedules like 29 February can list 20 runs without scanning decades
  // minute by minute.
  const start = new Date(from); start.setSeconds(0, 0);
  const sortedHours = [...hours].sort((a, b) => a - b);
  const sortedMinutes = [...minutes].sort((a, b) => a - b);
  for (let dayOffset = 0; dayOffset < 366 * 101 && next.length < wanted; dayOffset += 1) {
    const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + dayOffset);
    if (!months.has(day.getMonth() + 1)) continue;
    const dayMatch = domRestricted && dowRestricted
      ? dom.has(day.getDate()) || dow.has(day.getDay())
      : dom.has(day.getDate()) && dow.has(day.getDay());
    if (!dayMatch) continue;
    for (const hour of sortedHours) {
      for (const minute of sortedMinutes) {
        const run = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute);
        // Skip wall times that do not exist on a spring-forward day: the
        // Date constructor rolls them forward, so the hour would differ.
        if (run.getHours() !== hour || run.getMinutes() !== minute) continue;
        if (run > start) {
          next.push(run);
          if (next.length >= wanted) break;
        }
      }
      if (next.length >= wanted) break;
    }
  }
  if (!next.length) fail('No run time found. Check the day and month fields, for example 31 February never happens.');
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
  let spaceBefore = false;
  const push = (type, value) => { tokens.push({ type, value, spaceBefore }); spaceBefore = false; };
  const scanString = (start) => {
    const quote = input[start];
    let j = start + 1;
    while (j < input.length) {
      const ch = input[j];
      if (ch === '\\') { j += 2; continue; }
      if (ch === quote) return j + 1;
      if (ch === '\n' || ch === '\r' || ch === '\f') break;
      j += 1;
    }
    fail('A string is never closed. Check your quotes and try again.');
  };
  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) { spaceBefore = true; i += 1; continue; }
    if (input.startsWith('/*', i)) {
      const end = input.indexOf('*/', i + 2);
      push('comment', input.slice(i, end === -1 ? input.length : end + 2));
      i = end === -1 ? input.length : end + 2; continue;
    }
    if (ch === '"' || ch === "'") {
      const end = scanString(i);
      push('string', input.slice(i, end)); i = end; continue;
    }
    // url(...) is one token, quoted or not: an unquoted data URI contains
    // ; and : characters that must not be read as declaration punctuation.
    if (/^url\(/i.test(input.slice(i)) && (i === 0 || !/[\w-]/.test(input[i - 1]))) {
      let j = i + 4;
      while (j < input.length && /\s/.test(input[j])) j += 1;
      if (input[j] === '"' || input[j] === "'") {
        const strEnd = scanString(j);
        let k = strEnd;
        while (k < input.length && /\s/.test(input[k])) k += 1;
        if (input[k] !== ')') fail('A url(...) is never closed. Check the closing bracket and try again.');
        push('url', `${input.slice(i, i + 3)}(${input.slice(j, strEnd)})`); i = k + 1;
      } else {
        let k = j;
        while (k < input.length && input[k] !== ')') { if (input[k] === '\\') k += 1; k += 1; }
        if (k >= input.length) fail('A url(...) is never closed. Check the closing bracket and try again.');
        push('url', `${input.slice(i, i + 3)}(${input.slice(j, k).trim()})`); i = k + 1;
      }
      continue;
    }
    if ('{};:'.includes(ch)) { push(ch, ch); i += 1; continue; }
    let j = i;
    while (j < input.length && !/[\s{};:"']/.test(input[j]) && !input.startsWith('/*', j)
      && !(j > i && /^url\(/i.test(input.slice(j)) && !/[\w-]/.test(input[j - 1]))) j += 1;
    push('text', input.slice(i, j)); i = j;
  }
  // Format one segment (the tokens before a { ; or }). A colon means
  // different things in each place: "a:hover" and ":root" in a selector,
  // "(max-width: 600px)" in a media query, "color: red" in a declaration.
  // A space before a selector colon is a descendant combinator
  // (".card :hover"), so it is preserved, never formatted away.
  const formatSegment = (segment, kind) => {
    let out = '';
    let parenDepth = 0;
    let declarationColonDone = false;
    const atRule = segment[0]?.type === 'text' && segment[0].value.startsWith('@');
    segment.forEach((tok, idx) => {
      if (tok.type === ':') {
        const selectorParen = segment.slice(0, idx)
          .some((t) => t.type === 'text' && /:(?:not|is|has|where|matches|nth-[a-z-]+)\(|selector\(/i.test(t.value));
        if (kind === 'declaration' && !declarationColonDone && parenDepth === 0) {
          out += ': ';
          declarationColonDone = true;
        } else if (parenDepth > 0 && kind !== 'declaration' && atRule && !selectorParen) {
          out += ': ';
        } else {
          if (tok.spaceBefore && out && !out.endsWith(' ') && !out.endsWith('(') && !out.endsWith('[')) out += ' ';
          out += ':';
        }
        return;
      }
      let value = tok.value;
      // "red!important" reads as "red !important"; a leading comma token
      // (",sans-serif") gains its following space. Strings, urls and
      // comments are never rewritten.
      if (kind === 'declaration' && tok.type === 'text' && /\S!important$/i.test(value)) {
        value = value.replace(/!important$/i, ' !important');
      } else if (tok.type === 'text' && value.startsWith(',') && value.length > 1) {
        value = `, ${value.slice(1)}`;
      }
      const prev = segment[idx - 1];
      let space = false;
      if (out && !out.endsWith(' ')) {
        if (tok.type === 'comment') space = !/[([:=]$/.test(out);
        else if (prev?.type === 'comment') space = !/^[)\],]/.test(value);
        else if (/^[)\],]/.test(value)) space = false;
        else if (/[([=]$/.test(out) || out.endsWith(':')) space = false;
        else if (value === '!') space = true;
        else if (out.endsWith('!') && /^important$/i.test(value)) space = false;
        else space = true;
      }
      out += (space ? ' ' : '') + value;
      if (tok.type === 'text') {
        const opens = (value.match(/\(/g) || []).length;
        const closes = (value.match(/\)/g) || []).length;
        parenDepth = Math.max(0, parenDepth + opens - closes);
      }
    });
    return out.trim();
  };
  const lines = [];
  let depth = 0;
  let segment = [];
  const flushSegment = (kind, suffix, terminator = null) => {
    let text = formatSegment(segment, kind);
    // --toggle: ; has a single space as its value (the space-toggle
    // trick); formatting must not collapse it to an empty value.
    const customEmpty = kind === 'declaration' && segment.length === 2
      && segment[0].type === 'text' && segment[0].value.startsWith('--') && segment[1].type === ':';
    if (customEmpty && terminator?.spaceBefore && suffix) text += ' ';
    segment = [];
    if (text) lines.push(pad.repeat(depth) + text + suffix);
    return text;
  };
  for (const tok of tokens) {
    if (tok.type === '{') {
      flushSegment('selector', ' {', tok);
      depth += 1;
    } else if (tok.type === ';') {
      // A semicolon at depth 0 ends an at-rule like @import, not a declaration.
      flushSegment(depth === 0 ? 'selector' : 'declaration', ';', tok);
    } else if (tok.type === '}') {
      flushSegment('declaration', segment.length ? ';' : '', tok);
      depth -= 1;
      if (depth < 0) fail('That CSS has unbalanced braces. Check for an extra closing }.');
      lines.push(`${pad.repeat(depth)}}`);
    } else if (tok.type === 'comment' && segment.length === 0) {
      lines.push(pad.repeat(depth) + tok.value);
    } else {
      // A comment inside a segment stays inline: flushing it to its own
      // line would drop the semicolon after "color: red /* note */" and
      // merge the next declaration into this one.
      segment.push(tok);
    }
  }
  flushSegment(depth === 0 ? 'selector' : 'declaration', '');
  if (depth !== 0) fail('That CSS has unbalanced braces. Check for a missing closing }.');
  return lines.join('\n');
}
