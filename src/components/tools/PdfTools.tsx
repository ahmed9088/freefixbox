'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { downloadName, formatBytes, jpegExifOrientation, parsePageRanges, splitPageGroups } from '@/lib/fileLogic';
import { loadImage, canvasToBlob, drawToCanvas } from '@/lib/imageEngine';
import { ErrorBox } from './shared';
import { FileDrop, FileList, PdfEngineFirstUseNote, ResultList, picked, useBusy, type PickedFile, type ResultItem } from './fileShared';
import type { Preset } from './ImageTools';

const PDF_ACCEPT = 'application/pdf,.pdf';
const pdf = () => import('@/lib/pdfLogic');
const bytesOf = async (file: File) => new Uint8Array(await file.arrayBuffer());
const pdfBlob = (bytes: Uint8Array) => new Blob([bytes.slice().buffer as ArrayBuffer], { type: 'application/pdf' });

/**
 * Bytes pdf-lib can embed, plus their type. JPEG/PNG embed as-is, except a
 * JPEG whose EXIF orientation says the pixels are stored sideways (most
 * phone photos): those are re-encoded through a canvas, which bakes the
 * orientation in, instead of landing sideways in the PDF. Other image
 * formats (WebP) always go through the canvas.
 */
async function embeddableImage(file: File): Promise<{ bytes: Uint8Array; type: 'jpg' | 'png' }> {
  const isJpeg = file.type === 'image/jpeg' || /\.jpe?g$/i.test(file.name);
  const isPng = file.type === 'image/png' || /\.png$/i.test(file.name);
  if (isPng && file.type !== 'image/jpeg') return { bytes: await bytesOf(file), type: 'png' };
  if (isJpeg) {
    const bytes = await bytesOf(file);
    if (jpegExifOrientation(bytes) === 1) return { bytes, type: 'jpg' };
  }
  const image = await loadImage(file);
  try {
    const blob = await canvasToBlob(
      drawToCanvas(image.bitmap, image.width, image.height, { whiteBackground: true }), 'jpg', 0.92);
    return { bytes: new Uint8Array(await blob.arrayBuffer()), type: 'jpg' };
  } finally {
    image.bitmap.close();
  }
}

