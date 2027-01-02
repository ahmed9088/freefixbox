// PDF engine built on pdf-lib. This module is only imported dynamically from
// PDF tool pages, so pdf-lib never lands in the homepage or image bundles.
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import { cleanMetadata, pageNumberLabel, validateCropMargins } from './wave4Logic.js';

async function load(bytes, label = 'This file') {
  try {
    return await PDFDocument.load(bytes, { ignoreEncryption: false });
  } catch (e) {
    const msg = String(e && e.message || '');
    if (/encrypt/i.test(msg)) throw new Error(`${label} is password protected. Remove the password first, then try again.`);
    throw new Error(`${label} could not be read as a PDF. Check that it is a real PDF file and not damaged.`);
  }
}

const finiteOr = (value, fallback) => (Number.isFinite(Number(value)) ? Number(value) : fallback);
const clampNum = (value, min, max, fallback) => Math.min(max, Math.max(min, finiteOr(value, fallback)));

function assertPdfText(font, label, what) {
  try { font.widthOfTextAtSize(label, 12); }
  catch {
    throw new Error(`The ${what} text uses characters the built-in PDF font cannot draw, such as Urdu or Arabic script. Use English letters, or draw your signature instead.`);
  }
}

export async function pdfPageCount(bytes) {
  const doc = await load(bytes);
  return doc.getPageCount();
}

export async function mergePdfs(list) {
  if (!Array.isArray(list) || list.length < 2) throw new Error('Add at least two PDF files to merge.');
  const out = await PDFDocument.create();
  for (let i = 0; i < list.length; i += 1) {
    const src = await load(list[i], `File ${i + 1}`);
    const pages = await out.copyPages(src, src.getPageIndices());
    pages.forEach((p) => out.addPage(p));
  }
  return out.save({ useObjectStreams: true });
}

export async function extractPdfPages(bytes, indices) {
  const src = await load(bytes);
  const total = src.getPageCount();
  if (!Array.isArray(indices) || !indices.length) throw new Error('Choose at least one page.');
  for (const i of indices) {
    if (!Number.isInteger(i) || i < 0 || i >= total) throw new Error(`Page ${i + 1} does not exist. This PDF has ${total} pages.`);
  }
  const out = await PDFDocument.create();
  const pages = await out.copyPages(src, indices);
  pages.forEach((p) => out.addPage(p));
  return out.save({ useObjectStreams: true });
}

/** Reorder and/or delete pages. order is the final list of 0-based page indices. */
export async function organizePdf(bytes, order) {
  return extractPdfPages(bytes, order);
}

/**
 * Visual signature stamp. Draws a PNG signature image, or typed text in a
 * script-like standard font, on one page. This is a visual stamp only, not a
 * certified digital signature, and the UI labels it that way.
 * position: x and y are fractions (0-1) of the page size from the bottom-left.
 */
export async function signPdf(bytes, { pngBytes = null, jpgBytes = null, text = '', pageIndex = 0, allPages = false, x = 0.55, y = 0.08, widthFraction = 0.35 } = {}) {
  if (!pngBytes && !jpgBytes && !String(text).trim()) throw new Error('Draw your signature or type your name first.');
  const doc = await load(bytes);
  const total = doc.getPageCount();
  if (!allPages && (!Number.isInteger(pageIndex) || pageIndex < 0 || pageIndex >= total)) {
    throw new Error(`Choose a page between 1 and ${total}.`);
  }
  const targets = allPages ? doc.getPages() : [doc.getPage(pageIndex)];
  let embedded = null;
  if (pngBytes || jpgBytes) {
    try { embedded = pngBytes ? await doc.embedPng(pngBytes) : await doc.embedJpg(jpgBytes); }
    catch { throw new Error('The signature image could not be read. Use a JPG or PNG signature image.'); }
  }
  const font = embedded ? null : await doc.embedFont(StandardFonts.TimesRomanItalic);
  for (const page of targets) {
  const { width, height } = page.getSize();
  const boxWidth = width * clampNum(widthFraction, 0.1, 0.9, 0.35);
  const left = Math.min(width - boxWidth, Math.max(0, clampNum(x, 0, 1, 0.55) * width));
  const wantedBottom = clampNum(y, 0, 1, 0.08) * height;
  if (embedded) {
    const ratio = embedded.height / embedded.width;
    // Keep the whole stamp on the page: a tall signature near the top used
    // to run off the top edge and get clipped.
    const boxHeight = Math.min(boxWidth * ratio, height);
    const drawWidth = boxHeight / ratio;
    const drawLeft = Math.min(width - drawWidth, left);
    const bottom = Math.min(Math.max(0, height - boxHeight), Math.max(0, wantedBottom));
    page.drawImage(embedded, { x: drawLeft, y: bottom, width: drawWidth, height: boxHeight });
  } else {
    const label = String(text).trim().slice(0, 60);
    assertPdfText(font, label, 'signature');
    let size = 28;
    while (size > 10 && font.widthOfTextAtSize(label, size) > boxWidth) size -= 2;
    const bottom = Math.min(Math.max(0, height - size), Math.max(0, wantedBottom));
    page.drawText(label, { x: left, y: bottom, size, font, color: rgb(0.04, 0.16, 0.29) });
  }
  }
  return doc.save({ useObjectStreams: true });
}

