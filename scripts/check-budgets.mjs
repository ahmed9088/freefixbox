// Bundle and asset budget check for the static export.
//
// Run after a build:  node scripts/check-budgets.mjs [outDir]
//
// What it reports:
//   - homepage weight: index.html plus every JS/CSS file it references
//   - the 10 largest JS chunks in the export
//   - total export size and the heavy first-use engine assets
//     (pdfjs / ocr / qpdf) that only download when a tool runs
//
// It also fails if a chunk containing the Next.js dev overlay
// (segment-explorer / dev-overlay markers) is loaded by any page. That
// happened on 31 Dec 2026: with Next 15.5.31, a browserslist resolving
// to very new Chrome versions (the old relative "last 2 Chrome
// versions" query meant Chrome 158/159 by then; "chrome 150" alone
// reproduced it, "chrome 140" did not) pulled the ~800 KB dev overlay
// into the production export. Pinning browserslist to absolute minimum
// versions ("chrome >= 111" etc. in package.json) fixed it, verified
// with a minimal Next app. Keep the guard: a dev overlay in production
// is never acceptable, whatever the chunk size.
//
// Budgets: a JS chunk over 350 KB warns, over 600 KB fails, UNLESS the
// chunk is only referenced by heavy tool pages (PDF, OCR, HEIC, protect,
// background remover and friends). Those lazy chunks are listed by name
// and size instead of failing, because visitors who never open those
// tools never download them. A chunk that the homepage (or any ordinary
// page) loads gets no such exemption.
// Sizes are raw bytes on disk; gzip/brotli transfer will be smaller.
//
// Exit code 1 when a budget fails.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(new URL('../package.json', import.meta.url)));
const outDir = path.resolve(root, process.argv[2] || 'out');

const WARN_BYTES = 350 * 1024;
const FAIL_BYTES = 600 * 1024;

// Pages allowed to pull heavy lazy engines. Matched against the HTML path
// inside out/, so this stays correct as tools are added.
const HEAVY_PAGE = /(pdf|ocr|image-to-text|heic|protect|background|sign|scan)/i;

if (!fs.existsSync(outDir)) {
  console.error(`No build output at ${outDir}. Run npm run build first.`);
  process.exit(1);
}

function walk(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(full));
    else files.push(full);
  }
  return files;
}

