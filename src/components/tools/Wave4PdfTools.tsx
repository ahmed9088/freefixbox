'use client';
import { useCallback, useEffect, useState } from 'react';
import { downloadName, formatBytes, parsePageRanges } from '@/lib/fileLogic';
import { groupTextItems } from '@/lib/wave4Logic';
import { Actions, ErrorBox, OutputArea } from './shared';
import { FileDrop, FileList, PdfEngineFirstUseNote, ResultList, picked, useBusy, type PickedFile, type ResultItem } from './fileShared';
import type { Preset } from './ImageTools';

const PDF_ACCEPT = 'application/pdf,.pdf';
const pdf = () => import('@/lib/pdfLogic');
const bytesOf = async (file: File) => new Uint8Array(await file.arrayBuffer());
const pdfBlob = (bytes: Uint8Array) => new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });

function usePdf() {
  const [items, setItems] = useState<PickedFile[]>([]);
  const [results, setResults] = useState<ResultItem[]>([]);
  const onFiles = useCallback((files: File[]) => {
    setResults([]);
    setItems(picked(files.slice(0, 1)));
  }, []);
  const remove = (id: string) => setItems((prev) => prev.filter((x) => x.id !== id));
  return { items, results, setResults, onFiles, remove };
}

function requirePdf(items: PickedFile[]) {
  if (!items.length) throw new Error('Choose a PDF file first.');
  const { file } = items[0];
  if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
    throw new Error(`"${file.name}" is not a PDF. Choose a PDF file.`);
  }
}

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

function PageCount({ pages }: { pages: number }) {
  if (!pages) return null;
  return <p className="muted" aria-live="polite">This PDF has {pages} page{pages === 1 ? '' : 's'}.</p>;
}

/** Optional page-range field: blank means all pages. */
function rangesOrAll(ranges: string, total: number) {
  return ranges.trim() ? parsePageRanges(ranges, total) : null;
}

export function CompressPdf({ preset }: { preset?: Preset }) {
  const { items, results, setResults, onFiles, remove } = usePdf();
  const [targetKb, setTargetKb] = useState(typeof preset?.targetKb === 'number' ? preset.targetKb : 500);
  const { busy, error, run } = useBusy();
  return (
    <div className="tool">
      <FileDrop label="Add a PDF to compress" accept={PDF_ACCEPT} hint="Shrink a PDF for email or an upload limit." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <div className="field">
        <label htmlFor="compress-pdf-target">Aim for under (KB)</label>
        <div className="chip-row" role="group" aria-label="Common target sizes">
          {[100, 200, 500, 1024, 2048].map((kb) => (
            <button key={kb} type="button" className={`btn btn-ghost btn-small${targetKb === kb ? ' chip-active' : ''}`}
              aria-label={`Aim for under ${kb} KB`} aria-pressed={targetKb === kb} onClick={() => setTargetKb(kb)}>
              {kb >= 1024 ? `${kb / 1024} MB` : `${kb} KB`}
            </button>
          ))}
        </div>
        <input id="compress-pdf-target" type="number" min={10} max={51200} value={targetKb} onChange={(e) => setTargetKb(Number(e.target.value))} />
        <span className="muted">
          Honest note: compression happens in your browser by removing hidden document data and re-saving
          compactly. Text PDFs shrink well. Scanned PDFs are mostly images, so they shrink less, and we
          will tell you the real final size either way.
        </span>
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Compress the PDF"
        onClick={() => run(async () => {
          requirePdf(items);
          if (!(targetKb >= 10)) throw new Error('Choose a target of at least 10 KB.');
          const engine = await pdf();
          const result = await engine.compressPdfBestEffort(await bytesOf(items[0].file), targetKb * 1024);
          setResults([{
            name: downloadName(items[0].file.name, 'compressed', 'pdf'),
            blob: pdfBlob(result.bytes),
            note: result.reached
              ? `${formatBytes(result.originalSize)} to ${formatBytes(result.size)}, under ${targetKb} KB`
              : `${formatBytes(result.originalSize)} to ${formatBytes(result.size)}. Still over ${targetKb} KB, splitting the PDF or removing pages may help.`,
          }]);
        })}>
        {busy ? 'Compressing...' : 'Compress PDF'}
      </button>
      <ResultList results={results} />
    </div>
  );
}

