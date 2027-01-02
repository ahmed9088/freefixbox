// Heavy-engine and discovery tests. Run: npm run test:heavy
// OCR runs on a generated text image with the same self-hosted language
// data the site ships. Protect PDF encrypts and decrypts a generated PDF
// with qpdf WASM. HEIC decoding is tested when a real sample is provided
// via HEIC_SAMPLE=/path/to/photo.heic (no sample is committed).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { parseStoredList, pushRecent, searchTools, toggleFavourite } from '../src/lib/searchLogic.js';

const root = path.dirname(fileURLToPath(new URL('../package.json', import.meta.url)));
let passed = 0;
const check = (name, fn) => { fn(); passed += 1; console.log(`ok - ${name}`); };
const checkAsync = async (name, fn) => { await fn(); passed += 1; console.log(`ok - ${name}`); };

/* ---- search and saved-tools logic ---- */
const registry = JSON.parse(fs.readFileSync(path.join(root, 'src/content/registry.json'), 'utf8'));
check('instant search finds tools by plain words and synonyms', () => {
  const top = (q) => searchTools(registry.tools, q)[0]?.slug;
  assert.equal(top('lock pdf'), 'protect-pdf');
  assert.equal(top('iphone photo'), 'heic-to-jpg');
  assert.equal(top('ocr'), 'image-to-text');
  assert.equal(top('merge pdf'), 'merge-pdf');
  assert.ok(searchTools(registry.tools, '100kb').some((t) => t.slug.includes('exact-size')));
  assert.ok(searchTools(registry.tools, 'photo smaller').length > 0);
  assert.equal(top('barcode'), 'barcode-generator');
  assert.equal(top('ean label'), 'barcode-generator');
  assert.equal(top('upc'), 'barcode-generator');
  assert.equal(top('zakat'), 'zakat-calculator');
  assert.equal(top('nisab'), 'zakat-calculator');
  assert.equal(top('ramadan zakat'), 'zakat-calculator');
  assert.equal(top('invoice'), 'invoice-generator');
  assert.equal(top('bill'), 'invoice-generator');
  assert.equal(top('receipt'), 'invoice-generator');
  // Alternate spellings and trade words for the three newest tools.
  // zakah, zakaat and gtin used to return nothing at all, and the
  // phrases below ranked QR, collage and passport tools first.
  assert.equal(top('zakah'), 'zakat-calculator');
  assert.equal(top('zakaat'), 'zakat-calculator');
  assert.equal(top('gtin'), 'barcode-generator');
  assert.equal(top('product code'), 'barcode-generator');
  assert.equal(top('bill maker'), 'invoice-generator');
  assert.equal(top('receipt maker'), 'invoice-generator');
  // Plain phrases whose words point at the wrong tool: "text from
  // image" opened the PDF text extractor, "merge photos" opened
  // Merge PDF with no collage tool in the results, and "remove
  // background" opened the in-testing Background Remover instead of
  // the live Remove Solid Background.
  assert.equal(top('text from image'), 'image-to-text');
  assert.equal(top('text from photo'), 'image-to-text');
  assert.equal(top('extract text from image'), 'image-to-text');
  assert.equal(top('extract text from pdf'), 'extract-text-from-pdf');
  assert.equal(top('merge photos'), 'image-collage-maker');
  // Merge PDF really does merge images into a PDF, so it keeps that one.
  assert.equal(top('merge images'), 'merge-pdf');
  assert.equal(top('combine photos'), 'image-collage-maker');
  assert.equal(top('join photos'), 'image-collage-maker');
  assert.equal(top('remove background'), 'remove-solid-background');
  assert.equal(top('background remove'), 'remove-solid-background');
  assert.equal(top('transparent background'), 'remove-solid-background');
  assert.equal(top('remove bg'), 'remove-solid-background');
  // The exact name still finds the in-testing tool, labelled as such.
  assert.equal(top('background remover'), 'background-remover');
  // Conversion direction: word-by-word scoring used to rank the
  // reverse tool first, so "jpg to pdf" opened PDF to JPG and
  // "speech to text" opened Text to Speech.
  assert.equal(top('jpg to pdf'), 'image-to-pdf');
  assert.equal(top('jpeg to pdf'), 'image-to-pdf');
  assert.equal(top('png to pdf'), 'image-to-pdf');
  assert.equal(top('pdf to jpg'), 'pdf-to-jpg');
  assert.equal(top('speech to text'), 'voice-notes');
  assert.equal(top('text to speech'), 'text-to-speech');
  assert.equal(top('markdown to html'), 'markdown-preview');
  assert.equal(top('html to markdown'), 'html-to-markdown');
  assert.equal(top('png to jpg'), 'image-converter');
  assert.equal(top('jpg to png'), 'image-converter');
  assert.equal(top('webp to jpg'), 'image-converter');
  assert.equal(top('csv to json'), 'csv-to-json');
  assert.equal(top('json to csv'), 'json-to-csv');
  // Stop words used to score like real words, so "a", "in", "to",
  // "how to" and "free" each returned a full page of unrelated
  // tools, and "hex to rgb" ranked "... to ..." tools above the
  // colour converter, which did not appear at all.
  for (const junk of ['a', 'in', 'to', 'how to', 'free', 'free online']) {
    assert.equal(searchTools(registry.tools, junk).length, 0, junk);
  }
  assert.equal(top('hex to rgb'), 'color-converter');
  assert.equal(top('rgb to hex'), 'color-converter');
  // Plurals and the names people type instead of the tool name:
  // "hashtags" and "md5" returned nothing, "minify js" never reached
  // the JavaScript minifier, "format json" opened the CSV converter,
  // "instagram size" opened the caption formatter, and "download
  // time" opened the time zone converter.
  assert.equal(top('hashtags'), 'hashtag-generator');
  assert.equal(top('md5'), 'hash-generator');
  assert.equal(top('sha512'), 'hash-generator');
  assert.equal(top('minify js'), 'javascript-minifier');
  assert.equal(top('minify css'), 'css-minifier');
  assert.equal(top('format json'), 'json-formatter');
  assert.equal(top('instagram size'), 'social-media-size-checker');
  assert.equal(top('download time'), 'file-size-converter');
  // No such tools exist, so these must say so instead of showing junk.
  assert.equal(searchTools(registry.tools, 'video to gif').length, 0);
  // A bare category word ties across many tools; popular ones first.
  assert.equal(top('pdf'), 'merge-pdf');
  assert.equal(searchTools(registry.tools, 'zzzzqq').length, 0);
  const popular = searchTools(registry.tools, '');
  assert.ok(popular.length >= 8 && popular.every((t) => t.status === 'live'));
});
check('favourites and recent list helpers', () => {
  assert.deepEqual(toggleFavourite([], 'a'), ['a']);
  assert.deepEqual(toggleFavourite(['a', 'b'], 'a'), ['b']);
  assert.deepEqual(pushRecent(['a', 'b'], 'b'), ['b', 'a']);
  assert.equal(pushRecent(['1', '2', '3'], '4', 3).length, 3);
  assert.deepEqual(parseStoredList('["a",3,null]'), ['a']);
  assert.deepEqual(parseStoredList('not json'), []);
});