const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;
const mb = (bytes) => `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
const rel = (file) => path.relative(outDir, file);

const allFiles = walk(outDir);
const sizeOf = new Map(allFiles.map((f) => [f, fs.statSync(f).size]));
const totalSize = allFiles.reduce((sum, f) => sum + sizeOf.get(f), 0);
const jsFiles = allFiles.filter((f) => f.endsWith('.js') || f.endsWith('.mjs'));
const cssFiles = allFiles.filter((f) => f.endsWith('.css'));
const htmlFiles = allFiles.filter((f) => f.endsWith('.html'));

// Which HTML pages reference each asset (by site-absolute path)?
const referencedBy = new Map(); // asset rel path -> Set of html rel paths
for (const htmlFile of htmlFiles) {
  const html = fs.readFileSync(htmlFile, 'utf8');
  const refs = new Set();
  for (const match of html.matchAll(/(?:src|href)="(\/[^"#?]+)"/g)) {
    refs.add(decodeURIComponent(match[1]).replace(/^\//, ''));
  }
  for (const ref of refs) {
    if (!referencedBy.has(ref)) referencedBy.set(ref, new Set());
    referencedBy.get(ref).add(rel(htmlFile));
  }
}

let failed = false;
const warnings = [];

// ---- Homepage weight -------------------------------------------------------
const homepage = path.join(outDir, 'index.html');
console.log('Budget check for out/\n');
if (fs.existsSync(homepage)) {
  const html = fs.readFileSync(homepage, 'utf8');
  const assets = new Set();
  // noModule scripts (the polyfill bundle) are skipped by every modern
  // browser, so they are reported separately, not counted as homepage JS.
  const noModuleAssets = new Set();
  for (const match of html.matchAll(/<script[^>]*src="(\/[^"#?]+\.(?:js|mjs))"[^>]*>/g)) {
    const asset = decodeURIComponent(match[1]).replace(/^\//, '');
    if (/noModule/i.test(match[0])) noModuleAssets.add(asset);
    else assets.add(asset);
  }
  for (const match of html.matchAll(/(?:src|href)="(\/[^"#?]+\.css)"/g)) {
    assets.add(decodeURIComponent(match[1]).replace(/^\//, ''));
  }
  let jsTotal = 0;
  let cssTotal = 0;
  const lines = [];
  for (const asset of [...assets].sort()) {
    const full = path.join(outDir, asset);
    if (!fs.existsSync(full)) {
      warnings.push(`homepage references missing asset ${asset}`);
      continue;
    }
    const size = fs.statSync(full).size;
    if (asset.endsWith('.css')) cssTotal += size;
    else jsTotal += size;
    lines.push(`    ${kb(size).padStart(10)}  ${asset}`);
  }
  const htmlSize = fs.statSync(homepage).size;
  console.log('Homepage (index.html + referenced JS/CSS):');
  console.log(`    ${kb(htmlSize).padStart(10)}  index.html`);
  for (const line of lines) console.log(line);
  console.log(
    `  Total: ${kb(htmlSize + jsTotal + cssTotal)} ` +
      `(HTML ${kb(htmlSize)}, JS ${kb(jsTotal)}, CSS ${kb(cssTotal)})`,
  );
  for (const asset of noModuleAssets) {
    const full = path.join(outDir, asset);
    if (fs.existsSync(full)) {
      console.log(`  Not counted: ${kb(fs.statSync(full).size)} ${asset} (noModule polyfills, modern browsers skip it)`);
    }
  }
  if (jsTotal > FAIL_BYTES) {
    console.log(`  FAIL: homepage JS ${kb(jsTotal)} exceeds ${kb(FAIL_BYTES)} budget.`);
    failed = true;
  } else if (jsTotal > WARN_BYTES) {
    warnings.push(`homepage JS is ${kb(jsTotal)}, over the ${kb(WARN_BYTES)} warning line`);
  }
} else {
  warnings.push('out/index.html not found, homepage weight not measured');
}

// ---- Largest JS chunks ------------------------------------------------------
// Heavy engine assets (pdfjs/, ocr/, qpdf/) are excluded from chunk budgets:
// they are workers/engines fetched at runtime only when a heavy tool runs,
// never part of a page bundle. They are sized in their own section below.
const ENGINE_DIRS = ['pdfjs/', 'ocr/', 'qpdf/'];
const bundleJs = jsFiles.filter((f) => !ENGINE_DIRS.some((dir) => rel(f).startsWith(dir)));
const sortedJs = [...bundleJs].sort((a, b) => sizeOf.get(b) - sizeOf.get(a));
console.log('\nLargest JS chunks:');
for (const file of sortedJs.slice(0, 10)) {
  console.log(`  ${kb(sizeOf.get(file)).padStart(10)}  ${rel(file)}`);
}

console.log('\nChunk budgets (warn over 350 KB, fail over 600 KB):');
let budgetLines = 0;
for (const file of sortedJs) {
  const size = sizeOf.get(file);
  if (size <= WARN_BYTES) continue;
  budgetLines++;
  const pages = referencedBy.get(rel(file)) || new Set();
  const onlyHeavyPages =
    pages.size > 0 && [...pages].every((page) => HEAVY_PAGE.test(page));
  // A chunk no HTML page references can only arrive through a dynamic
  // import() at click time (the heavy engines). List it as lazy, with a
  // sanity ceiling so a runaway bundle still fails.
  const dynamicOnly = pages.size === 0;
  if (dynamicOnly && size <= 2.5 * 1024 * 1024) {
    console.log(`  LAZY  ${kb(size)}  ${rel(file)}  (dynamic import only, no page loads it up front)`);
  } else if (onlyHeavyPages) {
    console.log(
      `  LAZY  ${kb(size)}  ${rel(file)}  (only loaded by heavy tool pages: ${[...pages].slice(0, 3).join(', ')}${pages.size > 3 ? ', ...' : ''})`,
    );
  } else if (size > FAIL_BYTES) {
    const where = pages.size ? `loaded by ${[...pages].slice(0, 3).join(', ')}` : 'not referenced by any HTML page';
    console.log(`  FAIL  ${kb(size)}  ${rel(file)}  (${where})`);
    failed = true;
  } else {
    console.log(`  WARN  ${kb(size)}  ${rel(file)}`);
    warnings.push(`chunk ${rel(file)} is ${kb(size)}`);
  }
}
if (budgetLines === 0) console.log('  All JS chunks are within the 350 KB warning line.');

// ---- Dev overlay guard -------------------------------------------------------
// The Next.js dev overlay must never ship. Detect it by content markers,
// not size, so it fails even if a future overlay gets smaller.
console.log('\nDev overlay guard:');
let overlayFound = false;
for (const file of bundleJs) {
  const content = fs.readFileSync(file, 'utf8');
  if (content.includes('segment-explorer') && content.includes('dev-overlay')) {
    overlayFound = true;
    const pages = referencedBy.get(rel(file)) || new Set();
    console.log(
      `  FAIL  ${kb(sizeOf.get(file))}  ${rel(file)}  contains the Next.js dev overlay` +
        (pages.size ? ` and is loaded by ${pages.size} page(s), e.g. ${[...pages][0]}` : ''),
    );
    console.log(
      '        Known cause: browserslist resolving to very new Chrome versions\n' +
        '        (relative "last N versions" queries) with Next 15.5.31. Keep\n' +
        '        absolute minimum versions in package.json browserslist.',
    );
    failed = true;
  }
}
if (!overlayFound) console.log('  OK    no dev overlay code in any shipped chunk.');

// ---- Heavy first-use engine assets ------------------------------------------
console.log('\nHeavy engine assets (downloaded only when the tool first runs):');
for (const dir of ['pdfjs', 'ocr', 'qpdf']) {
  const full = path.join(outDir, dir);
  if (!fs.existsSync(full)) {
    console.log(`  ${dir}/  not present in this build`);
    continue;
  }
  const files = walk(full);
  const total = files.reduce((sum, f) => sum + fs.statSync(f).size, 0);
  const largest = files.sort((a, b) => fs.statSync(b).size - fs.statSync(a).size).slice(0, 3);
  console.log(`  ${dir}/  ${mb(total)} across ${files.length} files`);
  for (const file of largest) {
    console.log(`      ${kb(fs.statSync(file).size).padStart(10)}  ${rel(file)}`);
  }
}

// ---- Totals ------------------------------------------------------------------
console.log('\nTotals:');
console.log(`  Export size:        ${mb(totalSize)} (${allFiles.length} files)`);
console.log(`  HTML pages:         ${htmlFiles.length}`);
console.log(`  JS files:           ${jsFiles.length}, ${mb(jsFiles.reduce((s, f) => s + sizeOf.get(f), 0))}`);
console.log(`  CSS files:          ${cssFiles.length}, ${mb(cssFiles.reduce((s, f) => s + sizeOf.get(f), 0))}`);

if (warnings.length) {
  console.log(`\nWarnings (${warnings.length}):`);
  for (const w of warnings) console.log(`  WARN  ${w}`);
}
if (failed) {
  console.log('\nBudget check FAILED.');
  process.exit(1);
}
console.log('\nBudget check passed.');
