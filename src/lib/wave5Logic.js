// Wave 5 pure logic: text analysis, creator, developer, student and calculator
// tools plus the new catalogue tools. Everything here is deterministic and
// covered by scripts/test-tools.mjs. No network, no uploads.

const round2 = (n) => Math.round(n * 100) / 100;
function num(value, label) {
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error(`Enter a valid number for ${label}.`);
  return n;
}

/* ---------------- Readability ---------------- */

export function countSyllables(word) {
  const w = String(word || '').toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 0;
  if (w.length <= 3) return 1;
  const trimmed = w.replace(/(?:[^laeiouy]e|ed|es)$/, '').replace(/^y/, '');
  const groups = trimmed.match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

export function readability(text) {
  const clean = String(text || '').trim();
  const words = clean.match(/[A-Za-z][A-Za-z'-]*/g) || [];
  if (words.length < 10) throw new Error('Paste at least 10 words so the score means something.');
  const sentences = Math.max(1, (clean.match(/[.!?]+(?=\s|$)/g) || []).length);
  const syllables = words.reduce((sum, w) => sum + countSyllables(w), 0);
  const complex = words.filter((w) => countSyllables(w) >= 3).length;
  const wordsPerSentence = words.length / sentences;
  const syllablesPerWord = syllables / words.length;
  const flesch = Math.min(100, Math.max(0, round2(206.835 - 1.015 * wordsPerSentence - 84.6 * syllablesPerWord)));
  const grade = round2(0.39 * wordsPerSentence + 11.8 * syllablesPerWord - 15.59);
  const level = flesch >= 90 ? 'Very easy, around grade 5'
    : flesch >= 80 ? 'Easy, around grade 6'
    : flesch >= 70 ? 'Fairly easy, around grade 7'
    : flesch >= 60 ? 'Plain English, around grades 8 to 9'
    : flesch >= 50 ? 'Fairly difficult, around grades 10 to 12'
    : flesch >= 30 ? 'Difficult, college level'
    : 'Very difficult, academic level';
  return {
    words: words.length, sentences, syllables, complexWords: complex,
    wordsPerSentence: round2(wordsPerSentence), syllablesPerWord: round2(syllablesPerWord),
    flesch, grade: Math.max(0, grade), level,
  };
}

/* ---------------- Keyword density ---------------- */

export function keywordDensity(text, phrase = '') {
  const clean = String(text || '').trim();
  const words = clean.toLowerCase().match(/[a-z0-9][a-z0-9'-]*/g) || [];
  if (!words.length) throw new Error('Paste some text first.');
  const counts = new Map();
  for (const w of words) counts.set(w, (counts.get(w) || 0) + 1);
  const top = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 15)
    .map(([word, count]) => ({ word, count, percent: round2((count / words.length) * 100) }));
  let phraseResult = null;
  const p = String(phrase || '').trim().toLowerCase();
  if (p) {
    const escaped = p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const matches = clean.toLowerCase().match(new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, 'g')) || [];
    const phraseWords = p.split(/\s+/).length;
    phraseResult = {
      phrase: p, count: matches.length,
      percent: round2(((matches.length * phraseWords) / words.length) * 100),
    };
  }
  return { totalWords: words.length, uniqueWords: counts.size, top, phrase: phraseResult };
}

/* ---------------- HTML to Markdown (basic, honest) ---------------- */

function decodeEntities(s) {
  return s
    .replace(/&nbsp;/gi, ' ').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/gi, '&');
}

export function htmlToMarkdown(html) {
  let s = String(html || '').trim();
  if (!s) throw new Error('Paste some HTML first.');
  s = s.replace(/<!--[\s\S]*?-->/g, '');
  s = s.replace(/<(script|style|head|noscript)[\s\S]*?<\/\1>/gi, '');
  s = s.replace(/<pre[^>]*>([\s\S]*?)<\/pre>/gi, (_, code) =>
    `\n\n\`\`\`\n${decodeEntities(code.replace(/<[^>]+>/g, '')).trim()}\n\`\`\`\n\n`);
  s = s.replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, (_, level, inner) =>
    `\n\n${'#'.repeat(Number(level))} ${inner.replace(/<[^>]+>/g, '').trim()}\n\n`);
  s = s.replace(/<img[^>]*>/gi, (tag) => {
    const src = (tag.match(/src\s*=\s*"([^"]*)"/i) || tag.match(/src\s*=\s*'([^']*)'/i) || [])[1] || '';
    const alt = (tag.match(/alt\s*=\s*"([^"]*)"/i) || tag.match(/alt\s*=\s*'([^']*)'/i) || [])[1] || '';
    return src ? `![${alt}](${src})` : '';
  });
  s = s.replace(/<a[^>]*href\s*=\s*"([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_, href, inner) =>
    `[${inner.replace(/<[^>]+>/g, '').trim() || href}](${href})`);
  s = s.replace(/<a[^>]*href\s*=\s*'([^']*)'[^>]*>([\s\S]*?)<\/a>/gi, (_, href, inner) =>
    `[${inner.replace(/<[^>]+>/g, '').trim() || href}](${href})`);
  s = s.replace(/<(strong|b)[^>]*>([\s\S]*?)<\/\1>/gi, '**$2**');
  s = s.replace(/<(em|i)[^>]*>([\s\S]*?)<\/\1>/gi, '*$2*');
  s = s.replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, (_, code) => `\`${decodeEntities(code.replace(/<[^>]+>/g, ''))}\``);
  s = s.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_, inner) => `\n- ${inner.replace(/<[^>]+>/g, '').trim()}`);
  s = s.replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (_, inner) =>
    `\n\n${inner.replace(/<[^>]+>/g, '').trim().split('\n').map((l) => `> ${l.trim()}`).join('\n')}\n\n`);
  s = s.replace(/<br\s*\/?>/gi, '\n');
  s = s.replace(/<hr\s*\/?>/gi, '\n\n---\n\n');
  s = s.replace(/<\/(p|div|section|article|ul|ol|table|tr)>/gi, '\n\n');
  s = s.replace(/<[^>]+>/g, '');
  s = decodeEntities(s);
  return s.split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trimEnd()).join('\n')
    .replace(/\n{3,}/g, '\n\n').trim();
}

/* ---------------- UTM builder ---------------- */

