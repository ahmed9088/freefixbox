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
const PDF_ACCEPT = 'application/pdf';

function usePicked(multiple: boolean) {
  const [items, setItems] = useState<PickedFile[]>([]);
  const [results, setResults] = useState<ResultItem[]>([]);
  const onFiles = (files: File[]) => { setItems(multiple ? (prev) => [...prev, ...picked(files)] : picked(files.slice(0, 1))); setResults([]); };
  const remove = (id: string) => setItems((prev) => prev.filter((x) => x.id !== id));
  return { items, results, setResults, onFiles, remove };
}

function baseName(name: string) {
  return name.replace(/\.[^.]+$/, '') || 'freefixbox';
}

/* ---------------- Signature size for online forms ---------------- */

const SIGNATURE_SIZES = [
  { id: '300x100', name: '300 x 100 px, under 20 KB (most exam and bank forms)', width: 300, height: 100, targetKb: 20 },
  { id: '200x80', name: '200 x 80 px, under 15 KB (small portal uploads)', width: 200, height: 80, targetKb: 15 },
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
        <select id="signature-form-size" value={sizeId} onChange={(e) => setSizeId(e.target.value)}>
          {SIGNATURE_SIZES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>
      <p className="muted">Pick the size, add a photo or scan of your signature, and download it ready for the portal. You can still adjust width, height and KB below.</p>
      <SignatureResizer key={size.id} preset={{ width: size.width, height: size.height, targetKb: size.targetKb }} />
    </div>
  );
}

/* ---------------- Document scanner ---------------- */

export function DocumentScanner() {
  const { items, results, setResults, onFiles, remove } = usePicked(true);
  const [mode, setMode] = useState('grayscale');
  const [contrast, setContrast] = useState(40);
  const [threshold, setThreshold] = useState(170);
  const [progress, setProgress] = useState('');
  const { busy, error, run } = useBusy();
  return (
    <div className="tool">
      <FileDrop label="Add document photos" accept={IMAGE_ACCEPT} multiple
        hint="Photos of pages, notes, forms or receipts. Each becomes a clean scanned page."
        onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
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
        {mode === 'bw' && (
          <div className="field">
            <label htmlFor="scan-threshold">Black and white level ({threshold})</label>
            <input id="scan-threshold" type="range" min={80} max={230} value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))} />
          </div>
        )}
      </div>
      <p className="muted">Enhances the photo like a scanner: grayscale, contrast and clean white paper. It does not straighten bent pages or detect edges.</p>
      <ErrorBox message={error} />
      {progress && <p className="muted" aria-live="polite">{progress}</p>}
      <button type="button" className="btn" disabled={busy} aria-label="Scan the documents"
        onClick={() => run(async () => {
          if (!items.length) throw new Error('Add at least one document photo first.');
          if (items.length > 50) throw new Error('Please scan at most 50 pages at a time.');
          const { PDFDocument } = await import('pdf-lib');
          const pdf = await PDFDocument.create();
          const out: ResultItem[] = [];
          for (const [index, item] of items.entries()) {
            setProgress(`Scanning page ${index + 1} of ${items.length}...`);
            const image = await loadImage(item.file);
            const scale = Math.min(1, 2000 / Math.max(image.width, image.height));
            const width = Math.max(1, Math.round(image.width * scale));
            const height = Math.max(1, Math.round(image.height * scale));
            const canvas = document.createElement('canvas');
            canvas.width = width; canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (!ctx) throw new Error('Your browser could not prepare the scan. Please try again.');
            ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, width, height);
            ctx.drawImage(image.bitmap, 0, 0, width, height);
            const data = ctx.getImageData(0, 0, width, height);
            const enhanced = scanEnhancePixels(data.data, width, height, { mode, contrast, threshold });
            ctx.putImageData(new ImageData(enhanced, width, height), 0, 0);
            const blob = await canvasToBlob(canvas, 'jpg', 0.9);
            out.push({
              name: `${baseName(item.file.name)}-scan.jpg`, blob,
              note: `${width} x ${height}, ${formatBytes(blob.size)}`,
            });
            const embedded = await pdf.embedJpg(await blob.arrayBuffer());
            const page = pdf.addPage([595.28, 841.89]); // A4
            const fit = Math.min((595.28 - 48) / width, (841.89 - 48) / height);
            page.drawImage(embedded, {
              x: (595.28 - width * fit) / 2, y: (841.89 - height * fit) / 2,
              width: width * fit, height: height * fit,
            });
            image.bitmap.close();
          }
          const pdfBytes = await pdf.save();
          out.unshift({
            name: 'scanned-document.pdf',
            blob: new Blob([pdfBytes as BlobPart], { type: 'application/pdf' }),
            note: `${items.length} page${items.length === 1 ? '' : 's'}, ${formatBytes(pdfBytes.length)}`,
          });
          setResults(out);
          setProgress(`Done. ${items.length} page${items.length === 1 ? '' : 's'} scanned into one PDF.`);
        })}>
        {busy ? 'Scanning...' : 'Scan to PDF'}
      </button>
      <ResultList results={results} />
    </div>
  );
}

/* ---------------- Extract images from PDF ---------------- */

interface PdfEmbeddedImage {
  width: number; height: number; data?: Uint8Array; kind?: number; bitmap?: ImageBitmap;
}

