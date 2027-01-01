// Unit tests for the pure tool logic. Run: npm test
import assert from 'node:assert/strict';
import * as L from '../src/lib/toolLogic.js';
import * as F from '../src/lib/fileLogic.js';
import * as P from '../src/lib/pdfLogic.js';
import * as M from '../src/lib/moreLogic.js';
import * as W from '../src/lib/wave4Logic.js';
import * as V from '../src/lib/wave5Logic.js';
import * as S from '../src/lib/solidBgLogic.js';
import { PDFDocument, StandardFonts } from 'pdf-lib';

let passed = 0;
const check = (name, fn) => { fn(); passed += 1; console.log(`ok - ${name}`); };
const throws = (fn, pattern) => assert.throws(fn, pattern);

check('word counter counts words, sentences, paragraphs', () => {
  const r = L.countText('Hello world. This is FreeFixBox!\n\nSecond paragraph here.');
  assert.equal(r.words, 8); assert.equal(r.sentences, 3); assert.equal(r.paragraphs, 2);
  assert.equal(L.countText('').words, 0);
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
  assert.equal(F.downloadName('My Photo (1).JPG', '100kb', 'jpg'), 'My Photo 1-100kb.jpg');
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
check('xml formatter indents and catches mismatches', () => {
  assert.equal(V.formatXml('<root><item id="1">Hi</item><empty/></root>'),
    '<root>\n  <item id="1">Hi</item>\n  <empty/>\n</root>');
  throws(() => V.formatXml('<root><item></root>'), /Tag mismatch/);
  throws(() => V.formatXml('<root>'), /Unclosed tag/);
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
check('number base converter including big numbers', () => {
  assert.deepEqual(V.numberBase('ff', 16), { binary: '11111111', octal: '377', decimal: '255', hex: 'FF' });
  assert.equal(V.numberBase('1010', 2).decimal, '10');
  assert.equal(V.numberBase('18446744073709551616', 10).hex, '10000000000000000');
  throws(() => V.numberBase('12', 2), /not a valid digit/);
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
check('sitemap and htaccess generators', () => {
  const map = V.sitemapXml({ baseUrl: 'freefixbox.com', paths: '/tools/\n/about/?a=1&b=2' });
  assert.equal(map.count, 3); assert.match(map.xml, /https:\/\/freefixbox\.com\/tools\//);
  assert.match(map.xml, /a=1&amp;b=2/);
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


console.log(`\nAll ${passed} tool logic tests passed.`);

