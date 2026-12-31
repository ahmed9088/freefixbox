'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { downloadName, formatBytes, parsePageRanges } from '@/lib/fileLogic';
import { loadImage, canvasToBlob, drawToCanvas } from '@/lib/imageEngine';
import { ErrorBox } from './shared';
import { FileDrop, FileList, PdfEngineFirstUseNote, ResultList, picked, useBusy, type PickedFile, type ResultItem } from './fileShared';
import type { Preset } from './ImageTools';

const PDF_ACCEPT = 'application/pdf,.pdf';
const pdf = () => import('@/lib/pdfLogic');
const bytesOf = async (file: File) => new Uint8Array(await file.arrayBuffer());
const pdfBlob = (bytes: Uint8Array) => new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });

function useFiles(multiple: boolean) {
  const [items, setItems] = useState<PickedFile[]>([]);
  const [results, setResults] = useState<ResultItem[]>([]);
  const onFiles = useCallback((files: File[]) => {
    setResults([]);
    setItems((prev) => (multiple ? [...prev, ...picked(files)] : picked(files.slice(0, 1))));
  }, [multiple]);
  const remove = (id: string) => setItems((prev) => prev.filter((x) => x.id !== id));
  const move = (index: number, direction: -1 | 1) => setItems((prev) => {
    const next = [...prev];
    const [item] = next.splice(index, 1);
    next.splice(index + direction, 0, item);
    return next;
  });
  return { items, results, setResults, onFiles, remove, move };
}

function requirePdf(items: PickedFile[], count = 1) {
  if (items.length < count) throw new Error(count > 1 ? `Add at least ${count} PDF files first.` : 'Choose a PDF file first.');
  for (const { file } of items) {
    if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
      throw new Error(`"${file.name}" is not a PDF. Choose PDF files only.`);
    }
  }
}

/** Page count for the single selected PDF, loaded lazily with the PDF engine. */
function usePageCount(items: PickedFile[], setError: (m: string) => void) {
  const [pages, setPages] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setPages(0);
    if (!items.length) return;
    (async () => {
      try {
        const engine = await pdf();
        const count = await engine.pdfPageCount(await bytesOf(items[0].file));
        if (!cancelled) setPages(count);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'This PDF could not be read.');
      }
    })();
    return () => { cancelled = true; };
  }, [items, setError]);
  return pages;
}

export function MergePdf() {
  const { items, results, setResults, onFiles, remove, move } = useFiles(true);
  const { busy, error, run } = useBusy();
  return (
    <div className="tool">
      <FileDrop label="Add PDF files to merge" accept={PDF_ACCEPT} multiple hint="Two or more PDFs. Use Up and Down to set the order." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} onMove={move} />
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Merge PDFs"
        onClick={() => run(async () => {
          requirePdf(items, 2);
          const engine = await pdf();
          const merged = await engine.mergePdfs(await Promise.all(items.map(({ file }) => bytesOf(file))));
          const total = items.reduce((sum, x) => sum + x.file.size, 0);
          setResults([{ name: 'freefixbox-merged.pdf', blob: pdfBlob(merged), note: `${items.length} files, ${formatBytes(total)} to ${formatBytes(merged.byteLength)}` }]);
        })}>
        {busy ? 'Merging...' : 'Merge PDFs'}
      </button>
      <ResultList results={results} />
    </div>
  );
}

export function SplitPdf() {
  const { items, results, setResults, onFiles, remove } = useFiles(false);
  const [ranges, setRanges] = useState('');
  const { busy, error, setError, run } = useBusy();
  const pages = usePageCount(items, setError);
  return (
    <div className="tool">
      <FileDrop label="Add a PDF to split" accept={PDF_ACCEPT} hint="One PDF. Pick the pages you want to keep." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      {pages > 0 && <p className="muted" aria-live="polite">This PDF has {pages} page{pages === 1 ? '' : 's'}.</p>}
      <div className="field">
        <label htmlFor="split-ranges">Pages to extract</label>
        <input id="split-ranges" type="text" placeholder="For example 1-3, 5" value={ranges}
          onChange={(e) => setRanges(e.target.value)} />
        <span className="muted">Ranges and single pages, separated by commas. The pages come out as one new PDF.</span>
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Extract pages"
        onClick={() => run(async () => {
          requirePdf(items);
          const engine = await pdf();
          const bytes = await bytesOf(items[0].file);
          const total = pages || await engine.pdfPageCount(bytes);
          const indices = parsePageRanges(ranges, total);
          const out = await engine.extractPdfPages(bytes, indices);
          setResults([{
            name: downloadName(items[0].file.name, `pages-${indices.map((i) => i + 1).join('-')}`, 'pdf'),
            blob: pdfBlob(out),
            note: `${indices.length} of ${total} pages, ${formatBytes(out.byteLength)}`,
          }]);
        })}>
        {busy ? 'Extracting...' : 'Extract pages'}
      </button>
      <ResultList results={results} />
    </div>
  );
}

