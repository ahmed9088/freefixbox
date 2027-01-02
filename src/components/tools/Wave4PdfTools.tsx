'use client';
import { useCallback, useEffect, useState } from 'react';
import { downloadName, formatBytes, parsePageRanges } from '@/lib/fileLogic';
import { formatExtractedText, groupTextItems, pageSelectionIndices, textStats } from '@/lib/wave4Logic';
import { Actions, ErrorBox, OutputArea } from './shared';
import { FileDrop, FileList, PdfEngineFirstUseNote, ResultList, picked, useBusy, type PickedFile, type ResultItem } from './fileShared';
import type { Preset } from './ImageTools';

const PDF_ACCEPT = 'application/pdf,.pdf';
const pdf = () => import('@/lib/pdfLogic');
const bytesOf = async (file: File) => new Uint8Array(await file.arrayBuffer());
const pdfBlob = (bytes: Uint8Array) => new Blob([bytes.slice().buffer as ArrayBuffer], { type: 'application/pdf' });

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

type PageMode = 'all' | 'odd' | 'even' | 'first' | 'last' | 'range';

/** Resolve the selection control to engine indices (null = all pages). */
function selectionIndices(mode: PageMode, ranges: string, total: number) {
  return pageSelectionIndices(total, mode, mode === 'range' ? parsePageRanges(ranges, total) : null);
}

/** "Which pages" picker: quick modes plus a typed range, with a live count. */
function PageSelection({ id, mode, setMode, ranges, setRanges, pages, verb }: {
  id: string; mode: PageMode; setMode: (m: PageMode) => void;
  ranges: string; setRanges: (r: string) => void; pages: number; verb: string;
}) {
  let summary = '';
  if (pages) {
    try {
      const pickedPages = selectionIndices(mode, ranges, pages);
      const count = pickedPages ? pickedPages.length : pages;
      summary = `${count} of ${pages} page${pages === 1 ? '' : 's'} will be ${verb}.`;
    } catch { summary = 'Check the page numbers: use forms like 1-3, 5.'; }
  }
  return (
    <>
      <div className="field">
        <label htmlFor={`${id}-mode`}>Which pages</label>
        <select id={`${id}-mode`} value={mode} onChange={(e) => setMode(e.target.value as PageMode)}>
          <option value="all">All pages</option>
          <option value="odd">Odd pages (1, 3, 5...)</option>
          <option value="even">Even pages (2, 4, 6...)</option>
          <option value="first">First page only</option>
          <option value="last">Last page only</option>
          <option value="range">Pages I type below</option>
        </select>
      </div>
      <div className="field">
        <label htmlFor={`${id}-pages`}>Pages (for example 1-3, 5)</label>
        <input id={`${id}-pages`} type="text" inputMode="numeric" placeholder="For example 1-3, 5"
          value={ranges} disabled={mode !== 'range'} aria-describedby={`${id}-summary`}
          onChange={(e) => setRanges(e.target.value)} />
        <span className="muted" id={`${id}-summary`} aria-live="polite">{summary}</span>
      </div>
    </>
  );
}

