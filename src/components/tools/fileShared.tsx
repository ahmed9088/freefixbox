'use client';
import { useEffect, useRef, useState } from 'react';
import { formatBytes, partitionAcceptedFiles, uniqueDownloadNames } from '@/lib/fileLogic';

export interface PickedFile { id: string; file: File }

let counter = 0;
export function picked(files: FileList | File[]): PickedFile[] {
  return [...files].map((file) => ({ id: `${Date.now()}-${counter += 1}`, file }));
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function FileDrop({
  label, accept, multiple = false, hint, onFiles,
}: {
  label: string; accept: string; multiple?: boolean; hint: string;
  onFiles: (files: File[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [message, setMessage] = useState('');

  // The picker filters by accept, but drag and drop and paste do not.
  // Check every route the same way, keep the files that fit, and say
  // plainly which ones were left out instead of failing inside a tool.
  const receive = (files: File[]) => {
    if (!files.length) return;
    const { accepted, rejected } = partitionAcceptedFiles(files, accept);
    const notes: string[] = [];
    if (rejected.length) {
      const names = rejected.slice(0, 3).map((f) => f.name).join(', ');
      const extra = rejected.length > 3 ? ` and ${rejected.length - 3} more` : '';
      notes.push(`Not added, wrong file type for this tool: ${names}${extra}.`);
    }
    if (!multiple && accepted.length > 1) {
      notes.push(`This tool uses one file, so only ${accepted[0].name} was added.`);
    }
    setMessage(notes.join(' '));
    if (accepted.length) onFiles(multiple ? accepted : accepted.slice(0, 1));
  };

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files || [])];
      if (!files.length) return;
      // Pasting into a text field on the same page (a watermark, a
      // caption) must not also swap the tool's file behind the scenes.
      const target = e.target as HTMLElement | null;
      if (target && (target.isContentEditable
        || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return;
      receive(files);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
    // receive reads the current accept/multiple/onFiles props.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accept, multiple, onFiles]);

  return (
    <div
      className={`dropzone${dragging ? ' dropzone-active' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={(e) => {
        // Moving over the title or button inside the zone also fires
        // dragleave; only clear the highlight when truly leaving.
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault(); setDragging(false);
        receive([...e.dataTransfer.files]);
      }}
    >
      <p className="dropzone-title">{label}</p>
      <p className="muted">{hint} You can also drag and drop, or paste with Ctrl+V. Files never leave your device.</p>
      <button type="button" className="btn" aria-label={label} onClick={() => inputRef.current?.click()}>
        Choose {multiple ? 'files' : 'a file'}
      </button>
      <input
        ref={inputRef} type="file" accept={accept} multiple={multiple} hidden
        aria-label={label}
        onChange={(e) => { if (e.target.files?.length) receive([...e.target.files]); e.target.value = ''; }}
      />
      {message && <p className="tool-error dropzone-message" role="alert">{message}</p>}
    </div>
  );
}

export function FileList({
  items, onRemove, onMove,
}: {
  items: PickedFile[];
  onRemove: (id: string) => void;
  onMove?: (index: number, direction: -1 | 1) => void;
}) {
  if (!items.length) return null;
  return (
    <ul className="file-list" aria-label="Selected files">
      {items.map((item, i) => (
        <li key={item.id}>
          <span className="file-name">{item.file.name}</span>
          <span className="muted">{formatBytes(item.file.size)}</span>
          <span className="file-actions">
            {onMove && (
              <>
                <button type="button" className="btn btn-ghost btn-small" aria-label={`Move ${item.file.name} up`} disabled={i === 0} onClick={() => onMove(i, -1)}>Up</button>
                <button type="button" className="btn btn-ghost btn-small" aria-label={`Move ${item.file.name} down`} disabled={i === items.length - 1} onClick={() => onMove(i, 1)}>Down</button>
              </>
            )}
            <button type="button" className="btn btn-ghost btn-small" aria-label={`Remove ${item.file.name}`} onClick={() => onRemove(item.id)}>Remove</button>
          </span>
        </li>
      ))}
    </ul>
  );
}

export interface ResultItem { name: string; blob: Blob; note: string }

function ResultThumb({ blob, name }: { blob: Blob; name: string }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!blob.type.startsWith('image/')) return;
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  if (!url) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="result-thumb" src={url} alt={`Preview of ${name}`} />;
}

export function ResultList({ results }: { results: ResultItem[] }) {
  if (!results.length) return null;
  // Two inputs can share a name (IMG_0001.jpg from two folders), and some
  // tools build names without checking. Dedupe once here so the name on
  // screen is exactly the name saved, for single downloads and Download
  // all alike, instead of the browser silently renaming the second file.
  const names = uniqueDownloadNames(results.map((r) => r.name));
  return (
    <div className="result-list" aria-live="polite">
      <h3>Your files are ready</h3>
      <ul className="file-list">
        {results.map((r, i) => (
          <li key={`${i}-${names[i]}`}>
            <ResultThumb blob={r.blob} name={names[i]} />
            <span className="file-name">{names[i]}</span>
            <span className="muted">{r.note}</span>
            <button type="button" className="btn btn-small" aria-label={`Download ${names[i]}`} onClick={() => downloadBlob(r.blob, names[i])}>
              Download
            </button>
          </li>
        ))}
      </ul>
      {results.length > 1 && (
        <button
          type="button" className="btn btn-ghost" aria-label="Download all results"
          onClick={() => results.forEach((r, i) => setTimeout(() => downloadBlob(r.blob, names[i]), i * 350))}
        >
          Download all
        </button>
      )}
    </div>
  );
}

/** First-use download label for heavy engines, shown before the run button. */
export function FirstUseNote({ children }: { children: React.ReactNode }) {
  return <p className="muted tool-privacy">{children}</p>;
}

/**
 * Shared label for the pdf.js tools (PDF to JPG, extract text, extract
 * images): first run downloads the pdf.js bundle (~0.45 MB) and its
 * worker (~1.24 MB), plus font/character-map files only if the PDF
 * needs them. Measured from the production export; keep in step with
 * the privacy page wording.
 */
export function PdfEngineFirstUseNote() {
  return (
    <FirstUseNote>
      First use downloads the PDF rendering engine from this site (about
      1.7 MB, plus any font or character maps your PDF needs), then it is
      cached by your browser. Your PDF is never uploaded.
    </FirstUseNote>
  );
}

export function useBusy() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setError('');
    try { await fn(); } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
    } finally { setBusy(false); }
  };
  return { busy, error, setError, run };
}
