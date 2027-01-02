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

export function readability(text, { audience = 'general' } = {}) {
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
  const sentenceTexts = clean.split(/[.!?]+(?=\s|$)/).map((x) => x.trim()).filter(Boolean);
  const longSentences = sentenceTexts.filter((x) => (x.match(/[A-Za-z][A-Za-z'-]*/g) || []).length > 20).length;
  const paragraphs = clean.split(/\n\s*\n/).filter((x) => x.trim()).length;
  const targets = { general: 8, blog: 7, school: 6, academic: 12 };
  if (!(audience in targets)) throw new Error('Choose general, blog, school or academic audience.');
  const targetGrade = targets[audience];
  const gradeLevel = Math.max(0, grade);
  return {
    words: words.length, sentences, syllables, complexWords: complex,
    wordsPerSentence: round2(wordsPerSentence), syllablesPerWord: round2(syllablesPerWord),
    flesch, grade: gradeLevel, level,
    paragraphs, characters: clean.length,
    avgWordLength: round2(words.join('').length / words.length),
    complexPercent: round2((complex / words.length) * 100),
    longSentences,
    readingMinutes: Math.max(1, Math.ceil(words.length / 200)),
    gunningFog: round2(0.4 * (wordsPerSentence + 100 * (complex / words.length))),
    audience, targetGrade, meetsTarget: gradeLevel <= targetGrade,
  };
}

/* ---------------- Keyword density ---------------- */

const STOP_WORDS = new Set('a an and are as at be but by for from has have in is it its of on or that the their they this to was were will with you your i we he she them his her not no do does if so than then there these those into over under about after before between through during each other some such only own same too very can just should now'.split(' '));

export function keywordDensity(text, phrase = '', { excludeStopWords = false, ngram = 1, limit = 15 } = {}) {
  const clean = String(text || '').trim();
  const words = clean.toLowerCase().match(/[a-z0-9][a-z0-9'-]*/g) || [];
  if (!words.length) throw new Error('Paste some text first.');
  const n = Number(ngram);
  if (![1, 2, 3].includes(n)) throw new Error('Choose single words, 2-word phrases or 3-word phrases.');
  const max = Math.min(50, Math.max(1, Math.floor(Number(limit) || 15)));
  const counts = new Map();
  for (let i = 0; i + n <= words.length; i += 1) {
    const gram = words.slice(i, i + n);
    if (excludeStopWords && gram.every((w) => STOP_WORDS.has(w))) continue;
    if (excludeStopWords && n === 1 && STOP_WORDS.has(gram[0])) continue;
    const key = gram.join(' ');
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  if (!counts.size) throw new Error('No words left after removing common words. Turn that option off or paste more text.');
  const top = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, max)
    // Overlapping phrases in repetitive text would otherwise pass 100%.
    .map(([word, count]) => ({ word, count, percent: round2(Math.min(100, ((count * n) / words.length) * 100)) }));
  let phraseResult = null;
  const p = String(phrase || '').trim().toLowerCase();
  if (p) {
    const escaped = p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const matches = clean.toLowerCase().match(new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, 'g')) || [];
    const phraseWords = p.split(/\s+/).length;
    phraseResult = {
      phrase: p, count: matches.length,
      percent: round2(Math.min(100, ((matches.length * phraseWords) / words.length) * 100)),
    };
  }
  return { totalWords: words.length, uniqueWords: new Set(words).size, top, phrase: phraseResult, ngram: n, excludeStopWords: Boolean(excludeStopWords) };
}

/* ---------------- HTML to Markdown (basic, honest) ---------------- */

function decodeEntities(s) {
  return s
    .replace(/&nbsp;/gi, ' ').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/gi, '&');
}

export function htmlToMarkdown(html, { linkStyle = 'inline', bullet = '-', keepImages = true } = {}) {
  if (!['inline', 'reference', 'strip'].includes(linkStyle)) throw new Error('Choose inline, reference or text-only links.');
  if (!['-', '*', '+'].includes(bullet)) throw new Error('Choose -, * or + for list bullets.');
  let s = String(html || '').trim();
  if (!s) throw new Error('Paste some HTML first.');
  s = s.replace(/<!--[\s\S]*?-->/g, '');
  s = s.replace(/<(script|style|head|noscript)[\s\S]*?<\/\1>/gi, '');
  const references = [];
  s = s.replace(/<table[^>]*>([\s\S]*?)<\/table>/gi, (_, table) => {
    const rows = [...table.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((row) =>
      [...row[1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((cell) =>
        decodeEntities(cell[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()).replace(/\|/g, '\\|')));
    if (!rows.length || !rows[0].length) return '\n\n';
    const width = Math.max(...rows.map((r) => r.length));
    const pad = (r) => [...r, ...Array(width - r.length).fill('')];
    const lines = [`| ${pad(rows[0]).join(' | ')} |`, `| ${Array(width).fill('---').join(' | ')} |`,
      ...rows.slice(1).map((r) => `| ${pad(r).join(' | ')} |`)];
    return `\n\n${lines.join('\n')}\n\n`;
  });
  s = s.replace(/<pre[^>]*>([\s\S]*?)<\/pre>/gi, (_, code) =>
    `\n\n\`\`\`\n${decodeEntities(code.replace(/<[^>]+>/g, '')).trim()}\n\`\`\`\n\n`);
  s = s.replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, (_, level, inner) =>
    `\n\n${'#'.repeat(Number(level))} ${inner.replace(/<[^>]+>/g, '').trim()}\n\n`);
  s = s.replace(/<img[^>]*>/gi, (tag) => {
    const src = (tag.match(/src\s*=\s*"([^"]*)"/i) || tag.match(/src\s*=\s*'([^']*)'/i) || [])[1] || '';
    const alt = (tag.match(/alt\s*=\s*"([^"]*)"/i) || tag.match(/alt\s*=\s*'([^']*)'/i) || [])[1] || '';
    if (!keepImages) return alt;
    return src ? `![${alt}](${src})` : '';
  });
  const link = (_, href, inner) => {
    const label = inner.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() || href;
    if (linkStyle === 'strip') return label;
    if (linkStyle === 'reference') {
      let idx = references.indexOf(href);
      if (idx === -1) { references.push(href); idx = references.length - 1; }
      return `[${label}][${idx + 1}]`;
    }
    return `[${label}](${href})`;
  };
  // Emphasis first, so a bold link keeps its ** inside the label.
  s = s.replace(/<(strong|b)[^>]*>([\s\S]*?)<\/\1>/gi, '**$2**');
  s = s.replace(/<(em|i)[^>]*>([\s\S]*?)<\/\1>/gi, '*$2*');
  s = s.replace(/<a[^>]*href\s*=\s*"([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, link);
  s = s.replace(/<a[^>]*href\s*=\s*'([^']*)'[^>]*>([\s\S]*?)<\/a>/gi, link);
  s = s.replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, (_, code) => `\`${decodeEntities(code.replace(/<[^>]+>/g, ''))}\``);
  s = s.replace(/<ol\b([^>]*)>([\s\S]*?)<\/ol>/gi, (_, attrs, inner) => {
    const start = (attrs.match(/start\s*=\s*["'](\d+)["']/i) || [])[1];
    let n = Number(start || 1);
    return inner.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_li, item) => `\n${n++}. ${item.replace(/<[^>]+>/g, '').trim()}`);
  });
  s = s.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_, inner) => `\n${bullet} ${inner.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()}`);
  s = s.replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (_, inner) =>
    `\n\n${inner.replace(/<[^>]+>/g, '').trim().split('\n').map((l) => `> ${l.trim()}`).join('\n')}\n\n`);
  s = s.replace(/<br\s*\/?>/gi, '\n');
  s = s.replace(/<hr\s*\/?>/gi, '\n\n---\n\n');
  s = s.replace(/<\/(p|div|section|article|ul|ol|table|tr)>/gi, '\n\n');
  s = s.replace(/<[^>]+>/g, '');
  s = decodeEntities(s);
  const out = s.split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trimEnd()).join('\n')
    .replace(/\n{3,}/g, '\n\n').trim();
  return references.length ? `${out}\n\n${references.map((href, i) => `[${i + 1}]: ${href}`).join('\n')}` : out;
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

export function formatInstagramCaption(text, { separateHashtags = true, mode, lineBreak = 'braille' } = {}) {
  const placement = mode || (separateHashtags ? 'separate' : 'keep');
  if (!['separate', 'keep', 'remove'].includes(placement)) throw new Error('Choose separate, keep in place or remove hashtags.');
  if (!['braille', 'dot', 'none'].includes(lineBreak)) throw new Error('Choose a blank-line style.');
  const clean = String(text || '').replace(/\r\n/g, '\n').trim();
  if (!clean) throw new Error('Write or paste your caption first.');
  let body = clean;
  let hashtagBlock = '';
  if (placement === 'separate') {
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
  if (placement === 'remove') body = body.replace(/#[\p{L}\p{N}_]+/gu, '').replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  // Instagram collapses blank lines; a braille blank keeps the gap visible.
  const gap = lineBreak === 'braille' ? '\n\u2800\n' : lineBreak === 'dot' ? '\n.\n' : '\n\n';
  const spaced = body.replace(/\n{2,}/g, gap);
  const result = hashtagBlock ? `${spaced}${gap}${hashtagBlock}` : spaced;
  const hashtags = (result.match(/#[\p{L}\p{N}_]+/gu) || []).length;
  const mentions = (result.match(/@[\p{L}\p{N}._]+/gu) || []).length;
  return {
    text: result, characters: [...result].length, hashtags, mentions,
    lines: result ? result.split('\n').length : 0,
    overLimit: [...result].length > 2200, overHashtagLimit: hashtags > 30,
  };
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

export function formatSql(sql, { keywordCase = 'upper', indent = 2, columnsPerLine = true } = {}) {
  const input = String(sql || '').trim();
  if (!input) throw new Error('Paste a SQL query first.');
  if (!['upper', 'lower'].includes(keywordCase)) throw new Error('Choose uppercase or lowercase keywords.');
  const pad = ' '.repeat(Math.min(8, Math.max(0, Math.floor(Number(indent) || 0))));
  const strings = [];
  // Park quoted text and comments first. Collapsing whitespace would turn a
  // -- line comment into a comment over the rest of the query.
  let s = input.replace(/'(?:[^']|'')*'|"(?:[^"]|"")*"|`[^`]*`|--[^\n]*|\/\*[\s\S]*?\*\//g,
    (m) => { strings.push(m); return `\u0001${strings.length - 1}\u0002`; });
  s = s.replace(/\s+/g, ' ').trim();
  const keywords = ['SELECT', 'WHERE', 'GROUP BY', 'HAVING', 'ORDER BY', 'LIMIT', 'OFFSET',
    'INNER JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'FULL JOIN', 'ON', 'UNION ALL',
    'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM', 'CREATE TABLE', 'AND', 'OR',
    // Single words last, and never when they are the second half of a phrase
    // above (INNER JOIN, DELETE FROM, UNION ALL).
    'FROM', 'JOIN', 'UNION'];
  for (const kw of keywords) {
    const guard = kw === 'JOIN' ? '(?<!\\b(?:INNER|LEFT|RIGHT|FULL)\\s)'
      : kw === 'FROM' ? '(?<!\\bDELETE\\s)'
        : kw === 'UNION' ? '(?!\\s+ALL\\b)' : '';
    s = s.replace(new RegExp(`${guard}\\b${kw.replace(' ', '\\s+')}\\b`, 'gi'), `\n${kw}`);
  }
  s = s.replace(/^\n/, '');
  // Indent comma lists inside the SELECT line.
  s = s.split('\n').map((line) => {
    if (line.startsWith('SELECT ')) {
      const cols = line.slice(7).split(',').map((c) => c.trim()).filter(Boolean);
      return columnsPerLine && cols.length > 1 ? `SELECT\n${pad}${cols.join(`,\n${pad}`)}` : line;
    }
    if (/^(AND|OR) /.test(line)) return `${pad}${line}`;
    return line;
  }).join('\n');
  if (keywordCase === 'lower') {
    s = s.replace(/^(\s*)(SELECT|FROM|WHERE|GROUP BY|HAVING|ORDER BY|LIMIT|OFFSET|INNER JOIN|LEFT JOIN|RIGHT JOIN|FULL JOIN|JOIN|ON|UNION ALL|UNION|INSERT INTO|VALUES|UPDATE|SET|DELETE FROM|CREATE TABLE|AND|OR)\b/gm,
      (_, pad2, kw) => pad2 + kw.toLowerCase());
  }
  s = s.replace(/\n{2,}/g, '\n');
  s = s.replace(/\u0001(\d+)\u0002/g, (_, i) => strings[Number(i)]);
  return s.split('\n').map((l) => l.trimEnd()).join('\n').trim();
}

/* ---------------- XML formatter ---------------- */

export function formatXml(xml, { indent = 2, minify = false } = {}) {
  const input = String(xml || '').trim();
  if (!input) throw new Error('Paste some XML first.');
  const unit = indent === 'tab' ? '\t' : ' '.repeat(Math.min(8, Math.max(0, Math.floor(Number(indent) || 0))));
  const tokens = input.match(/<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<!DOCTYPE[^>]*>|<!\[CDATA\[[\s\S]*?\]\]>|<(?:[^>"']|"[^"]*"|'[^']*')+>|[^<]+/gi) || [];
  const lines = [];
  const stack = [];
  let depth = 0;
  for (const raw of tokens) {
    const token = raw.trim();
    if (!token) continue;
    if (token.startsWith('<?') || token.startsWith('<!--') || /^<!DOCTYPE/i.test(token) || token.startsWith('<![CDATA[')) {
      lines.push(`${unit.repeat(depth)}${token}`); continue;
    }
    if (token.startsWith('</')) {
      const name = token.slice(2, -1).trim();
      const open = stack.pop();
      if (open !== name) throw new Error(`Tag mismatch: expected </${open || '?'}> but found </${name}>.`);
      depth = Math.max(0, depth - 1);
      const last = lines[lines.length - 1] || '';
      if (last.trimStart().startsWith(`<${name}`) && !last.trimEnd().endsWith('>')) {
        lines[lines.length - 1] += token;
      } else {
        lines.push(`${unit.repeat(depth)}${token}`);
      }
      continue;
    }
    if (token.startsWith('<')) {
      const name = (token.match(/^<\s*([A-Za-z_][\w:.-]*)/) || [])[1];
      if (!name) throw new Error('That does not look like valid XML.');
      lines.push(`${unit.repeat(depth)}${token}`);
      if (!token.endsWith('/>')) { stack.push(name); depth += 1; }
      continue;
    }
    // Keep the text exactly as written, including its spaces, so mixed
    // content like <p>Hello <b>world</b> again</p> keeps its word gaps.
    if (lines.length) lines[lines.length - 1] += raw;
    else lines.push(token);
  }
  if (stack.length) throw new Error(`Unclosed tag: <${stack[stack.length - 1]}> has no closing tag.`);
  if (minify) {
    // Drop only whitespace that sits between tags; text keeps its spacing.
    return tokens.filter((t) => t.trim() !== '').join('');
  }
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

export function yamlToJson(text, { indent = 2, sortKeys = false } = {}) {
  const raw = String(text || '');
  if (!raw.trim()) throw new Error('Paste some YAML first.');
  if (/\t/.test(raw)) throw new Error('YAML does not allow tab indentation. Replace tabs with spaces.');
  if (/^\s*(---|\.\.\.)/m.test(raw)) throw new Error('Multiple YAML documents are not supported here. Paste one document at a time.');
  // Anchors and aliases sit in value position ("key: &name value", "- *name").
  // A URL query like ?a=1&b=2 or a plain "*bold*" word is not an anchor.
  if (/(?:^|[\s:\-[{,])[&*][A-Za-z0-9_-]+(?=[\s\]}]|$)/m.test(raw) || /(?:^|[\s:\-[{,])!!\w+/m.test(raw)) {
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
  let result = parseBlock(lines[0].indent);
  if (pos < lines.length) throw new Error(`Could not read line "${lines[pos].content}". Check the indentation.`);
  if (sortKeys) {
    const sort = (v) => Array.isArray(v) ? v.map(sort)
      : v && typeof v === 'object'
        ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sort(v[k])])) : v;
    result = sort(result);
  }
  const spaces = indent === 'compact' ? 0 : Math.min(8, Math.max(0, Math.floor(Number(indent) || 0)));
  return JSON.stringify(result, null, spaces || undefined);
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

export function gradeCalculator(rows = [], { mode = 'weighted', target = '' } = {}) {
  if (!['weighted', 'simple'].includes(mode)) throw new Error('Choose weighted or simple average.');
  const clean = [];
  (rows || []).forEach((r, i) => {
    const hasScore = r && String(r.score ?? '').trim() !== '';
    const hasWeight = r && String(r.weight ?? '').trim() !== '';
    if (!hasScore && !hasWeight) return;
    if (!hasScore) throw new Error(`Subject ${i + 1} has a weight but no score. Add the score or clear the row.`);
    if (mode === 'weighted' && !hasWeight) {
      throw new Error(`Subject ${i + 1} has a score but no weight. Add its weight or clear the row.`);
    }
    clean.push({ row: r, index: i });
  });
  if (!clean.length) throw new Error(mode === 'simple'
    ? 'Add at least one subject with a score.'
    : 'Add at least one subject with a score and weight.');
  let weighted = 0; let totalWeight = 0;
  const subjects = clean.map(({ row: r, index: i }) => {
    const score = num(r.score, `score for row ${i + 1}`);
    const weight = mode === 'simple' ? 1 : num(r.weight, `weight for row ${i + 1}`);
    if (score < 0 || score > 100) throw new Error('Scores are percentages, so each one must be between 0 and 100.');
    if (weight <= 0) throw new Error('Each weight must be more than zero.');
    weighted += score * weight; totalWeight += weight;
    return { name: String(r.name || `Subject ${i + 1}`).trim() || `Subject ${i + 1}`, score, weight, grade: letterGrade(score) };
  });
  const rawPercent = mode === 'simple'
    ? subjects.reduce((sum, x) => sum + x.score, 0) / subjects.length
    : weighted / totalWeight;
  const percent = round2(rawPercent);
  const hasTarget = String(target ?? '').trim() !== '';
  const targetPercent = hasTarget ? num(target, 'target percentage') : null;
  if (hasTarget && (targetPercent < 0 || targetPercent > 100)) throw new Error('Target must be between 0 and 100 percent.');
  return {
    percent, grade: letterGrade(percent), totalWeight, subjects, mode,
    target: targetPercent,
    // Compare before rounding: 79.996 displays as 80 but has not met an 80 target.
    meetsTarget: hasTarget ? rawPercent >= targetPercent : null,
    gap: hasTarget ? round2(rawPercent - targetPercent) : null,
  };
}

/* ---------------- Citation generator (APA and MLA basics) ---------------- */

const splitAuthor = (name) => {
  // Accept "First Last" and the inverted "Last, First" form.
  const trimmed = name.trim();
  if (trimmed.includes(',')) {
    const [last, ...rest] = trimmed.split(',').map((p) => p.trim()).filter(Boolean);
    return { last, given: rest.join(' ').split(/\s+/).filter(Boolean) };
  }
  const parts = trimmed.split(/\s+/);
  return { last: parts[parts.length - 1], given: parts.slice(0, -1) };
};
const initialsOf = (given) => given
  .map((p) => p.split('-').filter(Boolean).map((h) => `${h[0].toUpperCase()}.`).join('-'))
  .join(' ');

function apaAuthors(authors) {
  const formatted = authors.map((name) => {
    const { last, given } = splitAuthor(name);
    if (!given.length) return last;
    return `${last}, ${initialsOf(given)}`;
  });
  if (formatted.length === 1) return formatted[0];
  return `${formatted.slice(0, -1).join(', ')}, & ${formatted[formatted.length - 1]}`;
}

function mlaAuthors(authors) {
  if (!authors.length) return '';
  const { last, given } = splitAuthor(authors[0]);
  const firstFormatted = given.length ? `${last}, ${given.join(' ')}` : last;
  if (authors.length === 1) return firstFormatted;
  if (authors.length === 2) {
    const second = splitAuthor(authors[1]);
    return `${firstFormatted}, and ${[...second.given, second.last].join(' ')}`;
  }
  return `${firstFormatted}, et al.`;
}

export function citation({ type = 'book', authors = '', title = '', year = '', publisher = '', url = '', journal = '', volume = '', issue = '', pages = '', doi = '' } = {}) {
  const authorList = String(authors).split(/;|\n/).map((a) => a.trim()).filter(Boolean);
  const t = String(title).trim();
  if (!authorList.length) throw new Error('Add at least one author, like "Ahmed Memon". Separate authors with semicolons.');
  if (!t) throw new Error('Add the title of the book, article or page.');
  const y = String(year).trim();
  if (type !== 'website' && !/^\d{4}$/.test(y)) throw new Error('Add a four digit year, for example 2024.');
  if (y && !/^\d{4}$/.test(y)) throw new Error('Add a four digit year, for example 2024, or leave it empty.');
  if (y && (Number(y) < 1000 || Number(y) > new Date().getFullYear() + 1)) throw new Error('That year does not look right. Check it and try again.');
  const cleanDoi = String(doi).trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').replace(/^doi:\s*/i, '');
  if (cleanDoi && !/^10\.\d{4,9}\/\S+$/.test(cleanDoi)) throw new Error('That DOI does not look right. It usually starts with 10. followed by a slash.');
  if (type === 'website' && String(url).trim()) {
    try { new URL(/^https?:\/\//i.test(String(url).trim()) ? String(url).trim() : `https://${String(url).trim()}`); }
    catch { throw new Error('That page URL does not look valid.'); }
  }
  const cleanTitle = t.replace(/\.+$/, '');
  const sentenceTitle = cleanTitle.charAt(0).toUpperCase() + cleanTitle.slice(1);
  const stripDot = (v) => String(v).trim().replace(/\.+$/, '');
  let apa; let mla;
  if (type === 'book') {
    if (!String(publisher).trim()) throw new Error('Add the publisher for a book citation.');
    apa = `${apaAuthors(authorList)} (${y}). ${sentenceTitle}. ${stripDot(publisher)}.`;
    mla = `${mlaAuthors(authorList)}. ${cleanTitle}. ${stripDot(publisher)}, ${y}.`;
  } else if (type === 'journal') {
    if (!String(journal).trim()) throw new Error('Add the journal name for a journal citation.');
    const vol = String(volume).trim(); const pg = String(pages).trim(); const iss = String(issue).trim();
    apa = `${apaAuthors(authorList)} (${y}). ${sentenceTitle}. ${stripDot(journal)}${vol ? `, ${vol}` : ''}${iss ? `(${iss})` : ''}${pg ? `, ${pg}` : ''}.${cleanDoi ? ` https://doi.org/${cleanDoi}` : ''}`;
    mla = `${mlaAuthors(authorList)}. "${t}." ${String(journal).trim()}${vol ? `, vol. ${vol}` : ''}${iss ? `, no. ${iss}` : ''}, ${y}${pg ? `, pp. ${pg}` : ''}${cleanDoi ? `, doi:${cleanDoi}` : ''}.`;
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

export function convertTimeZone({ dateTime, fromZone, toZone, hour12 = true } = {}) {
  const match = String(dateTime || '').match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
  if (!match) throw new Error('Pick a date and time first.');
  for (const zone of [fromZone, toZone]) {
    try { new Intl.DateTimeFormat('en-US', { timeZone: zone }); }
    catch { throw new Error(`"${zone}" is not a recognised time zone.`); }
  }
  const [, y, mo, d, h, mi] = match.map(Number);
  const wallAsUtc = Date.UTC(y, mo - 1, d, h, mi);
  const check = new Date(wallAsUtc);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d
    || check.getUTCHours() !== h || check.getUTCMinutes() !== mi) {
    throw new Error('That date does not exist. Check the day and month.');
  }
  let utc = wallAsUtc - zoneOffsetMs(new Date(wallAsUtc), fromZone);
  utc = wallAsUtc - zoneOffsetMs(new Date(utc), fromZone);
  const instant = new Date(utc);
  // A wall time inside a spring-forward gap does not exist in that zone.
  // Detect it by converting back: the wall clock reading would differ.
  const wallOf = (date) => date.getTime() + zoneOffsetMs(date, fromZone);
  if (wallOf(instant) !== wallAsUtc) {
    throw new Error('That time does not exist in the from time zone, because the clocks jump forward over it that day. Pick a time an hour earlier or later.');
  }
  // A wall time in the repeated fall-back hour happens twice. Keep the
  // first occurrence and say so, instead of silently choosing.
  let warning = '';
  for (const shift of [-3 * 3600000, 3 * 3600000]) {
    const otherOffset = zoneOffsetMs(new Date(utc + shift), fromZone);
    const alternative = wallAsUtc - otherOffset;
    if (alternative !== utc && wallOf(new Date(alternative)) === wallAsUtc) {
      warning = 'That local time happens twice that day because the clocks go back. This uses the first occurrence.';
      break;
    }
  }
  const format = (timeZone) => new Intl.DateTimeFormat('en-GB', {
    timeZone, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
    hour: 'numeric', minute: '2-digit', hour12: Boolean(hour12), timeZoneName: 'short',
  }).format(instant);
  const offsetLabel = (zone) => {
    const mins = Math.round(zoneOffsetMs(instant, zone) / 60000);
    const sign = mins < 0 ? '-' : '+';
    const abs = Math.abs(mins);
    return `UTC${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
  };
  const diffHours = round2((zoneOffsetMs(instant, toZone) - zoneOffsetMs(instant, fromZone)) / 3600000);
  return {
    from: format(fromZone), to: format(toZone), iso: instant.toISOString(), diffHours,
    fromOffset: offsetLabel(fromZone), toOffset: offsetLabel(toZone), warning,
  };
}

/* ---------------- Number base converter ---------------- */

export function numberBase(value, fromBase = 10, { group = false } = {}) {
  let raw = String(value || '').trim().replace(/[\s_]/g, '');
  const base = Number(fromBase);
  if (!raw) throw new Error('Enter a number first.');
  if (!Number.isInteger(base) || base < 2 || base > 36) throw new Error('Choose a base between 2 and 36.');
  let sign = '';
  if (raw.startsWith('-') || raw.startsWith('+')) { sign = raw[0] === '-' ? '-' : ''; raw = raw.slice(1); }
  if (base === 16) raw = raw.replace(/^0[xX]/, '');
  if (base === 2) raw = raw.replace(/^0[bB]/, '');
  if (base === 8) raw = raw.replace(/^0[oO]/, '');
  const [intPart, fracPart = '', ...extra] = raw.split('.');
  if (extra.length || (!intPart && !fracPart)) throw new Error('Enter a number with at most one decimal point.');
  const digits = '0123456789abcdefghijklmnopqrstuvwxyz';
  const digitValue = (ch) => {
    const digit = digits.indexOf(ch.toLowerCase());
    if (digit === -1 || digit >= base) throw new Error(`"${ch}" is not a valid digit in base ${base}.`);
    return digit;
  };
  let intValue = 0n;
  for (const ch of intPart || '0') intValue = intValue * BigInt(base) + BigInt(digitValue(ch));
  let fraction = 0;
  [...fracPart].forEach((ch, i) => { fraction += digitValue(ch) / base ** (i + 1); });
  const grouped = (text, size, sep = ' ') => {
    if (!group) return text;
    const [whole, frac] = text.split('.');
    const chunks = [];
    for (let i = whole.length; i > 0; i -= size) chunks.unshift(whole.slice(Math.max(0, i - size), i));
    return chunks.join(sep) + (frac ? `.${frac}` : '');
  };
  const render = (toBase, upper = false) => {
    let out = intValue.toString(toBase);
    if (fracPart) {
      let f = fraction; let fracDigits = '';
      for (let i = 0; i < 12 && f > 0; i += 1) {
        f *= toBase;
        const digit = Math.floor(f);
        fracDigits += digits[digit];
        f -= digit;
      }
      fracDigits = fracDigits.replace(/0+$/, '');
      if (fracDigits) out += `.${fracDigits}`;
    }
    if (upper) out = out.toUpperCase();
    const size = toBase === 2 ? 4 : toBase === 16 ? 2 : 3;
    return sign + grouped(out, size, toBase === 10 ? ',' : ' ');
  };
  return {
    binary: render(2), octal: render(8),
    decimal: render(10), hex: render(16, true),
  };
}

/* ---------------- Document scanner pixel enhance ---------------- */

export function scanEnhancePixels(data, width, height, { mode = 'grayscale', contrast = 40, threshold = 170 } = {}) {
  if (!data || data.length !== width * height * 4) throw new Error('The image data does not match its size.');
  if (!['grayscale', 'bw', 'colour'].includes(mode)) throw new Error('Choose a scan style: grayscale, black and white or colour.');
  const c = Math.max(-255, Math.min(255, Number(contrast) || 0));
  const level = Math.max(0, Math.min(255, Number.isFinite(Number(threshold)) ? Number(threshold) : 170));
  const out = new Uint8ClampedArray(data.length);
  const factor = (259 * (c + 255)) / (255 * (259 - c));
  for (let i = 0; i < data.length; i += 4) {
    // Composite transparency onto white paper first, so clear pixels scan
    // as blank paper instead of black.
    const a = data[i + 3] / 255;
    const px = [0, 1, 2].map((ch) => a * data[i + ch] + (1 - a) * 255);
    const gray = 0.299 * px[0] + 0.587 * px[1] + 0.114 * px[2];
    let v = factor * (gray - 128) + 128;
    if (mode === 'bw') v = v >= level ? 255 : 0; // contrast-adjusted value, so the contrast slider works in B&W too
    else if (mode === 'colour') {
      for (let ch = 0; ch < 3; ch += 1) out[i + ch] = factor * (px[ch] - 128) + 128;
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
  const needed = kind === 3 ? width * height * 4
    : kind === 2 ? width * height * 3
      : kind === 1 ? Math.ceil(width / 8) * height : 0;
  if (!data || data.length < needed) {
    throw new Error('That embedded image could not be read.');
  }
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
  // Protect decimals and common abbreviations so 3.14 and e.g. are not
  // read as sentence ends.
  const protectedText = clean
    .replace(/(\d)\.(\d)/g, '$1\u0001$2')
    .replace(/\b(e\.g|i\.e|etc|Mr|Mrs|Ms|Dr|Prof|Sr|Jr|vs)\./gi, (m) => m.replace(/\./g, '\u0001'));
  const sentences = (protectedText.match(/[^.!?]+[.!?]+["']?\s*|[^.!?]+$/g) || [protectedText])
    .map((sentence) => sentence.replace(/\u0001/g, '.'));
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
  // Accept parameters (data:image/png;charset=utf-8;base64,...) and
  // non-Base64 SVG data URLs (data:image/svg+xml;utf8,<svg...>).
  const match = raw.match(/^data:([^;,]+)?((?:;[^,]*?)?),([\s\S]*)$/);
  let mime = (match?.[1] || '').toLowerCase();
  const params = (match?.[2] || '').toLowerCase();
  const payload = match ? match[3] : raw;
  let binary; let base64;
  if (match && !params.includes(';base64')) {
    let text;
    try { text = decodeURIComponent(payload); } catch { text = payload; }
    const bytes = new TextEncoder().encode(text);
    binary = [...bytes].map((b) => String.fromCharCode(b)).join('');
    if (mime && mime !== 'image/svg+xml') {
      throw new Error('That data URL is not a Base64 image. Paste an image Base64 string instead.');
    }
  } else {
    const compact = payload.replace(/\s/g, '');
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(compact) || compact.length % 4 === 1) {
      throw new Error('That is not valid Base64. Check for missing or extra characters.');
    }
    // Normalise missing padding so the returned data URL is canonical.
    const padded = compact + '='.repeat((4 - (compact.length % 4)) % 4);
    try { binary = atob(padded); } catch { throw new Error('That is not valid Base64. Check for missing or extra characters.'); }
    base64 = padded;
  }
  if (!base64) {
    const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
    base64 = bytesToBase64(bytes);
  }
  const head = [...binary.slice(0, 16)].map((ch) => ch.charCodeAt(0));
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
  const extension = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg', 'image/bmp': 'bmp' }[mime];
  return { mime, base64, size: binary.length, extension, dataUrl: `data:${mime};base64,${base64}` };
}

export function minifyCss(css) {
  const input = String(css || '');
  if (!input.trim()) throw new Error('Paste some CSS first.');
  const strings = [];
  let s = input.replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, (m) => { strings.push(m); return `\u0001${strings.length - 1}\u0002`; });
  s = s.replace(/\/\*[\s\S]*?\*\//g, '');
  // Park calc-like functions: CSS requires spaces around + and - inside
  // calc(), so the general space removal below would break them. Scan once,
  // tracking bracket depth, so nested functions stay inside the outer one.
  const calcs = [];
  let parked = '';
  let i = 0;
  while (i < s.length) {
    const match = /^(calc|min|max|clamp)\(/i.exec(s.slice(i));
    if (match && (i === 0 || !/[\w-]/.test(s[i - 1]))) {
      let depth = 1;
      let j = i + match[0].length;
      while (j < s.length && depth > 0) {
        if (s[j] === '(') depth += 1;
        else if (s[j] === ')') depth -= 1;
        j += 1;
      }
      if (depth === 0) {
        const body = s.slice(i, j).replace(/\s+/g, ' ')
          .replace(/\s*([,*/])\s*/g, '$1').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')');
        calcs.push(body);
        parked += `\u0003${calcs.length - 1}\u0004`;
        i = j;
        continue;
      }
    }
    parked += s[i];
    i += 1;
  }
  s = parked;
  s = s.replace(/\s+/g, ' ');
  s = s.replace(/\s*([{}:;,>~+])\s*/g, '$1');
  s = s.replace(/;}/g, '}').replace(/:\s*0(px|em|rem|%|vh|vw|s|ms)\b/g, ':0');
  s = s.trim();
  s = s.replace(/\u0003(\d+)\u0004/g, (_, n) => calcs[Number(n)]);
  s = s.replace(/\u0001(\d+)\u0002/g, (_, n) => strings[Number(n)]);
  return { css: s, originalSize: input.length, minifiedSize: s.length, savingPercent: round2((1 - s.length / input.length) * 100) };
}
export function minifyJs(js, { comments = 'none', removeDebugger = false } = {}) {
  const input = String(js || '');
  if (!input.trim()) throw new Error('Paste some JavaScript first.');
  if (!['none', 'license', 'all'].includes(comments)) throw new Error('Choose which comments to keep.');
  const keptComments = [];
  // Small tokenizer so strings, regex literals and ASI newlines survive.
  const tokens = [];
  let i = 0; let pendingNewline = false;
  const regexAllowedAfterWord = new Set(['return', 'typeof', 'case', 'delete', 'void', 'in', 'instanceof', 'new', 'do', 'else', 'yield', 'await', 'throw']);
  const push = (type, value) => { tokens.push({ type, value, newlineBefore: pendingNewline }); pendingNewline = false; };
  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) { if (ch === '\n') pendingNewline = true; i += 1; continue; }
    if (ch === '/' && input[i + 1] === '/') {
      const start = i;
      while (i < input.length && input[i] !== '\n') i += 1;
      const body = input.slice(start, i);
      if (comments === 'all' || (comments === 'license' && /@license|@preserve|copyright/i.test(body))) keptComments.push(body);
      continue;
    }
    if (ch === '/' && input[i + 1] === '*') {
      const end = input.indexOf('*/', i + 2);
      if (end === -1) throw new Error('A /* comment is never closed. Add the missing */ and try again.');
      const body = input.slice(i, end + 2);
      if (comments === 'all' || (comments === 'license' && (body.startsWith('/*!') || /@license|@preserve|copyright/i.test(body)))) keptComments.push(body);
      if (body.includes('\n')) pendingNewline = true;
      i = end + 2; continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      let j = i + 1;
      while (j < input.length) {
        if (input[j] === '\\') { j += 2; continue; }
        if (input[j] === ch) { j += 1; break; }
        if (ch !== '`' && input[j] === '\n') break;
        j += 1;
      }
      if (j > input.length || input[j - 1] !== ch) throw new Error('A string is never closed. Check your quotes and try again.');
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
  let body = out.replace(/;}/g, '}').trim();
  if (removeDebugger) body = body.replace(/(^|[;{}])debugger;?/g, '$1').replace(/^debugger;?/, '');
  const s = keptComments.length ? `${keptComments.join('\n')}\n${body}` : body;
  const bytes = (text) => new TextEncoder().encode(text).length;
  return {
    js: s, originalSize: input.length, minifiedSize: s.length,
    originalBytes: bytes(input), minifiedBytes: bytes(s),
    savingPercent: round2((1 - s.length / input.length) * 100),
  };
}

export function sitemapXml({ baseUrl, paths = '', changefreq = '', priority = '', lastmod = '', includeHome = true } = {}) {
  const rawBase = String(baseUrl || '').trim().replace(/\/$/, '');
  if (!rawBase) throw new Error('Enter your website address, for example https://example.com.');
  let base;
  try { base = new URL(/^https?:\/\//i.test(rawBase) ? rawBase : `https://${rawBase}`); }
  catch { throw new Error('That website address does not look valid.'); }
  if (changefreq && !['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never'].includes(changefreq)) {
    throw new Error('Choose a valid change frequency.');
  }
  const hasPriority = String(priority ?? '').trim() !== '';
  const priorityValue = hasPriority ? num(priority, 'priority') : null;
  if (hasPriority && (priorityValue < 0 || priorityValue > 1)) throw new Error('Priority must be between 0.0 and 1.0.');
  const lastmodValue = String(lastmod || '').trim();
  if (lastmodValue) {
    const parts = lastmodValue.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const parsedDate = parts ? new Date(Date.UTC(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]))) : null;
    if (!parsedDate || parsedDate.getUTCFullYear() !== Number(parts[1])
      || parsedDate.getUTCMonth() !== Number(parts[2]) - 1 || parsedDate.getUTCDate() !== Number(parts[3])) {
      throw new Error('Last modified must be a real date like 2027-01-02.');
    }
  }
  const list = String(paths).split('\n').map((path) => path.trim()).filter(Boolean);
  const seen = new Set();
  const urls = [];
  for (const path of [...(includeHome ? ['/'] : []), ...list]) {
    let url;
    try { url = new URL(path, `${base.origin}/`); }
    catch { throw new Error(`Could not read the path "${path}".`); }
    if (url.origin !== base.origin) throw new Error(`"${path}" is on a different website. A sitemap can only list pages on ${base.origin}.`);
    url.hash = '';
    if (!seen.has(url.toString())) { seen.add(url.toString()); urls.push(url.toString()); }
  }
  if (!urls.length) throw new Error('Add at least one page path, or include the home page.');
  if (urls.length > 50000) throw new Error('A sitemap can hold at most 50,000 URLs.');
  const escape = (u) => u.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const extra = [
    lastmodValue ? `<lastmod>${lastmodValue}</lastmod>` : '',
    changefreq ? `<changefreq>${changefreq}</changefreq>` : '',
    hasPriority ? `<priority>${Number(priorityValue.toFixed(2))}</priority>` : '',
  ].join('');
  const xml = ['<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map((u) => `  <url><loc>${escape(u)}</loc>${extra}</url>`),
    '</urlset>'].join('\n');
  return { xml, count: urls.length };
}

export function htaccessFile({ forceHttps = true, wwwMode = 'none', gzip = true, cache = true, denyListing = true, securityHeaders = false, protectSensitiveFiles = false, errorDocument = '' } = {}) {
  if (!['none', 'www', 'nonwww'].includes(wwwMode)) throw new Error('Choose a domain style.');
  const errorPath = String(errorDocument || '').trim();
  if (errorPath && (!/^\/[\w\-./]*$/.test(errorPath) || errorPath.includes('..'))) {
    throw new Error('The custom 404 page must be a path on your site, like /404.html.');
  }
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
  if (securityHeaders) {
    blocks.push(['<IfModule mod_headers.c>',
      '  Header set X-Content-Type-Options "nosniff"',
      '  Header set X-Frame-Options "SAMEORIGIN"',
      '  Header set Referrer-Policy "strict-origin-when-cross-origin"',
      '</IfModule>'].join('\n'));
  }
  if (protectSensitiveFiles) {
    blocks.push(['<FilesMatch "^(\\.env|composer\\.(json|lock)|package(-lock)?\\.json)$">',
      '  Require all denied',
      '</FilesMatch>'].join('\n'));
  }
  if (errorPath) blocks.push(`ErrorDocument 404 ${errorPath}`);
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

export function loanCalculator(principal, annualRate, years, { frequency = 'monthly', extraPayment = 0 } = {}) {
  const p = num(principal, 'loan amount');
  const rate = num(annualRate, 'interest rate');
  const term = num(years, 'loan term in years');
  if (p <= 0) throw new Error('Loan amount must be more than zero.');
  if (rate < 0 || rate > 100) throw new Error('Interest rate must be between 0 and 100 percent.');
  if (term <= 0 || term > 50) throw new Error('Loan term must be more than zero and at most 50 years.');
  const perYear = { monthly: 12, biweekly: 26, weekly: 52 }[frequency];
  if (!perYear) throw new Error('Choose monthly, every two weeks or weekly payments.');
  const extra = num(extraPayment ?? 0, 'extra payment');
  if (extra < 0) throw new Error('Extra payment cannot be negative.');
  const scheduled = Math.max(1, Math.round(term * perYear));
  const periodRate = rate / 100 / perYear;
  const payment = periodRate === 0 ? p / scheduled
    : (p * periodRate * (1 + periodRate) ** scheduled) / ((1 + periodRate) ** scheduled - 1);
  let balance = p; let totalInterest = 0; let totalPaid = 0; let periods = 0;
  const yearly = [];
  while (balance > 0.005 && periods < scheduled) {
    periods += 1;
    const interest = balance * periodRate;
    totalInterest += interest;
    const due = balance + interest;
    const paid = Math.min(due, payment + extra);
    totalPaid += paid;
    balance = Math.max(0, due - paid);
    if (periods % perYear === 0 || balance === 0) {
      const year = Math.ceil(periods / perYear);
      if (!yearly.length || yearly[yearly.length - 1].year !== year) yearly.push({ year, balance: round2(balance) });
      else yearly[yearly.length - 1].balance = round2(balance);
    }
  }
  return {
    monthly: round2(payment), payment: round2(payment),
    months: periods, payments: periods, scheduledPayments: scheduled,
    frequency, paymentsPerYear: perYear, extraPayment: round2(extra),
    totalPaid: round2(totalPaid), totalInterest: round2(totalInterest), yearly,
  };
}

export function screenPpi(width, height, diagonalInches, { unit = 'in' } = {}) {
  const w = num(width, 'width in pixels');
  const h = num(height, 'height in pixels');
  const dInput = num(diagonalInches, 'screen size');
  if (w <= 0 || h <= 0 || dInput <= 0) throw new Error('Width, height and screen size must all be more than zero.');
  if (!Number.isInteger(w) || !Number.isInteger(h)) throw new Error('Width and height must be whole pixels.');
  if (!['in', 'cm'].includes(unit)) throw new Error('Choose inches or centimetres for the screen size.');
  const d = unit === 'cm' ? dInput / 2.54 : dInput;
  const diagonalPx = Math.hypot(w, h);
  const ppi = diagonalPx / d;
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const divisor = gcd(w, h);
  return {
    ppi: round2(ppi), megapixels: round2((w * h) / 1000000),
    dotPitchMm: round2(25.4 / ppi), aspectRatio: round2(w / h),
    aspectRatioText: `${w / divisor}:${h / divisor}`,
    widthInches: round2((w / diagonalPx) * d), heightInches: round2((h / diagonalPx) * d),
    widthCm: round2(((w / diagonalPx) * d) * 2.54), heightCm: round2(((h / diagonalPx) * d) * 2.54),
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