export function CompressPdf({ preset }: { preset?: Preset }) {
  const { items, results, setResults, onFiles, remove } = usePdf();
  const [targetKb, setTargetKb] = useState(typeof preset?.targetKb === 'number' ? preset.targetKb : 500);
  const [strategy, setStrategy] = useState<'single' | 'split'>('single');
  const { busy, error, setError, run } = useBusy();
  const pages = usePageCount(items, setError);
  return (
    <div className="tool">
      <FileDrop label="Add a PDF to compress" accept={PDF_ACCEPT} hint="Shrink a PDF for email or an upload limit." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <PageCount pages={pages} />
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
      <div className="field">
        <label htmlFor="compress-pdf-strategy">If one file still cannot fit the limit</label>
        <select id="compress-pdf-strategy" value={strategy} onChange={(e) => setStrategy(e.target.value as typeof strategy)}>
          <option value="single">Give me the smallest single file anyway</option>
          <option value="split">Split into parts that each fit, if possible</option>
        </select>
        <span className="muted">Splitting divides the pages into parts that each fit the limit. A single very large page may still be over.</span>
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-busy={busy} aria-label="Compress the PDF"
        onClick={() => run(async () => {
          requirePdf(items);
          const target = Math.round(targetKb);
          if (!(target >= 10)) throw new Error('Choose a target of at least 10 KB.');
          const engine = await pdf();
          const bytes = await bytesOf(items[0].file);
          const result = await engine.compressPdfBestEffort(bytes, target * 1024);
          const savedPct = result.originalSize > 0
            ? Math.max(0, Math.round((1 - result.size / result.originalSize) * 100)) : 0;
          if (result.reached || strategy === 'single') {
            setResults([{
              name: downloadName(items[0].file.name, 'compressed', 'pdf'),
              blob: pdfBlob(result.bytes),
              note: result.reached
                ? `${formatBytes(result.originalSize)} to ${formatBytes(result.size)} (${savedPct}% smaller), under ${target} KB`
                : `${formatBytes(result.originalSize)} to ${formatBytes(result.size)} (${savedPct}% smaller). Still over ${target} KB. Try the split option, or remove pages.`,
            }]);
            return;
          }
          // Split mode: greedy parts, each compressed and checked against the
          // limit; a part that still does not fit is halved until one page.
          const total = pages || await engine.pdfPageCount(bytes);
          if (total < 2) throw new Error('This PDF has one page, so it cannot be split. The smallest single file is the best this tool can do.');
          const parts: ResultItem[] = [];
          let start = 0;
          while (start < total) {
            const cache = new Map<number, { bytes: Uint8Array; size: number; reached: boolean }>();
            const attemptAt = async (end: number) => {
              if (!cache.has(end)) {
                const indices = Array.from({ length: end - start }, (_, i) => start + i);
                const partBytes = await engine.extractPdfPages(bytes, indices);
                cache.set(end, await engine.compressPdfBestEffort(partBytes, target * 1024));
              }
              return cache.get(end)!;
            };
            let end = total;
            let fitted = await attemptAt(end);
            if (!fitted.reached && total - start > 1) {
              // Binary-search the largest page count that fits the limit.
              let lo = start + 1; let hi = total - 1; let bestEnd = 0;
              while (lo <= hi) {
                const mid = Math.floor((lo + hi) / 2);
                const attempt = await attemptAt(mid);
                if (attempt.reached) { bestEnd = mid; lo = mid + 1; } else { hi = mid - 1; }
              }
              end = bestEnd || start + 1;
              fitted = await attemptAt(end);
            }
            parts.push({
              name: downloadName(items[0].file.name, `part-${parts.length + 1}-pages-${start + 1}-${end}`, 'pdf'),
              blob: pdfBlob(fitted.bytes),
              note: `Pages ${start + 1} to ${end}, ${formatBytes(fitted.size)}${fitted.reached ? `, under ${target} KB` : `, still over ${target} KB (one large page)`}`,
            });
            start = end;
            if (start < total && parts.length >= 50) {
              throw new Error('Splitting would make more than 50 parts. Choose a larger size limit.');
            }
          }
          setResults(parts);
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
  const [pageMode, setPageMode] = useState<PageMode>('all');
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
        <PageSelection id="rotate-pdf" mode={pageMode} setMode={setPageMode} ranges={ranges} setRanges={setRanges} pages={pages} verb="turned" />
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-busy={busy} aria-label="Rotate PDF pages"
        onClick={() => run(async () => {
          requirePdf(items);
          const engine = await pdf();
          const bytes = await bytesOf(items[0].file);
          const total = pages || await engine.pdfPageCount(bytes);
          const indices = selectionIndices(pageMode, ranges, total);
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
  const [fontSize, setFontSize] = useState(11);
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
            <option value="top-left">Top left</option>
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
        <div className="field">
          <label htmlFor="pn-size">Number size</label>
          <select id="pn-size" value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))}>
            <option value={9}>Small</option>
            <option value={11}>Normal</option>
            <option value={14}>Large</option>
            <option value={18}>Extra large</option>
          </select>
        </div>
      </div>
      <p className="muted" aria-live="polite">
        {skipFirst && pages === 1
          ? 'This PDF has one page, and skipping the first page would leave nothing to number.'
          : <>Preview: {format === 'page' ? `Page ${startAt}` : format === 'of' ? `${startAt} of ${startAt + Math.max(0, (pages || 1) - (skipFirst ? 2 : 1))}` : format === 'dash' ? `- ${startAt} -` : startAt}
            {skipFirst ? ', starting on the second page' : ''}.</>}
      </p>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-busy={busy} aria-label="Add page numbers"
        onClick={() => run(async () => {
          requirePdf(items);
          const engine = await pdf();
          if (!(startAt >= 0 && startAt <= 9999)) throw new Error('Start numbering between 0 and 9999.');
          if (skipFirst && pages === 1) {
            throw new Error('This PDF has one page, so skipping the first page leaves nothing to number. Untick "Skip the first page".');
          }
          const out = await engine.addPageNumbers(await bytesOf(items[0].file), { position, format, startAt, skipFirst, fontSize });
          const numbered = pages ? Math.max(0, pages - (skipFirst ? 1 : 0)) : 0;
          setResults([{ name: downloadName(items[0].file.name, 'numbered', 'pdf'), blob: pdfBlob(out), note: `${numbered ? `${numbered} page${numbered === 1 ? '' : 's'} numbered, ` : ''}${formatBytes(out.byteLength)}` }]);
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
  const [fontSize, setFontSize] = useState(54);
  const [pageMode, setPageMode] = useState<PageMode>('all');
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
        <div className="chip-row" role="group" aria-label="Common watermark words">
          {['DRAFT', 'CONFIDENTIAL', 'COPY', 'PAID', 'SAMPLE'].map((word) => (
            <button key={word} type="button" className={`btn btn-ghost btn-small${text === word ? ' chip-active' : ''}`}
              aria-label={`Use watermark text ${word}`} aria-pressed={text === word} onClick={() => setText(word)}>
              {word}
            </button>
          ))}
        </div>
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
          <label htmlFor="pdf-wm-size">Text size</label>
          <select id="pdf-wm-size" value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))}>
            <option value={32}>Small</option>
            <option value={54}>Normal</option>
            <option value={80}>Large</option>
            <option value={110}>Extra large</option>
          </select>
          <span className="muted">Long text shrinks automatically to fit the page width.</span>
        </div>
        <PageSelection id="pdf-wm" mode={pageMode} setMode={setPageMode} ranges={ranges} setRanges={setRanges} pages={pages} verb="stamped" />
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-busy={busy} aria-label="Add watermark to PDF"
        onClick={() => run(async () => {
          requirePdf(items);
          const engine = await pdf();
          const bytes = await bytesOf(items[0].file);
          const total = pages || await engine.pdfPageCount(bytes);
          if (!text.trim()) throw new Error('Type the watermark text first, for example DRAFT.');
          const indices = selectionIndices(pageMode, ranges, total);
          const out = await engine.addPdfWatermark(bytes, { text, opacity: opacity / 100, angle, fontSize, indices });
          setResults([{ name: downloadName(items[0].file.name, 'watermarked', 'pdf'), blob: pdfBlob(out), note: `"${text.trim()}" stamped on ${indices ? indices.length : total} page${(indices ? indices.length : total) === 1 ? '' : 's'}, ${formatBytes(out.byteLength)}` }]);
        })}>
        {busy ? 'Stamping...' : 'Add watermark'}
      </button>
      <ResultList results={results} />
    </div>
  );
}

export function ExtractTextPdf() {
  const { items, onFiles, remove } = usePdf();
  const [pageMode, setPageMode] = useState<PageMode>('all');
  const [ranges, setRanges] = useState('');
  const [style, setStyle] = useState<'headings' | 'markdown' | 'plain'>('headings');
  const [output, setOutput] = useState('');
  const [progress, setProgress] = useState('');
  const { busy, error, setError, run } = useBusy();
  const pages = usePageCount(items, setError);
  return (
    <div className="tool">
      <FileDrop label="Add a PDF to extract text from" accept={PDF_ACCEPT} hint="Pull the selectable text out, page by page, ready to copy." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <PageCount pages={pages} />
      <div className="field-row">
        <PageSelection id="extract" mode={pageMode} setMode={setPageMode} ranges={ranges} setRanges={setRanges} pages={pages} verb="read" />
        <div className="field">
          <label htmlFor="extract-style">Output style</label>
          <select id="extract-style" value={style} onChange={(e) => setStyle(e.target.value as typeof style)}>
            <option value="headings">With page headings (--- Page 1 ---)</option>
            <option value="markdown">Markdown headings (## Page 1)</option>
            <option value="plain">Plain text only, no headings</option>
          </select>
        </div>
      </div>
      <p className="muted">Scanned PDFs are pictures of text, so they hold no selectable text. Those need OCR instead.</p>
      <PdfEngineFirstUseNote />
      <ErrorBox message={error} />
      {progress && <p className="muted" role="status" aria-live="polite">{progress}</p>}
      <button type="button" className="btn" disabled={busy} aria-busy={busy} aria-label="Extract text from PDF"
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
            const indices = selectionIndices(pageMode, ranges, doc.numPages)
              || Array.from({ length: doc.numPages }, (_, i) => i);
            if (indices.length > 200) throw new Error('Please extract at most 200 pages at a time so your device stays responsive.');
            const sections: Array<{ page: number; text: string }> = [];
            for (const [position, index] of indices.entries()) {
              setProgress(`Reading page ${index + 1} (${position + 1} of ${indices.length})...`);
              const page = await doc.getPage(index + 1);
              const content = await page.getTextContent();
              const text = groupTextItems(content.items as Array<{ str: string; transform?: number[]; width?: number; height?: number }>);
              sections.push({ page: index + 1, text });
              page.cleanup();
            }
            const joined = formatExtractedText(sections, style);
            setOutput(joined);
            const stats = textStats(sections.map((section) => section.text).join('\n'));
            setProgress(sections.every((section) => !section.text)
              ? 'No selectable text found. This looks like a scanned PDF, which needs OCR.'
              : `Done. Text from ${indices.length} page${indices.length === 1 ? '' : 's'} is ready below: ${stats.words.toLocaleString()} words, ${stats.characters.toLocaleString()} characters.`);
          } catch (e) {
            setProgress('');
            throw e;
          } finally { await loadingTask.destroy(); }
        })}>
        {busy ? 'Extracting...' : 'Extract text'}
      </button>
      <OutputArea id="extract-output" label="Extracted text" value={output} rows={12} />
      <div className="tool-actions">
        <Actions copyText={output} onReset={() => { setOutput(''); setRanges(''); setPageMode('all'); setProgress(''); }} />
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
        setLoaded(`Current details loaded. ${meta.pages} page${meta.pages === 1 ? '' : 's'}${meta.creator ? `, created with ${meta.creator}` : ''}${meta.producer && meta.producer !== meta.creator ? `, produced by ${meta.producer}` : ''}. Edit below, or clear everything before sharing.`);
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
        <button type="button" className="btn" disabled={busy} aria-busy={busy} aria-label="Save PDF details"
          onClick={() => run(async () => {
            requirePdf(items);
            const engine = await pdf();
            const out = await engine.setPdfMetadata(await bytesOf(items[0].file), { title, author, subject, keywords });
            setResults([{ name: downloadName(items[0].file.name, 'details-updated', 'pdf'), blob: pdfBlob(out), note: `Details saved, ${formatBytes(out.byteLength)}` }]);
          })}>
          {busy ? 'Saving...' : 'Save details'}
        </button>
        <button type="button" className="btn btn-ghost" aria-label="Clear the form fields"
          onClick={() => { setTitle(''); setAuthor(''); setSubject(''); setKeywords(''); }}>
          Clear the form
        </button>
        <button type="button" className="btn btn-ghost" disabled={busy} aria-busy={busy} aria-label="Remove all details and save the PDF"
          onClick={() => run(async () => {
            requirePdf(items);
            const engine = await pdf();
            const out = await engine.setPdfMetadata(
              await bytesOf(items[0].file),
              { title: '', author: '', subject: '', keywords: '' },
              { clearCreatorProducer: true },
            );
            setTitle(''); setAuthor(''); setSubject(''); setKeywords('');
            setResults([{ name: downloadName(items[0].file.name, 'details-removed', 'pdf'), blob: pdfBlob(out), note: `Title, author, subject, keywords and creator removed, ${formatBytes(out.byteLength)}` }]);
          })}>
          Remove all details and save
        </button>
      </div>
      <ResultList results={results} />
    </div>
  );
}

