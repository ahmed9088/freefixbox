'use client';
import { useState } from 'react';
import { formatBytes } from '@/lib/fileLogic';
import { canvasToBlob, loadImage } from '@/lib/imageEngine';
import { bytesToBase64, dataUrlInfo, pdfImageRefs, pdfImageToRgba, scanEnhancePixels } from '@/lib/wave5Logic';
import { Actions, CopyButton, ErrorBox, OutputArea } from './shared';
import { FileDrop, FileList, PdfEngineFirstUseNote, ResultList, downloadBlob, picked, useBusy, type PickedFile, type ResultItem } from './fileShared';
import { SignatureResizer } from './Wave4ImageTools';
import type { Preset } from './ImageTools';

const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp';
const PDF_ACCEPT = 'application/pdf,.pdf';

function usePicked(multiple: boolean) {
  const [items, setItems] = useState<PickedFile[]>([]);
  const [results, setResults] = useState<ResultItem[]>([]);
  const onFiles = (files: File[]) => { setItems(multiple ? (prev) => [...prev, ...picked(files)] : picked(files.slice(0, 1))); setResults([]); };
  const remove = (id: string) => setItems((prev) => prev.filter((x) => x.id !== id));
  const move = (index: number, direction: -1 | 1) => setItems((prev) => {
    const next = [...prev];
    const target = index + direction;
    if (target < 0 || target >= next.length) return prev;
    [next[index], next[target]] = [next[target], next[index]];
    return next;
  });
  return { items, results, setResults, onFiles, remove, move };
}

function baseName(name: string) {
  return name.replace(/\.[^.]+$/, '') || 'freefixbox';
}

/** ResultList keys rows by name, so batch outputs must never collide. */
function uniqueName(name: string, used: Set<string>): string {
  if (!used.has(name)) { used.add(name); return name; }
  const dot = name.lastIndexOf('.');
  const stem = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : '';
  let n = 2;
  while (used.has(`${stem}-${n}${ext}`)) n += 1;
  const out = `${stem}-${n}${ext}`;
  used.add(out);
  return out;
}

/* ---------------- Signature size for online forms ---------------- */

const SIGNATURE_SIZES = [
  { id: '300x100', name: '300 x 100 px, under 20 KB (most exam and bank forms)', width: 300, height: 100, targetKb: 20 },
  { id: '150x60', name: '150 x 60 px, under 10 KB (very small uploads)', width: 150, height: 60, targetKb: 10 },
  { id: '200x80', name: '200 x 80 px, under 15 KB (small portal uploads)', width: 200, height: 80, targetKb: 15 },
  { id: '250x100', name: '250 x 100 px, under 20 KB', width: 250, height: 100, targetKb: 20 },
  { id: '400x150', name: '400 x 150 px, under 30 KB (clearer signature)', width: 400, height: 150, targetKb: 30 },
  { id: '600x200', name: '600 x 200 px, under 50 KB (high quality)', width: 600, height: 200, targetKb: 50 },
];

