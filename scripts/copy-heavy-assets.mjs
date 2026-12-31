// Copy heavy-engine runtime assets into public/ before build/dev so the
// static export serves them from the same origin. These are generated
// files (gitignored) and are only fetched when a visitor actually runs
// the matching tool: pdf.js (PDF to JPG / extract), Tesseract OCR
// (worker, LSTM cores, English/Urdu language data) and qpdf WASM
// (Protect PDF). Nothing here is in the homepage bundle.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(new URL('../package.json', import.meta.url)));
const nm = (p) => path.join(root, 'node_modules', p);
const pub = (p) => path.join(root, 'public', p);

function need(p) {
  if (!fs.existsSync(p)) {
    console.error(`Missing ${p}. Run npm install first.`);
    process.exit(1);
  }
}
function copyFile(from, to) {
  need(from);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

// pdf.js
const pdfTarget = pub('pdfjs');
fs.rmSync(pdfTarget, { recursive: true, force: true });
copyFile(nm('pdfjs-dist/build/pdf.worker.min.mjs'), path.join(pdfTarget, 'pdf.worker.min.mjs'));
for (const dir of ['standard_fonts', 'cmaps', 'wasm']) {
  need(nm(`pdfjs-dist/${dir}`));
  fs.cpSync(nm(`pdfjs-dist/${dir}`), path.join(pdfTarget, dir), { recursive: true });
}

// Tesseract OCR: worker + LSTM cores (browser picks one core variant,
// ~3.9 MB) + best_int language data (eng ~3.0 MB, urd ~1.0 MB).
const ocrTarget = pub('ocr');
fs.rmSync(ocrTarget, { recursive: true, force: true });
copyFile(nm('tesseract.js/dist/worker.min.js'), path.join(ocrTarget, 'worker.min.js'));
for (const core of [
  'tesseract-core-lstm.wasm.js',
  'tesseract-core-simd-lstm.wasm.js',
  'tesseract-core-relaxedsimd-lstm.wasm.js',
]) {
  copyFile(nm(`tesseract.js-core/${core}`), path.join(ocrTarget, core));
}
for (const lang of ['eng', 'urd']) {
  copyFile(
    nm(`@tesseract.js-data/${lang}/4.0.0_best_int/${lang}.traineddata.gz`),
    path.join(ocrTarget, 'lang', `${lang}.traineddata.gz`),
  );
}

// qpdf WASM for Protect PDF (~1.3 MB, fetched on first use only).
const qpdfTarget = pub('qpdf');
fs.rmSync(qpdfTarget, { recursive: true, force: true });
copyFile(nm('@neslinesli93/qpdf-wasm/dist/qpdf.wasm'), path.join(qpdfTarget, 'qpdf.wasm'));

console.log('Heavy assets copied to public/pdfjs, public/ocr, public/qpdf');