export function CropPdf() {
  const { items, results, setResults, onFiles, remove } = usePdf();
  const [margin, setMargin] = useState(36);
  const [marginMode, setMarginMode] = useState<'uniform' | 'per-side'>('uniform');
  const [sides, setSides] = useState({ left: 36, right: 36, top: 36, bottom: 36 });
  const [pageMode, setPageMode] = useState<PageMode>('all');
  const [ranges, setRanges] = useState('');
  const { busy, error, setError, run } = useBusy();
  const pages = usePageCount(items, setError);
  return (
    <div className="tool">
      <FileDrop label="Add a PDF to crop" accept={PDF_ACCEPT} hint="Trim white margins or scanned edges from every page." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <PageCount pages={pages} />
      <div className="field">
        <label htmlFor="crop-pdf-mode">How to trim</label>
        <select id="crop-pdf-mode" value={marginMode} onChange={(e) => setMarginMode(e.target.value as typeof marginMode)}>
          <option value="uniform">Same amount from every side</option>
          <option value="per-side">Set each side separately (for example, remove only a header)</option>
        </select>
      </div>
      {marginMode === 'uniform' ? (
        <div className="field">
          <label htmlFor="crop-pdf-margin">Trim from each side: {margin} pt ({(margin / 72 * 25.4).toFixed(0)} mm)</label>
          <input id="crop-pdf-margin" type="range" min={0} max={180} value={margin} aria-label="Margin to trim from each side" onChange={(e) => setMargin(Number(e.target.value))} />
        </div>
      ) : (
        <div className="field-row">
          {(['top', 'bottom', 'left', 'right'] as const).map((side) => (
            <div className="field" key={side}>
              <label htmlFor={`crop-pdf-${side}`}>Trim {side}: {sides[side]} pt ({(sides[side] / 72 * 25.4).toFixed(0)} mm)</label>
              <input id={`crop-pdf-${side}`} type="range" min={0} max={360} value={sides[side]}
                aria-label={`Margin to trim from the ${side}`}
                onChange={(e) => setSides((prev) => ({ ...prev, [side]: Number(e.target.value) }))} />
            </div>
          ))}
        </div>
      )}
      <div className="field-row">
        <PageSelection id="crop-pdf" mode={pageMode} setMode={setPageMode} ranges={ranges} setRanges={setRanges} pages={pages} verb="cropped" />
      </div>
      <p className="muted">Cropping hides the trimmed area in viewers. For sensitive content, delete the pages or cover the text instead, since hidden content can still exist in the file.</p>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-busy={busy} aria-label="Crop PDF pages"
        onClick={() => run(async () => {
          requirePdf(items);
          const margins = marginMode === 'uniform'
            ? { left: margin, right: margin, top: margin, bottom: margin } : sides;
          if (!margins.left && !margins.right && !margins.top && !margins.bottom) {
            throw new Error('Move a trim slider first.');
          }
          const engine = await pdf();
          const bytes = await bytesOf(items[0].file);
          const total = pages || await engine.pdfPageCount(bytes);
          const indices = selectionIndices(pageMode, ranges, total);
          const out = await engine.cropPdfPages(bytes, { margins, indices });
          setResults([{ name: downloadName(items[0].file.name, 'cropped', 'pdf'), blob: pdfBlob(out), note: marginMode === 'uniform'
            ? `Trimmed ${margin} pt from each side of ${indices ? indices.length : total} page${(indices ? indices.length : total) === 1 ? '' : 's'}, ${formatBytes(out.byteLength)}`
            : `Trimmed top ${sides.top}, bottom ${sides.bottom}, left ${sides.left}, right ${sides.right} pt, ${formatBytes(out.byteLength)}` }]);
        })}>
        {busy ? 'Cropping...' : 'Crop pages'}
      </button>
      <ResultList results={results} />
    </div>
  );
}