export function RotatePdf() {
  const { items, results, setResults, onFiles, remove } = usePdf();
  const [angle, setAngle] = useState(90);
  const [ranges, setRanges] = useState('');
  const { busy, error, setError, run } = useBusy();
  const pages = usePageCount(items, setError);
  return (
    <div className="tool">
      <FileDrop label="Add a PDF to rotate" accept={PDF_ACCEPT} hint="Fix sideways scanned pages." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <PageCount pages={pages} />
      <div className="field-row">
        <div className="field">
          <label htmlFor="rotate-pdf-angle">Turn pages</label>
          <select id="rotate-pdf-angle" value={angle} onChange={(e) => setAngle(Number(e.target.value))}>
            <option value={90}>90 degrees right</option>
            <option value={270}>90 degrees left</option>
            <option value={180}>180 degrees (upside down)</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="rotate-pdf-pages">Pages (blank means all)</label>
          <input id="rotate-pdf-pages" type="text" placeholder="For example 1-3, 5" value={ranges} onChange={(e) => setRanges(e.target.value)} />
        </div>
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Rotate PDF pages"
        onClick={() => run(async () => {
          requirePdf(items);
          const engine = await pdf();
          const bytes = await bytesOf(items[0].file);
          const total = pages || await engine.pdfPageCount(bytes);
          const indices = rangesOrAll(ranges, total);
          const out = await engine.rotatePdfPages(bytes, { angle, indices });
          setResults([{ name: downloadName(items[0].file.name, 'rotated', 'pdf'), blob: pdfBlob(out), note: `${indices ? indices.length : total} page${(indices ? indices.length : total) === 1 ? '' : 's'} turned, ${formatBytes(out.byteLength)}` }]);
        })}>
        {busy ? 'Rotating...' : 'Rotate pages'}
      </button>
      <ResultList results={results} />
    </div>
  );
}

export function AddPageNumbersPdf() {
  const { items, results, setResults, onFiles, remove } = usePdf();
  const [position, setPosition] = useState('bottom-centre');
  const [format, setFormat] = useState('plain');
  const [startAt, setStartAt] = useState(1);
  const [skipFirst, setSkipFirst] = useState(false);
  const { busy, error, setError, run } = useBusy();
  const pages = usePageCount(items, setError);
  return (
    <div className="tool">
      <FileDrop label="Add a PDF for page numbers" accept={PDF_ACCEPT} hint="Assignments, reports and booklets, numbered in seconds." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <PageCount pages={pages} />
      <div className="field-row">
        <div className="field">
          <label htmlFor="pn-position">Position</label>
          <select id="pn-position" value={position} onChange={(e) => setPosition(e.target.value)}>
            <option value="bottom-centre">Bottom centre</option>
            <option value="bottom-right">Bottom right</option>
            <option value="bottom-left">Bottom left</option>
            <option value="top-centre">Top centre</option>
            <option value="top-right">Top right</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="pn-format">Style</label>
          <select id="pn-format" value={format} onChange={(e) => setFormat(e.target.value)}>
            <option value="plain">1, 2, 3</option>
            <option value="page">Page 1, Page 2</option>
            <option value="of">1 of 10</option>
            <option value="dash">- 1 -</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="pn-start">Start numbering at</label>
          <input id="pn-start" type="number" min={0} max={9999} value={startAt} onChange={(e) => setStartAt(Number(e.target.value))} />
        </div>
        <label className="check"><input type="checkbox" checked={skipFirst} onChange={(e) => setSkipFirst(e.target.checked)} /> Skip the first page (cover)</label>
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Add page numbers"
        onClick={() => run(async () => {
          requirePdf(items);
          const engine = await pdf();
          const out = await engine.addPageNumbers(await bytesOf(items[0].file), { position, format, startAt, skipFirst });
          setResults([{ name: downloadName(items[0].file.name, 'numbered', 'pdf'), blob: pdfBlob(out), note: `${pages || ''} pages numbered, ${formatBytes(out.byteLength)}`.trim() }]);
        })}>
        {busy ? 'Numbering...' : 'Add page numbers'}
      </button>
      <ResultList results={results} />
    </div>
  );
}