/* ---- generated text image (pure PNG encoder + 5x7 font) ---- */
const FONT = {
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  X: ['10001', '01010', '00100', '00100', '00100', '01010', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};
function crc32(buffer) {
  let table = crc32.table;
  if (!table) {
    table = crc32.table = Array.from({ length: 256 }, (_, n) => {
      let c = n;
      for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      return c >>> 0;
    });
  }
  let crc = 0xffffffff;
  for (const byte of buffer) crc = table[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const length = Buffer.alloc(4); length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}
function textPng(text, scale = 16) {
  const width = text.length * 8 * scale + 4 * scale;
  const height = 11 * scale;
  const rows = [];
  for (let y = 0; y < height; y += 1) {
    const row = Buffer.alloc(1 + width * 3, 255);
    row[0] = 0;
    const glyphY = Math.floor((y - 2 * scale) / scale);
    if (glyphY >= 0 && glyphY < 7) {
      [...text].forEach((char, index) => {
        const glyph = FONT[char] || FONT[' '];
        [...glyph[glyphY]].forEach((bit, gx) => {
          if (bit !== '1') return;
          for (let dy = 0; dy < scale; dy += 1) { /* handled per row */ }
          for (let dx = 0; dx < scale; dx += 1) {
            const x = (2 + index * 8 + gx) * scale + dx;
            const offset = 1 + x * 3;
            row[offset] = 11; row[offset + 1] = 42; row[offset + 2] = 74;
          }
        });
      });
    }
    rows.push(row);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(Buffer.concat(rows))),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

await checkAsync('OCR reads a generated text image with shipped English data', async () => {
  const { createWorker } = await import('tesseract.js');
  const langPath = path.join(root, 'node_modules/@tesseract.js-data/eng/4.0.0_best_int');
  const worker = await createWorker('eng', 1, { langPath, gzip: true, cacheMethod: 'none' });
  try {
    const { data } = await worker.recognize(textPng('FIX BOX 123'));
    assert.match(data.text.replace(/\s+/g, ' '), /FIX BOX 123/i);
    assert.ok(data.confidence > 50, `confidence ${data.confidence}`);
  } finally {
    await worker.terminate();
  }
});

await checkAsync('Protect PDF encrypts with AES-256 and qpdf decrypts it back', async () => {
  const doc = await PDFDocument.create();
  const page = doc.addPage([300, 200]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  page.drawText('Secret FreeFixBox', { x: 40, y: 100, font, size: 18 });
  const plain = await doc.save();

  const { default: createModule } = await import('@neslinesli93/qpdf-wasm');
  const wasmPath = path.join(root, 'node_modules/@neslinesli93/qpdf-wasm/dist/qpdf.wasm');
  const qpdf = await createModule({ locateFile: () => wasmPath, noInitialRun: true, print: () => {}, printErr: () => {} });
  qpdf.FS.writeFile('/input.pdf', plain);
  assert.equal(qpdf.callMain(['--encrypt', 'userpass123', 'userpass123', '256', '--', '/input.pdf', '/protected.pdf']), 0);
  const protectedBytes = qpdf.FS.readFile('/protected.pdf');
  assert.ok(Buffer.from(protectedBytes).includes('/Encrypt'), 'encryption dictionary present');
  await assert.rejects(() => PDFDocument.load(protectedBytes), /encrypted/);

  qpdf.FS.writeFile('/protected-in.pdf', protectedBytes);
  assert.equal(qpdf.callMain(['--password=userpass123', '--decrypt', '/protected-in.pdf', '/decrypted.pdf']), 0);
  const decrypted = await PDFDocument.load(qpdf.FS.readFile('/decrypted.pdf'));
  assert.equal(decrypted.getPageCount(), 1);
});

await checkAsync('HEIC sample decodes when HEIC_SAMPLE is provided', async () => {
  const sample = process.env.HEIC_SAMPLE;
  if (!sample) {
    console.log('   (skipped: set HEIC_SAMPLE=/path/to/photo.heic to run the real decode)');
    return;
  }
  const { default: decode } = await import('heic-decode');
  const { width, height, data } = await decode({ buffer: fs.readFileSync(sample) });
  assert.ok(width > 0 && height > 0);
  assert.equal(data.length, width * height * 4);
});

check('heavy engine assets exist in node_modules for the copy step', () => {
  const required = [
    'node_modules/tesseract.js/dist/worker.min.js',
    'node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js',
    'node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
    'node_modules/@tesseract.js-data/urd/4.0.0_best_int/urd.traineddata.gz',
    'node_modules/@neslinesli93/qpdf-wasm/dist/qpdf.wasm',
    'node_modules/libheif-js/libheif-wasm/libheif-bundle.mjs',
  ];
  for (const file of required) assert.ok(fs.existsSync(path.join(root, file)), file);
});

console.log(`\nAll ${passed} heavy/discovery tests passed.`);