export function utmBuilder({ url, source, medium, campaign, term = '', content = '' } = {}) {
  const raw = String(url || '').trim();
  if (!raw) throw new Error('Enter the page URL first.');
  let parsed;
  try { parsed = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`); }
  catch { throw new Error('That does not look like a valid URL.'); }
  const required = [['utm_source', source], ['utm_medium', medium], ['utm_campaign', campaign]];
  for (const [key, value] of required) {
    if (!String(value || '').trim()) throw new Error(`Fill in ${key.replace('utm_', '')} so the link can be tracked.`);
    parsed.searchParams.set(key, String(value).trim().toLowerCase().replace(/\s+/g, '_'));
  }
  if (String(term).trim()) parsed.searchParams.set('utm_term', String(term).trim().toLowerCase().replace(/\s+/g, '_'));
  if (String(content).trim()) parsed.searchParams.set('utm_content', String(content).trim().toLowerCase().replace(/\s+/g, '_'));
  return parsed.toString();
}

/* ---------------- Caption generator (templates, honest) ---------------- */

export function captionIdeas({ topic, tone = 'friendly', platform = 'instagram' } = {}) {
  const t = String(topic || '').trim().replace(/\s+/g, ' ');
  if (t.length < 2) throw new Error('Write what the post is about first, for example "morning chai with friends".');
  const cap = t.charAt(0).toUpperCase() + t.slice(1);
  const tags = [...new Set(t.toLowerCase().match(/[a-z0-9]+/g) || [])]
    .filter((w) => w.length > 2).slice(0, 5).map((w) => `#${w}`).join(' ');
  const banks = {
    friendly: [
      `${cap}. Some moments are small, but they stay with you.`,
      `Just ${t}, and honestly, that is enough for today.`,
      `${cap} with my favourite people. Grateful for days like this.`,
      `POV: ${t}. Would not change a thing.`,
      `${cap}. Tag someone who needs this kind of day.`,
    ],
    funny: [
      `${cap}. 10/10, would do again, no notes.`,
      `Nobody: ... Absolutely nobody: ... Me: ${t}.`,
      `${cap}. My camera roll is full and I regret nothing.`,
      `Plot twist: ${t} was the plan all along.`,
      `${cap}. Adulting can wait until tomorrow.`,
    ],
    professional: [
      `${cap}. Small steps, done consistently, build real results.`,
      `Sharing a look at ${t}, and what we learned along the way.`,
      `${cap}. Thank you to everyone who made this possible.`,
      `Progress looks like this: ${t}. More to come.`,
      `${cap}. If this helps your work, save it for later.`,
    ],
    motivational: [
      `${cap}. Start where you are, use what you have.`,
      `Nobody claps in the beginning. Keep going: ${t}.`,
      `${cap}. One day or day one, you decide.`,
      `Small progress is still progress. ${cap}.`,
      `${cap}. Your future self is watching, make them proud.`,
    ],
  };
  const list = banks[tone] || banks.friendly;
  return list.map((line) => (platform === 'instagram' && tags ? `${line}\n\n${tags}` : line));
}

/* ---------------- Instagram caption formatter ---------------- */

export function formatInstagramCaption(text, { separateHashtags = true } = {}) {
  const clean = String(text || '').replace(/\r\n/g, '\n').trim();
  if (!clean) throw new Error('Write or paste your caption first.');
  let body = clean;
  let hashtagBlock = '';
  if (separateHashtags) {
    const lines = clean.split('\n');
    const tagLines = [];
    while (lines.length && /^\s*(#[\p{L}\p{N}_]+\s*)+$/u.test(lines[lines.length - 1])) {
      tagLines.unshift(lines.pop().trim());
    }
    if (tagLines.length && lines.length) {
      body = lines.join('\n').trim();
      hashtagBlock = tagLines.join(' ');
    }
  }
  // Instagram collapses blank lines; a braille blank keeps the gap visible.
  const spaced = body.replace(/\n{2,}/g, '\n\u2800\n');
  const result = hashtagBlock ? `${spaced}\n\u2800\n${hashtagBlock}` : spaced;
  const hashtags = (result.match(/#[\p{L}\p{N}_]+/gu) || []).length;
  return { text: result, characters: [...result].length, hashtags, overLimit: [...result].length > 2200 };
}

/* ---------------- Emoji picker data ---------------- */

export const EMOJI_GROUPS = [
  { name: 'Smileys', emojis: [['😀', 'grinning face smile'], ['😂', 'joy laugh tears'], ['🤣', 'rolling laughing'], ['😊', 'blush happy'], ['😍', 'heart eyes love'], ['😘', 'kiss'], ['😎', 'cool sunglasses'], ['🤔', 'thinking'], ['😴', 'sleepy'], ['🥳', 'party celebration'], ['😢', 'cry sad'], ['😭', 'sob crying'], ['😡', 'angry mad'], ['🥺', 'pleading cute'], ['😇', 'angel innocent'], ['🙂', 'slight smile'], ['😉', 'wink'], ['😅', 'sweat smile relief'], ['🤗', 'hug'], ['🫡', 'salute respect']] },
  { name: 'Gestures', emojis: [['👍', 'thumbs up yes'], ['👎', 'thumbs down no'], ['👏', 'clap applause'], ['🙏', 'pray thanks please'], ['💪', 'muscle strong'], ['✌️', 'peace victory'], ['🤝', 'handshake deal'], ['👋', 'wave hello'], ['🫶', 'heart hands love'], ['🔥', 'fire hot trending'], ['✨', 'sparkles magic'], ['⭐', 'star'], ['💯', 'hundred percent perfect'], ['🎉', 'party popper celebration'], ['❤️', 'red heart love'], ['💙', 'blue heart'], ['💚', 'green heart'], ['🖤', 'black heart'], ['💔', 'broken heart'], ['✅', 'check tick done']] },
  { name: 'Food and drink', emojis: [['☕', 'coffee chai tea'], ['🍵', 'tea'], ['🍔', 'burger'], ['🍕', 'pizza'], ['🍟', 'fries'], ['🍗', 'chicken'], ['🍚', 'rice biryani'], ['🍰', 'cake'], ['🎂', 'birthday cake'], ['🍎', 'apple fruit'], ['🍌', 'banana'], ['🥭', 'mango'], ['🍇', 'grapes'], ['🥤', 'soda drink'], ['🧋', 'bubble tea'], ['🍫', 'chocolate'], ['🍩', 'donut'], ['🌶️', 'chilli spicy'], ['🍋', 'lemon'], ['🥚', 'egg']] },
  { name: 'Travel and places', emojis: [['✈️', 'plane flight travel'], ['🚗', 'car'], ['🏠', 'house home'], ['🏙️', 'city'], ['🌍', 'earth world globe'], ['🏖️', 'beach'], ['⛰️', 'mountain'], ['🌙', 'moon night'], ['☀️', 'sun sunny'], ['🌧️', 'rain'], ['❄️', 'snow cold'], ['📍', 'pin location'], ['🗺️', 'map'], ['🎒', 'backpack school'], ['🧳', 'suitcase luggage'], ['🚀', 'rocket launch'], ['⛺', 'tent camping'], ['🌴', 'palm tree'], ['🌸', 'cherry blossom flower'], ['🌹', 'rose flower']] },
  { name: 'Work and study', emojis: [['💻', 'laptop computer'], ['📱', 'phone mobile'], ['📚', 'books study'], ['✏️', 'pencil write'], ['📝', 'note memo'], ['🎓', 'graduation student'], ['💼', 'briefcase job work'], ['📈', 'chart growth'], ['💰', 'money bag'], ['💸', 'money flying'], ['🛒', 'shopping cart'], ['📦', 'box package'], ['🔧', 'wrench fix tool'], ['⚙️', 'gear settings'], ['💡', 'idea bulb'], ['📷', 'camera photo'], ['🎥', 'video camera'], ['🎵', 'music note'], ['🎧', 'headphones'], ['🏆', 'trophy winner']] },
  { name: 'Animals and nature', emojis: [['🐶', 'dog puppy'], ['🐱', 'cat kitten'], ['🐰', 'rabbit bunny'], ['🦁', 'lion'], ['🐼', 'panda'], ['🐵', 'monkey'], ['🦋', 'butterfly'], ['🐝', 'bee'], ['🌻', 'sunflower'], ['🌿', 'herb leaf green'], ['🍂', 'fallen leaves autumn'], ['🌊', 'wave ocean sea'], ['⚡', 'lightning bolt fast'], ['🌈', 'rainbow'], ['🔴', 'red circle'], ['🟢', 'green circle'], ['🔵', 'blue circle'], ['⚪', 'white circle'], ['⬛', 'black square'], ['➡️', 'right arrow next']] },
];

export function searchEmojis(query = '') {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return EMOJI_GROUPS;
  return EMOJI_GROUPS
    .map((group) => ({
      name: group.name,
      emojis: group.emojis.filter(([emoji, words]) => words.includes(q) || emoji === q),
    }))
    .filter((group) => group.emojis.length);
}

/* ---------------- SQL formatter (basic) ---------------- */

export function formatSql(sql) {
  const input = String(sql || '').trim();
  if (!input) throw new Error('Paste a SQL query first.');
  const strings = [];
  let s = input.replace(/'(?:[^']|'')*'/g, (m) => { strings.push(m); return `\u0001${strings.length - 1}\u0002`; });
  s = s.replace(/\s+/g, ' ').trim();
  const keywords = ['SELECT', 'FROM', 'WHERE', 'GROUP BY', 'HAVING', 'ORDER BY', 'LIMIT', 'OFFSET',
    'INNER JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'FULL JOIN', 'JOIN', 'ON', 'UNION ALL', 'UNION',
    'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM', 'CREATE TABLE', 'AND', 'OR'];
  for (const kw of keywords) {
    s = s.replace(new RegExp(`\\b${kw.replace(' ', '\\s+')}\\b`, 'gi'), `\n${kw}`);
  }
  s = s.replace(/^\n/, '');
  // Indent comma lists inside the SELECT line.
  s = s.split('\n').map((line) => {
    if (line.startsWith('SELECT ')) {
      const cols = line.slice(7).split(',').map((c) => c.trim()).filter(Boolean);
      return cols.length > 1 ? `SELECT\n  ${cols.join(',\n  ')}` : line;
    }
    if (/^(AND|OR) /.test(line)) return `  ${line}`;
    return line;
  }).join('\n');
  s = s.replace(/\u0001(\d+)\u0002/g, (_, i) => strings[Number(i)]);
  return s.split('\n').map((l) => l.trimEnd()).join('\n').trim();
}

/* ---------------- XML formatter ---------------- */

export function formatXml(xml) {
  const input = String(xml || '').trim();
  if (!input) throw new Error('Paste some XML first.');
  const tokens = input.match(/<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<![CDATA\[[\s\S]*?\]\]>|<[^>]+>|[^<]+/g) || [];
  const lines = [];
  const stack = [];
  let indent = 0;
  for (const raw of tokens) {
    const token = raw.trim();
    if (!token) continue;
    if (token.startsWith('<?') || token.startsWith('<!--')) { lines.push(token); continue; }
    if (token.startsWith('</')) {
      const name = token.slice(2, -1).trim();
      const open = stack.pop();
      if (open !== name) throw new Error(`Tag mismatch: expected </${open || '?'}> but found </${name}>.`);
      indent = Math.max(0, indent - 1);
      // Keep short text content on the same line as its tags.
      const last = lines[lines.length - 1] || '';
      if (last.trimStart().startsWith(`<${name}`) && !last.trimEnd().endsWith('>')) {
        lines[lines.length - 1] += token;
      } else {
        lines.push(`${'  '.repeat(indent)}${token}`);
      }
      continue;
    }
    if (token.startsWith('<')) {
      const name = (token.match(/^<\s*([A-Za-z_][\w:.-]*)/) || [])[1];
      if (!name) throw new Error('That does not look like valid XML.');
      lines.push(`${'  '.repeat(indent)}${token}`);
      if (!token.endsWith('/>')) { stack.push(name); indent += 1; }
      continue;
    }
    if (lines.length) lines[lines.length - 1] += token;
    else lines.push(token);
  }
  if (stack.length) throw new Error(`Unclosed tag: <${stack[stack.length - 1]}> has no closing tag.`);
  return lines.join('\n');
}

/* ---------------- YAML to JSON (basic subset, honest limits) ---------------- */

function yamlScalar(raw) {
  const v = raw.trim();
  if (v === '' || v === '~' || /^null$/i.test(v)) return null;
  if (/^true$/i.test(v)) return true;
  if (/^false$/i.test(v)) return false;
  if (/^-?\d+$/.test(v)) return parseInt(v, 10);
  if (/^-?\d+\.\d+$/.test(v)) return parseFloat(v);
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
    try { return v.startsWith('"') ? JSON.parse(v) : v.slice(1, -1).replace(/''/g, "'"); }
    catch { return v.slice(1, -1); }
  }
  if (v.startsWith('[') && v.endsWith(']')) {
    const inner = v.slice(1, -1).trim();
    return inner ? splitYamlFlow(inner).map(yamlScalar) : [];
  }
  if (v.startsWith('{') && v.endsWith('}')) {
    const inner = v.slice(1, -1).trim();
    const obj = {};
    if (inner) for (const pair of splitYamlFlow(inner)) {
      const idx = pair.indexOf(':');
      if (idx === -1) throw new Error(`Could not read "${pair.trim()}" in the flow mapping.`);
      obj[pair.slice(0, idx).trim()] = yamlScalar(pair.slice(idx + 1));
    }
    return obj;
  }
  return v;
}

function splitYamlFlow(s) {
  const parts = []; let depth = 0; let quote = ''; let current = '';
  for (const ch of s) {
    if (quote) { current += ch; if (ch === quote) quote = ''; continue; }
    if (ch === '"' || ch === "'") { quote = ch; current += ch; continue; }
    if (ch === '[' || ch === '{') depth += 1;
    if (ch === ']' || ch === '}') depth -= 1;
    if (ch === ',' && depth === 0) { parts.push(current); current = ''; continue; }
    current += ch;
  }
  if (current.trim()) parts.push(current);
  return parts;
}

export function yamlToJson(text) {
  const raw = String(text || '');
  if (!raw.trim()) throw new Error('Paste some YAML first.');
  if (/\t/.test(raw)) throw new Error('YAML does not allow tab indentation. Replace tabs with spaces.');
  if (/^\s*(---|\.\.\.)/m.test(raw)) throw new Error('Multiple YAML documents are not supported here. Paste one document at a time.');
  if (/[&*][A-Za-z0-9_-]+/.test(raw) || /!!\w+/.test(raw)) {
    throw new Error('YAML anchors, aliases and tags are not supported by this basic converter.');
  }
  const lines = [];
  for (const line of raw.split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const indent = line.length - line.trimStart().length;
    lines.push({ indent, content: line.trim() });
  }
  let pos = 0;
  function parseBlock(indent) {
    if (pos >= lines.length) return null;
    if (lines[pos].content.startsWith('- ') || lines[pos].content === '-') {
      const list = [];
      while (pos < lines.length && lines[pos].indent === indent
        && (lines[pos].content.startsWith('- ') || lines[pos].content === '-')) {
        const rest = lines[pos].content.slice(1).trim();
        if (!rest) {
          pos += 1;
          list.push(pos < lines.length && lines[pos].indent > indent ? parseBlock(lines[pos].indent) : null);
        } else if (/^[^:\s][^:]*:(\s|$)/.test(rest) && !rest.startsWith('"') && !rest.startsWith("'")) {
          // Inline first key of a mapping inside the list item.
          lines[pos] = { indent: indent + 2, content: rest };
          list.push(parseBlock(indent + 2));
        } else {
          list.push(yamlScalar(rest));
          pos += 1;
        }
      }
      return list;
    }
    const obj = {};
    while (pos < lines.length && lines[pos].indent === indent && !lines[pos].content.startsWith('- ')) {
      const match = lines[pos].content.match(/^([^:]+):(?:\s+(.*))?$/);
      if (!match) throw new Error(`Could not read line "${lines[pos].content}". Expected "key: value".`);
      const key = match[1].trim().replace(/^["']|["']$/g, '');
      const value = (match[2] || '').trim();
      pos += 1;
      if (value === '|' || value === '>') {
        const block = [];
        while (pos < lines.length && lines[pos].indent > indent) { block.push(lines[pos].content); pos += 1; }
        obj[key] = value === '|' ? block.join('\n') : block.join(' ');
      } else if (value) {
        obj[key] = yamlScalar(value.replace(/\s+#.*$/, ''));
      } else if (pos < lines.length && lines[pos].indent > indent) {
        obj[key] = parseBlock(lines[pos].indent);
      } else if (pos < lines.length && lines[pos].indent === indent && lines[pos].content.startsWith('- ')) {
        obj[key] = parseBlock(indent);
      } else {
        obj[key] = null;
      }
    }
    return obj;
  }
  const result = parseBlock(lines[0].indent);
  if (pos < lines.length) throw new Error(`Could not read line "${lines[pos].content}". Check the indentation.`);
  return JSON.stringify(result, null, 2);
}

/* ---------------- Attendance calculator ---------------- */

export function attendance({ attended, total, target = 75 } = {}) {
  const a = num(attended, 'classes attended');
  const t = num(total, 'total classes');
  const goal = num(target, 'target percentage');
  if (t <= 0) throw new Error('Total classes must be more than zero.');
  if (a < 0 || a > t) throw new Error('Attended classes cannot be more than total classes.');
  if (goal <= 0 || goal >= 100) throw new Error('Target must be between 1 and 99 percent.');
  if (!Number.isInteger(a) || !Number.isInteger(t)) throw new Error('Classes attended and total classes must be whole numbers.');
  const percent = round2((a / t) * 100);
  const ratio = goal / 100;
  const onTrack = a / t >= ratio - 1e-12;
  const classesNeeded = onTrack ? 0 : Math.max(0, Math.ceil((ratio * t - a) / (1 - ratio) - 1e-9));
  const canMiss = onTrack ? Math.max(0, Math.floor(a / ratio - t + 1e-9)) : 0;
  return { percent, target: goal, classesNeeded, canMiss, onTrack };
}

/* ---------------- Grade calculator ---------------- */

export function letterGrade(percent) {
  if (percent >= 90) return 'A';
  if (percent >= 80) return 'B';
  if (percent >= 70) return 'C';
  if (percent >= 60) return 'D';
  if (percent >= 50) return 'E';
  return 'F';
}

export function gradeCalculator(rows = []) {
  const clean = (rows || []).filter((r) => r && String(r.score ?? '').trim() !== '' && String(r.weight ?? '').trim() !== '');
  if (!clean.length) throw new Error('Add at least one subject with a score and weight.');
  let weighted = 0; let totalWeight = 0;
  const subjects = clean.map((r, i) => {
    const score = num(r.score, `score for row ${i + 1}`);
    const weight = num(r.weight, `weight for row ${i + 1}`);
    if (score < 0 || score > 100) throw new Error('Scores are percentages, so each one must be between 0 and 100.');
    if (weight <= 0) throw new Error('Each weight must be more than zero.');
    weighted += score * weight; totalWeight += weight;
    return { name: String(r.name || `Subject ${i + 1}`).trim() || `Subject ${i + 1}`, score, weight, grade: letterGrade(score) };
  });
  const percent = round2(weighted / totalWeight);
  return { percent, grade: letterGrade(percent), totalWeight, subjects };
}

/* ---------------- Citation generator (APA and MLA basics) ---------------- */

function apaAuthors(authors) {
  const formatted = authors.map((name) => {
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0];
    const last = parts[parts.length - 1];
    const initials = parts.slice(0, -1).map((p) => `${p[0].toUpperCase()}.`).join(' ');
    return `${last}, ${initials}`;
  });
  if (formatted.length === 1) return formatted[0];
  return `${formatted.slice(0, -1).join(', ')}, & ${formatted[formatted.length - 1]}`;
}

function mlaAuthors(authors) {
  if (!authors.length) return '';
  const first = authors[0].trim().split(/\s+/);
  const firstFormatted = first.length > 1 ? `${first[first.length - 1]}, ${first.slice(0, -1).join(' ')}` : first[0];
  if (authors.length === 1) return firstFormatted;
  if (authors.length === 2) return `${firstFormatted}, and ${authors[1].trim()}`;
  return `${firstFormatted}, et al.`;
}

export function citation({ type = 'book', authors = '', title = '', year = '', publisher = '', url = '', journal = '', volume = '', pages = '' } = {}) {
  const authorList = String(authors).split(/;|\n/).map((a) => a.trim()).filter(Boolean);
  const t = String(title).trim();
  if (!authorList.length) throw new Error('Add at least one author, like "Ahmed Memon". Separate authors with semicolons.');
  if (!t) throw new Error('Add the title of the book, article or page.');
  const y = String(year).trim();
  if (type !== 'website' && !/^\d{4}$/.test(y)) throw new Error('Add a four digit year, for example 2024.');
  const sentenceTitle = t.charAt(0).toUpperCase() + t.slice(1);
  let apa; let mla;
  if (type === 'book') {
    if (!String(publisher).trim()) throw new Error('Add the publisher for a book citation.');
    apa = `${apaAuthors(authorList)} (${y}). ${sentenceTitle}. ${String(publisher).trim()}.`;
    mla = `${mlaAuthors(authorList)}. ${t}. ${String(publisher).trim()}, ${y}.`;
  } else if (type === 'journal') {
    if (!String(journal).trim()) throw new Error('Add the journal name for a journal citation.');
    const vol = String(volume).trim(); const pg = String(pages).trim();
    apa = `${apaAuthors(authorList)} (${y}). ${sentenceTitle}. ${String(journal).trim()}${vol ? `, ${vol}` : ''}${pg ? `, ${pg}` : ''}.`;
    mla = `${mlaAuthors(authorList)}. "${t}." ${String(journal).trim()}${vol ? `, vol. ${vol}` : ''}, ${y}${pg ? `, pp. ${pg}` : ''}.`;
  } else if (type === 'website') {
    if (!String(url).trim()) throw new Error('Add the page URL for a website citation.');
    const site = String(publisher).trim();
    apa = `${apaAuthors(authorList)} (${y || 'n.d.'}). ${sentenceTitle}${site ? `. ${site}` : ''}. ${String(url).trim()}`;
    mla = `${mlaAuthors(authorList)}. "${t}." ${site ? `${site}, ` : ''}${y ? `${y}, ` : ''}${String(url).trim()}.`;
  } else {
    throw new Error('Choose book, journal article or website.');
  }
  return { apa, mla };
}

/* ---------------- Time zone converter ---------------- */

export const COMMON_TIME_ZONES = [
  'Asia/Karachi', 'Asia/Dubai', 'Asia/Kolkata', 'Asia/Dhaka', 'Asia/Singapore',
  'Asia/Tokyo', 'Australia/Sydney', 'Europe/London', 'Europe/Berlin', 'Europe/Paris',
  'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles',
  'America/Toronto', 'America/Sao_Paulo', 'Africa/Cairo', 'Africa/Lagos',
  'Asia/Riyadh', 'Asia/Istanbul', 'Asia/Shanghai', 'Pacific/Auckland', 'UTC',
];

function zoneOffsetMs(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(date);
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

export function convertTimeZone({ dateTime, fromZone, toZone } = {}) {
  const match = String(dateTime || '').match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
  if (!match) throw new Error('Pick a date and time first.');
  for (const zone of [fromZone, toZone]) {
    try { new Intl.DateTimeFormat('en-US', { timeZone: zone }); }
    catch { throw new Error(`"${zone}" is not a recognised time zone.`); }
  }
  const [, y, mo, d, h, mi] = match.map(Number);
  const wallAsUtc = Date.UTC(y, mo - 1, d, h, mi);
  let utc = wallAsUtc - zoneOffsetMs(new Date(wallAsUtc), fromZone);
  utc = wallAsUtc - zoneOffsetMs(new Date(utc), fromZone);
  const instant = new Date(utc);
  const format = (timeZone) => new Intl.DateTimeFormat('en-GB', {
    timeZone, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
    hour: 'numeric', minute: '2-digit', hour12: true, timeZoneName: 'short',
  }).format(instant);
  const diffHours = round2((zoneOffsetMs(instant, toZone) - zoneOffsetMs(instant, fromZone)) / 3600000);
  return { from: format(fromZone), to: format(toZone), iso: instant.toISOString(), diffHours };
}

/* ---------------- Number base converter ---------------- */

export function numberBase(value, fromBase = 10) {
  const raw = String(value || '').trim().replace(/^0[xXbBoO]/, '').replace(/[\s_]/g, '');
  const base = Number(fromBase);
  if (!raw) throw new Error('Enter a number first.');
  if (![2, 8, 10, 16].includes(base)) throw new Error('Choose binary, octal, decimal or hexadecimal.');
  const digits = '0123456789abcdef';
  let result = 0n;
  for (const ch of raw.toLowerCase()) {
    const digit = digits.indexOf(ch);
    if (digit === -1 || digit >= base) {
      throw new Error(`"${ch}" is not a valid digit in base ${base}.`);
    }
    result = result * BigInt(base) + BigInt(digit);
  }
  return {
    binary: result.toString(2), octal: result.toString(8),
    decimal: result.toString(10), hex: result.toString(16).toUpperCase(),
  };
}

/* ---------------- Document scanner pixel enhance ---------------- */

export function scanEnhancePixels(data, width, height, { mode = 'grayscale', contrast = 40, threshold = 170 } = {}) {
  if (!data || data.length !== width * height * 4) throw new Error('The image data does not match its size.');
  const out = new Uint8ClampedArray(data.length);
  const factor = (259 * (contrast + 255)) / (255 * (259 - contrast));
  for (let i = 0; i < data.length; i += 4) {
    const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    let v = factor * (gray - 128) + 128;
    if (mode === 'bw') v = v >= threshold ? 255 : 0; // contrast-adjusted value, so the contrast slider works in B&W too
    else if (mode === 'colour') {
      for (let c = 0; c < 3; c += 1) out[i + c] = factor * (data[i + c] - 128) + 128;
      out[i + 3] = 255;
      continue;
    }
    out[i] = v; out[i + 1] = v; out[i + 2] = v; out[i + 3] = 255;
  }
  return out;
}

/* ---------------- Extract images from PDF helpers ---------------- */

export function pdfImageRefs(fnArray, argsArray, ops) {
  const refs = [];
  const seen = new Set();
  for (let i = 0; i < fnArray.length; i += 1) {
    const fn = fnArray[i];
    if (fn === ops.paintImageXObject || fn === ops.paintImageMaskXObject) {
      const name = argsArray[i]?.[0];
      if (typeof name === 'string' && !seen.has(name)) { seen.add(name); refs.push({ name, inline: null }); }
    } else if (fn === ops.paintInlineImageXObject) {
      const img = argsArray[i]?.[0];
      if (img && img.width && img.height) refs.push({ name: `inline-${refs.length + 1}`, inline: img });
    }
  }
  return refs;
}

/** Convert a pdf.js decoded image ({width,height,data,kind}) to RGBA bytes. */
export function pdfImageToRgba(img) {
  if (!img || !img.width || !img.height) throw new Error('That embedded image could not be read.');
  if (img.bitmap) return null; // caller draws the ImageBitmap directly
  const { width, height, data, kind } = img;
  const out = new Uint8ClampedArray(width * height * 4);
  if (kind === 3) { // RGBA_32BPP
    out.set(data.subarray(0, out.length));
  } else if (kind === 2) { // RGB_24BPP
    for (let p = 0, s = 0; p < width * height; p += 1, s += 3) {
      out[p * 4] = data[s]; out[p * 4 + 1] = data[s + 1]; out[p * 4 + 2] = data[s + 2]; out[p * 4 + 3] = 255;
    }
  } else if (kind === 1) { // GRAYSCALE_1BPP
    const rowBytes = Math.ceil(width / 8);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const byte = data[y * rowBytes + Math.floor(x / 8)] || 0;
        const bit = (byte >> (7 - (x % 8))) & 1;
        const v = bit ? 255 : 0;
        const o = (y * width + x) * 4;
        out[o] = v; out[o + 1] = v; out[o + 2] = v; out[o + 3] = 255;
      }
    }
  } else {
    throw new Error('That embedded image uses a format this tool cannot extract yet.');
  }
  return out;
}

/* ---------------- New catalogue tools ---------------- */

export function splitSpeechChunks(text, maxLength = 180) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) throw new Error('Type or paste the text you want read aloud.');
  const sentences = clean.match(/[^.!?]+[.!?]+["']?\s*|[^.!?]+$/g) || [clean];
  const chunks = [];
  for (const sentence of sentences) {
    let rest = sentence.trim();
    while (rest.length > maxLength) {
      let cut = rest.lastIndexOf(' ', maxLength);
      if (cut < 40) cut = maxLength;
      chunks.push(rest.slice(0, cut).trim());
      rest = rest.slice(cut).trim();
    }
    if (rest) chunks.push(rest);
  }
  return chunks;
}

export function bytesToBase64(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function dataUrlInfo(input) {
  const raw = String(input || '').trim();
  if (!raw) throw new Error('Paste a Base64 string or data URL first.');
  const match = raw.match(/^data:([^;,]+)?(;base64)?,([\s\S]*)$/);
  let mime = match?.[1] || '';
  const base64 = (match ? match[3] : raw).replace(/\s/g, '');
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64) || base64.length % 4 === 1) {
    throw new Error('That is not valid Base64. Check for missing or extra characters.');
  }
  let binary;
  try { binary = atob(base64); } catch { throw new Error('That is not valid Base64. Check for missing or extra characters.'); }
  const head = [...binary.slice(0, 16)].map((c) => c.charCodeAt(0));
  const starts = (...bytes) => bytes.every((b, i) => head[i] === b);
  const textHead = binary.slice(0, 256).trimStart().toLowerCase();
  let detected = '';
  if (starts(0x89, 0x50, 0x4e, 0x47)) detected = 'image/png';
  else if (starts(0xff, 0xd8, 0xff)) detected = 'image/jpeg';
  else if (textHead.startsWith('gif87a') || textHead.startsWith('gif89a')) detected = 'image/gif';
  else if (textHead.startsWith('riff') && binary.slice(8, 12) === 'WEBP') detected = 'image/webp';
  else if (textHead.startsWith('<svg') || (textHead.startsWith('<?xml') && textHead.includes('<svg'))) detected = 'image/svg+xml';
  else if (starts(0x42, 0x4d)) detected = 'image/bmp';
  if (!detected) throw new Error('That Base64 does not look like an image (PNG, JPG, GIF, WebP, SVG or BMP). Check you copied the whole image string.');
  if (mime && !mime.startsWith('image/')) throw new Error('That data URL is not an image. Paste an image Base64 string instead.');
  mime = detected;
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  const size = Math.floor((base64.length * 3) / 4) - padding;
  const extension = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg', 'image/bmp': 'bmp' }[mime];
  return { mime, base64, size, extension, dataUrl: `data:${mime};base64,${base64}` };
}

export function minifyCss(css) {
  const input = String(css || '');
  if (!input.trim()) throw new Error('Paste some CSS first.');
  const strings = [];
  let s = input.replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, (m) => { strings.push(m); return `\u0001${strings.length - 1}\u0002`; });
  s = s.replace(/\/\*[\s\S]*?\*\//g, '');
  s = s.replace(/\s+/g, ' ');
  s = s.replace(/\s*([{}:;,>~+])\s*/g, '$1');
  s = s.replace(/;}/g, '}').replace(/:\s*0(px|em|rem|%|vh|vw|s|ms)\b/g, ':0');
  s = s.trim();
  s = s.replace(/\u0001(\d+)\u0002/g, (_, i) => strings[Number(i)]);
  return { css: s, originalSize: input.length, minifiedSize: s.length, savingPercent: round2((1 - s.length / input.length) * 100) };
}

export function minifyJs(js) {
  const input = String(js || '');
  if (!input.trim()) throw new Error('Paste some JavaScript first.');
  // Small tokenizer so strings, regex literals and ASI newlines survive.
  const tokens = [];
  let i = 0; let pendingNewline = false;
  const regexAllowedAfterWord = new Set(['return', 'typeof', 'case', 'delete', 'void', 'in', 'instanceof', 'new', 'do', 'else', 'yield', 'await', 'throw']);
  const push = (type, value) => { tokens.push({ type, value, newlineBefore: pendingNewline }); pendingNewline = false; };
  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) { if (ch === '\n') pendingNewline = true; i += 1; continue; }
    if (ch === '/' && input[i + 1] === '/') { while (i < input.length && input[i] !== '\n') i += 1; continue; }
    if (ch === '/' && input[i + 1] === '*') {
      const end = input.indexOf('*/', i + 2);
      const body = input.slice(i, end === -1 ? input.length : end + 2);
      if (body.includes('\n')) pendingNewline = true;
      i = end === -1 ? input.length : end + 2; continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      let j = i + 1;
      while (j < input.length) {
        if (input[j] === '\\') { j += 2; continue; }
        if (input[j] === ch) { j += 1; break; }
        if (ch !== '`' && input[j] === '\n') break;
        j += 1;
      }
      push('string', input.slice(i, j)); i = j; continue;
    }
    const prev = tokens[tokens.length - 1];
    const regexAllowed = !prev
      || (prev.type === 'word' && regexAllowedAfterWord.has(prev.value))
      || (prev.type === 'punct' && ![')', ']', '}', '++', '--'].includes(prev.value));
    if (ch === '/' && regexAllowed) {
      let j = i + 1; let inClass = false; let closed = false;
      while (j < input.length) {
        const c = input[j];
        if (c === '\\') { j += 2; continue; }
        if (c === '[') inClass = true;
        else if (c === ']') inClass = false;
        else if (c === '/' && !inClass) { closed = true; j += 1; break; }
        else if (c === '\n') break;
        j += 1;
      }
      if (closed) {
        while (j < input.length && /[a-z]/i.test(input[j])) j += 1;
        push('regex', input.slice(i, j)); i = j; continue;
      }
    }
    const word = input.slice(i).match(/^[A-Za-z_$][A-Za-z0-9_$]*/);
    if (word) { push('word', word[0]); i += word[0].length; continue; }
    const number = input.slice(i).match(/^(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|(?:\d[\d_]*)?\.\d[\d_]*(?:[eE][+-]?\d+)?|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?)n?/);
    if (number && /[0-9.]/.test(ch)) { push('number', number[0]); i += number[0].length; continue; }
    const punct = ['>>>=', '...', '===', '!==', '**=', '<<=', '>>=', '&&=', '||=', '??=', '>>>', '=>', '++', '--', '&&', '||', '??', '?.', '**', '<<', '>>', '<=', '>=', '==', '!=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^='].find((op) => input.startsWith(op, i)) || ch;
    push('punct', punct); i += punct.length;
  }
  const canEnd = (tok) => tok && (['word', 'number', 'string', 'regex'].includes(tok.type) || [')', ']', '}', '++', '--'].includes(tok.value));
  const continuation = new Set(['.', ',', ')', ']', '}', ';', ':', '?', '?.', '(', '[', '`']);
  let out = '';
  for (let k = 0; k < tokens.length; k += 1) {
    const tok = tokens[k]; const prev = tokens[k - 1];
    if (prev) {
      const asiKeyword = prev.type === 'word' && ['return', 'throw', 'break', 'continue', 'yield'].includes(prev.value);
      const hazard = tok.newlineBefore && canEnd(prev)
        && (asiKeyword || (!continuation.has(tok.value) && tok.type !== 'punct' || ['(', '[', '`', '+', '-', '/', '++', '--'].includes(tok.value) || tok.type === 'regex'));
      if (tok.newlineBefore && asiKeyword) out += '\n';
      else if (hazard && !['else', 'catch', 'finally', 'while'].includes(tok.value)) out += '\n';
      else {
        const wordLike = (x) => ['word', 'number'].includes(x.type);
        const needSpace = (wordLike(prev) && (wordLike(tok) || tok.type === 'regex'))
          || (prev.type === 'regex' && wordLike(tok))
          || (prev.value.endsWith('+') && tok.value.startsWith('+'))
          || (prev.value.endsWith('-') && tok.value.startsWith('-'))
          || (prev.value.endsWith('/') && (tok.value.startsWith('/') || tok.value.startsWith('*')))
          || (prev.type === 'number' && tok.value === '.')
          || (prev.value === '?' && tok.type === 'number' && tok.value.startsWith('.'))
          || (prev.value === '<' && tok.value === '!');
        if (needSpace) out += ' ';
      }
    }
    out += tok.value;
  }
  const s = out.replace(/;}/g, '}').trim();
  return { js: s, originalSize: input.length, minifiedSize: s.length, savingPercent: round2((1 - s.length / input.length) * 100) };
}