export function AddWatermarkPdf() {
  const { items, results, setResults, onFiles, remove } = usePdf();
  const [text, setText] = useState('DRAFT');
  const [opacity, setOpacity] = useState(18);
  const [angle, setAngle] = useState(45);
  const [ranges, setRanges] = useState('');
  const { busy, error, setError, run } = useBusy();
  const pages = usePageCount(items, setError);
  return (
    <div className="tool">
      <FileDrop label="Add a PDF to watermark" accept={PDF_ACCEPT} hint="Stamp DRAFT, CONFIDENTIAL or your name across pages." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <PageCount pages={pages} />
      <div className="field">
        <label htmlFor="pdf-wm-text">Watermark text</label>
        <input id="pdf-wm-text" type="text" placeholder="For example DRAFT" value={text} onChange={(e) => setText(e.target.value)} />
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor="pdf-wm-opacity">Opacity: {opacity}%</label>
          <input id="pdf-wm-opacity" type="range" min={5} max={60} value={opacity} aria-label="Watermark opacity" onChange={(e) => setOpacity(Number(e.target.value))} />
        </div>
        <div className="field">
          <label htmlFor="pdf-wm-angle">Angle</label>
          <select id="pdf-wm-angle" value={angle} onChange={(e) => setAngle(Number(e.target.value))}>
            <option value={45}>Diagonal 45 degrees</option>
            <option value={0}>Straight across</option>
            <option value={315}>Diagonal the other way</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="pdf-wm-pages">Pages (blank means all)</label>
          <input id="pdf-wm-pages" type="text" placeholder="For example 1-3, 5" value={ranges} onChange={(e) => setRanges(e.target.value)} />
        </div>
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Add watermark to PDF"
        onClick={() => run(async () => {
          requirePdf(items);
          const engine = await pdf();
          const bytes = await bytesOf(items[0].file);
          const total = pages || await engine.pdfPageCount(bytes);
          const out = await engine.addPdfWatermark(bytes, { text, opacity: opacity / 100, angle, indices: rangesOrAll(ranges, total) });
          setResults([{ name: downloadName(items[0].file.name, 'watermarked', 'pdf'), blob: pdfBlob(out), note: `"${text.trim()}" stamped, ${formatBytes(out.byteLength)}` }]);
        })}>
        {busy ? 'Stamping...' : 'Add watermark'}
      </button>
      <ResultList results={results} />
    </div>
  );
}

export function ExtractTextPdf() {
  const { items, onFiles, remove } = usePdf();
  const [ranges, setRanges] = useState('');
  const [output, setOutput] = useState('');
  const [progress, setProgress] = useState('');
  const { busy, error, setError, run } = useBusy();
  const pages = usePageCount(items, setError);
  return (
    <div className="tool">
      <FileDrop label="Add a PDF to extract text from" accept={PDF_ACCEPT} hint="Pull the selectable text out, page by page, ready to copy." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <PageCount pages={pages} />
      <div className="field">
        <label htmlFor="extract-pages">Pages (blank means all)</label>
        <input id="extract-pages" type="text" placeholder="For example 1-3, 5" value={ranges} onChange={(e) => setRanges(e.target.value)} />
        <span className="muted">Scanned PDFs are pictures of text, so they hold no selectable text. Those need OCR instead.</span>
      </div>
      <PdfEngineFirstUseNote />
      <ErrorBox message={error} />
      {progress && <p className="muted" aria-live="polite">{progress}</p>}
      <button type="button" className="btn" disabled={busy} aria-label="Extract text from PDF"
        onClick={() => run(async () => {
          requirePdf(items);
          setProgress('Loading the PDF engine...');
          const pdfjs = await import('pdfjs-dist');
          pdfjs.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';
          const loadingTask = pdfjs.getDocument({
            data: await bytesOf(items[0].file),
            standardFontDataUrl: '/pdfjs/standard_fonts/',
            cMapUrl: '/pdfjs/cmaps/',
            cMapPacked: true,
            wasmUrl: '/pdfjs/wasm/',
          });
          let doc;
          try { doc = await loadingTask.promise; } catch {
            setProgress('');
            throw new Error('This PDF could not be opened. It may be damaged or password protected.');
          }
          try {
            const indices = ranges.trim() ? parsePageRanges(ranges, doc.numPages) : Array.from({ length: doc.numPages }, (_, i) => i);
            if (indices.length > 200) throw new Error('Please extract at most 200 pages at a time so your device stays responsive.');
            const sections: string[] = [];
            for (const [position, index] of indices.entries()) {
              setProgress(`Reading page ${index + 1} (${position + 1} of ${indices.length})...`);
              const page = await doc.getPage(index + 1);
              const content = await page.getTextContent();
              const text = groupTextItems(content.items as Array<{ str: string; transform?: number[] }>);
              sections.push(`--- Page ${index + 1} ---\n${text || '(no selectable text on this page)'}`);
              page.cleanup();
            }
            const joined = sections.join('\n\n');
            setOutput(joined);
            setProgress(joined.includes('(no selectable text') && sections.every((s) => s.includes('(no selectable text'))
              ? 'No selectable text found. This looks like a scanned PDF, which needs OCR.'
              : `Done. Text from ${indices.length} page${indices.length === 1 ? '' : 's'} is ready below.`);
          } finally { await loadingTask.destroy(); }
        })}>
        {busy ? 'Extracting...' : 'Extract text'}
      </button>
      <OutputArea id="extract-output" label="Extracted text" value={output} rows={12} />
      <div className="tool-actions">
        <Actions copyText={output} onReset={() => { setOutput(''); setRanges(''); setProgress(''); }} />
        {output && (
          <button type="button" className="btn btn-ghost" aria-label="Download extracted text"
            onClick={() => {
              const url = URL.createObjectURL(new Blob([output], { type: 'text/plain' }));
              const a = document.createElement('a');
              a.href = url;
              a.download = items.length ? downloadName(items[0].file.name, 'text', 'txt') : 'freefixbox-text.txt';
              document.body.appendChild(a); a.click(); a.remove();
              setTimeout(() => URL.revokeObjectURL(url), 4000);
            }}>
            Download .txt
          </button>
        )}
      </div>
    </div>
  );
}