export function SignatureSizeForForms({ preset }: { preset?: Preset }) {
  const initial = SIGNATURE_SIZES.find((s) => s.width === preset?.width && s.height === preset?.height) || SIGNATURE_SIZES[0];
  const [sizeId, setSizeId] = useState(initial.id);
  const size = SIGNATURE_SIZES.find((s) => s.id === sizeId) || SIGNATURE_SIZES[0];
  return (
    <div className="tool">
      <div className="field">
        <label htmlFor="signature-form-size">Size the form asks for</label>
        <select id="signature-form-size" value={sizeId} aria-describedby="signature-form-note"
          onChange={(e) => setSizeId(e.target.value)}>
          {SIGNATURE_SIZES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>
      <p className="muted" id="signature-form-note">
        Choose the size first, then add a photo or scan of your signature: changing the size above
        starts the tool below again, so an added signature would need re-adding. The signature is
        fitted inside the box on white, never stretched or cropped, and saved as a JPG. If your form
        asks for different numbers, type them into the width, height and KB boxes below. Always match
        the exact size and KB limit printed on your form, portals differ.
      </p>
      <SignatureResizer key={size.id} preset={{ width: size.width, height: size.height, targetKb: size.targetKb }} />
    </div>
  );
}

/* ---------------- Document scanner ---------------- */

type ScanOutput = 'pdf-and-jpg' | 'pdf' | 'jpg';
type ScanPageSize = 'a4' | 'letter' | 'fit';
const SCAN_PAGE_POINTS: Record<Exclude<ScanPageSize, 'fit'>, [number, number]> = {
  a4: [595.28, 841.89],
  letter: [612, 792],
};

export function DocumentScanner() {
  const { items, results, setResults, onFiles, remove, move } = usePicked(true);
  const [mode, setMode] = useState('grayscale');
  const [contrast, setContrast] = useState(40);
  const [brightness, setBrightness] = useState(0);
  const [threshold, setThreshold] = useState(170);
  const [rotation, setRotation] = useState(0);
  const [pageSize, setPageSize] = useState<ScanPageSize>('a4');
  const [output, setOutput] = useState<ScanOutput>('pdf-and-jpg');
  const [progress, setProgress] = useState('');
  const { busy, error, run } = useBusy();
  return (
    <div className="tool">
      <FileDrop label="Add document photos" accept={IMAGE_ACCEPT} multiple
        hint="Photos of pages, notes, forms or receipts, up to 50 pages. Each becomes a clean scanned page, in the order listed."
        onFiles={onFiles} />
      <FileList items={items} onRemove={remove} onMove={items.length > 1 ? move : undefined} />
      {items.length > 1 && (
        <p className="muted">Use the Up and Down buttons to put the pages in reading order before scanning.</p>
      )}
      <div className="field-row">
        <div className="field">
          <label htmlFor="scan-mode">Scan style</label>
          <select id="scan-mode" value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="grayscale">Grayscale, clean paper look</option>
            <option value="bw">Black and white, strongest contrast</option>
            <option value="colour">Colour, enhanced</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="scan-contrast">Contrast ({contrast})</label>
          <input id="scan-contrast" type="range" min={0} max={100} value={contrast}
            onChange={(e) => setContrast(Number(e.target.value))} />
        </div>
        <div className="field">
          <label htmlFor="scan-brightness">Brightness ({brightness > 0 ? `+${brightness}` : brightness})</label>
          <input id="scan-brightness" type="range" min={-60} max={60} value={brightness}
            aria-describedby="scan-note"
            onChange={(e) => setBrightness(Number(e.target.value))} />
        </div>
        {mode === 'bw' && (
          <div className="field">
            <label htmlFor="scan-threshold">Black and white level ({threshold})</label>
            <input id="scan-threshold" type="range" min={80} max={230} value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))} />
          </div>
        )}
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor="scan-rotation">Rotate every page</label>
          <select id="scan-rotation" value={rotation} onChange={(e) => setRotation(Number(e.target.value))}>
            <option value={0}>No rotation</option>
            <option value={90}>90 degrees clockwise</option>
            <option value={180}>180 degrees (upside down photo)</option>
            <option value={270}>90 degrees anticlockwise</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="scan-page-size">PDF page size</label>
          <select id="scan-page-size" value={pageSize} disabled={output === 'jpg'}
            onChange={(e) => setPageSize(e.target.value as ScanPageSize)}>
            <option value="a4">A4</option>
            <option value="letter">US Letter</option>
            <option value="fit">Fit each photo, no white borders</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="scan-output">Save as</label>
          <select id="scan-output" value={output} onChange={(e) => setOutput(e.target.value as ScanOutput)}>
            <option value="pdf-and-jpg">One PDF plus a JPG per page</option>
            <option value="pdf">One PDF only</option>
            <option value="jpg">A JPG per page only</option>
          </select>
        </div>
      </div>
      <p className="muted" id="scan-note">
        Enhances the photo like a scanner: grayscale, contrast, brightness and clean white paper.
        Honest limits: it does not detect page edges, straighten bent or tilted pages, remove shadows
        evenly, or add searchable text to the PDF. Photograph pages flat, straight on, in even light.
      </p>
      <ErrorBox message={error} />
      {progress && <p className="muted" role="status" aria-live="polite">{progress}</p>}
      <button type="button" className="btn" disabled={busy} aria-label="Scan the documents"
        onClick={() => run(async () => {
          if (!items.length) throw new Error('Add at least one document photo first.');
          if (items.length > 50) throw new Error('Please scan at most 50 pages at a time.');
          const { PDFDocument } = output === 'jpg' ? { PDFDocument: null } : await import('pdf-lib');
          const pdf = PDFDocument ? await PDFDocument.create() : null;
          const out: ResultItem[] = [];
          const failed: string[] = [];
          const used = new Set<string>();
          let scanned = 0;
          for (const [index, item] of items.entries()) {
            setProgress(`Scanning page ${index + 1} of ${items.length}...`);
            let image;
            try {
              image = await loadImage(item.file);
            } catch {
              failed.push(item.file.name);
              continue;
            }
            try {
              const scale = Math.min(1, 2000 / Math.max(image.width, image.height));
              const drawnWidth = Math.max(1, Math.round(image.width * scale));
              const drawnHeight = Math.max(1, Math.round(image.height * scale));
              const sideways = rotation === 90 || rotation === 270;
              const width = sideways ? drawnHeight : drawnWidth;
              const height = sideways ? drawnWidth : drawnHeight;
              const canvas = document.createElement('canvas');
              canvas.width = width; canvas.height = height;
              const ctx = canvas.getContext('2d');
              if (!ctx) throw new Error('Your browser could not prepare the scan. Please try again.');
              ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, width, height);
              ctx.save();
              ctx.translate(width / 2, height / 2);
              ctx.rotate((rotation * Math.PI) / 180);
              ctx.drawImage(image.bitmap, -drawnWidth / 2, -drawnHeight / 2, drawnWidth, drawnHeight);
              ctx.restore();
              const data = ctx.getImageData(0, 0, width, height);
              const enhanced = scanEnhancePixels(data.data, width, height, { mode, contrast, threshold });
              if (brightness !== 0 && mode !== 'bw') {
                for (let i = 0; i < enhanced.length; i += 4) {
                  enhanced[i] += brightness;
                  enhanced[i + 1] += brightness;
                  enhanced[i + 2] += brightness;
                }
              }
              ctx.putImageData(new ImageData(enhanced, width, height), 0, 0);
              const blob = await canvasToBlob(canvas, 'jpg', 0.9);
              scanned += 1;
              if (output !== 'pdf') {
                out.push({
                  name: uniqueName(`${baseName(item.file.name)}-scan.jpg`, used), blob,
                  note: `${width} x ${height}, ${formatBytes(blob.size)}`,
                });
              }
              if (pdf) {
                const embedded = await pdf.embedJpg(await blob.arrayBuffer());
                if (pageSize === 'fit') {
                  const fitScale = 841.89 / Math.max(width, height);
                  const page = pdf.addPage([width * fitScale, height * fitScale]);
                  page.drawImage(embedded, { x: 0, y: 0, width: width * fitScale, height: height * fitScale });
                } else {
                  const [pageWidth, pageHeight] = SCAN_PAGE_POINTS[pageSize];
                  const landscape = width > height;
                  const pw = landscape ? pageHeight : pageWidth;
                  const ph = landscape ? pageWidth : pageHeight;
                  const page = pdf.addPage([pw, ph]);
                  const fit = Math.min((pw - 48) / width, (ph - 48) / height);
                  page.drawImage(embedded, {
                    x: (pw - width * fit) / 2, y: (ph - height * fit) / 2,
                    width: width * fit, height: height * fit,
                  });
                }
              }
            } finally {
              image.bitmap.close();
            }
          }
          if (!scanned) {
            setProgress('');
            throw new Error(`None of the photos could be opened${failed.length ? `: ${failed.join(', ')}` : ''}. Use JPG, PNG or WebP photos.`);
          }
          if (pdf) {
            const pdfBytes = await pdf.save();
            out.unshift({
              name: 'scanned-document.pdf',
              blob: new Blob([pdfBytes as BlobPart], { type: 'application/pdf' }),
              note: `${scanned} page${scanned === 1 ? '' : 's'}, ${formatBytes(pdfBytes.length)}`,
            });
          }
          setResults(out);
          setProgress(
            `Done. ${scanned} page${scanned === 1 ? '' : 's'} scanned${pdf ? ' into one PDF' : ''}.`
            + (failed.length ? ` Skipped unreadable: ${failed.join(', ')}.` : ''),
          );
        })}>
        {busy ? 'Scanning...' : output === 'jpg' ? 'Scan pages to JPG' : 'Scan to PDF'}
      </button>
      <ResultList results={results} />
    </div>
  );
}

