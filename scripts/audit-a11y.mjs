// Accessibility audit for the static export.
//
// Run after a build:  node scripts/audit-a11y.mjs [outDir]
// Scans every HTML file in out/ and checks the basics that can be verified
// without a browser: html lang, title, meta description, image alt text,
// labelled inputs, named buttons and links, exactly one h1, heading order.
// Also checks that globals.css defines a visible focus style and prints
// WCAG contrast ratios for the brand colour pairs.
//
// Errors fail the run (exit 1). Warnings are reported but do not fail.
// This is a static check only; keyboard and screen-reader testing still
// needs a human. See docs/accessibility-notes.md.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(new URL('../package.json', import.meta.url)));
const outDir = path.resolve(root, process.argv[2] || 'out');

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

const htmlFiles = walk(outDir).filter((f) => f.endsWith('.html'));
if (htmlFiles.length === 0) {
  console.error(`No HTML files found in ${outDir}.`);
  process.exit(1);
}

const errors = [];
const warnings = [];
const err = (file, msg) => errors.push(`${file}: ${msg}`);
const warn = (file, msg) => warnings.push(`${file}: ${msg}`);

function attr(tag, name) {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`, 'i'))
    || tag.match(new RegExp(`\\b${name}\\s*=\\s*'([^']*)'`, 'i'));
  return match ? match[1] : null;
}

function stripTags(html) {
  return html.replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
}

