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

export function countText(text = '') {
  const words = text.trim() === '' ? 0 : text.trim().split(/\s+/).length;
  const terminated = (text.match(/[^.!?]+[.!?]+/g) || []).length;
  const tail = text.trim().replace(/^[\s\S]*[.!?]/, '').trim();
  const sentences = terminated + (tail ? 1 : 0);
  const paragraphs = text.trim() === '' ? 0 : text.trim().split(/\n\s*\n/).filter(Boolean).length;
  const lines = text === '' ? 0 : text.split('\n').length;
  return {
    words,
    characters: text.length,
    charactersNoSpaces: text.replace(/\s/g, '').length,
    sentences,
    paragraphs,
    lines,
    readingMinutes: words === 0 ? 0 : Math.max(1, Math.round(words / 200)),
  };
}

export function convertCase(text = '', mode = 'sentence') {
  switch (mode) {
    case 'upper': return text.toUpperCase();
    case 'lower': return text.toLowerCase();
    case 'title': return text.toLowerCase().replace(/[\p{L}\p{N}]+(?:['’][\p{L}]+)*/gu, (w) => w.charAt(0).toUpperCase() + w.slice(1));
    case 'sentence': return text.toLowerCase().replace(/(^\s*[\p{L}])|([.!?]\s+[\p{L}])/gu, (m) => m.toUpperCase());
    case 'camel': return text.toLowerCase().replace(/[^a-z0-9]+(.)/gi, (_, c) => c.toUpperCase()).replace(/^[A-Z]/, (c) => c.toLowerCase());
    case 'pascal': return text.toLowerCase().replace(/(^|[^a-z0-9]+)(.)/gi, (_, _s, c) => c.toUpperCase());
    case 'snake': return slugify(text).replace(/-/g, '_');
    case 'kebab': return slugify(text);
    case 'alternating': return [...text].map((c, i) => (i % 2 ? c.toUpperCase() : c.toLowerCase())).join('');
    default: return fail('Choose a case style from the list.');
  }
}

export function slugify(text = '') {
  return text
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function dedupeLines(text = '', { caseSensitive = false, trim = true, removeEmpty = true } = {}) {
  const seen = new Set(); const kept = []; let removed = 0;
  for (const raw of text.split('\n')) {
    const line = trim ? raw.trim() : raw;
    if (removeEmpty && line === '') { removed += 1; continue; }
    const key = caseSensitive ? line : line.toLowerCase();
    if (seen.has(key)) { removed += 1; continue; }
    seen.add(key); kept.push(line);
  }
  return { text: kept.join('\n'), kept: kept.length, removed };
}

const LOREM = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat'.split(' ');
export function loremIpsum(paragraphs = 3, sentencesPerParagraph = 4, seedValue) {
  const p = Math.min(20, Math.max(1, Math.floor(num(paragraphs, 'paragraphs'))));
  const s = Math.min(12, Math.max(1, Math.floor(num(sentencesPerParagraph, 'sentences per paragraph'))));
  let seed = Number.isFinite(seedValue) ? Math.floor(Math.abs(seedValue)) % 2147483648 : Math.floor(Math.random() * 2147483647) + 1; const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const sentence = () => {
    const count = 6 + Math.floor(rand() * 9);
    const words = Array.from({ length: count }, () => LOREM[Math.floor(rand() * LOREM.length)]);
    return words.join(' ').replace(/^./, (c) => c.toUpperCase()) + '.';
  };
  return Array.from({ length: p }, () => Array.from({ length: s }, sentence).join(' ')).join('\n\n');
}

/* ---------------- Developer ---------------- */

export function formatJson(text = '', indent = 2) {
  if (text.trim() === '') fail('Paste some JSON first.');
  let parsed;
  try { parsed = JSON.parse(text); } catch (e) { fail(`That is not valid JSON. ${e.message}`); }
  return indent === 0 ? JSON.stringify(parsed) : JSON.stringify(parsed, null, indent);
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
  const words = text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length > 2);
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

export function parseColor(input = '') {
  const text = input.trim().toLowerCase();
  let m = text.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/);
  if (m) {
    let hex = m[1];
    if (hex.length === 3) hex = [...hex].map((c) => c + c).join('');
    return { r: parseInt(hex.slice(0, 2), 16), g: parseInt(hex.slice(2, 4), 16), b: parseInt(hex.slice(4, 6), 16) };
  }
  m = text.match(/^rgba?\(\s*(\d{1,3})[,\s]+(\d{1,3})[,\s]+(\d{1,3})/);
  if (m) {
    const [r, g, b] = m.slice(1).map(Number);
    if ([r, g, b].some((v) => v > 255)) fail('RGB values must be between 0 and 255.');
    return { r, g, b };
  }
  m = text.match(/^hsla?\(\s*(\d{1,3})[,\s]+(\d{1,3})%[,\s]+(\d{1,3})%/);
  if (m) {
    const h = Number(m[1]) / 360; const s = Number(m[2]) / 100; const l = Number(m[3]) / 100;
    const f = (n) => { const k = (n + h * 12) % 12; const a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
    return { r: f(0), g: f(8), b: f(4) };
  }
  return fail('Enter a colour like #0b7fc1, rgb(11, 127, 193) or hsl(201, 89%, 40%).');
}

export function describeColor(input) {
  const { r, g, b } = parseColor(input);
  const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  const max = Math.max(r, g, b) / 255; const min = Math.min(r, g, b) / 255;
  const l = (max + min) / 2; const d = max - min;
  let h = 0;
  if (d !== 0) {
    const [rn, gn, bn] = [r / 255, g / 255, b / 255];
    if (max === rn) h = ((gn - bn) / d) % 6; else if (max === gn) h = (bn - rn) / d + 2; else h = (rn - gn) / d + 4;
    h = Math.round(h * 60); if (h < 0) h += 360;
  }
  const s = d === 0 ? 0 : Math.round((d / (1 - Math.abs(2 * l - 1))) * 100);
  return { hex, rgb: `rgb(${r}, ${g}, ${b})`, hsl: `hsl(${h}, ${s}%, ${Math.round(l * 100)}%)`, r, g, b };
}