export function EditPdfMetadata() {
  const { items, results, setResults, onFiles, remove } = usePdf();
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [subject, setSubject] = useState('');
  const [keywords, setKeywords] = useState('');
  const [loaded, setLoaded] = useState('');
  const { busy, error, setError, run } = useBusy();

  useEffect(() => {
    let cancelled = false;
    setLoaded('');
    if (!items.length) return;
    (async () => {
      try {
        const engine = await pdf();
        const meta = await engine.getPdfMetadata(await bytesOf(items[0].file));
        if (cancelled) return;
        setTitle(meta.title); setAuthor(meta.author); setSubject(meta.subject); setKeywords(meta.keywords);
        setLoaded(`Current details loaded. ${meta.pages} page${meta.pages === 1 ? '' : 's'}${meta.creator ? `, created with ${meta.creator}` : ''}. Edit below, or clear everything before sharing.`);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'This PDF could not be read.');
      }
    })();
    return () => { cancelled = true; };
  }, [items, setError]);

  return (
    <div className="tool">
      <FileDrop label="Add a PDF to view or edit its details" accept={PDF_ACCEPT} hint="Title, author, subject and keywords stored inside the file." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      {loaded && <p className="muted" aria-live="polite">{loaded}</p>}
      <div className="field-row">
        <div className="field">
          <label htmlFor="meta-title">Title</label>
          <input id="meta-title" type="text" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="meta-author">Author</label>
          <input id="meta-author" type="text" value={author} onChange={(e) => setAuthor(e.target.value)} />
        </div>
      </div>
      <div className="field">
        <label htmlFor="meta-subject">Subject</label>
        <input id="meta-subject" type="text" value={subject} onChange={(e) => setSubject(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="meta-keywords">Keywords (separated by commas)</label>
        <input id="meta-keywords" type="text" placeholder="For example report, 2026, final" value={keywords} onChange={(e) => setKeywords(e.target.value)} />
      </div>
      <ErrorBox message={error} />
      <div className="tool-actions">
        <button type="button" className="btn" disabled={busy} aria-label="Save PDF details"
          onClick={() => run(async () => {
            requirePdf(items);
            const engine = await pdf();
            const out = await engine.setPdfMetadata(await bytesOf(items[0].file), { title, author, subject, keywords });
            setResults([{ name: downloadName(items[0].file.name, 'details-updated', 'pdf'), blob: pdfBlob(out), note: `Details saved, ${formatBytes(out.byteLength)}` }]);
          })}>
          {busy ? 'Saving...' : 'Save details'}
        </button>
        <button type="button" className="btn btn-ghost" aria-label="Clear all PDF details"
          onClick={() => { setTitle(''); setAuthor(''); setSubject(''); setKeywords(''); }}>
          Clear all fields
        </button>
      </div>
      <ResultList results={results} />
    </div>
  );
}

export function CropPdf() {
  const { items, results, setResults, onFiles, remove } = usePdf();
  const [margin, setMargin] = useState(36);
  const [ranges, setRanges] = useState('');
  const { busy, error, setError, run } = useBusy();
  const pages = usePageCount(items, setError);
  return (
    <div className="tool">
      <FileDrop label="Add a PDF to crop" accept={PDF_ACCEPT} hint="Trim white margins or scanned edges from every page." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <PageCount pages={pages} />
      <div className="field-row">
        <div className="field">
          <label htmlFor="crop-pdf-margin">Trim from each side: {margin} pt ({(margin / 72 * 25.4).toFixed(0)} mm)</label>
          <input id="crop-pdf-margin" type="range" min={0} max={180} value={margin} aria-label="Margin to trim from each side" onChange={(e) => setMargin(Number(e.target.value))} />
        </div>
        <div className="field">
          <label htmlFor="crop-pdf-pages">Pages (blank means all)</label>
          <input id="crop-pdf-pages" type="text" placeholder="For example 1-3, 5" value={ranges} onChange={(e) => setRanges(e.target.value)} />
        </div>
      </div>
      <p className="muted">Cropping hides the trimmed area in viewers. For sensitive content, delete the pages or cover the text instead, since hidden content can still exist in the file.</p>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Crop PDF pages"
        onClick={() => run(async () => {
          requirePdf(items);
          if (!margin) throw new Error('Move the trim slider first.');
          const engine = await pdf();
          const bytes = await bytesOf(items[0].file);
          const total = pages || await engine.pdfPageCount(bytes);
          const out = await engine.cropPdfPages(bytes, {
            margins: { left: margin, right: margin, top: margin, bottom: margin },
            indices: rangesOrAll(ranges, total),
          });
          setResults([{ name: downloadName(items[0].file.name, 'cropped', 'pdf'), blob: pdfBlob(out), note: `Trimmed ${margin} pt from each side, ${formatBytes(out.byteLength)}` }]);
        })}>
        {busy ? 'Cropping...' : 'Crop pages'}
      </button>
      <ResultList results={results} />
    </div>
  );
}

export function DeletePdfPages() {
  const { items, results, setResults, onFiles, remove } = usePdf();
  const [ranges, setRanges] = useState('');
  const { busy, error, setError, run } = useBusy();
  const pages = usePageCount(items, setError);
  return (
    <div className="tool">
      <FileDrop label="Add a PDF to delete pages from" accept={PDF_ACCEPT} hint="Remove blank, duplicate or unwanted pages." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <PageCount pages={pages} />
      <div className="field">
        <label htmlFor="delete-pages">Pages to delete</label>
        <input id="delete-pages" type="text" placeholder="For example 2, 5-6" value={ranges} onChange={(e) => setRanges(e.target.value)} />
        <span className="muted">Everything else stays, in the same order.</span>
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Delete PDF pages"
        onClick={() => run(async () => {
          requirePdf(items);
          const engine = await pdf();
          const bytes = await bytesOf(items[0].file);
          const total = pages || await engine.pdfPageCount(bytes);
          const result = await engine.deletePdfPages(bytes, parsePageRanges(ranges, total));
          setResults([{ name: downloadName(items[0].file.name, 'pages-deleted', 'pdf'), blob: pdfBlob(result.bytes), note: `Removed ${result.removed} of ${result.total} pages, ${result.kept} kept, ${formatBytes(result.bytes.byteLength)}` }]);
        })}>
        {busy ? 'Deleting...' : 'Delete pages'}
      </button>
      <ResultList results={results} />
    </div>
  );
}

export function ExtractPdfPages() {
  const { items, results, setResults, onFiles, remove } = usePdf();
  const [ranges, setRanges] = useState('');
  const [separate, setSeparate] = useState(false);
  const { busy, error, setError, run } = useBusy();
  const pages = usePageCount(items, setError);
  return (
    <div className="tool">
      <FileDrop label="Add a PDF to extract pages from" accept={PDF_ACCEPT} hint="Save chosen pages as one PDF, or one file per page." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <PageCount pages={pages} />
      <div className="field">
        <label htmlFor="extract-pdf-pages">Pages to extract</label>
        <input id="extract-pdf-pages" type="text" placeholder="For example 1-3, 5" value={ranges} onChange={(e) => setRanges(e.target.value)} />
      </div>
      <label className="check"><input type="checkbox" checked={separate} onChange={(e) => setSeparate(e.target.checked)} /> One PDF file per page</label>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Extract PDF pages"
        onClick={() => run(async () => {
          requirePdf(items);
          const engine = await pdf();
          const bytes = await bytesOf(items[0].file);
          const total = pages || await engine.pdfPageCount(bytes);
          const indices = parsePageRanges(ranges, total);
          if (separate) {
            const out: ResultItem[] = [];
            for (const index of indices) {
              const single = await engine.extractPdfPages(bytes, [index]);
              out.push({ name: downloadName(items[0].file.name, `page-${index + 1}`, 'pdf'), blob: pdfBlob(single), note: formatBytes(single.byteLength) });
            }
            setResults(out);
          } else {
            const out = await engine.extractPdfPages(bytes, indices);
            setResults([{ name: downloadName(items[0].file.name, `pages-${indices.map((i) => i + 1).join('-')}`, 'pdf'), blob: pdfBlob(out), note: `${indices.length} of ${total} pages, ${formatBytes(out.byteLength)}` }]);
          }
        })}>
        {busy ? 'Extracting...' : 'Extract pages'}
      </button>
      <ResultList results={results} />
    </div>
  );
}