export function DeletePdfPages() {
  const { items, results, setResults, onFiles, remove } = usePdf();
  const [deleteMode, setDeleteMode] = useState<'delete' | 'keep'>('delete');
  const [ranges, setRanges] = useState('');
  const { busy, error, setError, run } = useBusy();
  const pages = usePageCount(items, setError);
  return (
    <div className="tool">
      <FileDrop label="Add a PDF to delete pages from" accept={PDF_ACCEPT} hint="Remove blank, duplicate or unwanted pages." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <PageCount pages={pages} />
      <div className="field">
        <label htmlFor="delete-mode">Mode</label>
        <select id="delete-mode" value={deleteMode} onChange={(e) => setDeleteMode(e.target.value as typeof deleteMode)}>
          <option value="delete">Delete the pages I type</option>
          <option value="keep">Keep only the pages I type (delete the rest)</option>
        </select>
      </div>
      <div className="field">
        <label htmlFor="delete-pages">{deleteMode === 'delete' ? 'Pages to delete' : 'Pages to keep'}</label>
        <input id="delete-pages" type="text" inputMode="numeric" placeholder="For example 2, 5-6" value={ranges}
          aria-describedby="delete-pages-hint" onChange={(e) => setRanges(e.target.value)} />
        <span className="muted" id="delete-pages-hint">
          {deleteMode === 'delete' ? 'Everything else stays, in the same order.' : 'Everything else is removed. Kept pages stay in the same order.'}
          {pages ? ` This PDF has ${pages} pages.` : ''}
        </span>
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-busy={busy} aria-label="Delete PDF pages"
        onClick={() => run(async () => {
          requirePdf(items);
          const engine = await pdf();
          const bytes = await bytesOf(items[0].file);
          const total = pages || await engine.pdfPageCount(bytes);
          const typed = parsePageRanges(ranges, total);
          const typedSet = new Set(typed);
          const toDelete = deleteMode === 'delete'
            ? typed
            : Array.from({ length: total }, (_, i) => i).filter((i) => !typedSet.has(i));
          if (!toDelete.length) throw new Error('That keeps every page, so there is nothing to delete.');
          const result = await engine.deletePdfPages(bytes, toDelete);
          setResults([{ name: downloadName(items[0].file.name, 'pages-deleted', 'pdf'), blob: pdfBlob(result.bytes), note: `Removed ${result.removed} of ${result.total} pages, ${result.kept} kept, ${formatBytes(result.bytes.byteLength)}` }]);
        })}>
        {busy ? 'Deleting...' : deleteMode === 'delete' ? 'Delete pages' : 'Keep only these pages'}
      </button>
      <ResultList results={results} />
    </div>
  );
}

