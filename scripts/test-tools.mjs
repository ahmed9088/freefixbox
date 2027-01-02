// Unit tests for the pure tool logic. Run: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as L from '../src/lib/toolLogic.js';
import * as F from '../src/lib/fileLogic.js';
import * as P from '../src/lib/pdfLogic.js';
import * as M from '../src/lib/moreLogic.js';
import * as W from '../src/lib/wave4Logic.js';
import * as V from '../src/lib/wave5Logic.js';
import * as S from '../src/lib/solidBgLogic.js';
import * as CR from '../src/lib/creatorLogic.js';
import * as DV from '../src/lib/devLogic.js';
import * as CA from '../src/lib/calcLogic.js';
import * as NT from '../src/lib/newToolsLogic.js';
import * as ER from '../src/lib/errorLogic.js';
import { PDFDocument, StandardFonts } from 'pdf-lib';

let passed = 0;
const check = (name, fn) => { fn(); passed += 1; console.log(`ok - ${name}`); };
const throws = (fn, pattern) => assert.throws(fn, pattern);

check('word counter counts words, sentences, paragraphs', () => {
  const r = L.countText('Hello world. This is FreeFixBox!\n\nSecond paragraph here.');
  assert.equal(r.words, 8); assert.equal(r.sentences, 3); assert.equal(r.paragraphs, 2);
  assert.equal(L.countText('').words, 0);
});
check('sentence count ignores decimals, titles, initials and closing quotes', () => {
  // Each of these used to over-count: 3.5, Mr./Dr., J. R. R. and "Stop."
  // were all read as sentence ends.
  assert.equal(L.countSentences('The price is 3.5 dollars. It rose today.'), 2);
  assert.equal(L.countSentences('Version 2.0 is out! Download it now.'), 2);
  assert.equal(L.countSentences('Mr. Smith and Dr. Khan met at 5 p.m. They talked.'), 2);
  assert.equal(L.countSentences('J. R. R. Tolkien wrote books. Many read them.'), 2);
  assert.equal(L.countSentences('Ali vs. Ahmed won. Great.'), 2);
  assert.equal(L.countSentences('See Fig. 2 for details. It helps.'), 2);
  assert.equal(L.countSentences('Use e.g. this one. Or i.e. that one.'), 2);
  assert.equal(L.countSentences('He said "Stop."'), 1);
  assert.equal(L.countSentences('(Hello.)'), 1);
  assert.equal(L.countSentences('Email me at a@b.com. Thanks.'), 2);
  assert.equal(L.countText('Mr. Smith paid 3.5 dollars. He left.').averageSentenceWords, 3.5);
});
check('sentence count handles Urdu marks, ellipsis and missing endings', () => {
  assert.equal(L.countSentences('یہ ایک ٹیسٹ ہے۔ دوسرا جملہ۔'), 2);
  assert.equal(L.countSentences('کیا حال ہے؟ میں ٹھیک ہوں۔'), 2);
  assert.equal(L.countSentences('Wait… what? Yes.'), 2);
  assert.equal(L.countSentences('What?! Really!! Yes.'), 3);
  assert.equal(L.countSentences('Hello world'), 1);
  assert.equal(L.countSentences('First. Second without end'), 2);
  assert.equal(L.countSentences('One line\nAnother line'), 1);
  assert.equal(L.countSentences('...'), 0);
  assert.equal(L.countSentences(''), 0);
});
check('word counter, character counter and reading time agree on sentences', () => {
  const text = 'Dr. Khan charged 3.5 thousand. Mr. Smith paid. "Done."';
  assert.equal(L.countText(text).sentences, 3);
  assert.equal(M.characterStats(text).sentences, 3);
  assert.equal(M.readingTime(text).sentences, 3);
  assert.equal(M.characterStats('یہ ایک ٹیسٹ ہے۔ دوسرا جملہ۔').sentences, 2);
});
check('case converter modes', () => {
  assert.equal(L.convertCase('hello world', 'upper'), 'HELLO WORLD');
  assert.equal(L.convertCase('hello world', 'title'), 'Hello World');
  assert.equal(L.convertCase('hello world. bye now', 'sentence'), 'Hello world. Bye now');
  assert.equal(L.convertCase('hello world example', 'camel'), 'helloWorldExample');
  assert.equal(L.convertCase('Hello World!', 'snake'), 'hello_world');
  throws(() => L.convertCase('x', 'nope'), /case style/);
});
check('slug generator strips accents and punctuation', () => {
  assert.equal(L.slugify('  Café Menu: 10 Best Items! '), 'cafe-menu-10-best-items');
  assert.equal(L.slugify('---'), '');
});
check('apostrophes and non-decomposing letters stay inside identifier words', () => {
  // An apostrophe inside a word is not a word break: these used to come
  // out as donTStopItSFine, don_t_stop_it_s_fine and ahmed-s-guide.
  assert.equal(L.convertCase("don't stop it's fine", 'camel'), 'dontStopItsFine');
  assert.equal(L.convertCase("don't stop it's fine", 'snake'), 'dont_stop_its_fine');
  assert.equal(L.convertCase('don’t stop', 'pascal'), 'DontStop');
  assert.equal(L.convertCase("'hello' world", 'snake'), 'hello_world');
  assert.equal(L.slugify("Ahmed's Guide to Karachi's Best Cafés"),
    'ahmeds-guide-to-karachis-best-cafes');
  // Letters NFKD cannot decompose must transliterate, not vanish and
  // split the word ("Straße" was "stra-e", "Łódź" was "odz").
  assert.equal(L.slugify('Straße Æsop Œuvre Øya Łódź'),
    'strasse-aesop-oeuvre-oya-lodz');
  assert.equal(L.convertCase('straße fest', 'pascal'), 'StrasseFest');
});
check('duplicate lines remover', () => {
  const r = L.dedupeLines('apple\nApple\nbanana\napple\n\n');
  assert.equal(r.text, 'apple\nbanana'); assert.equal(r.removed, 4);
  assert.equal(L.dedupeLines('a\nA', { caseSensitive: true }).kept, 2);
});
check('lorem ipsum shape', () => {
  const text = L.loremIpsum(2, 3);
  assert.equal(text.split('\n\n').length, 2);
  assert.match(text, /^[A-Z]/);
});
check('json formatter and errors', () => {
  assert.equal(L.formatJson('{"a":1}', 2), '{\n  "a": 1\n}');
  assert.equal(L.formatJson('{ "a" : [1,2] }', 0), '{"a":[1,2]}');
  throws(() => L.formatJson('{bad'), /not valid JSON/);
  throws(() => L.formatJson(' '), /Paste some JSON/);
});
check('base64 round trip with Urdu text', () => {
  const original = 'Assalam o alaikum, Ahmed! 123';
  assert.equal(L.base64Decode(L.base64Encode(original)), original);
  throws(() => L.base64Decode('!!!not base64!!!'), /not valid Base64/);
});
check('url encode/decode', () => {
  assert.equal(L.urlEncode('a b&c=d'), 'a%20b%26c%3Dd');
  assert.equal(L.urlDecode('a%20b%26c'), 'a b&c');
  throws(() => L.urlDecode('%E0%A4%A'), /invalid % escape/);
});
check('uuid generator', () => {
  const ids = L.generateUuids(5);
  assert.equal(ids.length, 5);
  ids.forEach((id) => assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/));
  assert.equal(new Set(ids).size, 5);
});
check('password generator honours options', () => {
  const r = L.generatePassword({ length: 20, lower: true, upper: true, digits: true, symbols: false });
  assert.equal(r.password.length, 20);
  assert.match(r.password, /[a-z]/); assert.match(r.password, /[A-Z]/); assert.match(r.password, /[0-9]/);
  assert.doesNotMatch(r.password, /[^a-zA-Z0-9]/);
  throws(() => L.generatePassword({ lower: false, upper: false, digits: false, symbols: false }), /at least one/);
});
check('timestamp converter both ways', () => {
  const r = L.timestampToDate('1735689600');
  assert.equal(r.iso, '2025-01-01T00:00:00.000Z');
  assert.equal(L.timestampToDate('1735689600000').seconds, 1735689600);
  assert.equal(L.dateToTimestamp('2025-01-01T00:00:00Z').seconds, 1735689600);
  throws(() => L.timestampToDate('abc'), /valid number/);
});
check('hashtags and youtube titles', () => {
  assert.deepEqual(L.makeHashtags('Free PDF tools for students'), ['#free', '#pdf', '#tools', '#for', '#students']);
  const titles = L.makeYoutubeTitles('learn react');
  assert.equal(titles.length, 10); assert.match(titles[0], /Learn react/);
  throws(() => L.makeHashtags(''), /keywords/);
});
check('percentage calculator modes', () => {
  assert.equal(L.percentage('of', 15, 200).result, 30);
  assert.equal(L.percentage('isWhatPercent', 30, 200).result, 15);
  assert.equal(L.percentage('change', 80, 100).result, 25);
  throws(() => L.percentage('isWhatPercent', 1, 0), /cannot be zero/);
});
check('age calculator', () => {
  const r = L.ageFrom('2000-01-15', '2026-01-14');
  assert.deepEqual([r.years, r.months, r.days], [25, 11, 30]);
  assert.equal(r.daysToNextBirthday, 1);
  throws(() => L.ageFrom('2999-01-01', '2026-01-01'), /future/);
});
check('bmi calculator', () => {
  const r = L.bmi(70, 175);
  assert.equal(r.bmi, 22.9); assert.equal(r.category, 'Healthy weight');
  throws(() => L.bmi(0, 175), /more than zero/);
});
check('emi calculator', () => {
  const r = L.emi(100000, 12, 12);
  assert.equal(r.monthly, 8884.88);
  assert.equal(L.emi(12000, 0, 12).monthly, 1000);
  throws(() => L.emi(1000, 5, 0), /Months/);
});
check('unit and temperature conversion', () => {
  assert.equal(L.convertUnit('length', 'kilometre', 'metre', 2.5), 2500);
  assert.equal(L.convertUnit('weight', 'pound', 'kilogram', 1), 0.453592);
  assert.equal(L.convertTemperature('celsius', 'fahrenheit', 100), 212);
  assert.equal(L.convertTemperature('fahrenheit', 'celsius', 32), 0);
  throws(() => L.convertTemperature('kelvin', 'celsius', -5), /absolute zero/);
});
check('gpa calculator', () => {
  const r = L.gpa([{ gradePoint: 4, credits: 3 }, { gradePoint: 3, credits: 3 }, { gradePoint: '', credits: '' }]);
  assert.equal(r.gpa, 3.5); assert.equal(r.totalCredits, 6);
  throws(() => L.gpa([{ gradePoint: 5, credits: 3 }]), /between 0 and 4/);
});
check('colour converter', () => {
  const r = L.describeColor('#0b7fc1');
  assert.equal(r.rgb, 'rgb(11, 127, 193)');
  assert.equal(L.describeColor('rgb(11, 127, 193)').hex, '#0b7fc1');
  assert.equal(L.describeColor('#fff').hex, '#ffffff');
  assert.match(L.describeColor('hsl(201, 89%, 40%)').hex, /^#[0-9a-f]{6}$/);
  throws(() => L.describeColor('banana'), /Enter a colour/);
});


// ---- Wave 2 file engines, tested with generated real files ----
const checkAsync = async (name, fn) => { await fn(); passed += 1; console.log(`ok - ${name}`); };

await checkAsync('page ranges parse and reject bad input', async () => {
  assert.deepEqual(F.parsePageRanges('1-3, 5', 6), [0, 1, 2, 4]);
  assert.deepEqual(F.parsePageRanges('3-', 5), [2, 3, 4]);
  assert.deepEqual(F.parsePageRanges('2, 2, 1', 4), [0, 1]);
  assert.throws(() => F.parsePageRanges('9', 4), /between 1 and 4/);
  assert.throws(() => F.parsePageRanges('3-1', 5), /smaller page first/);
  assert.throws(() => F.parsePageRanges('abc', 5), /not a page/);
  assert.throws(() => F.parsePageRanges('', 5), /Type the pages/);
});

await checkAsync('multipurpose modes: resize plans and split groups', async () => {
  assert.deepEqual(F.resizePlan(2000, 1000, { mode: 'percent', percent: 50 }), { width: 1000, height: 500, crop: null });
  assert.deepEqual(F.resizePlan(2000, 1000, { mode: 'longest-side', width: 800 }), { width: 800, height: 400, crop: null });
  assert.deepEqual(F.resizePlan(1000, 2000, { mode: 'longest-side', width: 800 }), { width: 400, height: 800, crop: null });
  const fill = F.resizePlan(2000, 1000, { mode: 'pixels', width: 1080, height: 1080, fit: 'fill-crop' });
  assert.equal(fill.width, 1080); assert.deepEqual(fill.crop, { sx: 500, sy: 0, sw: 1000, sh: 1000 });
  const inside = F.resizePlan(2000, 1000, { mode: 'pixels', width: 1080, height: 1080, fit: 'keep-shape' });
  assert.deepEqual([inside.width, inside.height], [1080, 540]);
  assert.equal(F.SOCIAL_SIZES.length, 8);
  assert.deepEqual(F.splitPageGroups(5, { mode: 'each-page' }), [[0], [1], [2], [3], [4]]);
  assert.deepEqual(F.splitPageGroups(5, { mode: 'every-n', every: 2 }), [[0, 1], [2, 3], [4]]);
  assert.deepEqual(F.splitPageGroups(5, { mode: 'halves' }), [[0, 1, 2], [3, 4]]);
  assert.deepEqual(F.splitPageGroups(5, { mode: 'odd' }), [[0, 2, 4]]);
  assert.deepEqual(F.splitPageGroups(5, { mode: 'even' }), [[1, 3]]);
  assert.throws(() => F.splitPageGroups(1, { mode: 'halves' }), /only one page/);
  assert.throws(() => F.resizePlan(100, 100, { mode: 'percent', percent: 0 }), /between 1 and 400/);
  // Sign every page and landscape image PDF keep page counts and sizes sane.
  const doc = await makePdf(3);
  const signedAll = await P.signPdf(doc, { text: 'Ahmed', allPages: true });
  assert.equal(await P.pdfPageCount(signedAll), 3);
});

await checkAsync('exact KB search lands under target with best quality', async () => {
  // Fake encoder: size grows with quality and scale, like a real JPEG encoder.
  const encode = async (quality, scale) => ({ size: Math.round(400000 * quality * scale * scale), quality, scale });
  const fitted = await F.fitToTargetBytes(encode, 100 * 1024);
  assert.equal(fitted.reached, true);
  assert.ok(fitted.size <= 100 * 1024, `size ${fitted.size} over target`);
  assert.ok(fitted.size > 90 * 1024, `size ${fitted.size} wastes quality`);
  assert.equal(fitted.scale, 1);
  // Tiny target forces dimension shrink.
  const tiny = await F.fitToTargetBytes(encode, 5 * 1024);
  assert.equal(tiny.reached, true);
  assert.ok(tiny.size <= 5 * 1024);
  assert.ok(tiny.scale < 1);
  // Impossible target reports honestly.
  const stuck = await F.fitToTargetBytes(async () => ({ size: 999999 }), 1024);
  assert.equal(stuck.reached, false);
});

await checkAsync('file helpers: sizes, names, dimensions, photo presets', async () => {
  assert.equal(F.formatBytes(512), '512 B');
  assert.equal(F.formatBytes(1536), '1.5 KB');
  assert.equal(F.formatBytes(2 * 1024 * 1024), '2.00 MB');
  assert.equal(F.downloadName('My Photo (1).JPG', '100kb', 'jpg'), 'My Photo (1)-100kb.jpg');
  assert.deepEqual(F.fitDimensions(2000, 1000, 500, 500), { width: 500, height: 250, scale: 0.25 });
  assert.equal(F.photoPreset('passport-35x45').width, 413);
  assert.equal(F.PHOTO_PRESETS.length, 5);
});

async function makePdf(pages, title = 'Test') {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  doc.setTitle(title);
  for (let i = 1; i <= pages; i += 1) {
    const page = doc.addPage([400, 400]);
    page.drawText(`Page ${i}`, { x: 40, y: 340, size: 24, font });
  }
  return doc.save();
}

await checkAsync('pdf merge, split and organize with generated PDFs', async () => {
  const a = await makePdf(3);
  const b = await makePdf(2);
  assert.equal(await P.pdfPageCount(a), 3);
  const merged = await P.mergePdfs([a, b]);
  assert.equal(await P.pdfPageCount(merged), 5);
  const split = await P.extractPdfPages(merged, F.parsePageRanges('2-3, 5', 5));
  assert.equal(await P.pdfPageCount(split), 3);
  const organised = await P.organizePdf(a, [2, 0]);
  assert.equal(await P.pdfPageCount(organised), 2);
  await assert.rejects(() => P.mergePdfs([a]), /at least two/);
  await assert.rejects(() => P.extractPdfPages(a, [9]), /does not exist/);
  await assert.rejects(() => P.pdfPageCount(new Uint8Array([1, 2, 3])), /could not be read as a PDF/);
});

await checkAsync('pdf sign stamp, typed and drawn, plus image to pdf', async () => {
  const doc = await makePdf(2);
  const typed = await P.signPdf(doc, { text: 'Ahmed Saffar', pageIndex: 1, x: 0.55, y: 0.08 });
  assert.equal(await P.pdfPageCount(typed), 2);
  assert.ok(typed.byteLength > doc.byteLength - 2000);
  // 1x1 transparent PNG as a stand-in signature drawing.
  const png = Uint8Array.from(Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64'));
  const drawn = await P.signPdf(doc, { pngBytes: png, pageIndex: 0 });
  assert.equal(await P.pdfPageCount(drawn), 2);
  await assert.rejects(() => P.signPdf(doc, {}), /Draw your signature or type/);
  await assert.rejects(() => P.signPdf(doc, { text: 'X', pageIndex: 9 }), /between 1 and 2/);
  const fromImages = await P.imagesToPdf([{ bytes: png, type: 'png' }, { bytes: png, type: 'png' }], { pageSize: 'a4' });
  assert.equal(await P.pdfPageCount(fromImages), 2);
  await assert.rejects(() => P.imagesToPdf([]), /at least one image/);
});

await checkAsync('pdf exact size best effort reports honestly', async () => {
  const doc = await makePdf(3, 'A very long document title that adds metadata bytes to the file');
  const generous = await P.compressPdfBestEffort(doc, 1024 * 1024);
  assert.equal(generous.reached, true);
  assert.ok(generous.size <= generous.originalSize + 512);
  const impossible = await P.compressPdfBestEffort(doc, 100);
  assert.equal(impossible.reached, false);
  assert.equal(await P.pdfPageCount(impossible.bytes), 3);
});

/* ---------------- Wave 3: moreLogic ---------------- */

check('character counter and reading time', () => {
  const s = M.characterStats('Hello world');
  assert.equal(s.characters, 11); assert.equal(s.charactersNoSpaces, 10); assert.equal(s.words, 2);
  const r = M.readingTime('word '.repeat(400), 200);
  assert.equal(r.words, 400); assert.equal(r.minutes, 2);
  assert.equal(M.readingTime('word '.repeat(50), 5).minutes, 1); // speed clamps to 50 wpm
});
check('sort lines modes', () => {
  assert.equal(M.sortLines('banana\nApple\ncherry', 'az').text, 'Apple\nbanana\ncherry');
  assert.equal(M.sortLines('10\n2\n1', 'numeric').text, '1\n2\n10');
  assert.equal(M.sortLines('a\nbb\nccc', 'length-desc').text, 'ccc\nbb\na');
  throws(() => M.sortLines('', 'az'), /Paste/);
});
check('clean spaces and find replace', () => {
  assert.equal(M.cleanSpaces('a  b\tc\n\n\n\nd').text, 'a b c\n\nd');
  const r = M.findReplace('cat Cat cat', 'cat', 'dog');
  assert.equal(r.matches, 3); assert.equal(r.text, 'dog dog dog');
  assert.equal(M.findReplace('a1 b2', '\\d', '#', { regex: true }).text, 'a# b#');
  throws(() => M.findReplace('x', '(', 'y', { regex: true }), /not valid/);
});
check('extract emails and urls dedupes', () => {
  const r = M.extractContacts('Mail Ali@Example.com or ali@example.com, see https://freefixbox.com/tools. and www.example.org');
  assert.deepEqual(r.emails, ['ali@example.com']);
  assert.equal(r.urls.length, 2);
  throws(() => M.extractContacts('nothing here'), /No email/);
});
check('word frequency', () => {
  const r = M.wordFrequency('the cat and the dog and the bird');
  assert.equal(r.total, 8); assert.equal(r.top[0].word, 'the'); assert.equal(r.top[0].count, 3);
});
check('text diff counts added removed same', () => {
  const r = M.diffLines('a\nb\nc', 'a\nx\nc\nd');
  assert.equal(r.same, 2); assert.equal(r.removed, 1); assert.equal(r.added, 2);
  assert.equal(M.diffLines('same', 'same').added, 0);
});
check('roman numerals both ways', () => {
  assert.equal(M.romanNumeral(2026), 'MMXXVI');
  assert.equal(M.romanNumeral('MMXXVI', 'to-number'), '2026');
  throws(() => M.romanNumeral(4000), /3,999/);
  throws(() => M.romanNumeral('IIII', 'to-number'), /not a standard/);
});
check('number to words', () => {
  assert.equal(M.numberToWords(0), 'zero');
  assert.equal(M.numberToWords(125000), 'one hundred twenty-five thousand');
  assert.equal(M.numberToWords(-42), 'minus forty-two');
  throws(() => M.numberToWords(1.5), /whole number/);
});
check('csv and json convert both ways with quoting', () => {
  const json = M.csvToJson('name,note\nAli,"hi, there"\nSara,ok');
  assert.equal(JSON.parse(json)[0].note, 'hi, there');
  const csv = M.jsonToCsv('[{"name":"Ali","note":"hi, there"}]');
  assert.equal(csv, 'name,note\nAli,"hi, there"');
  throws(() => M.csvToJson('a,b\n1'), /Row 2/);
  throws(() => M.jsonToCsv('{"a":1}'), /array of objects/);
});
check('json to csv neutralises spreadsheet formulas in text cells and headers', () => {
  const csv = M.jsonToCsv(JSON.stringify([{
    name: '=2+5', note: '+SUM(A1:A9)', handle: '@ahmed_here0', spaced: '  =HYPERLINK("x")',
    tabbed: '\t-cmd', neg: -5, negText: '-5', plain: 'Ali',
  }]));
  const [header, row] = csv.split('\n');
  assert.equal(header, 'name,note,handle,spaced,tabbed,neg,negText,plain');
  assert.ok(row.startsWith("'=2+5,'+SUM(A1:A9),'@ahmed_here0,"), row);
  assert.ok(row.includes(`"'  =HYPERLINK(""x"")"`), row);
  assert.ok(row.includes("'\t-cmd"), row);
  // JSON numbers and plain numeric strings stay numeric, plain text is untouched.
  assert.ok(row.endsWith(',-5,-5,Ali'), row);
  // A formula-looking header name is marked as text too.
  assert.equal(M.jsonToCsv('[{"=evil":"x"}]'), "'=evil\nx");
  // Array values joined into one cell are text, so they are covered as well.
  assert.equal(M.jsonToCsv('[{"tags":["=2+5","ok"]}]'), "tags\n'=2+5; ok");
});
check('json to csv keeps prototype-named columns and refuses flatten collisions', () => {
  // A column named like an Object.prototype member, missing from a row,
  // is an empty cell there, never the inherited function written as text.
  assert.equal(M.jsonToCsv('[{"a":1},{"toString":2}]'), 'a,toString\n1,\n,2');
  assert.equal(M.jsonToCsv('[{"a":1},{"constructor":2,"hasOwnProperty":3}]'),
    'a,constructor,hasOwnProperty\n1,,\n,2,3');
  // __proto__ stays a real column with its value, in both modes.
  assert.equal(M.jsonToCsv('[{"__proto__":123,"a":1},{"a":2}]'), '__proto__,a\n123,1\n,2');
  assert.equal(M.jsonToCsv('[{"__proto__":{"x":1},"a":1}]'), '__proto__,a\n"{""x"":1}",1');
  assert.equal(M.jsonToCsv('[{"__proto__":{"x":1},"a":1}]', { flatten: true }), '__proto__.x,a\n1,1');
  // Flattening must not silently overwrite: a dotted key and a nested
  // object can land on the same column, in either order and at depth.
  throws(() => M.jsonToCsv('[{"a":{"b":1},"a.b":2}]', { flatten: true }), /"a\.b" column/);
  throws(() => M.jsonToCsv('[{"a.b":2,"a":{"b":1}}]', { flatten: true }), /"a\.b" column/);
  throws(() => M.jsonToCsv('[{"a.b":{"c":1},"a":{"b.c":2}}]', { flatten: true }), /"a\.b\.c" column/);
  // Without flatten the same data converts losslessly, and an empty
  // nested object keeps its column instead of vanishing when flattened.
  assert.equal(M.jsonToCsv('[{"a":{"b":1},"a.b":2}]'), 'a,a.b\n"{""b"":1}",2');
  assert.equal(M.jsonToCsv('[{"a":{},"b":1}]', { flatten: true }), 'a,b\n{},1');
  assert.equal(M.jsonToCsv('[{"a":{"b":{}}}]', { flatten: true }), 'a.b\n{}');
});
check('jwt decoder reads header payload and expiry', () => {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: '123', exp: 4102444800 })}.signature`;
  const r = M.decodeJwt(token);
  assert.equal(r.header.alg, 'HS256'); assert.equal(r.payload.sub, '123');
  assert.match(r.notes.join(' '), /Expires on 2100/);
  throws(() => M.decodeJwt('only.two'), /three parts/);
});
check('regex tester matches and groups', () => {
  const r = M.testRegex('(\\w+)@(\\w+)\\.com', 'g', 'a@x.com b@y.com');
  assert.equal(r.count, 2); assert.deepEqual(r.matches[0].groups, ['a', 'x']);
  throws(() => M.testRegex('(', 'g', 'text'), /not valid/);
});
check('html entities encode and decode', () => {
  assert.equal(M.htmlEntities('<a href="x">&</a>'), '&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;');
  assert.equal(M.htmlEntities('&lt;b&gt; &#65; &#x42;', 'decode'), '<b> A B');
});
check('markdown preview escapes raw html', () => {
  const html = M.markdownToHtml('# Title\n\n<script>alert(1)</script>\n\n- **bold** item');
  assert.match(html, /<h2>Title<\/h2>/);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /<strong>bold<\/strong>/);
  const remote = '![cat](https://tracker.example/cat.png)';
  assert.match(M.markdownToHtml(remote), /<img src="https:\/\/tracker\.example\/cat\.png"/);
  assert.doesNotMatch(M.markdownToHtml(remote, { blockRemoteImages: true }), /<img|tracker\.example/);
});
check('cron explainer validates and schedules', () => {
  const r = M.explainCron('30 9 * * 1-5', new Date('2027-01-01T00:00:00'));
  assert.equal(r.next.length, 5);
  assert.match(r.summary, /minute 30 of hour 9/);
  throws(() => M.explainCron('99 * * * *'), /minute field/);
  throws(() => M.explainCron('* * *'), /five fields/);
});
check('meta tags and robots txt', () => {
  const tags = M.metaTags({ title: 'A <B>', description: 'Desc', url: 'https://example.com/' });
  assert.match(tags, /<title>A &lt;B&gt;<\/title>/);
  assert.match(tags, /og:title/);
  throws(() => M.metaTags({ description: 'x' }), /page title/);
  assert.equal(M.robotsTxt({ sitemap: 'https://example.com/sitemap.xml', disallow: 'admin' }),
    'User-agent: *\nAllow: /\nDisallow: /admin\n\nSitemap: https://example.com/sitemap.xml');
});
check('discount, compound interest, marks', () => {
  assert.deepEqual(M.discount(5000, 20), { saving: 1000, final: 4000 });
  const ci = M.compoundInterest(100000, 12, 1, 12, 0);
  assert.ok(ci.final > 112000 && ci.final < 113000, `final ${ci.final}`);
  assert.equal(M.marksPercentage(450, 550).percent, 81.82);
  throws(() => M.marksPercentage(600, 550), /above the total/);
});
check('cgpa weighted by credits', () => {
  const r = M.cgpa([{ gpa: '3.5', credits: '18' }, { gpa: '3.0', credits: '12' }]);
  assert.equal(r.cgpa, 3.3); assert.equal(r.totalCredits, 30);
  throws(() => M.cgpa([{ gpa: '4.5', credits: '18' }]), /between 0 and 4/);
});
check('date difference and aspect ratio and file size', () => {
  const d = M.dateDifference('2026-01-01', '2027-01-01');
  assert.equal(d.days, 365); assert.equal(d.years, 1);
  assert.equal(M.aspectRatio(1920, 1080, 1280).ratio, '16:9');
  assert.equal(M.aspectRatio(1920, 1080, 1280).newHeight, 720);
  assert.equal(M.convertFileSize(1, 'MB', 'KB').result, 1000);
  assert.equal(M.convertFileSize(1, 'MiB', 'KiB').result, 1024);
});
check('creator generators', () => {
  assert.equal(M.whatsappLink('+92 300 1234567', 'hi there'), 'https://wa.me/923001234567?text=hi%20there');
  throws(() => M.whatsappLink('123'), /country code/);
  assert.ok(M.usernames('Ahmed Saffar').includes('ahmedsaffar'));
  assert.equal(M.bioIdeas({ name: 'Ahmed', role: 'web developer', city: 'Hyderabad' }).length, 3);
  assert.equal(M.gradientCss('#0ea5e9', '#1e3a8a', 90), 'background: linear-gradient(90deg, #0ea5e9, #1e3a8a);');
  const palette = M.colorPalette('#0ea5e9', 5);
  assert.equal(palette.length, 5);
  palette.forEach((hex) => assert.match(hex, /^#[0-9a-f]{6}$/));
});

await checkAsync('hash generator vectors via WebCrypto', async () => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('abc'));
  const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  assert.equal(hex, 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});

await checkAsync('pdf.js parses a generated PDF for PDF to JPG', async () => {
  const doc = await makePdf(3);
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = pdfjs.getDocument({ data: doc });
  const loaded = await task.promise;
  assert.equal(loaded.numPages, 3);
  const page = await loaded.getPage(2);
  const viewport = page.getViewport({ scale: 2 });
  assert.ok(viewport.width > 0 && viewport.height > 0);
  const text = (await page.getTextContent()).items.map((item) => item.str).join(' ');
  assert.match(text, /Page 2/);
  assert.equal(typeof page.render, 'function');
  await task.destroy();
});



/* ---------------- Wave 4: image geometry, packaging, QR, PDF tools ---------------- */

check('crop rect honours aspect, focal point and zoom', () => {
  assert.deepEqual(W.cropRect(1000, 500, 1), { sx: 250, sy: 0, sw: 500, sh: 500 });
  assert.deepEqual(W.cropRect(1000, 500, 1, 0, 0.5), { sx: 0, sy: 0, sw: 500, sh: 500 });
  assert.deepEqual(W.cropRect(1000, 500, 1, 1, 0.5), { sx: 500, sy: 0, sw: 500, sh: 500 });
  const zoomed = W.cropRect(1000, 500, 16 / 9, 0.5, 0.5, 0.5);
  assert.ok(Math.abs(zoomed.sw / zoomed.sh - 16 / 9) < 0.01);
  assert.ok(zoomed.sw < 1000);
  throws(() => W.cropRect(0, 100, 1), /could not be read/);
  throws(() => W.cropRect(100, 100, 0), /crop shape/);
});

check('rotated, bordered and region geometry', () => {
  assert.deepEqual(W.rotatedSize(800, 600, 90), { width: 600, height: 800 });
  assert.deepEqual(W.rotatedSize(800, 600, 180), { width: 800, height: 600 });
  assert.deepEqual(W.rotatedSize(800, 600, 0), { width: 800, height: 600 });
  assert.deepEqual(W.borderedSize(800, 600, 24), { width: 848, height: 648, border: 24 });
  const region = W.regionRect(1000, 800, 50, 50, 40, 25);
  assert.deepEqual(region, { x: 300, y: 300, width: 400, height: 200 });
  const corner = W.regionRect(1000, 800, 100, 100, 40, 25);
  assert.equal(corner.x + corner.width, 1000);
  assert.equal(corner.y + corner.height, 800);
});

check('watermark positions stay on canvas', () => {
  const br = W.watermarkPoint(1000, 600, 200, 40, 'bottom-right', 24);
  assert.deepEqual(br, { x: 776, y: 576 });
  assert.deepEqual(W.watermarkPoint(1000, 600, 200, 40, 'top-left', 24), { x: 24, y: 64 });
  assert.deepEqual(W.watermarkPoint(1000, 600, 200, 40, 'centre'), { x: 400, y: 320 });
});

check('colour describe and palette from synthetic pixels', () => {
  assert.equal(W.rgbToHex(11, 127, 193), '#0b7fc1');
  const described = W.describeRgb(11, 127, 193);
  assert.equal(described.hex, '#0b7fc1');
  assert.equal(described.rgb, 'rgb(11, 127, 193)');
  assert.match(described.hsl, /^hsl\(202, 89%, 40%\)$/);
  // 75% navy, 25% white, plus transparent pixels that must be ignored.
  const pixels = [];
  for (let i = 0; i < 300; i += 1) pixels.push(11, 42, 74, 255);
  for (let i = 0; i < 100; i += 1) pixels.push(255, 255, 255, 255);
  for (let i = 0; i < 100; i += 1) pixels.push(255, 0, 0, 0);
  const palette = W.paletteFromPixels(pixels, 4);
  assert.equal(palette[0].hex, '#0b2a4a');
  assert.equal(palette[1].hex, '#ffffff');
  assert.equal(palette.length, 2);
});

check('zip writer produces a readable store-only archive', () => {
  const zip = W.buildZip([
    { name: 'a.txt', bytes: new TextEncoder().encode('hello freefixbox') },
    { name: 'dir/b.bin', bytes: Uint8Array.from([1, 2, 3, 4, 5]) },
  ]);
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  assert.equal(view.getUint32(0, true), 0x04034b50); // local file header
  assert.equal(view.getUint32(zip.length - 22, true), 0x06054b50); // end record
  assert.equal(view.getUint16(zip.length - 22 + 10, true), 2); // entry count
  assert.equal(W.crc32(new TextEncoder().encode('123456789')), 0xcbf43926); // known CRC vector
  assert.ok(Buffer.from(zip).includes(Buffer.from('hello freefixbox')));
  throws(() => W.buildZip([]), /Nothing to pack/);
});

check('ico container and favicon package text', () => {
  const png = Uint8Array.from(Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64'));
  const ico = W.buildIco([{ size: 16, bytes: png }, { size: 32, bytes: png }]);
  const view = new DataView(ico.buffer, ico.byteOffset, ico.byteLength);
  assert.equal(view.getUint16(2, true), 1); // icon type
  assert.equal(view.getUint16(4, true), 2); // two entries
  assert.equal(ico[6], 16); assert.equal(ico[22], 32);
  assert.equal(ico.length, 6 + 32 + png.length * 2);
  assert.match(W.faviconHtml(), /apple-touch-icon/);
  assert.equal(JSON.parse(W.webManifest('FreeFixBox')).icons.length, 2);
  assert.deepEqual(W.FAVICON_SIZES, [16, 32, 48, 64, 128, 180, 192, 512]);
});

check('passport sheet and collage layouts fit their pages', () => {
  const layout = W.passportSheetLayout(413, 531, 8);
  assert.equal(layout.positions.length, 8);
  assert.ok(layout.cols >= 4);
  for (const pos of layout.positions) {
    assert.ok(pos.x + 413 <= layout.sheetW && pos.y + 531 <= layout.sheetH);
  }
  throws(() => W.passportSheetLayout(413, 531, 60), /do not fit/);
  const collage = W.collageLayout(7, 3, 600, 600, 12);
  assert.equal(collage.rows, 3);
  assert.equal(collage.width, 3 * 600 + 12 * 4);
  assert.equal(collage.positions.length, 7);
});

check('social formats and QR payloads', () => {
  assert.deepEqual(
    (({ width, height }) => [width, height])(W.socialFormat('youtube-thumbnail')), [1280, 720]);
  assert.equal(W.socialFormat('nope').id, 'instagram-post');
  assert.equal(
    W.wifiQrPayload({ ssid: 'Home;WiFi', password: 'p:ss,word', security: 'WPA' }),
    'WIFI:T:WPA;S:Home\\;WiFi;P:p\\:ss\\,word;;');
  assert.equal(W.wifiQrPayload({ ssid: 'Cafe', security: 'nopass' }), 'WIFI:T:nopass;S:Cafe;;');
  assert.match(W.wifiQrPayload({ ssid: 'Hidden', password: 'x', hidden: true }), /H:true/);
  throws(() => W.wifiQrPayload({ ssid: '' }), /network name/);
  throws(() => W.wifiQrPayload({ ssid: 'Home', password: '' }), /password/);
  assert.equal(W.whatsappQrLink('+92 300 1234567', 'hi there'), 'https://wa.me/923001234567?text=hi%20there');
  throws(() => W.whatsappQrLink('123'), /country code/);
});

check('page number labels, crop margins, metadata cleaning', () => {
  assert.equal(W.pageNumberLabel('plain', 0, 10), '1');
  assert.equal(W.pageNumberLabel('page', 2, 10), 'Page 3');
  assert.equal(W.pageNumberLabel('of', 2, 10), '3 of 10');
  assert.equal(W.pageNumberLabel('dash', 0, 5, 4), '- 4 -');
  assert.deepEqual(W.validateCropMargins(595, 842, { left: 36, right: 36, top: 36, bottom: 36 }),
    { left: 36, right: 36, top: 36, bottom: 36 });
  throws(() => W.validateCropMargins(200, 300, { left: 100, right: 100, top: 0, bottom: 0 }), /almost no page/);
  const meta = W.cleanMetadata({ title: '  My   Report ', author: 'Ahmed', keywords: 'a, b,, c' });
  assert.equal(meta.title, 'My Report');
  assert.deepEqual(meta.keywords, ['a', 'b', 'c']);
});

check('svg size keeps the viewBox aspect ratio with one absolute dimension', () => {
  // One absolute dimension plus a percentage/missing one must scale by the
  // viewBox ratio, not mix pixels with viewBox units (200 x 48, ratio 0.24).
  assert.deepEqual(W.parseSvgSize('<svg width="200" height="100%" viewBox="0 0 24 48"></svg>'),
    { width: 200, height: 400, ratio: 2 });
  assert.deepEqual(W.parseSvgSize('<svg width="100%" height="100" viewBox="0 0 24 48"></svg>'),
    { width: 50, height: 100, ratio: 2 });
  assert.deepEqual(W.parseSvgSize('<svg width="200" viewBox="0 0 24 48"></svg>'),
    { width: 200, height: 400, ratio: 2 });
  // Both absolute dimensions still win, and a bare viewBox still works.
  assert.deepEqual(W.parseSvgSize('<svg width="200" height="50" viewBox="0 0 24 48"></svg>'),
    { width: 200, height: 50, ratio: 0.25 });
  assert.deepEqual(W.parseSvgSize('<svg viewBox="0 0 24 48"></svg>'),
    { width: 24, height: 48, ratio: 2 });
  assert.deepEqual(W.parseSvgSize('<svg width="100%" height="100%"></svg>'),
    { width: 0, height: 0, ratio: 1 });
});

check('pdf text items group into ordered lines', () => {
  const items = [
    { str: 'world', transform: [1, 0, 0, 1, 80, 700] },
    { str: 'Hello', transform: [1, 0, 0, 1, 40, 700] },
    { str: 'Second line', transform: [1, 0, 0, 1, 40, 660] },
    { str: '   ', transform: [1, 0, 0, 1, 40, 620] },
  ];
  assert.equal(W.groupTextItems(items), 'Hello world\nSecond line');
  assert.equal(W.groupTextItems([]), '');
});

await checkAsync('pdf rotate, page numbers and watermark with generated PDFs', async () => {
  const doc = await makePdf(3);
  const rotated = await P.rotatePdfPages(doc, { angle: 90, indices: [0, 2] });
  const loaded = await PDFDocument.load(rotated);
  assert.equal(loaded.getPage(0).getRotation().angle, 90);
  assert.equal(loaded.getPage(1).getRotation().angle, 0);
  assert.equal(loaded.getPage(2).getRotation().angle, 90);
  const upright = await P.rotatePdfPages(rotated, { angle: 270 });
  assert.equal((await PDFDocument.load(upright)).getPage(0).getRotation().angle, 0);
  await assert.rejects(() => P.rotatePdfPages(doc, { angle: 45 }), /90, 180 or 270/);
  await assert.rejects(() => P.rotatePdfPages(doc, { angle: 90, indices: [9] }), /does not exist/);

  const numbered = await P.addPageNumbers(doc, { format: 'of', skipFirst: true, startAt: 1 });
  assert.equal(await P.pdfPageCount(numbered), 3);
  assert.ok(numbered.byteLength > doc.byteLength - 500);
  const topNumbered = await P.addPageNumbers(doc, { position: 'top-right', format: 'page' });
  assert.equal(await P.pdfPageCount(topNumbered), 3);

  const stamped = await P.addPdfWatermark(doc, { text: 'DRAFT', opacity: 0.2, angle: 45 });
  assert.equal(await P.pdfPageCount(stamped), 3);
  const straight = await P.addPdfWatermark(doc, { text: 'Confidential copy for review only', angle: 0, indices: [1] });
  assert.equal(await P.pdfPageCount(straight), 3);
  await assert.rejects(() => P.addPdfWatermark(doc, { text: '  ' }), /watermark text/);
});

await checkAsync('pdf metadata view, edit and clear', async () => {
  const doc = await makePdf(2, 'Original Title');
  const before = await P.getPdfMetadata(doc);
  assert.equal(before.title, 'Original Title');
  assert.equal(before.pages, 2);
  const edited = await P.setPdfMetadata(doc, {
    title: 'Final Report', author: 'Ahmed Saffar', subject: 'Quarterly', keywords: 'report, final',
  });
  const after = await P.getPdfMetadata(edited);
  assert.equal(after.title, 'Final Report');
  assert.equal(after.author, 'Ahmed Saffar');
  assert.equal(after.subject, 'Quarterly');
  assert.match(after.keywords, /report/);
  const cleared = await P.setPdfMetadata(edited, { title: '', author: '', subject: '', keywords: '' });
  const clean = await P.getPdfMetadata(cleared);
  assert.equal(clean.title, '');
  assert.equal(clean.author, '');
});

await checkAsync('pdf crop margins and delete pages', async () => {
  const doc = await makePdf(4); // 400 x 400 pages
  const cropped = await P.cropPdfPages(doc, { margins: { left: 40, right: 40, top: 30, bottom: 30 } });
  const loaded = await PDFDocument.load(cropped);
  assert.equal(Math.round(loaded.getPage(0).getSize().width), 320);
  assert.equal(Math.round(loaded.getPage(0).getSize().height), 340);
  await assert.rejects(
    () => P.cropPdfPages(doc, { margins: { left: 300, right: 300, top: 0, bottom: 0 } }),
    /almost no page/);

  const deleted = await P.deletePdfPages(doc, F.parsePageRanges('2, 4', 4));
  assert.equal(deleted.kept, 2);
  assert.equal(deleted.removed, 2);
  assert.equal(await P.pdfPageCount(deleted.bytes), 2);
  await assert.rejects(() => P.deletePdfPages(doc, [0, 1, 2, 3]), /every page/);
  await assert.rejects(() => P.deletePdfPages(doc, [9]), /does not exist/);
});

await checkAsync('pdf.js text extraction groups real generated pages', async () => {
  const doc = await makePdf(2);
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = pdfjs.getDocument({ data: doc });
  const loaded = await task.promise;
  const page = await loaded.getPage(1);
  const text = W.groupTextItems((await page.getTextContent()).items);
  assert.match(text, /Page 1/);
  await task.destroy();
});

/* ---------------- Wave 5: migrating tools implemented plus new catalogue ---------------- */

check('readability Flesch score and grade', () => {
  const easy = V.readability('The cat sat on the mat. It was a warm day and the sun was bright. Birds sang in the trees near the house.');
  assert.ok(easy.flesch > 90); assert.equal(easy.words, 24); assert.equal(easy.sentences, 3);
  const hard = V.readability('The institutional implementation of comprehensive administrative regulations necessitates considerable documentation and systematic verification procedures throughout the organisation.');
  assert.ok(hard.flesch < easy.flesch); assert.ok(hard.complexWords > 3);
  assert.equal(V.countSyllables('cat'), 1); assert.equal(V.countSyllables('banana'), 3);
  throws(() => V.readability('Too short.'), /at least 10 words/);
});
check('keyword density counts words and phrases', () => {
  const r = V.keywordDensity('Free tools, free PDF tools for students. Free forever.', 'free tools');
  assert.equal(r.totalWords, 9);
  assert.equal(r.top[0].word, 'free'); assert.equal(r.top[0].count, 3);
  assert.equal(r.phrase.count, 1); assert.ok(r.phrase.percent > 20);
  throws(() => V.keywordDensity(''), /Paste some text/);
});
check('html to markdown basic conversion', () => {
  const md = V.htmlToMarkdown('<h1>Title</h1><p>Some <strong>bold</strong> and <em>italic</em> with a <a href="https://example.com">link</a>.</p><ul><li>One</li><li>Two</li></ul><img src="cat.jpg" alt="A cat">');
  assert.match(md, /^# Title/); assert.match(md, /\*\*bold\*\*/); assert.match(md, /\[link\]\(https:\/\/example\.com\)/);
  assert.match(md, /- One/); assert.match(md, /!\[A cat\]\(cat\.jpg\)/);
  assert.doesNotMatch(V.htmlToMarkdown('<script>alert(1)</script><p>Safe</p>'), /alert/);
});
check('utm builder builds tracked links', () => {
  const url = V.utmBuilder({ url: 'itsahmed.tech/tools', source: 'Linked In', medium: 'Social', campaign: 'Launch 2027' });
  assert.equal(url, 'https://itsahmed.tech/tools?utm_source=linked_in&utm_medium=social&utm_campaign=launch_2027');
  throws(() => V.utmBuilder({ url: 'example.com', source: '', medium: 'social', campaign: 'x' }), /source/);
});
check('caption generator templates use the topic', () => {
  const captions = V.captionIdeas({ topic: 'morning chai with friends', tone: 'funny' });
  assert.equal(captions.length, 5);
  assert.match(captions[0], /Morning chai with friends/);
  assert.match(captions[0], /#morning/);
  assert.doesNotMatch(V.captionIdeas({ topic: 'new office', platform: 'other' })[0], /#/);
  throws(() => V.captionIdeas({ topic: 'x' }), /what the post is about/);
});
check('instagram caption formatter keeps blank lines', () => {
  const r = V.formatInstagramCaption('Hello\n\nWorld\n#one #two');
  assert.equal(r.text, 'Hello\n\u2800\nWorld\n\u2800\n#one #two');
  assert.equal(r.hashtags, 2); assert.equal(r.overLimit, false);
  assert.equal(V.formatInstagramCaption('a'.repeat(2300)).overLimit, true);
});
check('emoji picker search', () => {
  const chai = V.searchEmojis('chai');
  assert.equal(chai.length, 1); assert.equal(chai[0].emojis[0][0], '☕');
  assert.ok(V.searchEmojis('').length >= 6);
  assert.equal(V.searchEmojis('zzzz').length, 0);
});
check('sql formatter clauses and strings', () => {
  const formatted = V.formatSql("select id, name from users where city = 'Lahore City' and age > 18 order by name limit 10");
  assert.match(formatted, /^SELECT\n  id,\n  name\nFROM users\nWHERE city = 'Lahore City'\n  AND age > 18\nORDER BY name\nLIMIT 10$/);
});
check('sql formatter line comments do not swallow following code', () => {
  // Regression: the code after a -- comment used to be pulled onto the
  // comment line, so formatting silently commented it out of the query.
  assert.equal(V.formatSql('SELECT -- pick name\nname, age FROM users WHERE age > 18'),
    'SELECT -- pick name\n  name, age\nFROM users\nWHERE age > 18');
  assert.equal(V.formatSql('SELECT name, -- age next\nage FROM users'),
    'SELECT\n  name,\n  -- age next\n  age\nFROM users');
  assert.equal(V.formatSql('SELECT name FROM -- main table\nusers WHERE age > 18'),
    'SELECT name\nFROM -- main table\n  users\nWHERE age > 18');
  assert.equal(V.formatSql("SELECT name FROM users WHERE age > 18 -- adults only\nAND city = 'Lahore'"),
    "SELECT name\nFROM users\nWHERE age > 18 -- adults only\n  AND city = 'Lahore'");
  assert.equal(V.formatSql('-- heading\nSELECT name FROM users'),
    '-- heading\nSELECT name\nFROM users');
  assert.equal(V.formatSql('select -- pick\nname from users', { keywordCase: 'lower' }),
    'select -- pick\n  name\nfrom users');
  // A -- inside a string is data, not a comment.
  assert.equal(V.formatSql("SELECT '-- not a comment' AS label, name FROM users"),
    "SELECT\n  '-- not a comment' AS label,\n  name\nFROM users");
});
check('xml formatter indents and catches mismatches', () => {
  assert.equal(V.formatXml('<root><item id="1">Hi</item><empty/></root>'),
    '<root>\n  <item id="1">Hi</item>\n  <empty/>\n</root>');
  throws(() => V.formatXml('<root><item></root>'), /Tag mismatch/);
  throws(() => V.formatXml('<root>'), /Unclosed tag/);
});
check('xml formatter keeps a DOCTYPE internal subset whole', () => {
  // Regression: the DOCTYPE token used to end at the first declaration's
  // >, so valid XML with an internal subset was rejected as invalid in
  // both format and minify modes. Quoted > and ] inside the subset, and
  // a subset comment holding ], must not end it early either.
  const doctype = '<!DOCTYPE greeting [ <!ENTITY name "Free > Fix">'
    + ' <!-- a ] in a comment --> <!ELEMENT greeting (#PCDATA)> ]>';
  const xml = `${doctype}<greeting>Hello &name;</greeting>`;
  assert.equal(V.formatXml(xml), `${doctype}\n<greeting>Hello &name;</greeting>`);
  assert.equal(V.formatXml(xml, { minify: true }), xml);
  assert.equal(
    V.formatXml("<!DOCTYPE root [ <!ENTITY x 'a ] b'> ]><root>&x;</root>", { minify: true }),
    "<!DOCTYPE root [ <!ENTITY x 'a ] b'> ]><root>&x;</root>");
  assert.equal(V.formatXml('<!DOCTYPE root><root><a>1</a></root>'),
    '<!DOCTYPE root>\n<root>\n  <a>1</a>\n</root>');
  // An unterminated subset is reported, not silently dropped.
  throws(() => V.formatXml('<!DOCTYPE root [ <!ENTITY x "y"><root/>'), /valid XML/);
});
check('yaml to json maps, lists and nesting', () => {
  const json = JSON.parse(V.yamlToJson('name: FreeFixBox\nfree: true\nprice: 0\ntools:\n  - pdf\n  - image\nowner:\n  name: Ahmed\n  city: Hyderabad\ntags: [a, b]'));
  assert.equal(json.name, 'FreeFixBox'); assert.equal(json.free, true); assert.equal(json.price, 0);
  assert.deepEqual(json.tools, ['pdf', 'image']);
  assert.equal(json.owner.city, 'Hyderabad'); assert.deepEqual(json.tags, ['a', 'b']);
  const users = JSON.parse(V.yamlToJson('users:\n  - name: Ahmed\n    age: 24\n  - name: Sara\n    age: 22'));
  assert.equal(users.users[1].name, 'Sara'); assert.equal(users.users[0].age, 24);
  throws(() => V.yamlToJson('a:\n\tb: 1'), /tab/);
  throws(() => V.yamlToJson('a: &anchor 1'), /anchors/);
});
check('yaml to json keeps quoted # and drops real comments', () => {
  // A # inside quotes is part of the value; cutting there used to corrupt
  // title: "a # b" into the string '"a'. List items kept their comments.
  const json = JSON.parse(V.yamlToJson(
    'title: "a # b" # real comment\nsingle: \'x # y\'\nnote: plain # comment\n'
    + 'url: https://example.com/page#section\ntags: ["a # b", c] # comment\n'
    + 'items:\n  - plain # comment\n  - "quoted # hash" # comment'));
  assert.equal(json.title, 'a # b');
  assert.equal(json.single, 'x # y');
  assert.equal(json.note, 'plain');
  assert.equal(json.url, 'https://example.com/page#section');
  assert.deepEqual(json.tags, ['a # b', 'c']);
  assert.deepEqual(json.items, ['plain', 'quoted # hash']);
  assert.equal(JSON.parse(V.yamlToJson("a: it's fine # comment")).a, "it's fine");
  assert.equal(JSON.parse(V.yamlToJson('a: # only a comment')).a, null);
});
check('yaml to json reports duplicate keys instead of dropping values', () => {
  // A repeated key used to keep only the last value with no warning, so
  // a config typo converted silently. Every mapping form must report it,
  // including quoted spellings of the same key.
  throws(() => V.yamlToJson('name: first\nname: second'), /Duplicate key "name"/);
  throws(() => V.yamlToJson('server:\n  port: 80\n  port: 443'), /Duplicate key "port"/);
  throws(() => V.yamlToJson('opts: {debug: true, debug: false}'), /Duplicate key "debug"/);
  throws(() => V.yamlToJson('opts: {debug: true, "debug": false}'), /Duplicate key "debug"/);
  throws(() => V.yamlToJson('"name": first\nname: second'), /Duplicate key "name"/);
  throws(() => V.yamlToJson('users:\n  - name: Ahmed\n    name: Sara'), /Duplicate key "name"/);
  throws(() => V.yamlToJson('notes: |\n  one\nnotes: two'), /Duplicate key "notes"/);
  // The same key in different mappings is normal YAML and still converts.
  const nested = JSON.parse(V.yamlToJson('a: 1\nb:\n  a: 2\nusers:\n  - name: Ahmed\n  - name: Sara'));
  assert.equal(nested.a, 1); assert.equal(nested.b.a, 2);
  assert.equal(nested.users[1].name, 'Sara');
  // A quoted flow key is the key itself, not a key with quotes in it, and
  // a __proto__ key stays in the output instead of vanishing.
  assert.equal(JSON.parse(V.yamlToJson('opts: {"debug": true}')).opts.debug, true);
  assert.match(V.yamlToJson('__proto__:\n  polluted: yes\nname: x'), /"__proto__"/);
});
check('attendance calculator both directions', () => {
  const behind = V.attendance({ attended: 60, total: 90, target: 75 });
  assert.equal(behind.percent, 66.67); assert.equal(behind.classesNeeded, 30); assert.equal(behind.onTrack, false);
  const ahead = V.attendance({ attended: 85, total: 100, target: 75 });
  assert.equal(ahead.canMiss, 13); assert.equal(ahead.onTrack, true);
  throws(() => V.attendance({ attended: 10, total: 5 }), /more than total/);
});
check('grade calculator weighted average', () => {
  const r = V.gradeCalculator([{ name: 'Math', score: 80, weight: 3 }, { name: 'English', score: 90, weight: 1 }]);
  assert.equal(r.percent, 82.5); assert.equal(r.grade, 'B'); assert.equal(r.subjects[1].grade, 'A');
  throws(() => V.gradeCalculator([{ score: 120, weight: 1 }]), /between 0 and 100/);
});
check('citation generator APA and MLA', () => {
  const book = V.citation({ type: 'book', authors: 'Ahmed Memon; Sara Khan', title: 'Tools for everyone', year: '2024', publisher: 'Example Press' });
  assert.equal(book.apa, 'Memon, A., & Khan, S. (2024). Tools for everyone. Example Press.');
  assert.equal(book.mla, 'Memon, Ahmed, and Sara Khan. Tools for everyone. Example Press, 2024.');
  const site = V.citation({ type: 'website', authors: 'Ahmed Memon', title: 'Free tools guide', publisher: 'FreeFixBox', url: 'https://example.com/guide' });
  assert.match(site.apa, /\(n\.d\.\)/); assert.match(site.mla, /example\.com/);
  // Terminal punctuation is never doubled: "et al." already ends with a
  // full stop, and titles or site names may arrive ending in ".", "?" or "!".
  const three = V.citation({ type: 'book', authors: 'Ahmed Memon; Sara Khan; Ali Raza', title: 'Tools for everyone', year: '2024', publisher: 'Example Press' });
  assert.equal(three.mla, 'Memon, Ahmed, et al. Tools for everyone. Example Press, 2024.');
  const dotted = V.citation({ type: 'journal', authors: 'Ahmed Memon; Sara Khan; Ali Raza', title: 'A study of tools.', year: '2024', journal: 'Journal of Tools', volume: '3', pages: '1-9' });
  assert.equal(dotted.mla, 'Memon, Ahmed, et al. "A study of tools." Journal of Tools, vol. 3, 2024, pp. 1-9.');
  const question = V.citation({ type: 'website', authors: 'Ahmed Memon', title: 'What is this?', publisher: 'Example Inc.', url: 'https://example.com/guide' });
  assert.equal(question.apa, 'Memon, A. (n.d.). What is this? Example Inc. https://example.com/guide');
  assert.equal(question.mla, 'Memon, Ahmed. "What is this?" Example Inc., https://example.com/guide.');
  throws(() => V.citation({ type: 'book', authors: 'Ahmed Memon', title: 'X', year: '2024' }), /publisher/);
});
check('time zone converter with offsets', () => {
  const r = V.convertTimeZone({ dateTime: '2027-01-01T16:00', fromZone: 'Asia/Karachi', toZone: 'Europe/London' });
  assert.equal(r.iso, '2027-01-01T11:00:00.000Z'); assert.equal(r.diffHours, -5);
  assert.match(r.to, /11:00 am/);
  const summer = V.convertTimeZone({ dateTime: '2027-07-01T16:00', fromZone: 'Asia/Karachi', toZone: 'Europe/London' });
  assert.equal(summer.diffHours, -4); // British Summer Time
  throws(() => V.convertTimeZone({ dateTime: '2027-01-01T16:00', fromZone: 'Nowhere/Place', toZone: 'UTC' }), /not a recognised/);
});
check('time zone fall-back hour uses the first occurrence in every zone', () => {
  // Regression: refining a single guessed offset landed on the second
  // occurrence east of UTC (Sydney 02:30 came out as 16:30Z, UTC+10)
  // while the warning claimed the first. The first occurrence is the
  // daylight-saving one, so the offset shown must be the DST offset.
  const first = (dateTime, fromZone) => V.convertTimeZone({ dateTime, fromZone, toZone: 'UTC' });
  const sydney = first('2026-04-05T02:30', 'Australia/Sydney');
  assert.equal(sydney.iso, '2026-04-04T15:30:00.000Z'); assert.equal(sydney.fromOffset, 'UTC+11:00');
  assert.match(sydney.warning, /first occurrence/);
  assert.equal(first('2026-04-05T02:30', 'Pacific/Auckland').iso, '2026-04-04T13:30:00.000Z');
  assert.equal(first('2026-04-05T03:00', 'Pacific/Chatham').iso, '2026-04-04T13:15:00.000Z');
  // Lord Howe shifts by only 30 minutes, so the repeat is 30 minutes wide.
  assert.equal(first('2026-04-05T01:45', 'Australia/Lord_Howe').iso, '2026-04-04T14:45:00.000Z');
  assert.equal(first('2026-10-25T01:30', 'Europe/London').iso, '2026-10-25T00:30:00.000Z');
  assert.equal(first('2026-11-01T01:30', 'America/New_York').iso, '2026-11-01T05:30:00.000Z');
  // Just after the repeat the time is unambiguous again: no warning,
  // standard offset.
  const after = first('2026-04-05T03:30', 'Australia/Sydney');
  assert.equal(after.iso, '2026-04-04T17:30:00.000Z'); assert.equal(after.fromOffset, 'UTC+10:00');
  assert.equal(after.warning, '');
  // Spring-forward gaps still do not exist, east of UTC included.
  throws(() => first('2026-10-04T02:30', 'Australia/Sydney'), /does not exist/);
  throws(() => first('2026-10-04T02:15', 'Australia/Lord_Howe'), /does not exist/);
  throws(() => first('2026-03-29T01:30', 'Europe/London'), /does not exist/);
});
check('number base converter including big numbers', () => {
  assert.deepEqual(V.numberBase('ff', 16), { binary: '11111111', octal: '377', decimal: '255', hex: 'FF' });
  assert.equal(V.numberBase('1010', 2).decimal, '10');
  assert.equal(V.numberBase('18446744073709551616', 10).hex, '10000000000000000');
  throws(() => V.numberBase('12', 2), /not a valid digit/);
});
check('number base fractions round at 12 digits instead of truncating', () => {
  // Regression: the fraction went through a float and was cut off at 12
  // digits, while the tool promises rounding. 0.1 in binary truncated to
  // 0.000110011001; rounded to 12 digits it is 0.000110011010 (the final
  // zero is trimmed). Hex likewise ends 99A, not 999.
  assert.deepEqual(V.numberBase('0.1', 10), {
    binary: '0.00011001101', octal: '0.063146314632', decimal: '0.1', hex: '0.19999999999A',
  });
  // The 13th decimal digit rounds the 12th up.
  assert.equal(V.numberBase('0.1234567890129', 10).decimal, '0.123456789013');
  // Rounding can carry into the whole part, grouping included.
  assert.equal(V.numberBase('0.9999999999999', 10).decimal, '1');
  assert.equal(V.numberBase('0.9999999999999', 10).binary, '1');
  assert.equal(V.numberBase('-0.9999999999999', 10).decimal, '-1');
  assert.equal(V.numberBase('1234567.9999999999999', 10, { group: true }).decimal, '1,234,568');
  // Exact fractions stay exact, and a value that rounds to zero in a
  // coarser base is plain 0 there, never negative zero, while a finer
  // base still shows the real digits.
  assert.equal(V.numberBase('FF.8', 16).decimal, '255.5');
  assert.deepEqual(V.numberBase('-0.0000000000001', 10), {
    binary: '0', octal: '0', decimal: '0', hex: '-0.00000000001C',
  });
  assert.equal(V.numberBase('-0', 10).decimal, '0');
});
check('document scanner pixel enhance modes', () => {
  const px = new Uint8ClampedArray([10, 20, 30, 255, 240, 240, 240, 255]);
  assert.deepEqual([...V.scanEnhancePixels(px, 2, 1, { mode: 'bw', threshold: 170 })], [0, 0, 0, 255, 255, 255, 255, 255]);
  const gray = V.scanEnhancePixels(px, 2, 1, { mode: 'grayscale', contrast: 0 });
  assert.equal(gray[0], gray[1]); assert.equal(gray[1], gray[2]);
  throws(() => V.scanEnhancePixels(px, 3, 1), /does not match/);
});
check('pdf embedded image pixel conversion', () => {
  const rgb = V.pdfImageToRgba({ width: 2, height: 1, kind: 2, data: new Uint8Array([255, 0, 0, 0, 255, 0]) });
  assert.deepEqual([...rgb], [255, 0, 0, 255, 0, 255, 0, 255]);
  const mono = V.pdfImageToRgba({ width: 8, height: 1, kind: 1, data: new Uint8Array([0b10101010]) });
  assert.equal(mono[0], 255); assert.equal(mono[4], 0);
  const refs = V.pdfImageRefs([1, 2, 1, 3], [['img1'], [], ['img1'], [{ width: 4, height: 4 }]],
    { paintImageXObject: 1, paintImageMaskXObject: 9, paintInlineImageXObject: 3 });
  assert.equal(refs.length, 2); assert.equal(refs[0].name, 'img1'); assert.ok(refs[1].inline);
});
check('speech chunks split long text', () => {
  const chunks = V.splitSpeechChunks('Hello world. This is a test! '.repeat(10), 60);
  assert.ok(chunks.length > 3); assert.ok(chunks.every((c) => c.length <= 60));
  throws(() => V.splitSpeechChunks(''), /read aloud/);
});
check('base64 image helpers', () => {
  assert.equal(V.bytesToBase64(new Uint8Array([104, 105])), 'aGk=');
  const info = V.dataUrlInfo('data:image/png;base64,iVBORw0KGgo=');
  assert.equal(info.mime, 'image/png'); assert.equal(info.size, 8); assert.equal(info.extension, 'png');
  throws(() => V.dataUrlInfo('not base64!!'), /not valid Base64/);
});
check('css and js minifiers keep strings', () => {
  assert.equal(V.minifyCss('/* note */ .a { color: red; margin: 0px; content: "a  b"; }').css,
    '.a{color:red;margin:0;content:"a  b"}');
  assert.equal(V.minifyJs('// hi\nconst x = 1 + 2; console.log("a // b", x);').js,
    'const x=1+2;console.log("a // b",x);');
});
check('QA regression: CSS minifier preserves meaning', () => {
  // A space before a pseudo-class is a descendant combinator, not padding.
  assert.equal(V.minifyCss('.card :hover { color: red; }').css, '.card :hover{color:red}');
  assert.equal(V.minifyCss('div ::before { content: "x"; } a :not(.x) { top: 0; }').css,
    'div ::before{content:"x"}a :not(.x){top:0}');
  assert.equal(V.minifyCss('.card > :first-child { color: red; } .a + :hover { top: 0; }').css,
    '.card>:first-child{color:red}.a+:hover{top:0}');
  assert.equal(V.minifyCss('.a :is(.b, .c) :hover { color: red; }').css, '.a :is(.b,.c) :hover{color:red}');
  // A quote inside a comment must not swallow the rules after it, and a
  // dropped comment still separates the tokens around it.
  assert.equal(V.minifyCss('/* " */ .a { color: red; } /* " */ .b { color: blue; }').css,
    '.a{color:red}.b{color:blue}');
  assert.equal(V.minifyCss("/* don't */ .a { color: red; }").css, '.a{color:red}');
  assert.equal(V.minifyCss('div/**/span { color: red; }').css, 'div span{color:red}');
  assert.equal(V.minifyCss('.a{color:red}/*! licence */.b{color:blue}').css,
    '.a{color:red}/*! licence */.b{color:blue}');
  // Strings and unquoted data URIs are verbatim, including ; } and :.
  assert.equal(V.minifyCss('.a { content: ";}"; background: url(data:image/png;base64,iVBORw0KGgo=); }').css,
    '.a{content:";}";background:url(data:image/png;base64,iVBORw0KGgo=)}');
  assert.equal(V.minifyCss('.a { background: url( "a b.png" ); }').css, '.a{background:url("a b.png")}');
  // Math functions keep the spaces CSS requires around + and -.
  assert.equal(V.minifyCss('.a { width: round(100% + 10px, 5px); height: hypot(3px + 4px, 5px); }').css,
    '.a{width:round(100% + 10px,5px);height:hypot(3px + 4px,5px)}');
  assert.equal(V.minifyCss('.a { width: calc(var(--w, 1px + 2px) + 3px); }').css,
    '.a{width:calc(var(--w,1px + 2px) + 3px)}');
  // Custom property values are token streams: internal spaces, the
  // space-only toggle value and value types all survive.
  assert.equal(V.minifyCss(':root { --toggle: ; --gap: 1rem + 2vw; --y: 0s; }').css,
    ':root{--toggle: ;--gap:1rem + 2vw;--y:0s}');
  assert.equal(V.minifyCss('.a { --a: 0px; width: var(--a); }').css, '.a{--a:0px;width:var(--a)}');
  // 0px becomes 0 only where a bare 0 means the same thing.
  assert.equal(V.minifyCss('.a { margin: 0px 0em; transition-duration: 0s; flex: 0px; top: 0%; }').css,
    '.a{margin:0 0;transition-duration:0s;flex:0px;top:0%}');
  // Media/container queries, attribute operators and !important.
  assert.equal(V.minifyCss('@media screen and (width >= 600px) { .a { display: none; } }').css,
    '@media screen and (width>=600px){.a{display:none}}');
  assert.equal(V.minifyCss('@container sidebar (min-width: 400px) { .a { color: red; } }').css,
    '@container sidebar (min-width:400px){.a{color:red}}');
  assert.equal(V.minifyCss('input[type = "text" i] { color: red ! important; }').css,
    'input[type="text" i]{color:red!important}');
  throws(() => V.minifyCss('.a { content: "abc; }'), /string is never closed/);
  throws(() => V.minifyCss('.a { background: url(x.png; }'), /url\(\.\.\.\) is never closed/);
});
check('QA regression: CSS beautifier preserves meaning', () => {
  assert.equal(DV.beautifyCss('.card :hover{color:red}'), '.card :hover {\n  color: red;\n}');
  assert.equal(DV.beautifyCss('div ::before{content:"x"}'), 'div ::before {\n  content: "x";\n}');
  assert.equal(DV.beautifyCss(':not(.a :hover){color:red}'), ':not(.a :hover) {\n  color: red;\n}');
  // A data URI semicolon is not a declaration separator.
  assert.equal(DV.beautifyCss('.a{background:url(data:image/png;base64,iVBORw0KGgo=);color:red}'),
    '.a {\n  background: url(data:image/png;base64,iVBORw0KGgo=);\n  color: red;\n}');
  // A comment inside a declaration must not drop its semicolon.
  assert.equal(DV.beautifyCss('.a{color:red/* note */;margin:0}'),
    '.a {\n  color: red /* note */;\n  margin: 0;\n}');
  assert.equal(DV.beautifyCss(':root{--toggle: ;}'), ':root {\n  --toggle: ;\n}');
  assert.equal(DV.beautifyCss('input[type="text"]{color:red!important}'),
    'input[type="text"] {\n  color: red !important;\n}');
  assert.equal(DV.beautifyCss('@import url("theme.css") screen and (min-width:400px);'),
    '@import url("theme.css") screen and (min-width: 400px);');
  throws(() => DV.beautifyCss('.a{content:"abc}'), /string is never closed/);
  throws(() => DV.beautifyCss('.a{background:url(x.png}'), /url\(\.\.\.\) is never closed/);
});
check('sitemap and htaccess generators', () => {
  const map = V.sitemapXml({ baseUrl: 'freefixbox.com', paths: '/tools/\n/about/?a=1&b=2' });
  assert.equal(map.count, 3); assert.match(map.xml, /https:\/\/freefixbox\.com\/tools\//);
  assert.match(map.xml, /a=1&amp;b=2/);
  // A site in a subfolder keeps that subfolder: home and relative paths
  // resolve under /blog/, a leading slash still means the domain root,
  // and the home page is not duplicated by an explicit /blog/ path.
  const sub = V.sitemapXml({ baseUrl: 'https://example.com/blog/', paths: 'contact/\n/blog/\n/about/' });
  assert.equal(sub.count, 3);
  assert.match(sub.xml, /<loc>https:\/\/example\.com\/blog\/<\/loc>/);
  assert.match(sub.xml, /<loc>https:\/\/example\.com\/blog\/contact\/<\/loc>/);
  assert.match(sub.xml, /<loc>https:\/\/example\.com\/about\/<\/loc>/);
  assert.equal((sub.xml.match(/example\.com\/blog\/<\/loc>/g) || []).length, 1);
  const ht = V.htaccessFile({ wwwMode: 'www' });
  assert.match(ht, /RewriteCond %\{HTTPS\} off/); assert.match(ht, /www\.%\{HTTP_HOST\}/);
  assert.match(ht, /Options -Indexes/);
});
check('gst, loan, ppi and social size calculators', () => {
  assert.deepEqual(V.gstCalculator(1000, 18, 'add'), { base: 1000, tax: 180, total: 1180, rate: 18 });
  assert.equal(V.gstCalculator(1180, 18, 'remove').base, 1000);
  const loan = V.loanCalculator(100000, 12, 1);
  assert.equal(loan.monthly, 8884.88); assert.equal(loan.yearly[0].balance, 0);
  assert.equal(V.screenPpi(1920, 1080, 24).ppi, 91.79);
  const social = V.checkSocialSize(1080, 1350);
  assert.equal(social.matches[0].name, 'Instagram portrait post'); assert.equal(social.matches[0].exact, true);
});

await checkAsync('pdf.js finds embedded images for extraction', async () => {
  const pdf = await PDFDocument.create();
  // 1x1 red PNG.
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const image = await pdf.embedPng(png);
  const page = pdf.addPage([300, 300]);
  page.drawImage(image, { x: 50, y: 50, width: 200, height: 200 });
  const bytes = await pdf.save();
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = pdfjs.getDocument({ data: bytes });
  const loaded = await task.promise;
  const firstPage = await loaded.getPage(1);
  const operatorList = await firstPage.getOperatorList();
  const refs = V.pdfImageRefs(operatorList.fnArray, operatorList.argsArray, pdfjs.OPS);
  assert.equal(refs.length, 1);
  const img = await new Promise((resolve) => firstPage.objs.get(refs[0].name, resolve));
  assert.equal(img.width, 1); assert.equal(img.height, 1);
  await task.destroy();
});

check('solid background removal on a synthetic product photo', () => {
  // 10x10 white background, navy 4x4 square in the middle, one grey edge pixel row
  const w = 10; const h = 10;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const i = (y * w + x) * 4;
    const inside = x >= 3 && x < 7 && y >= 3 && y < 7;
    const edge = !inside && x >= 2 && x < 8 && y >= 2 && y < 8;
    const [r, g, b] = inside ? [10, 40, 90] : edge ? [200, 200, 200] : [255, 255, 255];
    data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255;
  }
  assert.deepEqual(S.cornerColour(data, w, h), { r: 255, g: 255, b: 255 });
  const out = S.removeSolidBackground(data, w, h, { target: { r: 255, g: 255, b: 255 }, tolerance: 10, feather: 20 });
  const alphaAt = (x, y) => out.data[(y * w + x) * 4 + 3];
  assert.equal(alphaAt(0, 0), 0, 'white corner becomes transparent');
  assert.equal(alphaAt(5, 5), 255, 'navy subject stays opaque');
  const edgeAlpha = alphaAt(2, 5);
  assert.ok(edgeAlpha > 0 && edgeAlpha < 255, `grey edge is feathered, got ${edgeAlpha}`);
  assert.equal(out.removedPixels, 64);
  assert.ok(out.softenedPixels > 0);
  assert.equal(data[3], 255, 'input data is not mutated');
  const white = S.removeSolidBackground(data, w, h, { target: { r: 255, g: 255, b: 255 }, tolerance: 10, feather: 20, output: 'white' });
  assert.equal(white.data[3], 255, 'white output stays opaque');
  assert.deepEqual([white.data[0], white.data[1], white.data[2]], [255, 255, 255]);
  assert.equal(S.rgbToHex({ r: 10, g: 40, b: 90 }), '#0a285a');
  assert.deepEqual(S.hexToRgb('#0a285a'), { r: 10, g: 40, b: 90 });
  throws(() => S.removeSolidBackground(data, w, h, {}), /Pick the background colour/);
  throws(() => S.removeSolidBackground(data, 3, 3, { target: { r: 0, g: 0, b: 0 } }), /could not be read/);
});

check('audit regression fixes', () => {
  assert.equal(L.convertCase("don't stop it's fine", 'title'), "Don't Stop It's Fine");
  assert.notEqual(L.loremIpsum(2, 3, 1), L.loremIpsum(2, 3, 2));
  assert.equal(L.timestampToDate('946684800000').iso, '2000-01-01T00:00:00.000Z');
  assert.deepEqual(
    (({ years, months }) => ({ years, months }))(M.dateDifference('2025-06-15', '2027-01-10')),
    { years: 1, months: 6 });
  assert.equal(M.findReplace('price is x', 'price', '$100 $& $$').text, '$100 $& $$ is x');
  assert.equal(M.whatsappLink('0092 300 1234567'), 'https://wa.me/923001234567');
  throws(() => M.whatsappLink('0300 1234567'), /country code/);
  assert.equal(W.whatsappQrLink('00923001234567'), 'https://wa.me/923001234567');
  throws(() => W.whatsappQrLink('03001234567'), /country code/);
  const att = V.attendance({ attended: 2, total: 3, target: 66.67 });
  assert.equal(att.onTrack, false); assert.equal(att.canMiss, 0); assert.ok(att.classesNeeded >= 1);
  assert.equal(V.minifyJs('let c = a + +b;').js, 'let c=a+ +b;');
  assert.equal(V.minifyJs('const r = /a + b/;').js, 'const r=/a + b/;');
  assert.match(V.minifyJs('function f() { return\n42; }').js, /return\n42/);
  // Semicolon and debugger removal must not rewrite literal contents or a
  // property named debugger, and must keep an empty if body parseable.
  assert.equal(V.minifyJs('const s = "a;}b"; const r = /;}/;').js,
    'const s="a;}b";const r=/;}/;');
  assert.equal(V.minifyJs('const t = ";debugger;"; debugger; run();', { removeDebugger: true }).js,
    'const t=";debugger;";;run();');
  assert.equal(V.minifyJs('const o = { debugger: 1, run() { debugger; return o.debugger; } };',
    { removeDebugger: true }).js,
  'const o={debugger:1,run(){;return o.debugger}};');
  assert.equal(V.minifyJs('function f() { if (x); }').js, 'function f(){if(x);}');
  assert.equal(V.minifyJs('function f() { if (x) debugger; else run(); }',
    { removeDebugger: true }).js, 'function f(){if(x);else run();}');
  const bwLow = V.scanEnhancePixels(new Uint8ClampedArray([150, 150, 150, 255]), 1, 1, { mode: 'bw', contrast: 0, threshold: 170 });
  const bwHigh = V.scanEnhancePixels(new Uint8ClampedArray([150, 150, 150, 255]), 1, 1, { mode: 'bw', contrast: 100, threshold: 170 });
  assert.notEqual(bwLow[0], bwHigh[0]);
  throws(() => V.dataUrlInfo('data:text/html;base64,PGh0bWw+'), /not an image|does not look like an image/);
  throws(() => V.dataUrlInfo('AAAA'), /does not look like an image/);
});

await checkAsync('audit regression pdf crop origin and urdu text', async () => {
  const doc = await makePdf(1);
  const once = await P.cropPdfPages(doc, { margins: { left: 40, right: 40, top: 30, bottom: 30 } });
  const twice = await P.cropPdfPages(once, { margins: { left: 40, right: 40, top: 30, bottom: 30 } });
  const loaded = await PDFDocument.load(twice);
  assert.equal(Math.round(loaded.getPage(0).getCropBox().x), 80);
  assert.equal(Math.round(loaded.getPage(0).getCropBox().width), 240);
  await assert.rejects(() => P.signPdf(doc, { text: 'احمد' }), /cannot draw/);
  await assert.rejects(() => P.addPdfWatermark(doc, { text: 'مسودہ' }), /cannot draw/);
});


check('multipurpose text batch', () => {
  assert.equal(L.convertCase('helloWorld example-test','constant'),'HELLO_WORLD_EXAMPLE_TEST');
  assert.equal(L.slugify('The Quick Brown Fox Jumps',{removeStopWords:true,maxLength:15}),'quick-brown');
  assert.deepEqual(L.makeSlugs('Hello World\nHello World',{numberDuplicates:true}),['hello-world','hello-world-2']);
  assert.equal(L.textTarget('one two three',{target:5}).remaining,2);
  assert.equal(L.keywordFrequency('the cat and the dog cat bird cat')[0].word,'cat');
  assert.equal(L.generateLorem({mode:'words',count:5,seed:1}).replace(/\.$/,'').split(' ').length,5);
});
check('multipurpose creator batch', () => {
  assert.deepEqual(CR.randomGradient(7),CR.randomGradient(7));
  assert.equal(CR.harmonyPalette('#2563eb','triadic',7).length,7);
  assert.match(CR.buildUtm({url:'https://example.com/?a=1',source:'instagram',medium:'bio',campaign:'launch'}).url,/a=1/);
  assert.ok(CR.searchEmojisV2('cricket').length>0);
});
check('multipurpose developer batch', () => {
  assert.equal(DV.formatDigest(DV.md5Bytes(new TextEncoder().encode('abc'))),'900150983cd24fb0d6963f7d28e17f72');
  assert.equal(DV.formatDigest(DV.crc32Bytes(new TextEncoder().encode('123456789'))),'cbf43926');
  assert.equal(DV.processJson('{"b":1,"a":2}',{mode:'minify',sortKeys:true}).output,'{"a":2,"b":1}');
  assert.ok(DV.explainCronDev('0 0 29 2 *').next[0].includes('2028'));
});
check('multipurpose calculator batch', () => {
  assert.equal(CA.gstCalc(118,18,'inclusive').base,100);
  assert.equal(CA.discountCalc({price:1000,discounts:[20,10],taxRate:18}).final,849.6);
  assert.equal(Math.round(CA.emiCalc({principal:100000,annualRate:12,months:12}).monthly*100)/100,8884.88);
  assert.equal(CA.attendanceCalc({attended:33,total:40,target:75}).canMiss,4);
});

check('new tools zakat barcode invoice', () => {
  const z = NT.zakatCalc({ cash: 1000000, silverPricePerGram: 300 });
  assert.equal(z.nisab, 183708); assert.equal(z.zakat, 25000); assert.equal(z.due, true);
  assert.equal(NT.zakatCalc({ cash: 1000, silverPricePerGram: 300 }).zakat, 0);
  assert.equal(NT.barcodeEncode('590123412345', 'ean13').digits, '5901234123457');
  assert.equal(NT.barcodeEncode('03600029145', 'upca').digits, '036000291452');
  assert.equal(NT.barcodeEncode('9638507', 'ean8').digits, '96385074');
  assert.equal(NT.barcodeEncode('5901234123457', 'ean13').modules, 95);
  throws(() => NT.barcodeEncode('5901234123450', 'ean13'), /last digit should be 7/);
  const inv = NT.invoiceTotals([{ description: 'Website', qty: 1, rate: 50000 }, { description: 'Hosting', qty: 2, rate: 5000 }], { discountPercent: 10, taxPercent: 18, amountPaid: 20000 });
  assert.equal(inv.subtotal, 60000); assert.equal(inv.total, 63720); assert.equal(inv.balance, 43720);
  // Invoice PDF pagination: long invoices must flow onto further pages
  // instead of running off page one and silently losing items, and the
  // totals block must stay above the bottom margin on the last page.
  assert.deepEqual(NT.invoicePdfPlan(1, 2).pages, [1]);
  assert.deepEqual(NT.invoicePdfPlan(30, 2).pages, [15, 15]);
  assert.deepEqual(NT.invoicePdfPlan(31, 2).pages, [30, 1]);
  assert.deepEqual(NT.invoicePdfPlan(100, 7).pages, [30, 33, 33, 4]);
  const g = NT.INVOICE_PDF_GEOMETRY;
  for (let rows = 1; rows <= 200; rows += 1) {
    for (let lines = 2; lines <= 7; lines += 1) {
      const plan = NT.invoicePdfPlan(rows, lines);
      assert.equal(plan.pages.reduce((a, b) => a + b, 0), rows);
      assert.equal(plan.totalsPage, plan.pages.length - 1);
      plan.pages.forEach((count, i) => {
        const startY = i === 0 ? g.firstRowY : g.continuationRowY;
        assert.ok(startY - (count - 1) * g.rowHeight >= g.minRowY);
      });
      const lastStartY = plan.pages.length === 1 ? g.firstRowY : g.continuationRowY;
      const lastRowY = lastStartY - (plan.pages.at(-1) - 1) * g.rowHeight;
      assert.ok(lastRowY - 30 - (lines - 1) * g.rowHeight - 44 >= g.bottomY);
    }
  }
});

check('qa image student creator modes', () => {
  // Image geometry and file helpers
  assert.equal(F.resizePlan(10000, 1, { mode: 'pixels', width: 1, height: 1000, fit: 'fill-crop' }).crop.sw, 1);
  throws(() => F.resizePlan(100, 100, { mode: 'pixels', width: 50, height: 0.4 }), /height of at least 1/);
  throws(() => F.resizePlan(100, 100, { mode: 'bogus', width: 50 }), /Choose how to resize/);
  throws(() => F.fitDimensions(100, 100, -50, 100), /maximum width/);
  assert.equal(F.formatBytes(5 * 1024 ** 3), '5.00 GB');
  assert.equal(F.baseName('\u0645\u06cc\u0631\u06cc \u062a\u0635\u0648\u06cc\u0631.png'), '\u0645\u06cc\u0631\u06cc \u062a\u0635\u0648\u06cc\u0631');
  throws(() => W.passportSheetLayout(3000, 500, 1), /wider than the sheet/);
  throws(() => W.passportSheetLayout(413, 531, 0), /at least one copy/);
  throws(() => W.collageLayout(1, 2, 100, 100, 10), /at least two/);
  assert.equal(W.watermarkPoint(200, 100, 500, 20, 'bottom-right').x, 0);
  throws(() => W.fitRect(100, 100, 50, 50, 'bogus'), /fills the box/);
  const white = S.removeSolidBackground(
    new Uint8ClampedArray([0, 0, 0, 0, 255, 0, 0, 128, 255, 255, 255, 255]),
    3, 1, { target: { r: 255, g: 255, b: 255 }, output: 'white' });
  assert.deepEqual([...white.data.slice(0, 4)], [255, 255, 255, 255]);
  assert.equal(white.data[7], 255);
  assert.deepEqual([...V.scanEnhancePixels(new Uint8ClampedArray([0, 0, 0, 0]), 1, 1, {})], [255, 255, 255, 255]);
  throws(() => V.scanEnhancePixels(new Uint8ClampedArray([0, 0, 0, 255]), 1, 1, { mode: 'bogus' }), /scan style/);
  assert.equal(V.dataUrlInfo('data:image/svg+xml;utf8,<svg></svg>').mime, 'image/svg+xml');
  assert.equal(V.dataUrlInfo('data:image/png;charset=utf-8;base64,iVBORw0KGgo').base64, 'iVBORw0KGgo=');
  assert.equal(V.dataUrlInfo('iVBORw0KGgo').size, 8);

  // Student modes
  throws(() => M.marksSubjects('Math -5/100'), /cannot be negative/);
  throws(() => M.marksNeeded({ total: 100, targetPercent: 90, obtainedSoFar: 10, remainingTotal: 500 }), /more than the total/);
  throws(() => M.cgpa([{ gpa: '', credits: '' }, { gpa: '9', credits: '3' }]), /Semester 2/);
  assert.equal(M.cgpaFromCourses([{ grade: 'D-', credits: 3 }]).cgpa, 0.7);
  assert.equal(V.gradeCalculator([{ score: 90, weight: '' }], { mode: 'simple' }).percent, 90);
  throws(() => V.gradeCalculator([{ score: 90, weight: '' }, { score: 50, weight: 1 }]), /no weight/);
  assert.equal(V.gradeCalculator([{ score: 79.996, weight: 1 }], { target: 80 }).meetsTarget, false);
  assert.equal(V.citation({ type: 'book', authors: 'Memon, Ahmed', title: 'The Big Book.', year: '2024', publisher: 'Acme.' }).apa,
    'Memon, A. (2024). The Big Book. Acme.');
  throws(() => V.citation({ type: 'website', authors: 'Ahmed Memon', title: 'Page', year: 'nope', url: 'example.com' }), /four digit year/);

  // Creator modes
  assert.ok(CR.generateHashtags('street food', { style: 'camel', count: 12 }).tags.includes('#streetTips'));
  assert.ok(CR.generateHashtags('AI art', { count: 5 }).tags.includes('#ai'));
  assert.equal(CR.captionOptions({ topic: '!!' }).length, 3);
  throws(() => CR.captionOptions({ topic: 'my trip', cta: 'bogus' }), /call to action/);
  assert.equal(CR.checkSocialSizeV2(500, 500).matches[0].exact, true);
  assert.equal(CR.checkSocialSizeV2(500, 500).matches[0].name, 'WhatsApp profile photo');
  assert.ok(CR.usernameStyles('ahmed memon', { separator: 'underscore' }).includes('ahmed_memon_official'));
  assert.ok(CR.usernameStyles('alexanderthegreatofmacedon12345', { style: 'professional' }).length > 0);
  assert.equal(CR.qrPayload('email', { email: 'a@b.com' }), 'mailto:a@b.com');
  assert.equal(CR.qrPayload('location', { lat: '25.396', lng: '68.3578' }), 'geo:25.396,68.3578');
  throws(() => CR.qrPayload('location', { lat: '91', lng: '0' }), /latitude/);
  throws(() => CR.qrPayload('wifi', { ssid: 'Home', password: '' }), /Wi-Fi password/);
  assert.match(CR.qrPayload('vcard', { name: 'A; B', phone: '+92 300 1234567' }), /FN:A\\; B/);
  throws(() => M.whatsappLink('+92 300 1234567 ext 89'), /extensions/);
  const bio = M.bioIdeas({ name: `${'A'.repeat(70)}${'\u{1F600}'.repeat(30)}`, role: 'dev', platform: 'tiktok' })[0];
  assert.ok(!/[\uD800-\uDBFF]$/.test(bio) && ![...bio].some((ch) => ch.length === 1 && ch >= '\uD800' && ch <= '\uDFFF'));
  assert.equal(NT.invoiceTotals([{ description: 'x', qty: 1, rate: 100 }], { amountPaid: 150 }).overpaid, 50);
  throws(() => NT.invoiceTotals([{ description: 'x', qty: 0, rate: 100 }]), /Quantity/);
});



check('pdf qa modes: ranges, selection, text grouping, exif', () => {
  // A bare dash used to select the whole document.
  throws(() => F.parsePageRanges('-', 5), /not a page or range/);
  assert.deepEqual(F.parsePageRanges('1–3; 5', 6), [0, 1, 2, 4]);
  assert.deepEqual(F.parsePageRanges('-2', 5), [0, 1]);
  throws(() => W.pageSelectionIndices(5, 'bogus'), /Choose which pages/);
  assert.deepEqual(W.pageSelectionIndices(5, 'range', [3, 0, 3]), [3, 0]);
  throws(() => W.pageSelectionIndices(1, 'even'), /no even pages/);
  // Real pdf.js geometry: word fragments join without a space, a
  // superscript stays on its line, the next line stays separate.
  const items = [
    { str: 'Hel', width: 20, height: 12, transform: [12, 0, 0, 12, 50, 700] },
    { str: 'lo', width: 13, height: 12, transform: [12, 0, 0, 12, 70, 700] },
    { str: 'world', width: 33, height: 12, transform: [12, 0, 0, 12, 90, 700] },
    { str: 'x', width: 6, height: 12, transform: [12, 0, 0, 12, 50, 650] },
    { str: '2', width: 4.4, height: 8, transform: [8, 0, 0, 8, 56, 656] },
    { str: 'next line', width: 50, height: 12, transform: [12, 0, 0, 12, 50, 620] },
  ];
  assert.equal(W.groupTextItems(items), 'Hello world\nx2\nnext line');
  assert.deepEqual(W.cleanMetadata({ keywords: 'Report; final, report' }).keywords, ['Report', 'final']);
  assert.equal(W.pageNumberLabel('plain', 0, 10, NaN), '1');
  assert.equal(W.pageNumberLabel('of', 0, 10, 0), '0 of 9');
  // Synthetic JPEG with EXIF orientation 6 (phone photo stored sideways).
  const exifJpeg = Uint8Array.from([
    0xff, 0xd8, 0xff, 0xe1, 0x00, 0x22, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00,
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00,
    0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00, 0x00, 0x06, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00, 0xff, 0xd9,
  ]);
  assert.equal(F.jpegExifOrientation(exifJpeg), 6);
  assert.equal(F.jpegExifOrientation(new Uint8Array([1, 2, 3])), 1);
  throws(() => V.pdfImageToRgba({ width: 4, height: 4, kind: 2, data: new Uint8Array(3) }), /could not be read/);
});

await checkAsync('pdf qa engine: empty selection, sign, compress, crop rotation', async () => {
  const doc = await makePdf(3); // 400 x 400 pages
  // Empty page lists are mistakes, not "every page".
  await assert.rejects(() => P.deletePdfPages(doc, []), /Type the pages to delete/);
  await assert.rejects(() => P.deletePdfPages(doc, null), /Type the pages to delete/);
  await assert.rejects(() => P.rotatePdfPages(doc, { angle: 90, indices: [] }), /at least one page/);
  await assert.rejects(() => P.addPdfWatermark(doc, { text: 'X', indices: [] }), /at least one page/);
  await assert.rejects(() => P.cropPdfPages(doc, { margins: { left: 10 }, indices: [] }), /at least one page/);
  await assert.rejects(() => P.extractPdfPages(doc, null), /at least one page/);
  // A duplicated index must not rotate the page twice.
  const rotated = await P.rotatePdfPages(doc, { angle: 90, indices: [0, 0] });
  assert.equal((await PDFDocument.load(rotated)).getPage(0).getRotation().angle, 90);
  // Signing every page ignores a stale single-page number; bad ones error cleanly.
  assert.equal(await P.pdfPageCount(await P.signPdf(doc, { text: 'Ahmed', allPages: true, pageIndex: 99 })), 3);
  await assert.rejects(() => P.signPdf(doc, { text: 'Ahmed', pageIndex: NaN }), /between 1 and 3/);
  await assert.rejects(() => P.signPdf(doc, { text: 'Ahmed', pageIndex: 1.5 }), /between 1 and 3/);
  // NaN options fall back instead of crashing inside pdf-lib.
  assert.equal(await P.pdfPageCount(await P.addPdfWatermark(doc, { text: 'DRAFT', angle: NaN, fontSize: NaN, opacity: NaN })), 3);
  assert.equal(await P.pdfPageCount(await P.addPageNumbers(doc, { startAt: NaN, fontSize: -5 })), 3);
  await assert.rejects(() => P.compressPdfBestEffort(doc, NaN), /bigger than zero/);
  const once = await P.compressPdfBestEffort(doc, 1024 * 1024);
  const twice = await P.compressPdfBestEffort(once.bytes, 1024 * 1024);
  assert.ok(twice.size <= twice.originalSize, 'compress never grows the file');
  // Crop margins are visual: trimming the top of a 90 degree page trims
  // the stored left edge, so the crop box moves in x, not y.
  const sideways = await P.rotatePdfPages(doc, { angle: 90, indices: [0] });
  const cropped = await P.cropPdfPages(sideways, {
    margins: { left: 0, right: 0, top: 100, bottom: 0 }, indices: [0],
  });
  const box = (await PDFDocument.load(cropped)).getPage(0).getCropBox();
  assert.equal(Math.round(box.x), 100);
  assert.equal(Math.round(box.width), 300);
  assert.equal(Math.round(box.height), 400);
  // Remove-all metadata also clears creator and producer.
  const cleared = await P.setPdfMetadata(doc, { title: '', author: '', subject: '', keywords: '' },
    { clearCreatorProducer: true });
  const meta = await P.getPdfMetadata(cleared);
  assert.equal(meta.creator, '');
  // pdf-lib always stamps its own producer name on save; it carries no
  // personal data, and the original producer is gone either way.
  assert.ok(!/FreeFixBox|Test/.test(meta.producer));
  // Image modes validate their inputs.
  await assert.rejects(() => P.imagesToPdf([{ bytes: new Uint8Array([1]), type: 'gif' }]), /JPG and PNG/);
  const png = Uint8Array.from(Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64'));
  const fitted = await P.imagesToPdf([{ bytes: png, type: 'png' }], { pageSize: 'bogus', margin: NaN, orientation: 'bogus' });
  assert.equal(await P.pdfPageCount(fitted), 1);
});

check('QA regression: text tool modes', () => {
  assert.equal(L.convertCase('a b c d', 'alternating'), 'a B c D');
  assert.equal(L.convertCase('a b c d', 'alternating-upper'), 'A b C d');
  assert.deepEqual(L.makeSlugs('Hello\nHello\nHello 2', { numberDuplicates: true }),
    ['hello', 'hello-2', 'hello-2-2']);
  assert.deepEqual(L.makeSlugs('Hello 2\nHello\nHello', { numberDuplicates: true }),
    ['hello-2', 'hello', 'hello-3']);
  assert.equal(M.sortLines('banana\n10 apples\napple\n2 pears', 'numeric-desc').text,
    '10 apples\n2 pears\napple\nbanana');
  assert.equal(M.sortLines('banana\n2027-01-02 x\napple\n2026-01-02 y', 'date-asc').text,
    '2026-01-02 y\n2027-01-02 x\napple\nbanana');
  assert.deepEqual(
    (() => { const r = M.diffLines('', 'x'); return [r.added, r.removed]; })(), [1, 0]);
  assert.deepEqual(M.extractContacts('Meeting 2027-01-02, call +92 300 1234567').phones,
    ['+92 300 1234567']);
  throws(() => M.romanNumeral('2026.9'), /whole number/);
  assert.match(M.markdownToHtml('# Title\n\nuse snake_case_name and [local](/about)'),
    /<h2>Title<\/h2>[\s\S]*snake_case_name[\s\S]*href="\/about"/);
  assert.equal(M.htmlEntities('&eacute; &euro;', 'decode'), 'é €');
  assert.equal(M.humanFileSize(999999), '1 MB');
  assert.equal(M.characterStats('hello, world!').longestWord, 'hello');
  assert.equal(V.keywordDensity('a a a', '', { ngram: 2 }).top[0].percent, 100);
  assert.match(V.htmlToMarkdown('<p><a href="https://x.com"><strong>bold</strong></a></p>'),
    /\[\*\*bold\*\*\]\(https:\/\/x\.com\)/);
  // Nested lists keep their structure and indentation instead of merging
  // into the parent item, a nested ordered list must not renumber its
  // parent, and items without </li> (valid HTML) stay separate.
  assert.equal(
    V.htmlToMarkdown('<ul><li>one<ul><li>sub1</li><li>sub2<ul><li>deep</li></ul></li></ul></li><li>two</li></ul>'),
    '- one\n  - sub1\n  - sub2\n    - deep\n- two');
  assert.equal(
    V.htmlToMarkdown('<ol><li>a<ol><li>a1</li><li>a2</li></ol></li><li>b</li></ol>'),
    '1. a\n   1. a1\n   2. a2\n2. b');
  assert.equal(V.htmlToMarkdown('<ul><li>one<li>two</ul>'), '- one\n- two');
  assert.equal(
    V.htmlToMarkdown('<ul><li>mixed<ol start="3"><li>third</li></ol></li></ul>'),
    '- mixed\n  3. third');
  // Code blocks keep their indentation, blank lines and spacing exactly:
  // the prose whitespace cleanup used to flatten Python blocks to one
  // space of indent and collapse the blank lines inside them.
  assert.equal(
    V.htmlToMarkdown('<p>Before</p><pre><code>def f():\n    if x:\n        return  1\n\n\n    return 2</code></pre><p>After  text</p>'),
    'Before\n\n```\ndef f():\n    if x:\n        return  1\n\n\n    return 2\n```\n\nAfter text');
  // Entities in code decode once, and a fence inside the code cannot
  // close the block early.
  assert.equal(V.htmlToMarkdown('<pre>&amp;lt;tag&amp;gt;</pre>'), '```\n&lt;tag&gt;\n```');
  assert.equal(V.htmlToMarkdown('<pre>```\ninner\n```</pre>'), '````\n```\ninner\n```\n````');
  assert.deepEqual(V.splitSpeechChunks('Pi is 3.14 exactly. Done!'),
    ['Pi is 3.14 exactly.', 'Done!']);
});

check('QA regression: developer tool modes', () => {
  assert.equal(DV.base64Text('data:text/plain;base64,SGVsbG8=', { direction: 'decode' }), 'Hello');
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  throws(() => DV.decodeJwtDetailed(`${enc({ alg: 'none' })}.${enc(null)}.`), /not a JSON object/);
  throws(() => DV.explainCronDev('1,,2 * * * *'), /empty item/);
  throws(() => DV.explainCronDev('1-2-3 * * * *'), /not valid/);
  throws(() => DV.explainCronDev('? * * * *'), /not valid for minute/);
  assert.equal(DV.explainCronDev('0 0 29 2 *', { from: new Date('2027-01-01T00:00:00'), count: 20 }).next.length, 20);
  assert.match(DV.beautifyCss('a:hover{color:red}:root{--gap:4px}.a{background:url(http://x/y.png)}'),
    /a:hover \{\n  color: red;\n\}\n:root \{\n  --gap: 4px;\n\}/);
  assert.match(DV.beautifyCss('@media (max-width:600px){a{color:blue}}'), /\(max-width: 600px\)/);
  assert.equal(V.minifyCss('.a{width:calc(100% + 10px);margin:calc(min(1rem, 2vw) - 2px)}').css,
    '.a{width:calc(100% + 10px);margin:calc(min(1rem,2vw) - 2px)}');
  assert.match(V.formatSql('select a from t inner join u on t.id=u.id'), /INNER JOIN u/);
  assert.match(V.formatSql('-- select old\nselect id from users'), /^-- select old\nSELECT id\nFROM users$/);
  assert.equal(V.formatXml('<p>Hello <b>world</b> again</p>', { minify: true }),
    '<p>Hello <b>world</b> again</p>');
  assert.match(V.formatXml('<a title="1 > 0"><b>x</b></a>'), /title="1 > 0"/);
  assert.equal(JSON.parse(V.yamlToJson('url: https://example.com/?a=1&b=2')).url,
    'https://example.com/?a=1&b=2');
  throws(() => M.jsonToCsv('[{}]'), /no columns/);
  assert.match(V.sitemapXml({ baseUrl: 'https://example.com', paths: '/a', priority: '0.85', includeHome: false }).xml,
    /<priority>0\.85<\/priority>/);
  throws(() => V.sitemapXml({ baseUrl: 'https://example.com', paths: '/a', lastmod: '2027-02-31' }),
    /real date/);
});

check('QA regression: calculator tool modes', () => {
  const gst = CA.gstCalc(0.05, 18, 'exclusive');
  assert.equal(Math.round((gst.cgst + gst.sgst) * 100) / 100, gst.tax);
  assert.equal(CA.ageCalc('0099-01-01', '0100-01-01').years, 1);
  assert.equal(CA.ageCalc('2000-02-29', '2027-02-28').isBirthday, true);
  // "Today" is the visitor's local calendar date, not the UTC date: the
  // local fields of this moment are 2 Jan whatever timezone runs the test,
  // while its UTC date is 1 Jan east of UTC.
  assert.equal(CA.localDateIso(new Date(2027, 0, 2, 2, 30)), '2027-01-02');
  assert.equal(CA.localDateIso(new Date(2027, 11, 31, 23, 59)), '2027-12-31');
  assert.equal(CA.addSubtractDate('2027-01-01', 100000, 'years', 'add').date, '102027-01-01');
  assert.equal(L.describeColor('hsl(360, 100%, 50%)').hex, '#ff0000');
  throws(() => L.describeColor('hsl(999, 200%, 50%)'), /HSL hue/);
  throws(() => L.describeColor('rgb(1, 2, 3)garbage'), /Enter a colour/);
  throws(() => V.convertTimeZone({ dateTime: '2027-03-14T02:30', fromZone: 'America/New_York', toZone: 'UTC' }),
    /does not exist/);
  assert.match(V.convertTimeZone({ dateTime: '2027-11-07T01:30', fromZone: 'America/New_York', toZone: 'UTC' }).warning,
    /twice/);
  throws(() => NT.zakatCalc({ goldGrams: 100, silverPricePerGram: 100 }), /gold price/);
});

check('accept matching for dropped and pasted files', () => {
  const img = 'image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif';
  assert.equal(F.fileMatchesAccept({ name: 'photo.JPG', type: 'image/jpeg' }, img), true);
  assert.equal(F.fileMatchesAccept({ name: 'notes.pdf', type: 'application/pdf' }, img), false);
  // No reported type (common for HEIC/SVG on Windows): extension decides.
  assert.equal(F.fileMatchesAccept({ name: 'IMG_1.HEIC', type: '' }, '.heic,.heif,image/heic,image/heif'), true);
  assert.equal(F.fileMatchesAccept({ name: 'logo.svg', type: '' }, 'image/svg+xml,.svg'), true);
  assert.equal(F.fileMatchesAccept({ name: 'scan.pdf', type: '' }, 'application/pdf,.pdf'), true);
  // Wildcards, and a reported type is not overridden by a renamed extension.
  assert.equal(F.fileMatchesAccept({ name: 'x.png', type: 'image/png' }, 'image/*'), true);
  assert.equal(F.fileMatchesAccept({ name: 'x.png', type: 'application/pdf' }, 'image/*'), false);
  assert.equal(F.fileMatchesAccept({ name: 'x.txt', type: 'text/plain; charset=utf-8' }, 'text/plain,.txt'), true);
  assert.equal(F.fileMatchesAccept({ name: 'anything.bin', type: '' }, ''), true);
  const { accepted, rejected } = F.partitionAcceptedFiles(
    [{ name: 'a.jpg', type: 'image/jpeg' }, { name: 'b.pdf', type: 'application/pdf' }, { name: 'c.png', type: '' }],
    img,
  );
  assert.deepEqual(accepted.map((f) => f.name), ['a.jpg', 'c.png']);
  assert.deepEqual(rejected.map((f) => f.name), ['b.pdf']);
});

check('offline service worker keeps its safety rules', () => {
  const sw = fs.readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
  // Only same-origin GET requests are handled, so tool input and files
  // (which are never fetched) can never enter the cache.
  assert.match(sw, /request\.method !== 'GET'/);
  assert.match(sw, /url\.origin !== self\.location\.origin/);
  // Heavy engines stay out of the cache to protect storage quota.
  for (const prefix of ['/ocr/', '/pdfjs/', '/qpdf/']) assert.ok(sw.includes(`'${prefix}'`), prefix);
  // Unvisited pages offline land on the plain fallback page, and old
  // cache versions are deleted on activation.
  assert.ok(sw.includes("'/offline/'"));
  assert.match(sw, /caches\.delete/);
  // Registration is production only, so development never sees stale pages.
  const registration = fs.readFileSync(
    new URL('../src/components/ServiceWorker.tsx', import.meta.url), 'utf8');
  assert.match(registration, /NODE_ENV !== 'production'/);
  assert.match(registration, /register\('\/sw\.js'/);
});

check('tool failure fallback tells the truth and offers recovery', () => {
  // Chunk-load failures (stale page after a deploy, connection dropped
  // mid-load) are told to reload, because retrying the same missing
  // file cannot work. Browser wordings differ, so cover each one.
  const chunkErrors = [
    Object.assign(new Error('Loading chunk 482 failed.'), { name: 'ChunkLoadError' }),
    new Error('Failed to fetch dynamically imported module: https://freefixbox.me/_next/static/chunks/x.js'),
    new Error('error loading dynamically imported module'),
    new Error('Importing a module script failed.'),
  ];
  for (const e of chunkErrors) {
    assert.equal(ER.isChunkLoadError(e), true, e.message);
    const copy = ER.toolFailureCopy(e);
    assert.equal(copy.reloadFirst, true);
    assert.match(copy.body, /Reload the page/);
    assert.match(copy.body, /Nothing you entered was uploaded/);
  }
  // A bug inside a tool is a different message: try again first, and
  // honestly warn that input may need re-entering.
  const bug = ER.toolFailureCopy(new TypeError('x is not a function'));
  assert.equal(ER.isChunkLoadError(new TypeError('x is not a function')), false);
  assert.equal(bug.reloadFirst, false);
  assert.match(bug.body, /may need to enter it again/);
  assert.equal(ER.isChunkLoadError(null), false);
  assert.equal(ER.isChunkLoadError(undefined), false);
  assert.equal(ER.isChunkLoadError(''), false);
  // The boundary is actually wired around every tool, keyed by slug so
  // one tool's failure cannot follow the visitor to the next tool, and
  // an unknown slug shows a message instead of a blank panel.
  const workbench = fs.readFileSync(
    new URL('../src/components/tools/ToolWorkbench.tsx', import.meta.url), 'utf8');
  assert.match(workbench, /<ToolErrorBoundary key=\{slug\}>/);
  assert.match(workbench, /This tool is not available/);
  assert.doesNotMatch(workbench, /if \(!Tool\) return null/);
  const boundary = fs.readFileSync(
    new URL('../src/components/tools/ToolErrorBoundary.tsx', import.meta.url), 'utf8');
  assert.match(boundary, /getDerivedStateFromError/);
  assert.match(boundary, /role="alert"/);
  assert.match(boundary, /window\.location\.reload\(\)/);
  // Page-level failures get the same plain recovery, not the framework
  // default screen with no way back into the site.
  const errorPage = fs.readFileSync(
    new URL('../src/app/error.tsx', import.meta.url), 'utf8');
  assert.match(errorPage, /Browse all tools/);
  assert.match(errorPage, /isChunkLoadError/);
});

check('download filenames stay recognisable, unique and saveable', () => {
  const bytes = (s) => new TextEncoder().encode(s).length;
  // Legal punctuation is kept, so names that differ only by it no longer
  // collapse onto one output name in a batch.
  assert.equal(F.downloadName('IMG_20270102_153045 (1).jpg', 'compressed', 'jpg'),
    'IMG_20270102_153045 (1)-compressed.jpg');
  assert.equal(F.downloadName('my.photo.final.PNG', 'compressed', 'jpg'), 'my.photo.final-compressed.jpg');
  assert.notEqual(F.downloadName('a_b.jpg', 'compressed', 'jpg'),
    F.downloadName('ab.jpg', 'compressed', 'jpg'));
  // Only genuinely illegal characters are replaced.
  assert.equal(F.downloadName('report: final?.pdf', 'organised', 'pdf'), 'report- final-organised.pdf');
  assert.equal(F.baseName('photo .jpg'), 'photo');
  assert.equal(F.baseName('???.jpg'), 'file');
  // Windows reserves these stems with any extension.
  assert.equal(F.downloadName('CON.pdf', 'compressed', 'pdf'), 'CON-file-compressed.pdf');
  assert.equal(F.baseName('aux.png'), 'aux-file');
  // Long names are capped by UTF-8 bytes, suffix and extension intact,
  // so the saved name stays under the 255-byte filesystem limit.
  const longAscii = F.downloadName(`${'a'.repeat(300)}.jpg`, 'compressed', 'jpg');
  assert.ok(bytes(longAscii) <= 200, longAscii);
  assert.ok(longAscii.endsWith('-compressed.jpg'));
  const longUrdu = F.downloadName(`${'\u0645'.repeat(200)}.png`, '100kb', 'jpg');
  assert.ok(bytes(longUrdu) <= 200, longUrdu);
  assert.ok(longUrdu.endsWith('-100kb.jpg'));
  // Emoji are never split into broken surrogate halves.
  const emoji = F.downloadName(`${'\u{1F600}'.repeat(100)}.png`, 'clean', 'png');
  assert.ok(bytes(emoji) <= 200);
  assert.equal(emoji, [...emoji].join(''));
  assert.doesNotMatch(emoji, /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/);
  // Batch names are made unique case-insensitively, in order, and a
  // pre-existing -2 is skipped rather than reused.
  assert.deepEqual(
    F.uniqueDownloadNames(['Photo.jpg', 'photo.jpg', 'photo.jpg']),
    ['Photo.jpg', 'photo-2.jpg', 'photo-3.jpg']);
  assert.deepEqual(
    F.uniqueDownloadNames(['a.jpg', 'a-2.jpg', 'a.jpg']),
    ['a.jpg', 'a-2.jpg', 'a-3.jpg']);
  assert.deepEqual(F.uniqueDownloadNames(['a.pdf', 'a.pdf']), ['a.pdf', 'a-2.pdf']);
  // Uniqueness marking a capped name still fits the byte limit.
  const capped = F.uniqueDownloadNames([longAscii, longAscii]);
  assert.notEqual(capped[0], capped[1]);
  assert.ok(capped.every((n) => bytes(n) <= 200 && n.endsWith('.jpg')));
  // The shared result list dedupes centrally, so tools that build names
  // without checking cannot hand Download all two identical names.
  const shared = fs.readFileSync(
    new URL('../src/components/tools/fileShared.tsx', import.meta.url), 'utf8');
  assert.match(shared, /uniqueDownloadNames\(results\.map/);
});

check('related tools link every live tool to real, working peers', () => {
  // Regression guard: templated related lists once left 45 of 125 live
  // tools with no incoming related link at all, and one live page pointed
  // at the still-testing background remover as if it were a next step.
  const registry = JSON.parse(fs.readFileSync(
    new URL('../src/content/registry.json', import.meta.url), 'utf8'));
  const bySlug = new Map(registry.tools.map((t) => [t.slug, t]));
  const incoming = new Map(registry.tools.map((t) => [t.slug, 0]));
  for (const tool of registry.tools) {
    if (tool.status !== 'live') continue;
    assert.equal(tool.related.length, 3, tool.slug);
    assert.equal(new Set(tool.related).size, 3, tool.slug);
    for (const slug of tool.related) {
      assert.notEqual(slug, tool.slug);
      assert.equal(bySlug.get(slug)?.status, 'live', `${tool.slug} -> ${slug}`);
      incoming.set(slug, incoming.get(slug) + 1);
    }
  }
  for (const tool of registry.tools) {
    if (tool.status === 'live') assert.ok(incoming.get(tool.slug) >= 1, tool.slug);
  }
  // Guide bylines must not claim a month before the guide existed: the
  // four guides added on 2 January 2027 carry their own updated month.
  const guidePage = fs.readFileSync(
    new URL('../src/app/guides/[slug]/page.tsx', import.meta.url), 'utf8');
  assert.match(guidePage, /g\.updated \?\? 'December 2026'/);
  for (const slug of [
    'merge-documents-for-an-application',
    'scan-documents-with-your-phone',
    'youtube-thumbnail-readable-on-a-phone',
    'whatsapp-order-link-for-a-small-shop',
  ]) {
    assert.equal(
      registry.guides.find((g) => g.slug === slug)?.updated, 'January 2027', slug);
  }
});

check('print stylesheet keeps content and colour, drops site chrome', () => {
  // Regression guard: with no print rules, printing a guide also
  // printed the sticky header, footer, search box, buttons and the
  // upload area, and colour swatches lost their colour because
  // browsers drop backgrounds when printing.
  const css = fs.readFileSync(
    new URL('../src/app/globals.css', import.meta.url), 'utf8');
  const print = css.slice(css.indexOf('@media print'));
  assert.ok(print.length > 0, 'globals.css has a print block');
  for (const chrome of ['.header', '.footer', '.search-block', '.btn',
    '.dropzone', '.ad-slot', '.tool-actions']) {
    assert.match(print, new RegExp(`\\${chrome}[,\\s][^}]*display: none`),
      `${chrome} hidden when printing`);
  }
  // The swatch is the result of a colour tool, so its colour must
  // survive printing even with background graphics turned off.
  assert.match(print, /\.swatch[^}]*print-color-adjust: exact/);
  // Headings stay with the text under them, cards do not split.
  assert.match(print, /h1, h2, h3 \{ break-after: avoid; \}/);
  assert.match(print, /break-inside: avoid/);
  // A printed guide still shows where an outside link goes.
  assert.match(print, /\.guide a\[href\^='http'\]::after/);
});

check('exact numbers survive JSON, CSV and YAML conversion', () => {
  // Regression: JSON.parse rounds past the safe integer range, so a
  // 64-bit ID came back changed (12345678901234567890 became
  // 12345678901234567000) from every converter that parsed it.
  const id = '12345678901234567890';
  assert.equal(DV.processJson(`{"id":${id},"neg":-9007199254740993,"safe":9007199254740991,"s":"${id}"}`, { mode: 'minify' }).output,
    `{"id":${id},"neg":-9007199254740993,"safe":9007199254740991,"s":"${id}"}`);
  assert.match(DV.processJson(`{"b":${id},"a":1}`, { sortKeys: true }).output, new RegExp(`"b": ${id}`));
  assert.equal(DV.processJson(id, { mode: 'validate' }).stats.type, 'number');
  assert.equal(L.formatJson(`{"id":${id}}`, 0), `{"id":${id}}`);
  // Overflow and long decimals keep their digits; ordinary decimals
  // still normalise, and a pasted marker-like string is left alone.
  assert.equal(DV.processJson('{"a":1e999,"b":0.12345678901234567890123,"c":1.50}', { mode: 'minify' }).output,
    '{"a":1e999,"b":0.12345678901234567890123,"c":1.5}');
  assert.equal(DV.processJson('{"e":"\\u0000freefixbox-exact-number-0\\u0000","f":12345678901234567890}', { mode: 'minify' }).output,
    '{"e":"\\u0000freefixbox-exact-number-0\\u0000","f":12345678901234567890}');
  assert.equal(M.jsonToCsv(`[{"id":${id},"name":"Ali"}]`), `id,name\n${id},Ali`);
  assert.equal(M.jsonToCsv(`[{"meta":{"ref":${id}}}]`), `meta\n"{""ref"":${id}}"`);
  assert.match(M.csvToJson(`id,name\n${id},Ali`, { inferTypes: true }), new RegExp(`"id": ${id}`));
  assert.match(V.yamlToJson(`id: ${id}\nquoted: "${id}"`), new RegExp(`"id": ${id}`));
  assert.match(V.yamlToJson(`id: ${id}\nquoted: "${id}"`), new RegExp(`"quoted": "${id}"`));
  throws(() => L.formatJson('{"a":012345678901234567890}'), /not valid JSON/);
});

check('htaccess domain redirect keeps the chosen scheme', () => {
  // Regression: the www rules hard-coded https, so unticking Force
  // HTTPS still sent visitors to https, which breaks a site with no
  // certificate. The domain redirect now keeps the arriving scheme.
  const www = V.htaccessFile({ forceHttps: false, wwwMode: 'www' });
  assert.match(www, /RewriteRule \^\(\.\*\)\$ %\{REQUEST_SCHEME\}:\/\/www\.%\{HTTP_HOST\}%\{REQUEST_URI\}/);
  assert.doesNotMatch(www, /https:\/\//);
  const nonwww = V.htaccessFile({ forceHttps: false, wwwMode: 'nonwww' });
  assert.match(nonwww, /RewriteRule \^\(\.\*\)\$ %\{REQUEST_SCHEME\}:\/\/%1%\{REQUEST_URI\}/);
  assert.doesNotMatch(nonwww, /https:\/\//);
  // With Force HTTPS on, both redirects still land on https.
  const forced = V.htaccessFile({ forceHttps: true, wwwMode: 'www' });
  assert.match(forced, /RewriteCond %\{HTTPS\} off/);
  assert.match(forced, /https:\/\/www\.%\{HTTP_HOST\}/);
  assert.doesNotMatch(forced, /REQUEST_SCHEME/);
});

check('hashtags keep apostrophe words together', () => {
  // Regression: an apostrophe used to split the word, so "don't stop"
  // produced #don #stop #donstop instead of #dont #stop #dontstop.
  assert.deepEqual(CR.generateHashtags("don't stop", { count: 3 }).tags, ['#dont', '#stop', '#dontstop']);
  // Curly apostrophe and possessives join the same way.
  assert.deepEqual(CR.generateHashtags('Ahmed’s kitchen', { count: 2 }).tags, ['#ahmeds', '#kitchen']);
  assert.deepEqual(CR.generateHashtags("rock'n'roll night", { count: 2 }).tags, ['#rocknroll', '#night']);
  assert.deepEqual(CR.generateHashtags("90's music", { count: 2 }).tags, ['#90s', '#music']);
  // Outer quotes are not part of the word and must not join neighbours.
  assert.deepEqual(CR.generateHashtags("'quoted' words", { count: 2 }).tags, ['#quoted', '#words']);
  assert.deepEqual(CR.generateHashtags("believin' in you", { count: 2 }).tags, ['#believin', '#in']);
  // Camel style capitalises the joined word as one part.
  assert.ok(CR.generateHashtags("don't stop", { style: 'camel', count: 3 }).tags.includes('#dontStop'));
  // Caption hashtags inherit the same fix.
  assert.match(CR.captionOptions({ topic: "don't stop" })[0].text, /#dont\b/);
  // The legacy helper follows the same rule.
  assert.deepEqual(L.makeHashtags("don't stop believin'"), ['#dont', '#stop', '#believin']);
});

check('html entity names keep their case', () => {
  // Regression: the decoder lowercased entity names before lookup, so
  // &Eacute; came back as é instead of É. Named references are
  // case-sensitive, and a made-up casing is not an entity at all.
  assert.equal(M.htmlEntities('&Eacute; &Agrave; &AElig; &Ccedil; &Ntilde; &Oslash; &Yuml;', 'decode'),
    'É À Æ Ç Ñ Ø Ÿ');
  assert.equal(M.htmlEntities('&eacute; &agrave;', 'decode'), 'é à');
  assert.equal(M.htmlEntities('&AMP; &LT;tag&GT; &COPY; &REG;', 'decode'), '& <tag> © ®');
  assert.equal(M.htmlEntities('&EACUTE; &eAcute; &NBSP;', 'decode'), '&EACUTE; &eAcute; &NBSP;');
});

check('numeric sort reads leading-dot decimals and exponents at full value', () => {
  // Regression: the number pattern required a digit before the decimal
  // point, so ".5 kg" sorted as 5 (after "2 kg"), "-.5" lost its sign,
  // and "1e3 units" sorted as 1 instead of 1000.
  assert.equal(M.sortLines('.5 kg\n2 kg\n10 kg', 'numeric').text, '.5 kg\n2 kg\n10 kg');
  assert.equal(M.sortLines('0 kg\n-.5 kg\n-2 kg', 'numeric').text, '-2 kg\n-.5 kg\n0 kg');
  assert.equal(M.sortLines('1e3 units\n500 units\n2e3 units', 'numeric').text,
    '500 units\n1e3 units\n2e3 units');
  assert.equal(M.sortLines('1,000.5 total\n999 total', 'numeric').text,
    '999 total\n1,000.5 total');
});

check('colour converter keeps transparency instead of making it opaque', () => {
  // Regression: alpha was parsed and then dropped, so a fully
  // transparent red converted to opaque #ff0000 in every output, and
  // an alpha of 999% was accepted without a word.
  const clear = L.describeColor('rgba(255, 0, 0, 0)');
  assert.equal(clear.hex, '#ff000000');
  assert.equal(clear.rgb, 'rgba(255, 0, 0, 0)');
  assert.equal(clear.hsl, 'hsla(0, 100%, 50%, 0)');
  assert.equal(clear.a, 0);
  const half = L.describeColor('rgba(255, 0, 0, 0.5)');
  assert.equal(half.hex, '#ff000080');
  assert.equal(half.rgb, 'rgba(255, 0, 0, 0.5)');
  assert.equal(L.describeColor('hsla(0, 100%, 50%, 25%)').hex, '#ff000040');
  assert.equal(L.describeColor('rgb(255 0 0 / 0.5)').hex, '#ff000080');
  // 4 and 8 digit hex carry alpha too, and round-trip exactly.
  assert.equal(L.describeColor('#f008').hex, '#ff000088');
  assert.equal(L.describeColor('#ff000080').hex, '#ff000080');
  assert.equal(L.describeColor('#ff000080').rgb, 'rgba(255, 0, 0, 0.502)');
  // Opaque colours keep the plain 6-digit / rgb() / hsl() forms.
  assert.equal(L.describeColor('rgba(255, 0, 0, 1)').hex, '#ff0000');
  assert.equal(L.describeColor('rgba(255, 0, 0, 100%)').rgb, 'rgb(255, 0, 0)');
  assert.equal(L.describeColor('#ff0000ff').hex, '#ff0000');
  // Out-of-range alpha is an error, never silently clamped or dropped.
  throws(() => L.describeColor('rgba(255, 0, 0, 999%)'), /Transparency/);
  throws(() => L.describeColor('rgba(255, 0, 0, 2)'), /Transparency/);
  throws(() => L.describeColor('hsla(0, 100%, 50%, 101%)'), /Transparency/);
});

console.log(`\nAll ${passed} tool logic tests passed.`);