/** images: [{ bytes, type: 'jpg' | 'png' }]. One image per page, fitted with a small margin. */
export async function imagesToPdf(images, { pageSize = 'a4', margin = 36, orientation = 'auto', fit = 'fit' } = {}) {
  if (!Array.isArray(images) || !images.length) throw new Error('Add at least one image.');
  const sizeMode = ['a4', 'letter', 'fit'].includes(pageSize) ? pageSize : 'a4';
  const orientMode = ['auto', 'portrait', 'landscape'].includes(orientation) ? orientation : 'auto';
  const fitMode = fit === 'fill' ? 'fill' : 'fit';
  const doc = await PDFDocument.create();
  for (const item of images) {
    if (!item || (item.type !== 'jpg' && item.type !== 'png')) {
      throw new Error('One of the images could not be read. JPG and PNG images work best here.');
    }
    let image;
    try {
      image = item.type === 'png' ? await doc.embedPng(item.bytes) : await doc.embedJpg(item.bytes);
    } catch {
      throw new Error('One of the images could not be read. JPG and PNG images work best here.');
    }
    if (sizeMode === 'fit') {
      // PDF pages top out at 14400 pt per side; scale huge images down to fit.
      const cap = Math.min(1, 14400 / Math.max(image.width, image.height));
      const page = doc.addPage([image.width * cap, image.height * cap]);
      page.drawImage(image, { x: 0, y: 0, width: image.width * cap, height: image.height * cap });
    } else {
      let [pw, ph] = sizeMode === 'letter' ? [612, 792] : [595.28, 841.89];
      const landscape = orientMode === 'landscape' || (orientMode === 'auto' && image.width > image.height);
      if (landscape) [pw, ph] = [ph, pw];
      const page = doc.addPage([pw, ph]);
      const m = Math.min(Math.max(0, finiteOr(margin, 36)), Math.min(pw, ph) / 3);
      const scale = fitMode === 'fill'
        ? Math.max((pw - m * 2) / image.width, (ph - m * 2) / image.height)
        : Math.min((pw - m * 2) / image.width, (ph - m * 2) / image.height);
      const w = image.width * scale; const h = image.height * scale;
      page.drawImage(image, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
    }
  }
  return doc.save({ useObjectStreams: true });
}

/**
 * Best-effort PDF size reduction without a rendering engine: strip document
 * metadata and re-save with compressed object streams. This helps text PDFs a
 * lot and scanned PDFs only a little, so the result honestly reports whether
 * the target was reached instead of pretending.
 */
export async function compressPdfBestEffort(bytes, targetBytes) {
  if (!(Number(targetBytes) > 0)) throw new Error('Choose a target size bigger than zero.');
  const doc = await load(bytes);
  doc.setTitle(''); doc.setAuthor(''); doc.setSubject(''); doc.setKeywords([]);
  doc.setProducer('FreeFixBox'); doc.setCreator('FreeFixBox');
  const saved = await doc.save({ useObjectStreams: true });
  const originalSize = bytes.byteLength ?? bytes.length;
  // Re-saving an already compact PDF can make it bigger. Never hand back a
  // larger file than the visitor gave us and call it compressed.
  const keptOriginal = saved.byteLength >= originalSize;
  const out = keptOriginal ? new Uint8Array(bytes) : saved;
  return {
    bytes: out,
    originalSize,
    size: out.byteLength,
    targetBytes: Number(targetBytes),
    reached: out.byteLength <= Number(targetBytes),
    keptOriginal,
  };
}


function pickPages(doc, indices, emptyMessage = 'Choose at least one page.') {
  const total = doc.getPageCount();
  // null/undefined means every page. An empty list is a mistake, not a
  // request to touch every page (it used to rotate/watermark/crop them all,
  // and made delete report "that would delete every page").
  if (indices !== null && indices !== undefined && !Array.isArray(indices)) throw new Error(emptyMessage);
  if (Array.isArray(indices) && !indices.length) throw new Error(emptyMessage);
  const chosen = indices ? [...new Set(indices)] : doc.getPageIndices();
  for (const i of chosen) {
    if (!Number.isInteger(i) || i < 0 || i >= total) throw new Error(`Page ${i + 1} does not exist. This PDF has ${total} pages.`);
  }
  return chosen;
}

/** Rotate selected pages (or all) by 90, 180 or 270 degrees, added to any existing rotation. */
export async function rotatePdfPages(bytes, { angle = 90, indices = null } = {}) {
  if (![90, 180, 270].includes(angle)) throw new Error('Choose a rotation of 90, 180 or 270 degrees.');
  const doc = await load(bytes);
  for (const i of pickPages(doc, indices)) {
    const page = doc.getPage(i);
    page.setRotation(degrees((page.getRotation().angle + angle) % 360));
  }
  return doc.save({ useObjectStreams: true });
}

/** Stamp page numbers. position: bottom-centre, bottom-right, bottom-left, top-centre, top-right. */
export async function addPageNumbers(bytes, { position = 'bottom-centre', format = 'plain', startAt = 1, skipFirst = false, fontSize = 11 } = {}) {
  const start = Math.round(clampNum(startAt, 0, 9999, 1));
  const size = clampNum(fontSize, 6, 36, 11);
  const pos = ['bottom-centre', 'bottom-right', 'bottom-left', 'top-centre', 'top-right', 'top-left'].includes(position)
    ? position : 'bottom-centre';
  const doc = await load(bytes);
  const total = doc.getPageCount();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  doc.getPages().forEach((page, i) => {
    if (skipFirst && i === 0) return;
    const label = pageNumberLabel(format, skipFirst ? i - 1 : i, skipFirst ? total - 1 : total, start);
    const { width, height } = page.getSize();
    const textWidth = font.widthOfTextAtSize(label, size);
    const margin = 36;
    const x = Math.min(Math.max(0, pos.endsWith('right') ? width - margin - textWidth
      : pos.endsWith('left') ? margin : (width - textWidth) / 2), Math.max(0, width - textWidth));
    const y = pos.startsWith('top') ? height - margin : margin - size;
    page.drawText(label, { x, y: Math.min(Math.max(0, y), Math.max(0, height - size)), size, font, color: rgb(0.35, 0.42, 0.49) });
  });
  return doc.save({ useObjectStreams: true });
}

/** Diagonal or straight text watermark on selected pages (or all). */
export async function addPdfWatermark(bytes, { text, opacity = 0.18, angle = 45, fontSize = 54, indices = null } = {}) {
  const label = String(text || '').trim().slice(0, 60);
  if (!label) throw new Error('Type the watermark text first, for example DRAFT or your name.');
  const doc = await load(bytes);
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  assertPdfText(font, label, 'watermark');
  const turn = ((finiteOr(angle, 45) % 360) + 360) % 360;
  const wantedSize = clampNum(fontSize, 12, 200, 54);
  for (const i of pickPages(doc, indices)) {
    const page = doc.getPage(i);
    const { width, height } = page.getSize();
    // Fit the rotated text box inside the page, not just its unrotated
    // width, so a diagonal stamp on a narrow page is not clipped.
    const rad = turn * Math.PI / 180;
    const cos = Math.abs(Math.cos(rad)); const sin = Math.abs(Math.sin(rad));
    let size = wantedSize;
    const fits = (s) => {
      const tw = font.widthOfTextAtSize(label, s);
      return tw * cos + s * sin <= width * 0.95 && tw * sin + s * cos <= height * 0.95;
    };
    while (size > 12 && !fits(size)) size -= 4;
    const textWidth = font.widthOfTextAtSize(label, size);
    page.drawText(label, {
      x: width / 2 - (textWidth / 2) * Math.cos(rad) + (size / 2) * Math.sin(rad),
      y: height / 2 - (textWidth / 2) * Math.sin(rad) - (size / 2) * Math.cos(rad),
      size, font, color: rgb(0.04, 0.16, 0.29),
      opacity: clampNum(opacity, 0.03, 0.9, 0.18),
      rotate: degrees(turn),
    });
  }
  return doc.save({ useObjectStreams: true });
}

export async function getPdfMetadata(bytes) {
  const doc = await load(bytes);
  return {
    title: doc.getTitle() || '',
    author: doc.getAuthor() || '',
    subject: doc.getSubject() || '',
    keywords: (doc.getKeywords() || ''),
    creator: doc.getCreator() || '',
    producer: doc.getProducer() || '',
    pages: doc.getPageCount(),
  };
}

export async function setPdfMetadata(bytes, input, { clearCreatorProducer = false } = {}) {
  const meta = cleanMetadata(input || {});
  const doc = await load(bytes);
  doc.setTitle(meta.title); doc.setAuthor(meta.author); doc.setSubject(meta.subject);
  doc.setKeywords(meta.keywords);
  if (clearCreatorProducer) { doc.setCreator(''); doc.setProducer(''); }
  doc.setModificationDate(new Date());
  return doc.save({ useObjectStreams: true });
}

/** Trim margins (points) from selected pages via the crop box. Content is hidden, not deleted. */
export async function cropPdfPages(bytes, { margins, indices = null } = {}) {
  const doc = await load(bytes);
  for (const i of pickPages(doc, indices)) {
    const page = doc.getPage(i);
    const crop = page.getCropBox();
    // Margins are what the visitor sees, so map them through the page
    // rotation: on a 90 degree page the visible top is the stored left.
    const angle = ((page.getRotation().angle % 360) + 360) % 360;
    const seen = margins || {};
    const stored = angle === 90
      ? { left: seen.top, right: seen.bottom, top: seen.right, bottom: seen.left }
      : angle === 270
        ? { left: seen.bottom, right: seen.top, top: seen.left, bottom: seen.right }
        : angle === 180
          ? { left: seen.right, right: seen.left, top: seen.bottom, bottom: seen.top }
          : seen;
    const m = validateCropMargins(crop.width, crop.height, stored);
    const x = crop.x + m.left;
    const y = crop.y + m.bottom;
    const w = crop.width - m.left - m.right;
    const h = crop.height - m.top - m.bottom;
    page.setCropBox(x, y, w, h);
    page.setMediaBox(x, y, w, h);
  }
  return doc.save({ useObjectStreams: true });
}

/** Delete the given 0-based pages, keeping the rest in order. */
export async function deletePdfPages(bytes, indices) {
  const doc = await load(bytes);
  const total = doc.getPageCount();
  if (!Array.isArray(indices) || !indices.length) {
    throw new Error('Type the pages to delete, for example 2, 5-6.');
  }
  const remove = new Set(pickPages(doc, indices, 'Type the pages to delete, for example 2, 5-6.'));
  const keep = doc.getPageIndices().filter((i) => !remove.has(i));
  if (!keep.length) throw new Error('That would delete every page. Keep at least one page.');
  const out = await PDFDocument.create();
  const pages = await out.copyPages(doc, keep);
  pages.forEach((p) => out.addPage(p));
  return { bytes: await out.save({ useObjectStreams: true }), kept: keep.length, removed: remove.size, total };
}