export function OrganizePdf() {
  const { items, results, setResults, onFiles, remove } = useFiles(false);
  const [order, setOrder] = useState<number[]>([]);
  const { busy, error, setError, run } = useBusy();
  const pages = usePageCount(items, setError);
  useEffect(() => { setOrder(pages ? Array.from({ length: pages }, (_, i) => i) : []); }, [pages]);
  const movePage = (index: number, direction: -1 | 1) => setOrder((prev) => {
    const next = [...prev];
    const [item] = next.splice(index, 1);
    next.splice(index + direction, 0, item);
    return next;
  });
  return (
    <div className="tool">
      <FileDrop label="Add a PDF to organise" accept={PDF_ACCEPT} hint="Reorder pages or delete the ones you do not need." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      {order.length > 0 && (
        <ul className="file-list" aria-label="Pages in their new order">
          {order.map((page, i) => (
            <li key={`${page}-${i}`}>
              <span className="file-name">Page {page + 1}</span>
              <span className="muted">position {i + 1} of {order.length}</span>
              <span className="file-actions">
                <button type="button" className="btn btn-ghost btn-small" aria-label={`Move page ${page + 1} earlier`} disabled={i === 0} onClick={() => movePage(i, -1)}>Up</button>
                <button type="button" className="btn btn-ghost btn-small" aria-label={`Move page ${page + 1} later`} disabled={i === order.length - 1} onClick={() => movePage(i, 1)}>Down</button>
                <button type="button" className="btn btn-ghost btn-small" aria-label={`Delete page ${page + 1}`}
                  onClick={() => setOrder((prev) => prev.filter((_, x) => x !== i))}>Delete</button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {pages > 0 && order.length === 0 && <p className="muted">All pages deleted. Add the PDF again to start over.</p>}
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Save organised PDF"
        onClick={() => run(async () => {
          requirePdf(items);
          if (!order.length) throw new Error('Keep at least one page.');
          const engine = await pdf();
          const out = await engine.organizePdf(await bytesOf(items[0].file), order);
          setResults([{
            name: downloadName(items[0].file.name, 'organised', 'pdf'),
            blob: pdfBlob(out),
            note: `${order.length} pages in your order, ${formatBytes(out.byteLength)}`,
          }]);
        })}>
        {busy ? 'Saving...' : 'Save organised PDF'}
      </button>
      <ResultList results={results} />
    </div>
  );
}

export function SignPdf() {
  const { items, results, setResults, onFiles, remove } = useFiles(false);
  const [typed, setTyped] = useState('');
  const [mode, setMode] = useState<'draw' | 'type'>('draw');
  const [page, setPage] = useState(1);
  const [position, setPosition] = useState('bottom-right');
  const [hasDrawing, setHasDrawing] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const { busy, error, setError, run } = useBusy();
  const pages = usePageCount(items, setError);

  const point = (e: React.PointerEvent) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return { x: (e.clientX - rect.left) * (canvas.width / rect.width), y: (e.clientY - rect.top) * (canvas.height / rect.height) };
  };
  const clearPad = () => {
    const canvas = canvasRef.current;
    canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawing(false);
  };

  return (
    <div className="tool">
      <FileDrop label="Add a PDF to sign" accept={PDF_ACCEPT} hint="Draw or type your signature, choose the page and corner." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      {pages > 0 && <p className="muted" aria-live="polite">This PDF has {pages} page{pages === 1 ? '' : 's'}.</p>}
      <div className="chip-row" role="group" aria-label="Signature style">
        <button type="button" className={`btn btn-ghost btn-small${mode === 'draw' ? ' chip-active' : ''}`} aria-pressed={mode === 'draw'} onClick={() => setMode('draw')}>Draw it</button>
        <button type="button" className={`btn btn-ghost btn-small${mode === 'type' ? ' chip-active' : ''}`} aria-pressed={mode === 'type'} onClick={() => setMode('type')}>Type it</button>
      </div>
      {mode === 'draw' ? (
        <div className="field">
          <label htmlFor="sign-pad">Draw your signature</label>
          <canvas
            id="sign-pad" ref={canvasRef} width={640} height={200} className="sign-pad"
            aria-label="Signature drawing pad. Draw with your mouse or finger."
            onPointerDown={(e) => {
              drawing.current = true;
              const ctx = canvasRef.current!.getContext('2d')!;
              const p = point(e);
              ctx.strokeStyle = '#0b2a4a'; ctx.lineWidth = 3; ctx.lineCap = 'round';
              ctx.beginPath(); ctx.moveTo(p.x, p.y);
              (e.target as HTMLElement).setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!drawing.current) return;
              const ctx = canvasRef.current!.getContext('2d')!;
              const p = point(e);
              ctx.lineTo(p.x, p.y); ctx.stroke();
              setHasDrawing(true);
            }}
            onPointerUp={() => { drawing.current = false; }}
          />
          <button type="button" className="btn btn-ghost btn-small" aria-label="Clear signature" onClick={clearPad}>Clear</button>
        </div>
      ) : (
        <div className="field">
          <label htmlFor="sign-typed">Your name</label>
          <input id="sign-typed" type="text" placeholder="For example Ahmed Saffar" value={typed} onChange={(e) => setTyped(e.target.value)} />
        </div>
      )}
      <div className="field-row">
        <div className="field">
          <label htmlFor="sign-page">Page number</label>
          <input id="sign-page" type="number" min={1} max={pages || undefined} value={page} onChange={(e) => setPage(Number(e.target.value))} />
        </div>
        <div className="field">
          <label htmlFor="sign-position">Position</label>
          <select id="sign-position" value={position} onChange={(e) => setPosition(e.target.value)}>
            <option value="bottom-right">Bottom right</option>
            <option value="bottom-left">Bottom left</option>
            <option value="bottom-centre">Bottom centre</option>
          </select>
        </div>
      </div>
      <p className="muted">This adds a visual signature stamp. It is not a certified digital signature.</p>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Sign the PDF"
        onClick={() => run(async () => {
          requirePdf(items);
          const engine = await pdf();
          let pngBytes: Uint8Array | null = null;
          if (mode === 'draw') {
            if (!hasDrawing || !canvasRef.current) throw new Error('Draw your signature in the box first, or switch to Type it.');
            const blob = await new Promise<Blob | null>((resolve) => canvasRef.current!.toBlob(resolve, 'image/png'));
            if (!blob) throw new Error('The signature could not be saved. Please draw it again.');
            pngBytes = new Uint8Array(await blob.arrayBuffer());
          }
          const x = position === 'bottom-left' ? 0.06 : position === 'bottom-centre' ? 0.33 : 0.58;
          const out = await engine.signPdf(await bytesOf(items[0].file), {
            pngBytes, text: typed, pageIndex: page - 1, x, y: 0.06, widthFraction: 0.36,
          });
          setResults([{
            name: downloadName(items[0].file.name, 'signed', 'pdf'),
            blob: pdfBlob(out),
            note: `Signature on page ${page}, ${formatBytes(out.byteLength)}`,
          }]);
        })}>
        {busy ? 'Signing...' : 'Sign the PDF'}
      </button>
      <ResultList results={results} />
    </div>
  );
}

export function ImageToPdf() {
  const { items, results, setResults, onFiles, remove, move } = useFiles(true);
  const [pageSize, setPageSize] = useState<'a4' | 'letter' | 'fit'>('a4');
  const { busy, error, run } = useBusy();
  return (
    <div className="tool">
      <FileDrop label="Add images for your PDF" accept="image/jpeg,image/png,image/webp" multiple
        hint="One image per page, in the order shown." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} onMove={move} />
      <div className="field">
        <label htmlFor="image-pdf-size">Page size</label>
        <select id="image-pdf-size" value={pageSize} onChange={(e) => setPageSize(e.target.value as typeof pageSize)}>
          <option value="a4">A4</option>
          <option value="letter">Letter</option>
          <option value="fit">Fit each page to the image</option>
        </select>
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Create PDF from images"
        onClick={() => run(async () => {
          if (!items.length) throw new Error('Add at least one image first.');
          const engine = await pdf();
          const images = [];
          for (const { file } of items) {
            if (file.type === 'image/jpeg') images.push({ bytes: await bytesOf(file), type: 'jpg' as const });
            else if (file.type === 'image/png') images.push({ bytes: await bytesOf(file), type: 'png' as const });
            else {
              const image = await loadImage(file);
              const blob = await canvasToBlob(drawToCanvas(image.bitmap, image.width, image.height, { whiteBackground: true }), 'jpg', 0.92);
              images.push({ bytes: new Uint8Array(await blob.arrayBuffer()), type: 'jpg' as const });
              image.bitmap.close();
            }
          }
          const out = await engine.imagesToPdf(images, { pageSize });
          setResults([{ name: 'freefixbox-images.pdf', blob: pdfBlob(out), note: `${items.length} page${items.length === 1 ? '' : 's'}, ${formatBytes(out.byteLength)}` }]);
        })}>
        {busy ? 'Creating PDF...' : 'Create PDF'}
      </button>
      <ResultList results={results} />
    </div>
  );
}

export function ExactSizePdf({ preset }: { preset?: Preset }) {
  const { items, results, setResults, onFiles, remove } = useFiles(false);
  const [targetKb, setTargetKb] = useState<number>(typeof preset?.targetKb === 'number' ? preset.targetKb : 100);
  const { busy, error, run } = useBusy();
  return (
    <div className="tool">
      <FileDrop label="Add a PDF to shrink" accept={PDF_ACCEPT} hint="For job portals and forms with a strict size limit." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <div className="field">
        <label htmlFor="pdf-exact-target">Target size (KB)</label>
        <div className="chip-row" role="group" aria-label="Common target sizes">
          {[100, 200, 500, 1024].map((kb) => (
            <button key={kb} type="button" className={`btn btn-ghost btn-small${targetKb === kb ? ' chip-active' : ''}`}
              aria-label={`Set target to ${kb} KB`} aria-pressed={targetKb === kb} onClick={() => setTargetKb(kb)}>
              {kb >= 1024 ? '1 MB' : `${kb} KB`}
            </button>
          ))}
        </div>
        <input id="pdf-exact-target" type="number" min={10} max={51200} value={targetKb} onChange={(e) => setTargetKb(Number(e.target.value))} />
        <span className="muted">
          Honest note: this removes hidden document data and re-saves the PDF compactly in your browser.
          Text PDFs shrink a lot. Scanned PDFs may not reach a very small target, and we will tell you plainly if so.
        </span>
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Shrink PDF to target size"
        onClick={() => run(async () => {
          requirePdf(items);
          if (!(targetKb >= 10)) throw new Error('Choose a target of at least 10 KB.');
          const engine = await pdf();
          const result = await engine.compressPdfBestEffort(await bytesOf(items[0].file), targetKb * 1024);
          setResults([{
            name: downloadName(items[0].file.name, `${targetKb}kb`, 'pdf'),
            blob: pdfBlob(result.bytes),
            note: result.reached
              ? `${formatBytes(result.originalSize)} to ${formatBytes(result.size)}, under ${targetKb} KB`
              : `${formatBytes(result.originalSize)} to ${formatBytes(result.size)}. That is the smallest this browser method can reach, still over ${targetKb} KB. Splitting the PDF may help.`,
          }]);
        })}>
        {busy ? 'Shrinking...' : `Shrink to under ${targetKb} KB`}
      </button>
      <ResultList results={results} />
    </div>
  );
}

/**
 * PDF pages to images with pdf.js. The engine and its worker load lazily,
 * only when this tool runs, and rendering happens on a local canvas.
 * Worker, font, cmap and wasm assets are copied into public/pdfjs at build
 * time by scripts/copy-pdfjs-assets.mjs so the static export stays portable.
 */
export function PdfToJpg() {
  const { items, results, setResults, onFiles, remove } = useFiles(false);
  const [format, setFormat] = useState<'jpg' | 'png'>('jpg');
  const [scale, setScale] = useState('2');
  const [ranges, setRanges] = useState('');
  const [progress, setProgress] = useState('');
  const { busy, error, setError, run } = useBusy();
  const pages = usePageCount(items, setError);
  return (
    <div className="tool">
      <FileDrop label="Add a PDF to convert to images" accept={PDF_ACCEPT}
        hint="Each page becomes a JPG or PNG image, rendered in your browser." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      {pages > 0 && <p className="muted" aria-live="polite">This PDF has {pages} page{pages === 1 ? '' : 's'}.</p>}
      <div className="field-row">
        <div className="field">
          <label htmlFor="pdf-jpg-format">Image format</label>
          <select id="pdf-jpg-format" value={format} onChange={(e) => setFormat(e.target.value as 'jpg' | 'png')}>
            <option value="jpg">JPG, smaller files</option>
            <option value="png">PNG, sharper text</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="pdf-jpg-scale">Quality</label>
          <select id="pdf-jpg-scale" value={scale} onChange={(e) => setScale(e.target.value)}>
            <option value="1">Standard, 72 DPI</option>
            <option value="1.5">Good, 108 DPI</option>
            <option value="2">High, 144 DPI</option>
            <option value="3">Print, 216 DPI</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="pdf-jpg-pages">Pages (blank means all)</label>
          <input id="pdf-jpg-pages" type="text" placeholder="For example 1-3, 5" value={ranges}
            onChange={(e) => setRanges(e.target.value)} />
        </div>
      </div>
      <PdfEngineFirstUseNote />
      <ErrorBox message={error} />
      {progress && <p className="muted" aria-live="polite">{progress}</p>}
      <button type="button" className="btn" disabled={busy} aria-label="Convert PDF pages to images"
        onClick={() => run(async () => {
          requirePdf(items);
          setProgress('Loading the PDF engine...');
          const pdfjs = await import('pdfjs-dist');
          pdfjs.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';
          const data = await bytesOf(items[0].file);
          let doc;
          const loadingTask = pdfjs.getDocument({
              data,
              standardFontDataUrl: '/pdfjs/standard_fonts/',
              cMapUrl: '/pdfjs/cmaps/',
              cMapPacked: true,
              wasmUrl: '/pdfjs/wasm/',
            });
          try {
            doc = await loadingTask.promise;
          } catch {
            setProgress('');
            throw new Error('This PDF could not be opened. It may be damaged or password protected.');
          }
          try {
            const indices = ranges.trim()
              ? parsePageRanges(ranges, doc.numPages)
              : Array.from({ length: doc.numPages }, (_, i) => i);
            if (indices.length > 100) throw new Error('Please convert at most 100 pages at a time so your device stays responsive.');
            const out: ResultItem[] = [];
            for (const [position, index] of indices.entries()) {
              setProgress(`Rendering page ${index + 1} (${position + 1} of ${indices.length})...`);
              const page = await doc.getPage(index + 1);
              const viewport = page.getViewport({ scale: Number(scale) });
              const canvas = document.createElement('canvas');
              canvas.width = Math.ceil(viewport.width);
              canvas.height = Math.ceil(viewport.height);
              const ctx = canvas.getContext('2d');
              if (!ctx) throw new Error('Your browser could not prepare the image. Please try again.');
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              await page.render({ canvas, canvasContext: ctx, viewport }).promise;
              const blob = await canvasToBlob(canvas, format, 0.92);
              out.push({
                name: downloadName(items[0].file.name, `page-${index + 1}`, format),
                blob,
                note: `${canvas.width} x ${canvas.height}, ${formatBytes(blob.size)}`,
              });
              page.cleanup();
            }
            setResults(out);
            setProgress(`Done. ${out.length} page${out.length === 1 ? '' : 's'} converted.`);
          } finally {
            await loadingTask.destroy();
          }
        })}>
        {busy ? 'Converting...' : 'Convert to images'}
      </button>
      <ResultList results={results} />
    </div>
  );
}
