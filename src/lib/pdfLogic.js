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
  if (!indices.length) throw new Error('Choose at least one page.');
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
  if (pageIndex < 0 || pageIndex >= total) throw new Error(`Choose a page between 1 and ${total}.`);
  const targets = allPages ? doc.getPages() : [doc.getPage(pageIndex)];
  let embedded = null;
  if (pngBytes || jpgBytes) {
    try { embedded = pngBytes ? await doc.embedPng(pngBytes) : await doc.embedJpg(jpgBytes); }
    catch { throw new Error('The signature image could not be read. Use a JPG or PNG signature image.'); }
  }
  const font = embedded ? null : await doc.embedFont(StandardFonts.TimesRomanItalic);
  for (const page of targets) {
  const { width, height } = page.getSize();
  const boxWidth = width * Math.min(0.9, Math.max(0.1, widthFraction));
  const left = Math.min(width - boxWidth, Math.max(0, x * width));
  const bottom = Math.min(height - 20, Math.max(0, y * height));
  if (embedded) {
    const ratio = embedded.height / embedded.width;
    page.drawImage(embedded, { x: left, y: bottom, width: boxWidth, height: boxWidth * ratio });
  } else {
    const label = String(text).trim().slice(0, 60);
    assertPdfText(font, label, 'signature');
    let size = 28;
    while (size > 10 && font.widthOfTextAtSize(label, size) > boxWidth) size -= 2;
    page.drawText(label, { x: left, y: bottom, size, font, color: rgb(0.04, 0.16, 0.29) });
  }
  }
  return doc.save({ useObjectStreams: true });
}

/** images: [{ bytes, type: 'jpg' | 'png' }]. One image per page, fitted with a small margin. */
export async function imagesToPdf(images, { pageSize = 'a4', margin = 36, orientation = 'auto', fit = 'fit' } = {}) {
  if (!images.length) throw new Error('Add at least one image.');
  const doc = await PDFDocument.create();
  for (const item of images) {
    let image;
    try {
      image = item.type === 'png' ? await doc.embedPng(item.bytes) : await doc.embedJpg(item.bytes);
    } catch {
      throw new Error('One of the images could not be read. JPG and PNG images work best here.');
    }
    if (pageSize === 'fit') {
      const page = doc.addPage([image.width, image.height]);
      page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height });
    } else {
      let [pw, ph] = pageSize === 'letter' ? [612, 792] : [595.28, 841.89];
      const landscape = orientation === 'landscape' || (orientation === 'auto' && image.width > image.height);
      if (landscape) [pw, ph] = [ph, pw];
      const page = doc.addPage([pw, ph]);
      const m = Math.min(Math.max(0, margin), Math.min(pw, ph) / 3);
      const scale = fit === 'fill'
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
  const doc = await load(bytes);
  doc.setTitle(''); doc.setAuthor(''); doc.setSubject(''); doc.setKeywords([]);
  doc.setProducer('FreeFixBox'); doc.setCreator('FreeFixBox');
  const out = await doc.save({ useObjectStreams: true });
  return {
    bytes: out,
    originalSize: bytes.byteLength ?? bytes.length,
    size: out.byteLength,
    targetBytes,
    reached: out.byteLength <= targetBytes,
  };
}


function pickPages(doc, indices) {
  const total = doc.getPageCount();
  const chosen = indices && indices.length ? indices : doc.getPageIndices();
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
  const doc = await load(bytes);
  const total = doc.getPageCount();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  doc.getPages().forEach((page, i) => {
    if (skipFirst && i === 0) return;
    const label = pageNumberLabel(format, skipFirst ? i - 1 : i, skipFirst ? total - 1 : total, startAt);
    const { width, height } = page.getSize();
    const textWidth = font.widthOfTextAtSize(label, fontSize);
    const margin = 36;
    const x = position.endsWith('right') ? width - margin - textWidth
      : position.endsWith('left') ? margin : (width - textWidth) / 2;
    const y = position.startsWith('top') ? height - margin : margin - fontSize;
    page.drawText(label, { x, y, size: fontSize, font, color: rgb(0.35, 0.42, 0.49) });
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
  for (const i of pickPages(doc, indices)) {
    const page = doc.getPage(i);
    const { width, height } = page.getSize();
    let size = fontSize;
    while (size > 12 && font.widthOfTextAtSize(label, size) > width * 0.9) size -= 4;
    const textWidth = font.widthOfTextAtSize(label, size);
    const rad = angle * Math.PI / 180;
    page.drawText(label, {
      x: width / 2 - (textWidth / 2) * Math.cos(rad) + (size / 2) * Math.sin(rad),
      y: height / 2 - (textWidth / 2) * Math.sin(rad) - (size / 2) * Math.cos(rad),
      size, font, color: rgb(0.04, 0.16, 0.29),
      opacity: Math.min(0.9, Math.max(0.03, opacity)),
      rotate: degrees(angle),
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

export async function setPdfMetadata(bytes, input) {
  const meta = cleanMetadata(input || {});
  const doc = await load(bytes);
  doc.setTitle(meta.title); doc.setAuthor(meta.author); doc.setSubject(meta.subject);
  doc.setKeywords(meta.keywords);
  doc.setModificationDate(new Date());
  return doc.save({ useObjectStreams: true });
}

/** Trim margins (points) from selected pages via the crop box. Content is hidden, not deleted. */
export async function cropPdfPages(bytes, { margins, indices = null } = {}) {
  const doc = await load(bytes);
  for (const i of pickPages(doc, indices)) {
    const page = doc.getPage(i);
    const crop = page.getCropBox();
    const m = validateCropMargins(crop.width, crop.height, margins || {});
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
  const remove = new Set(pickPages(doc, indices));
  if (!remove.size) throw new Error('Type the pages to delete, for example 2, 5-6.');
  const keep = doc.getPageIndices().filter((i) => !remove.has(i));
  if (!keep.length) throw new Error('That would delete every page. Keep at least one page.');
  const out = await PDFDocument.create();
  const pages = await out.copyPages(doc, keep);
  pages.forEach((p) => out.addPage(p));
  return { bytes: await out.save({ useObjectStreams: true }), kept: keep.length, removed: remove.size, total };
}