/* ---------------- Extract images from PDF ---------------- */

interface PdfEmbeddedImage {
  width: number; height: number; data?: Uint8Array; kind?: number; bitmap?: ImageBitmap;
}

const EXTRACT_MAX_IMAGES = 200;

export function ExtractImagesFromPdf() {
  const { items, results, setResults, onFiles, remove } = usePicked(false);
  const [format, setFormat] = useState<'png' | 'jpg'>('png');
  const [minSide, setMinSide] = useState(8);
  const [progress, setProgress] = useState('');
  const { busy, error, run } = useBusy();
  return (
    <div className="tool">
      <FileDrop label="Add a PDF" accept={PDF_ACCEPT}
        hint="The photos and pictures embedded inside the PDF are extracted at their stored size."
        onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <div className="field-row">
        <div className="field">
          <label htmlFor="extract-format">Save extracted images as</label>
          <select id="extract-format" value={format} aria-describedby="extract-note"
            onChange={(e) => setFormat(e.target.value as 'png' | 'jpg')}>
            <option value="png">PNG, exact pixels, keeps transparency</option>
            <option value="jpg">JPG, smaller files, transparency becomes white</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="extract-min-side">Skip tiny images</label>
          <select id="extract-min-side" value={minSide} onChange={(e) => setMinSide(Number(e.target.value))}>
            <option value={8}>Keep everything 8 px and up</option>
            <option value={64}>Skip under 64 px (icons and spacers)</option>
            <option value={200}>Skip under 200 px (photos only)</option>
          </select>
        </div>
      </div>
      <p className="muted" id="extract-note">
        Extracts embedded raster images at their stored size, each unique image once, even if it
        repeats on several pages. Honest limits: vector drawings, text, charts drawn as lines and
        page backgrounds are not embedded images, so they are not extracted, and an image cropped or
        masked on the page comes out whole, not as displayed. Use PDF to JPG for whole pages.
        PDFs up to 100 pages, first {EXTRACT_MAX_IMAGES} images.
      </p>
      <PdfEngineFirstUseNote />
      <ErrorBox message={error} />
      {progress && <p className="muted" role="status" aria-live="polite">{progress}</p>}
      <button type="button" className="btn" disabled={busy} aria-label="Extract images from the PDF"
        onClick={() => run(async () => {
          if (!items.length) throw new Error('Add a PDF first.');
          setProgress('Loading the PDF engine...');
          const pdfjs = await import('pdfjs-dist');
          pdfjs.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';
          const data = new Uint8Array(await items[0].file.arrayBuffer());
          const loadingTask = pdfjs.getDocument({
            data,
            standardFontDataUrl: '/pdfjs/standard_fonts/',
            cMapUrl: '/pdfjs/cmaps/',
            cMapPacked: true,
            wasmUrl: '/pdfjs/wasm/',
          });
          let doc;
          try { doc = await loadingTask.promise; }
          catch {
            setProgress('');
            throw new Error('This PDF could not be opened. It may be damaged or password protected. Password protected PDFs cannot be read here.');
          }
          try {
            if (doc.numPages > 100) throw new Error('Please use a PDF with at most 100 pages so your device stays responsive.');
            const out: ResultItem[] = [];
            const used = new Set<string>();
            const seenRefs = new Set<string>();
            const seenInline = new Set<string>();
            let skipped = 0;
            let duplicates = 0;
            let truncated = false;
            for (let pageNumber = 1; pageNumber <= doc.numPages && !truncated; pageNumber += 1) {
              setProgress(`Checking page ${pageNumber} of ${doc.numPages}...`);
              const page = await doc.getPage(pageNumber);
              const operatorList = await page.getOperatorList();
              const refs = pdfImageRefs(operatorList.fnArray, operatorList.argsArray, pdfjs.OPS);
              for (const ref of refs) {
                if (out.length >= EXTRACT_MAX_IMAGES) { truncated = true; break; }
                if (!ref.inline && seenRefs.has(ref.name)) { duplicates += 1; continue; }
                if (!ref.inline) seenRefs.add(ref.name);
                if (ref.inline) {
                  const inline = ref.inline as PdfEmbeddedImage;
                  const sample = inline.data
                    ? `${inline.data.length}:${inline.data[0]}:${inline.data[Math.floor(inline.data.length / 2)]}:${inline.data[inline.data.length - 1]}`
                    : 'bitmap';
                  const key = `${inline.width}x${inline.height}:${sample}`;
                  if (seenInline.has(key)) { duplicates += 1; continue; }
                  seenInline.add(key);
                }
                let img = ref.inline as PdfEmbeddedImage | null;
                if (!img) {
                  img = await new Promise<PdfEmbeddedImage | null>((resolve) => {
                    const timer = setTimeout(() => resolve(null), 8000);
                    const done = (value: PdfEmbeddedImage) => { clearTimeout(timer); resolve(value); };
                    // Images reused across pages live in commonObjs under a g_ ref.
                    const store = ref.name.startsWith('g_') ? page.commonObjs : page.objs;
                    try { store.get(ref.name, done); }
                    catch { try { page.objs.get(ref.name, done); } catch { clearTimeout(timer); resolve(null); } }
                  });
                }
                if (!img || !img.width || !img.height
                  || Math.max(img.width, img.height) < minSide
                  || img.width * img.height > 80_000_000) {
                  skipped += 1;
                  if (!ref.inline) seenRefs.delete(ref.name);
                  continue;
                }
                try {
                  const canvas = document.createElement('canvas');
                  canvas.width = img.width; canvas.height = img.height;
                  const ctx = canvas.getContext('2d');
                  if (!ctx) throw new Error('canvas');
                  if (format === 'jpg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, img.width, img.height); }
                  if (img.bitmap) {
                    ctx.drawImage(img.bitmap, 0, 0);
                  } else {
                    const rgba = pdfImageToRgba(img);
                    if (!rgba) { skipped += 1; if (!ref.inline) seenRefs.delete(ref.name); continue; }
                    if (format === 'jpg') {
                      const layer = document.createElement('canvas');
                      layer.width = img.width; layer.height = img.height;
                      const layerCtx = layer.getContext('2d');
                      if (!layerCtx) throw new Error('canvas');
                      layerCtx.putImageData(new ImageData(rgba, img.width, img.height), 0, 0);
                      ctx.drawImage(layer, 0, 0);
                    } else {
                      ctx.putImageData(new ImageData(rgba, img.width, img.height), 0, 0);
                    }
                  }
                  const blob = await canvasToBlob(canvas, format, 0.92);
                  out.push({
                    name: uniqueName(
                      `${baseName(items[0].file.name)}-page-${pageNumber}-image-${out.length + 1}.${format}`, used,
                    ),
                    blob, note: `${img.width} x ${img.height}, ${formatBytes(blob.size)}`,
                  });
                } catch { skipped += 1; if (!ref.inline) seenRefs.delete(ref.name); }
              }
              page.cleanup();
            }
            if (!out.length) {
              setProgress('');
              throw new Error('No embedded photos were found in this PDF at that size setting. It may contain only text or vector drawings. Try PDF to JPG to save whole pages as images.');
            }
            setResults(out);
            setProgress(
              `Done. ${out.length} image${out.length === 1 ? '' : 's'} extracted`
              + (duplicates ? `, ${duplicates} repeat${duplicates === 1 ? '' : 's'} of the same image skipped` : '')
              + (skipped ? `, ${skipped} small or unreadable image${skipped === 1 ? '' : 's'} skipped` : '')
              + (truncated ? `. Stopped at the first ${EXTRACT_MAX_IMAGES} images, later pages were not checked` : '')
              + '.',
            );
          } catch (e) {
            setProgress('');
            throw e;
          } finally {
            await loadingTask.destroy();
          }
        })}>
        {busy ? 'Extracting...' : 'Extract images'}
      </button>
      <ResultList results={results} />
    </div>
  );
}

/* ---------------- Image to Base64 / Base64 to image ---------------- */

type Base64OutputMode = 'data-url' | 'raw' | 'css' | 'html';
const BASE64_MODE_LABELS: Record<Base64OutputMode, string> = {
  'data-url': 'Data URL, for HTML or CSS src',
  raw: 'Raw Base64 only, no prefix',
  css: 'CSS background-image rule',
  html: 'HTML img tag',
};

export function ImageToBase64() {
  const { items, onFiles, remove } = usePicked(false);
  const [mode, setMode] = useState<Base64OutputMode>('data-url');
  const [encoded, setEncoded] = useState<{ dataUrl: string; base64: string; fileName: string } | null>(null);
  const [note, setNote] = useState('');
  const { busy, error, run } = useBusy();

  const output = !encoded ? ''
    : mode === 'raw' ? encoded.base64
    : mode === 'css' ? `background-image: url("${encoded.dataUrl}");`
    : mode === 'html'
      ? `<img src="${encoded.dataUrl}" alt="${encoded.fileName.replace(/[<>"&]/g, '')}">`
      : encoded.dataUrl;

  return (
    <div className="tool">
      <FileDrop label="Add an image" accept="image/*"
        hint="Small images work best, under 5 MB. The Base64 text is about a third bigger than the file."
        onFiles={(files) => { onFiles(files); setEncoded(null); setNote(''); }} />
      <FileList items={items} onRemove={remove} />
      <div className="field">
        <label htmlFor="image-base64-mode">Output format</label>
        <select id="image-base64-mode" value={mode} aria-describedby="image-base64-note"
          onChange={(e) => setMode(e.target.value as Base64OutputMode)}>
          {(Object.keys(BASE64_MODE_LABELS) as Base64OutputMode[]).map((code) => (
            <option key={code} value={code}>{BASE64_MODE_LABELS[code]}</option>
          ))}
        </select>
      </div>
      <p className="muted" id="image-base64-note">
        Honest note: Base64 makes the file about 33% bigger and the browser cannot cache it separately,
        so this suits small icons and logos, not photos. The image bytes are copied exactly, nothing
        is resized or recompressed.
      </p>
      <ErrorBox message={error} />
      {note && <p className="muted" role="status" aria-live="polite">{note}</p>}
      <button type="button" className="btn" disabled={busy} aria-label="Convert the image to Base64"
        onClick={() => run(async () => {
          if (!items.length) throw new Error('Add an image first.');
          const file = items[0].file;
          if (file.type && !file.type.startsWith('image/')) {
            throw new Error(`"${file.name}" is not an image file. Choose a PNG, JPG, GIF, WebP or SVG image.`);
          }
          if (file.size > 5 * 1024 * 1024) throw new Error('Please use an image under 5 MB. Bigger Base64 text slows pages down.');
          const bytes = new Uint8Array(await file.arrayBuffer());
          const base64 = bytesToBase64(bytes);
          const extMime: Record<string, string> = {
            png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif',
            webp: 'image/webp', svg: 'image/svg+xml', bmp: 'image/bmp', avif: 'image/avif',
          };
          const mime = file.type || extMime[file.name.split('.').pop()?.toLowerCase() || ''] || 'image/png';
          setEncoded({ dataUrl: `data:${mime};base64,${base64}`, base64, fileName: baseName(file.name) });
          setNote(`${file.name}: ${formatBytes(file.size)} becomes ${base64.length.toLocaleString()} Base64 characters. Change the output format above without converting again.`);
        })}>
        {busy ? 'Converting...' : 'Convert to Base64'}
      </button>
      <OutputArea id="image-base64-output" label={BASE64_MODE_LABELS[mode]} value={output} rows={6} />
      <div className="tool-actions">
        <CopyButton text={output} />
        <button type="button" className="btn btn-ghost" disabled={!output} aria-label="Download the Base64 text"
          onClick={() => downloadBlob(
            new Blob([output], { type: 'text/plain' }),
            mode === 'css' ? 'image-base64.css' : mode === 'html' ? 'image-base64.html' : 'image-base64.txt',
          )}>
          Download text
        </button>
      </div>
    </div>
  );
}

/** Accept URL-safe Base64 and missing padding, which dataUrlInfo rejects. */
function normaliseBase64Input(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^data:([^;,]+)?(;base64)?,([\s\S]*)$/);
  const body = (match ? match[3] : trimmed).replace(/\s/g, '').replace(/-/g, '+').replace(/_/g, '/');
  const padded = body + '='.repeat((4 - (body.length % 4)) % 4);
  return match ? `data:${match[1] || ''};base64,${padded}` : padded;
}

