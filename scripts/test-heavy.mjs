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