for (const file of htmlFiles) {
  const rel = path.relative(outDir, file);
  const html = fs.readFileSync(file, 'utf8');
  // Ignore script/style bodies so tag-like text inside them is not audited.
  const body = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '');

  // html lang
  const htmlTag = body.match(/<html[^>]*>/i);
  if (!htmlTag || !attr(htmlTag[0], 'lang')) err(rel, 'missing lang attribute on <html>');

  // title
  const title = body.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!title || !stripTags(title[1])) err(rel, 'missing or empty <title>');

  // meta description
  const metas = body.match(/<meta[^>]*>/gi) || [];
  const description = metas.find((m) => (attr(m, 'name') || '').toLowerCase() === 'description');
  if (!description || !(attr(description, 'content') || '').trim()) {
    err(rel, 'missing or empty meta description');
  } else if (attr(description, 'content').trim().length < 50) {
    warn(rel, `meta description is short (${attr(description, 'content').trim().length} chars)`);
  }

  // images need alt (empty alt is fine for decorative images, missing is not)
  for (const img of body.match(/<img[^>]*>/gi) || []) {
    if (attr(img, 'alt') === null) err(rel, `img without alt attribute: ${img.slice(0, 120)}`);
  }

  // form controls need a label, aria-label or aria-labelledby
  const labelFors = new Set(
    [...body.matchAll(/<label[^>]*>/gi)].map((m) => attr(m[0], 'for')).filter(Boolean),
  );
  const controls = body.match(/<(input|select|textarea)[^>]*>/gi) || [];
  for (const control of controls) {
    const type = (attr(control, 'type') || '').toLowerCase();
    if (type === 'hidden') continue;
    const id = attr(control, 'id');
    const labelled =
      attr(control, 'aria-label') ||
      attr(control, 'aria-labelledby') ||
      (id && labelFors.has(id));
    if (!labelled) {
      // A control wrapped in a <label> is also labelled; static HTML from
      // React keeps that nesting, so check for it before failing.
      const idx = body.indexOf(control);
      const before = body.slice(Math.max(0, idx - 400), idx);
      const wrapped = /<label[^>]*>(?:(?!<\/label>)[\s\S])*$/.test(before);
      if (!wrapped) err(rel, `form control without label: ${control.slice(0, 120)}`);
    }
  }

  // buttons need visible text or an aria-label
  for (const match of body.matchAll(/<button([^>]*)>([\s\S]*?)<\/button>/gi)) {
    const name = stripTags(match[2]) || attr(match[1], 'aria-label') || attr(match[1], 'aria-labelledby');
    if (!name) err(rel, `button without accessible name: <button${match[1].slice(0, 100)}>`);
  }

  // links need visible text, aria-label, or an image with alt inside
  for (const match of body.matchAll(/<a([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const innerImgAlt = (match[2].match(/<img[^>]*>/i) || [])[0];
    const name =
      stripTags(match[2]) ||
      attr(match[1], 'aria-label') ||
      attr(match[1], 'aria-labelledby') ||
      (innerImgAlt ? attr(innerImgAlt, 'alt') : null);
    if (!name) err(rel, `link without accessible name: <a${match[1].slice(0, 100)}>`);
  }

  // exactly one h1, and heading levels should not skip
  const headings = [...body.matchAll(/<h([1-6])[^>]*>/gi)].map((m) => Number(m[1]));
  const h1Count = headings.filter((h) => h === 1).length;
  if (h1Count === 0) err(rel, 'no <h1> on page');
  if (h1Count > 1) err(rel, `${h1Count} <h1> elements on page, expected exactly one`);
  let previous = 0;
  for (const level of headings) {
    if (previous && level > previous + 1) {
      warn(rel, `heading order skips from h${previous} to h${level}`);
    }
    previous = level;
  }
}

// Focus style must exist in the stylesheet that ships.
const globalsPath = path.join(root, 'src', 'app', 'globals.css');
if (fs.existsSync(globalsPath)) {
  const css = fs.readFileSync(globalsPath, 'utf8');
  if (!/:focus(-visible)?[^{]*\{[^}]*outline\s*:\s*(?!none|0\b)/.test(css)) {
    errors.push('src/app/globals.css: no visible :focus / :focus-visible outline style found');
  }
  if (/outline\s*:\s*(none|0)\b/.test(css) && !/:focus/.test(css)) {
    warnings.push('src/app/globals.css: outline removed without a focus replacement');
  }
  if (!/prefers-reduced-motion/.test(css)) {
    warnings.push('src/app/globals.css: no prefers-reduced-motion handling');
  }
} else {
  warnings.push('src/app/globals.css not found, focus style not checked');
}

// WCAG contrast ratios for the brand pairs actually used on white.
function luminance(hex) {
  const channels = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(fg, bg) {
  const [l1, l2] = [luminance(fg), luminance(bg)].sort((a, b) => b - a);
  return (l1 + 0.05) / (l2 + 0.05);
}

const cssText = fs.existsSync(globalsPath) ? fs.readFileSync(globalsPath, 'utf8') : '';
const cssVar = (name, fallback) => (cssText.match(new RegExp(`--${name}:\\s*#([0-9a-f]{6})`, 'i')) || [])[1] || fallback;
const pairs = [
  ['navy body text', cssVar('navy', '0b2a4a'), 'ffffff'],
  ['muted secondary text', cssVar('muted', '5b6b7c'), 'ffffff'],
  ['faint small text and placeholders', cssVar('faint', '5d7288'), 'ffffff'],
  ['sky links and buttons', cssVar('sky', '0a72ad'), 'ffffff'],
  ['white text on sky button', 'ffffff', cssVar('sky', '0a72ad')],
  ['white text on navy', 'ffffff', cssVar('navy', '0b2a4a')],
];

console.log(`Accessibility audit: ${htmlFiles.length} HTML files in ${path.relative(root, outDir) || 'out'}/`);
console.log('\nContrast ratios (WCAG AA needs 4.5:1 for normal text, 3:1 for large text and UI):');
for (const [label, fg, bg] of pairs) {
  const ratio = contrast(fg, bg);
  const verdict = ratio >= 4.5 ? 'AA pass' : ratio >= 3 ? 'AA large/UI only' : 'FAIL';
  console.log(`  #${fg} on #${bg}  ${ratio.toFixed(2)}:1  ${verdict}  (${label})`);
  if (ratio < 3) errors.push(`contrast #${fg} on #${bg} is ${ratio.toFixed(2)}:1, below 3:1 (${label})`);
  else if (ratio < 4.5) warnings.push(`contrast #${fg} on #${bg} is ${ratio.toFixed(2)}:1, AA for large text/UI only (${label})`);
}

if (warnings.length) {
  console.log(`\nWarnings (${warnings.length}):`);
  for (const w of warnings.slice(0, 50)) console.log(`  WARN  ${w}`);
  if (warnings.length > 50) console.log(`  ... and ${warnings.length - 50} more`);
}
if (errors.length) {
  console.log(`\nErrors (${errors.length}):`);
  for (const e of errors.slice(0, 50)) console.log(`  ERROR ${e}`);
  if (errors.length > 50) console.log(`  ... and ${errors.length - 50} more`);
  console.log('\nAccessibility audit FAILED.');
  process.exit(1);
}
console.log('\nAccessibility audit passed (no errors).');