const BASE64_MAX_CHARS = 14_000_000; // about 10 MB decoded

export function Base64ToImage() {
  const [input, setInput] = useState('');
  const [info, setInfo] = useState<ReturnType<typeof dataUrlInfo> | null>(null);
  const [dimensions, setDimensions] = useState('');
  const [error, setError] = useState('');
  const convert = (value: string) => {
    setError(''); setInfo(null); setDimensions('');
    if (value.length > BASE64_MAX_CHARS) {
      setError('That string is over about 10 MB of image data. Paste a smaller image so the page stays responsive.');
      return;
    }
    try { setInfo(dataUrlInfo(normaliseBase64Input(value))); }
    catch (e) { setError(e instanceof Error ? e.message : 'That Base64 could not be read.'); }
  };
  return (
    <div className="tool">
      <div className="field">
        <label htmlFor="base64-image-input">Base64 string or data URL</label>
        <textarea id="base64-image-input" rows={7} value={input} spellCheck={false}
          autoComplete="off" aria-describedby="base64-image-note"
          onChange={(e) => setInput(e.target.value)}
          placeholder="data:image/png;base64,iVBORw0KGgo..." />
      </div>
      <FileDrop label="Or add a text file with the Base64" accept="text/plain,.txt"
        hint="A .txt file containing a Base64 string or data URL, under about 10 MB of image data."
        onFiles={(files) => {
          const file = files[0];
          if (!file) return;
          if (file.size > BASE64_MAX_CHARS) {
            setError('That text file is too large. Use one under about 10 MB of image data.');
            return;
          }
          file.text().then((text) => { setInput(text.trim()); convert(text); })
            .catch(() => setError('That text file could not be read.'));
        }} />
      <p className="muted" id="base64-image-note">
        PNG, JPG, GIF, WebP, SVG and BMP are recognised from the file bytes themselves, so a wrong
        label in the data URL is corrected. URL-safe Base64 (with - and _) and missing = padding are
        accepted. Honest limit: an SVG is shown as a picture here, but the downloaded file is exactly
        what you pasted, only use SVGs from sources you trust.
      </p>
      <ErrorBox message={error} />
      <button type="button" className="btn" aria-label="Convert Base64 to an image" disabled={!input.trim()}
        onClick={() => convert(input)}>
        Show image
      </button>
      {info && (
        <>
          <p className="muted" role="status" aria-live="polite">
            {info.mime}, about {formatBytes(info.size)}{dimensions ? `, ${dimensions}` : ''}.
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="tool-preview" src={info.dataUrl} alt="Preview of the decoded image"
            onLoad={(e) => setDimensions(
              `${e.currentTarget.naturalWidth} x ${e.currentTarget.naturalHeight} px`,
            )} />
          <div className="tool-actions">
            <button type="button" className="btn" aria-label="Download the decoded image"
              onClick={() => {
                const binary = atob(info.base64);
                const bytes = new Uint8Array(binary.length);
                for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
                downloadBlob(new Blob([bytes], { type: info.mime }), `decoded-image.${info.extension}`);
              }}>
              Download image
            </button>
            <CopyButton text={info.dataUrl} label="Copy data URL" />
          </div>
        </>
      )}
      <Actions copyText="" onReset={() => { setInput(''); setInfo(null); setError(''); setDimensions(''); }} />
    </div>
  );
}