function useFiles(multiple: boolean) {
  const [items, setItems] = useState<PickedFile[]>([]);
  const [results, setResults] = useState<ResultItem[]>([]);
  const onFiles = useCallback((files: File[]) => {
    setResults([]);
    setItems((prev) => (multiple ? [...prev, ...picked(files)] : picked(files.slice(0, 1))));
  }, [multiple]);
  const remove = (id: string) => setItems((prev) => prev.filter((x) => x.id !== id));
  const move = (index: number, direction: -1 | 1) => setItems((prev) => {
    const target = index + direction;
    if (index < 0 || index >= prev.length || target < 0 || target >= prev.length) return prev;
    const next = [...prev];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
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
      <FileDrop label="Add PDFs or images to merge" accept={`${PDF_ACCEPT},image/jpeg,image/png,image/webp`} multiple hint="Two or more files. Images become one page each, in the order shown. Use Up and Down to reorder." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} onMove={move} />
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Merge PDFs"
        onClick={() => run(async () => {
          if (items.length < 2) throw new Error('Add at least two files to merge.');
          const engine = await pdf();
          const parts: Uint8Array[] = [];
          for (const { file } of items) {
            const isImage = file.type.startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(file.name);
            if (!isImage && (/\.pdf$/i.test(file.name) || file.type === 'application/pdf')) {
              parts.push(await bytesOf(file)); continue;
            }
            if (!isImage) throw new Error(`"${file.name}" is not a PDF or an image.`);
            parts.push(await engine.imagesToPdf([await embeddableImage(file)], { pageSize: 'a4' }));
          }
          const merged = await engine.mergePdfs(parts);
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
  const [mode, setMode] = useState('ranges');
  const [every, setEvery] = useState(2);
  const { busy, error, setError, run } = useBusy();
  const pages = usePageCount(items, setError);
  return (
    <div className="tool">
      <FileDrop label="Add a PDF to split" accept={PDF_ACCEPT} hint="One PDF. Pick the pages you want to keep." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      {pages > 0 && <p className="muted" aria-live="polite">This PDF has {pages} page{pages === 1 ? '' : 's'}.</p>}
      <div className="field-row">
        <div className="field">
          <label htmlFor="split-mode">How to split</label>
          <select id="split-mode" value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="ranges">Pick pages, one file</option>
            <option value="each-page">Every page as its own file</option>
            <option value="every-n">Every few pages as a file</option>
            <option value="halves">Two halves</option>
            <option value="odd">Odd pages only</option>
            <option value="even">Even pages only</option>
          </select>
        </div>
        {mode === 'ranges' && (
          <div className="field">
            <label htmlFor="split-ranges">Pages to extract</label>
            <input id="split-ranges" type="text" placeholder="For example 1-3, 5" value={ranges}
              onChange={(e) => setRanges(e.target.value)} />
            <span className="muted">Ranges and single pages, separated by commas.</span>
          </div>
        )}
        {mode === 'every-n' && (
          <div className="field">
            <label htmlFor="split-every">Pages in each file</label>
            <input id="split-every" type="number" min={1} max={500} value={every} onChange={(e) => setEvery(Number(e.target.value))} />
          </div>
        )}
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Extract pages"
        onClick={() => run(async () => {
          requirePdf(items);
          const engine = await pdf();
          const bytes = await bytesOf(items[0].file);
          const total = pages || await engine.pdfPageCount(bytes);
          const groups = splitPageGroups(total, { mode, ranges, every });
          if (groups.length > 100) throw new Error('That makes over 100 files. Split in smaller batches so your device stays responsive.');
          const out: ResultItem[] = [];
          for (const [n, indices] of groups.entries()) {
            const part = await engine.extractPdfPages(bytes, indices);
            out.push({
              name: groups.length === 1
                ? downloadName(items[0].file.name, indices.length > 8
                  ? `pages-${indices[0] + 1}-${indices[indices.length - 1] + 1}`
                  : `pages-${indices.map((i) => i + 1).join('-')}`, 'pdf')
                : downloadName(items[0].file.name, `part-${n + 1}-pages-${indices[0] + 1}-${indices[indices.length - 1] + 1}`, 'pdf'),
              blob: pdfBlob(part),
              note: `${indices.length} of ${total} pages, ${formatBytes(part.byteLength)}`,
            });
          }
          setResults(out);
        })}>
        {busy ? 'Splitting...' : 'Split PDF'}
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
                <button type="button" className="btn btn-ghost btn-small" aria-label={`Duplicate page ${page + 1}`}
                  onClick={() => setOrder((prev) => [...prev.slice(0, i + 1), page, ...prev.slice(i + 1)])}>Copy</button>
                <button type="button" className="btn btn-ghost btn-small" aria-label={`Delete page ${page + 1}`}
                  onClick={() => setOrder((prev) => prev.filter((_, x) => x !== i))}>Delete</button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {order.length > 1 && (
        <div className="chip-row" role="group" aria-label="Quick page actions">
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setOrder((prev) => [...prev].reverse())}>Reverse all</button>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setOrder(Array.from({ length: pages }, (_, i) => i))}>Reset order</button>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setOrder((prev) => {
            const kept = prev.filter((pg) => pg % 2 === 0);
            if (!kept.length) { setError('There are no odd pages left in the current order. Reset the order first.'); return prev; }
            return kept;
          })}>Keep odd pages</button>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setOrder((prev) => {
            const kept = prev.filter((pg) => pg % 2 === 1);
            if (!kept.length) { setError('There are no even pages left in the current order. Reset the order first.'); return prev; }
            return kept;
          })}>Keep even pages</button>
        </div>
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
  const [mode, setMode] = useState<'draw' | 'type' | 'upload'>('draw');
  const [sigFile, setSigFile] = useState<File | null>(null);
  const [allPages, setAllPages] = useState(false);
  const [sigSize, setSigSize] = useState(36);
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
        <button type="button" className={`btn btn-ghost btn-small${mode === 'draw' ? ' chip-active' : ''}`} aria-pressed={mode === 'draw'} onClick={() => { setMode('draw'); setHasDrawing(false); }}>Draw it</button>
        <button type="button" className={`btn btn-ghost btn-small${mode === 'type' ? ' chip-active' : ''}`} aria-pressed={mode === 'type'} onClick={() => setMode('type')}>Type it</button>
        <button type="button" className={`btn btn-ghost btn-small${mode === 'upload' ? ' chip-active' : ''}`} aria-pressed={mode === 'upload'} onClick={() => setMode('upload')}>Upload image</button>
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
              ctx.lineTo(p.x + 0.1, p.y + 0.1); ctx.stroke();
              setHasDrawing(true);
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
            onPointerCancel={() => { drawing.current = false; }}
          />
          <button type="button" className="btn btn-ghost btn-small" aria-label="Clear signature" onClick={clearPad}>Clear</button>
        </div>
      ) : mode === 'upload' ? (
        <div className="field">
          <label htmlFor="sign-upload">Signature image (JPG or PNG)</label>
          <input id="sign-upload" type="file" accept="image/jpeg,image/png"
            onChange={(e) => setSigFile(e.target.files?.[0] || null)} />
          <span className="muted">{sigFile ? sigFile.name : 'A clear photo or scan of your signature on white paper works well.'}</span>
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
          <input id="sign-page" type="number" min={1} max={pages || undefined} value={page} disabled={allPages} onChange={(e) => setPage(Number(e.target.value))} />
        </div>
        <div className="field">
          <label htmlFor="sign-position">Position</label>
          <select id="sign-position" value={position} onChange={(e) => setPosition(e.target.value)}>
            <option value="bottom-right">Bottom right</option>
            <option value="bottom-left">Bottom left</option>
            <option value="bottom-centre">Bottom centre</option>
            <option value="top-right">Top right</option>
            <option value="top-left">Top left</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="sign-size">Signature width: {sigSize}% of page</label>
          <input id="sign-size" type="range" min={15} max={70} value={sigSize} onChange={(e) => setSigSize(Number(e.target.value))} />
        </div>
        <label className="check">
          <input type="checkbox" checked={allPages} onChange={(e) => setAllPages(e.target.checked)} />
          Put it on every page
        </label>
      </div>
      <p className="muted">This adds a visual signature stamp. It is not a certified digital signature.</p>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Sign the PDF"
        onClick={() => run(async () => {
          requirePdf(items);
          const engine = await pdf();
          let pngBytes: Uint8Array | null = null;
          let jpgBytes: Uint8Array | null = null;
          if (mode === 'upload') {
            if (!sigFile) throw new Error('Choose your signature image first.');
            const bytes = await bytesOf(sigFile);
            if (sigFile.type === 'image/png' || (/\.png$/i.test(sigFile.name) && sigFile.type !== 'image/jpeg')) pngBytes = bytes;
            else jpgBytes = bytes;
          }
          if (mode === 'draw') {
            if (!hasDrawing || !canvasRef.current) throw new Error('Draw your signature in the box first, or switch to Type it.');
            const blob = await new Promise<Blob | null>((resolve) => canvasRef.current!.toBlob(resolve, 'image/png'));
            if (!blob) throw new Error('The signature could not be saved. Please draw it again.');
            pngBytes = new Uint8Array(await blob.arrayBuffer());
          }
          const widthFraction = sigSize / 100;
          const x = position.endsWith('left') ? 0.06
            : position === 'bottom-centre' ? (1 - widthFraction) / 2
              : Math.max(0, 0.94 - widthFraction);
          const out = await engine.signPdf(await bytesOf(items[0].file), {
            pngBytes, jpgBytes, text: typed, pageIndex: page - 1, allPages,
            x, y: position.startsWith('top') ? 0.88 : 0.06, widthFraction,
          });
          setResults([{
            name: downloadName(items[0].file.name, 'signed', 'pdf'),
            blob: pdfBlob(out),
            note: `${allPages ? 'Signature on every page' : `Signature on page ${page}`}, ${formatBytes(out.byteLength)}`,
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
  const [orientation, setOrientation] = useState<'auto' | 'portrait' | 'landscape'>('auto');
  const [margin, setMargin] = useState(36);
  const [fitMode, setFitMode] = useState<'fit' | 'fill'>('fit');
  const { busy, error, run } = useBusy();
  return (
    <div className="tool">
      <FileDrop label="Add images for your PDF" accept="image/jpeg,image/png,image/webp" multiple
        hint="One image per page, in the order shown." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} onMove={move} />
      <div className="field-row">
        <div className="field">
          <label htmlFor="image-pdf-size">Page size</label>
          <select id="image-pdf-size" value={pageSize} onChange={(e) => setPageSize(e.target.value as typeof pageSize)}>
            <option value="a4">A4</option>
            <option value="letter">Letter</option>
            <option value="fit">Fit each page to the image</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="image-pdf-orientation">Orientation</label>
          <select id="image-pdf-orientation" value={orientation} disabled={pageSize === 'fit'}
            onChange={(e) => setOrientation(e.target.value as typeof orientation)}>
            <option value="auto">Auto, match each image</option>
            <option value="portrait">Portrait</option>
            <option value="landscape">Landscape</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="image-pdf-fit">Image on the page</label>
          <select id="image-pdf-fit" value={fitMode} disabled={pageSize === 'fit'}
            onChange={(e) => setFitMode(e.target.value as typeof fitMode)}>
            <option value="fit">Fit whole image inside</option>
            <option value="fill">Fill the page, crop edges</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="image-pdf-margin">Margin: {margin} pt</label>
          <input id="image-pdf-margin" type="range" min={0} max={72} step={6} value={margin}
            disabled={pageSize === 'fit'} aria-label="Page margin in points"
            onChange={(e) => setMargin(Number(e.target.value))} />
        </div>
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Create PDF from images"
        onClick={() => run(async () => {
          if (!items.length) throw new Error('Add at least one image first.');
          const engine = await pdf();
          const images = [];
          for (const { file } of items) images.push(await embeddableImage(file));
          const out = await engine.imagesToPdf(images, { pageSize, orientation, margin, fit: fitMode });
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
          {[50, 100, 200, 300, 500, 1024, 2048].map((kb) => (
            <button key={kb} type="button" className={`btn btn-ghost btn-small${targetKb === kb ? ' chip-active' : ''}`}
              aria-label={`Set target to ${kb >= 1024 ? `${kb / 1024} MB` : `${kb} KB`}`} aria-pressed={targetKb === kb} onClick={() => setTargetKb(kb)}>
              {kb >= 1024 ? `${kb / 1024} MB` : `${kb} KB`}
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
          const target = Math.round(targetKb);
          if (!(target >= 10)) throw new Error('Choose a target of at least 10 KB.');
          const engine = await pdf();
          const result = await engine.compressPdfBestEffort(await bytesOf(items[0].file), target * 1024);
          setResults([{
            name: downloadName(items[0].file.name, `${target}kb`, 'pdf'),
            blob: pdfBlob(result.bytes),
            note: result.reached
              ? `${formatBytes(result.originalSize)} to ${formatBytes(result.size)}, under ${target} KB`
              : `${formatBytes(result.originalSize)} to ${formatBytes(result.size)}. That is the smallest this browser method can reach, still over ${target} KB. Splitting the PDF may help.`,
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
  const [format, setFormat] = useState<'jpg' | 'png' | 'webp'>('jpg');
  const [grayscale, setGrayscale] = useState(false);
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
          <select id="pdf-jpg-format" value={format} onChange={(e) => setFormat(e.target.value as 'jpg' | 'png' | 'webp')}>
            <option value="jpg">JPG, smaller files</option>
            <option value="png">PNG, sharper text</option>
            <option value="webp">WebP, smallest files</option>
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
        <label className="check">
          <input type="checkbox" checked={grayscale} onChange={(e) => setGrayscale(e.target.checked)} />
          Black and white (grayscale)
        </label>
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
              if (grayscale) {
                const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
                for (let i = 0; i < data.data.length; i += 4) {
                  const v = Math.round(0.299 * data.data[i] + 0.587 * data.data[i + 1] + 0.114 * data.data[i + 2]);
                  data.data[i] = v; data.data[i + 1] = v; data.data[i + 2] = v;
                }
                ctx.putImageData(data, 0, 0);
              }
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
          } catch (e) {
            setProgress('');
            throw e;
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