export function sitemapXml({ baseUrl, paths = '' } = {}) {
  const rawBase = String(baseUrl || '').trim().replace(/\/$/, '');
  if (!rawBase) throw new Error('Enter your website address, for example https://example.com.');
  let base;
  try { base = new URL(/^https?:\/\//i.test(rawBase) ? rawBase : `https://${rawBase}`); }
  catch { throw new Error('That website address does not look valid.'); }
  const list = String(paths).split('\n').map((p) => p.trim()).filter(Boolean);
  const urls = [...new Set(['/', ...list])].map((path) => {
    try { return new URL(path, `${base.origin}/`).toString(); }
    catch { throw new Error(`Could not read the path "${path}".`); }
  });
  if (urls.length > 50000) throw new Error('A sitemap can hold at most 50,000 URLs.');
  const escape = (u) => u.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const xml = ['<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map((u) => `  <url><loc>${escape(u)}</loc></url>`),
    '</urlset>'].join('\n');
  return { xml, count: urls.length };
}

export function htaccessFile({ forceHttps = true, wwwMode = 'none', gzip = true, cache = true, denyListing = true } = {}) {
  const blocks = ['# Generated with FreeFixBox. Test on a staging copy first.'];
  if (denyListing) blocks.push('Options -Indexes');
  if (forceHttps || wwwMode !== 'none') {
    const lines = ['RewriteEngine On'];
    if (forceHttps) {
      lines.push('RewriteCond %{HTTPS} off', 'RewriteRule ^(.*)$ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]');
    }
    if (wwwMode === 'www') {
      lines.push('RewriteCond %{HTTP_HOST} !^www\\. [NC]', 'RewriteRule ^(.*)$ https://www.%{HTTP_HOST}%{REQUEST_URI} [L,R=301]');
    } else if (wwwMode === 'nonwww') {
      lines.push('RewriteCond %{HTTP_HOST} ^www\\.(.+)$ [NC]', 'RewriteRule ^(.*)$ https://%1%{REQUEST_URI} [L,R=301]');
    }
    blocks.push(lines.join('\n'));
  }
  if (gzip) {
    blocks.push(['<IfModule mod_deflate.c>',
      '  AddOutputFilterByType DEFLATE text/html text/css text/javascript application/javascript application/json image/svg+xml',
      '</IfModule>'].join('\n'));
  }
  if (cache) {
    blocks.push(['<IfModule mod_expires.c>',
      '  ExpiresActive On',
      '  ExpiresByType image/jpeg "access plus 1 year"',
      '  ExpiresByType image/png "access plus 1 year"',
      '  ExpiresByType image/webp "access plus 1 year"',
      '  ExpiresByType text/css "access plus 1 month"',
      '  ExpiresByType application/javascript "access plus 1 month"',
      '</IfModule>'].join('\n'));
  }
  return `${blocks.join('\n\n')}\n`;
}

export function gstCalculator(amount, rate = 18, mode = 'add') {
  const value = num(amount, 'amount');
  const percent = num(rate, 'tax rate');
  if (value < 0) throw new Error('Amount cannot be negative.');
  if (percent < 0 || percent > 100) throw new Error('Tax rate must be between 0 and 100 percent.');
  if (mode === 'add') {
    const tax = round2((value * percent) / 100);
    return { base: round2(value), tax, total: round2(value + tax), rate: percent };
  }
  if (mode === 'remove') {
    const base = round2(value / (1 + percent / 100));
    return { base, tax: round2(value - base), total: round2(value), rate: percent };
  }
  throw new Error('Choose whether tax is added on top or already included.');
}

export function loanCalculator(principal, annualRate, years) {
  const p = num(principal, 'loan amount');
  const rate = num(annualRate, 'interest rate');
  const term = num(years, 'loan term in years');
  if (p <= 0) throw new Error('Loan amount must be more than zero.');
  if (rate < 0 || rate > 100) throw new Error('Interest rate must be between 0 and 100 percent.');
  if (term <= 0 || term > 50) throw new Error('Loan term must be between 1 and 50 years.');
  const months = Math.round(term * 12);
  const monthlyRate = rate / 1200;
  const monthly = monthlyRate === 0 ? p / months
    : (p * monthlyRate * (1 + monthlyRate) ** months) / ((1 + monthlyRate) ** months - 1);
  let balance = p; let totalInterest = 0;
  const yearly = [];
  for (let m = 1; m <= months; m += 1) {
    const interest = balance * monthlyRate;
    totalInterest += interest;
    balance = Math.max(0, balance + interest - monthly);
    if (m % 12 === 0 || m === months) yearly.push({ year: Math.ceil(m / 12), balance: round2(balance) });
  }
  return {
    monthly: round2(monthly), months,
    totalPaid: round2(monthly * months), totalInterest: round2(totalInterest), yearly,
  };
}

export function screenPpi(width, height, diagonalInches) {
  const w = num(width, 'width in pixels');
  const h = num(height, 'height in pixels');
  const d = num(diagonalInches, 'screen size in inches');
  if (w <= 0 || h <= 0 || d <= 0) throw new Error('Width, height and screen size must all be more than zero.');
  const diagonalPx = Math.hypot(w, h);
  const ppi = diagonalPx / d;
  return {
    ppi: round2(ppi), megapixels: round2((w * h) / 1000000),
    dotPitchMm: round2(25.4 / ppi), aspectRatio: round2(w / h),
  };
}

export const SOCIAL_SIZES = [
  { name: 'Instagram post (square)', width: 1080, height: 1080 },
  { name: 'Instagram portrait post', width: 1080, height: 1350 },
  { name: 'Instagram story / reel', width: 1080, height: 1920 },
  { name: 'WhatsApp profile photo', width: 500, height: 500 },
  { name: 'WhatsApp status', width: 1080, height: 1920 },
  { name: 'YouTube thumbnail', width: 1280, height: 720 },
  { name: 'YouTube banner', width: 2560, height: 1440 },
  { name: 'Facebook post', width: 1200, height: 630 },
  { name: 'Facebook cover', width: 1640, height: 924 },
  { name: 'LinkedIn post', width: 1200, height: 627 },
  { name: 'LinkedIn banner', width: 1584, height: 396 },
  { name: 'X (Twitter) post', width: 1600, height: 900 },
  { name: 'TikTok video cover', width: 1080, height: 1920 },
  { name: 'Pinterest pin', width: 1000, height: 1500 },
];

export function checkSocialSize(width, height) {
  const w = num(width, 'image width');
  const h = num(height, 'image height');
  if (w <= 0 || h <= 0) throw new Error('Enter the image width and height in pixels.');
  const ratio = w / h;
  const matches = SOCIAL_SIZES
    .map((size) => ({
      ...size,
      exact: size.width === w && size.height === h,
      ratioDiff: Math.abs(size.width / size.height - ratio),
      bigEnough: w >= size.width && h >= size.height,
    }))
    .sort((a, b) => a.ratioDiff - b.ratioDiff)
    .slice(0, 5)
    .map(({ ratioDiff, ...rest }) => rest);
  return { width: w, height: h, aspectRatio: round2(ratio), megapixels: round2((w * h) / 1000000), matches };
}