export function ExtractImagesFromPdf() {
  const { items, results, setResults, onFiles, remove } = usePicked(false);
  const [progress, setProgress] = useState('');
  const { busy, error, run } = useBusy();
  return (
    <div className="tool">
      <FileDrop label="Add a PDF" accept={PDF_ACCEPT}
        hint="The photos and pictures embedded inside the PDF are extracted as PNG files."
        onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <p className="muted">Extracts embedded raster images at their stored size. Vector drawings, text and page backgrounds are not images, so they are not extracted. Use PDF to JPG for whole pages.</p>
      <PdfEngineFirstUseNote />
      <ErrorBox message={error} />
      {progress && <p className="muted" aria-live="polite">{progress}</p>}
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
            throw new Error('This PDF could not be opened. It may be damaged or password protected.');
          }
          try {
            if (doc.numPages > 100) throw new Error('Please use a PDF with at most 100 pages so your device stays responsive.');
            const out: ResultItem[] = [];
            let skipped = 0;
            for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
              setProgress(`Checking page ${pageNumber} of ${doc.numPages}...`);
              const page = await doc.getPage(pageNumber);
              const operatorList = await page.getOperatorList();
              const refs = pdfImageRefs(operatorList.fnArray, operatorList.argsArray, pdfjs.OPS);
              for (const ref of refs) {
                if (out.length >= 200) break;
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
                if (!img || !img.width || !img.height || img.width < 8 || img.height < 8) { skipped += 1; continue; }
                try {
                  const canvas = document.createElement('canvas');
                  canvas.width = img.width; canvas.height = img.height;
                  const ctx = canvas.getContext('2d');
                  if (!ctx) throw new Error('canvas');
                  if (img.bitmap) {
                    ctx.drawImage(img.bitmap, 0, 0);
                  } else {
                    const rgba = pdfImageToRgba(img);
                    if (!rgba) { skipped += 1; continue; }
                    ctx.putImageData(new ImageData(rgba, img.width, img.height), 0, 0);
                  }
                  const blob = await canvasToBlob(canvas, 'png');
                  out.push({
                    name: `${baseName(items[0].file.name)}-page-${pageNumber}-image-${out.length + 1}.png`,
                    blob, note: `${img.width} x ${img.height}, ${formatBytes(blob.size)}`,
                  });
                } catch { skipped += 1; }
              }
              page.cleanup();
            }
            if (!out.length) {
              setProgress('');
              throw new Error('No embedded photos were found in this PDF. It may contain only text or vector drawings. Try PDF to JPG to save whole pages as images.');
            }
            setResults(out);
            setProgress(`Done. ${out.length} image${out.length === 1 ? '' : 's'} extracted${skipped ? `, ${skipped} small or unreadable image${skipped === 1 ? '' : 's'} skipped` : ''}.`);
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

export function ImageToBase64() {
  const { items, onFiles, remove } = usePicked(false);
  const [output, setOutput] = useState('');
  const [note, setNote] = useState('');
  const { busy, error, run } = useBusy();
  return (
    <div className="tool">
      <FileDrop label="Add an image" accept="image/*"
        hint="Small images work best. The Base64 text is about a third bigger than the file."
        onFiles={(files) => { onFiles(files); setOutput(''); setNote(''); }} />
      <FileList items={items} onRemove={remove} />
      <ErrorBox message={error} />
      {note && <p className="muted" aria-live="polite">{note}</p>}
      <button type="button" className="btn" disabled={busy} aria-label="Convert the image to Base64"
        onClick={() => run(async () => {
          if (!items.length) throw new Error('Add an image first.');
          const file = items[0].file;
          if (file.size > 5 * 1024 * 1024) throw new Error('Please use an image under 5 MB. Bigger Base64 text slows pages down.');
          const bytes = new Uint8Array(await file.arrayBuffer());
          const base64 = bytesToBase64(bytes);
          const mime = file.type || 'image/png';
          setOutput(`data:${mime};base64,${base64}`);
          setNote(`${file.name}: ${formatBytes(file.size)} becomes ${base64.length.toLocaleString()} Base64 characters.`);
        })}>
        {busy ? 'Converting...' : 'Convert to Base64'}
      </button>
      <OutputArea id="image-base64-output" label="Data URL (paste into HTML or CSS)" value={output} rows={6} />
      <div className="tool-actions">
        <CopyButton text={output} />
        <button type="button" className="btn btn-ghost" disabled={!output} aria-label="Download the Base64 text"
          onClick={() => downloadBlob(new Blob([output], { type: 'text/plain' }), 'image-base64.txt')}>
          Download text
        </button>
      </div>
    </div>
  );
}

export function Base64ToImage() {
  const [input, setInput] = useState('');
  const [info, setInfo] = useState<ReturnType<typeof dataUrlInfo> | null>(null);
  const [error, setError] = useState('');
  const convert = () => {
    setError(''); setInfo(null);
    try { setInfo(dataUrlInfo(input)); }
    catch (e) { setError(e instanceof Error ? e.message : 'That Base64 could not be read.'); }
  };
  return (
    <div className="tool">
      <div className="field">
        <label htmlFor="base64-image-input">Base64 string or data URL</label>
        <textarea id="base64-image-input" rows={7} value={input} onChange={(e) => setInput(e.target.value)}
          placeholder="data:image/png;base64,iVBORw0KGgo..." />
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" aria-label="Convert Base64 to an image" disabled={!input.trim()} onClick={convert}>
        Show image
      </button>
      {info && (
        <>
          <p className="muted" aria-live="polite">{info.mime}, about {formatBytes(info.size)}.</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="tool-preview" src={info.dataUrl} alt="Preview of the decoded image" />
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
          </div>
        </>
      )}
      <Actions copyText="" onReset={() => { setInput(''); setInfo(null); setError(''); }} />
    </div>
  );
}