export function ExtractPdfPages() {
  const { items, results, setResults, onFiles, remove } = usePdf();
  const [pageMode, setPageMode] = useState<PageMode>('range');
  const [ranges, setRanges] = useState('');
  const [separate, setSeparate] = useState(false);
  const [reverse, setReverse] = useState(false);
  const { busy, error, setError, run } = useBusy();
  const pages = usePageCount(items, setError);
  return (
    <div className="tool">
      <FileDrop label="Add a PDF to extract pages from" accept={PDF_ACCEPT} hint="Save chosen pages as one PDF, or one file per page." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <PageCount pages={pages} />
      <div className="field-row">
        <PageSelection id="extract-pdf" mode={pageMode} setMode={setPageMode} ranges={ranges} setRanges={setRanges} pages={pages} verb="extracted" />
      </div>
      <label className="check"><input type="checkbox" checked={separate} onChange={(e) => setSeparate(e.target.checked)} /> One PDF file per page</label>
      <label className="check"><input type="checkbox" checked={reverse} onChange={(e) => setReverse(e.target.checked)} /> Reverse the page order in the result</label>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-busy={busy} aria-label="Extract PDF pages"
        onClick={() => run(async () => {
          requirePdf(items);
          const engine = await pdf();
          const bytes = await bytesOf(items[0].file);
          const total = pages || await engine.pdfPageCount(bytes);
          const pickedPages = selectionIndices(pageMode, ranges, total)
            || Array.from({ length: total }, (_, i) => i);
          const indices = reverse ? [...pickedPages].reverse() : pickedPages;
          if (separate && indices.length > 100) {
            throw new Error('That makes over 100 files. Extract in smaller batches so your device stays responsive.');
          }
          if (separate) {
            const out: ResultItem[] = [];
            for (const index of indices) {
              const single = await engine.extractPdfPages(bytes, [index]);
              out.push({ name: downloadName(items[0].file.name, `page-${index + 1}`, 'pdf'), blob: pdfBlob(single), note: formatBytes(single.byteLength) });
            }
            setResults(out);
          } else {
            const out = await engine.extractPdfPages(bytes, indices);
            const suffix = indices.length > 8
              ? `pages-${Math.min(...indices) + 1}-${Math.max(...indices) + 1}`
              : `pages-${indices.map((i) => i + 1).join('-')}`;
            setResults([{ name: downloadName(items[0].file.name, suffix, 'pdf'), blob: pdfBlob(out), note: `${indices.length} of ${total} pages, ${formatBytes(out.byteLength)}` }]);
          }
        })}>
        {busy ? 'Extracting...' : 'Extract pages'}
      </button>
      <ResultList results={results} />
    </div>
  );
}
