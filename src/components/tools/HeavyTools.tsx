'use client';
// Heavy engines: OCR (Tesseract), HEIC decode (libheif) and Protect PDF
// (qpdf). Each engine is dynamic-imported inside its click handler, so it
// loads only on its own tool page and only when the visitor runs it.
// First-use download sizes are labelled in the UI. Files never leave the
// device; engine assets are served from this site, not a third-party CDN.
import { useId, useState } from 'react';
import { FileDrop, FileList, FirstUseNote, ResultList, downloadBlob, picked, useBusy, type PickedFile, type ResultItem } from './fileShared';
import { Actions, ErrorBox, OutputArea } from './shared';
import { baseName, downloadName, formatBytes } from '@/lib/fileLogic';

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

function Progress({ label, value }: { label: string; value: number | null }) {
  const id = useId();
  if (value === null) return null;
  const percent = Math.min(100, Math.max(0, Math.round(value * 100)));
  return (
    <div className="field">
      <label htmlFor={id}>{label}: {percent}%</label>
      <progress id={id} value={percent} max={100} aria-label={label} aria-valuetext={`${percent}%`} />
    </div>
  );
}

function StatusNote({ children }: { children: React.ReactNode }) {
  if (!children) return null;
  return <p className="muted" role="status" aria-live="polite">{children}</p>;
}

/* ---------------- Image to Text (OCR) ---------------- */

type OcrLanguage = 'eng' | 'urd' | 'eng+urd';
const OCR_LABELS: Record<OcrLanguage, string> = {
  eng: 'English',
  urd: 'Urdu (best effort, please check the result)',
  'eng+urd': 'English + Urdu (best effort for Urdu)',
};

// Real Tesseract page-segmentation modes, named by what they suit.
type OcrLayout = 'auto' | 'block' | 'line' | 'sparse';
const OCR_LAYOUTS: Record<OcrLayout, string> = {
  auto: 'Whole page or photo (automatic)',
  block: 'One block of text, like a paragraph or receipt',
  line: 'A single line, like a title or number plate',
  sparse: 'Scattered text, like labels, signs or a form',
};
const OCR_MAX_FILES = 20;
const OCR_MAX_BYTES = 25 * 1024 * 1024;

export function ImageToTextOcr() {
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [language, setLanguage] = useState<OcrLanguage>('eng');
  const [layout, setLayout] = useState<OcrLayout>('auto');
  const [keepSpacing, setKeepSpacing] = useState(false);
  const [text, setText] = useState('');
  const [summary, setSummary] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  const [stage, setStage] = useState('');
  const { busy, error, run } = useBusy();

  const extract = () =>
    run(async () => {
      if (!files.length) throw new Error('Choose at least one image first.');
      if (files.length > OCR_MAX_FILES) {
        throw new Error(`Please read at most ${OCR_MAX_FILES} images at a time so your device stays responsive.`);
      }
      const tooBig = files.find((f) => f.file.size > OCR_MAX_BYTES);
      if (tooBig) throw new Error(`"${tooBig.file.name}" is over 25 MB. Shrink or crop it first, very large photos also read slowly.`);
      setText(''); setSummary(''); setProgress(0); setStage('Loading the OCR engine');
      let current = 0;
      try {
        const { createWorker, PSM } = await import('tesseract.js');
        const worker = await createWorker(language, 1, {
          workerPath: '/ocr/worker.min.js',
          corePath: '/ocr',
          langPath: '/ocr/lang',
          gzip: true,
          logger: (m) => {
            const reading = m.status === 'recognizing text';
            setStage(reading
              ? `Reading image ${current + 1} of ${files.length}`
              : 'Loading the OCR engine');
            // Engine loading is the first slice; reading shares the rest.
            setProgress(reading ? (current + m.progress) / files.length : m.progress / (files.length + 1));
          },
        });
        try {
          await worker.setParameters({
            tessedit_pageseg_mode: { auto: PSM.AUTO, block: PSM.SINGLE_BLOCK, line: PSM.SINGLE_LINE, sparse: PSM.SPARSE_TEXT }[layout],
            preserve_interword_spaces: keepSpacing ? '1' : '0',
          });
          const sections: string[] = [];
          const failed: string[] = [];
          const confidences: number[] = [];
          for (const [index, item] of files.entries()) {
            current = index;
            try {
              const { data } = await worker.recognize(item.file);
              const cleaned = data.text.trim();
              if (!cleaned) { failed.push(item.file.name); continue; }
              confidences.push(data.confidence);
              sections.push(files.length > 1 ? `--- ${item.file.name} ---\n${cleaned}` : cleaned);
            } catch {
              failed.push(item.file.name);
            }
            setProgress((index + 1) / files.length);
          }
          if (!sections.length) {
            throw new Error('No readable text was found. Try a sharper, straighter photo with bigger text, or a different layout mode.');
          }
          const joined = sections.join('\n\n');
          setText(joined);
          const words = joined.split(/\s+/).filter(Boolean).length;
          const avg = Math.round(confidences.reduce((a, b) => a + b, 0) / confidences.length);
          setSummary(
            `${sections.length} of ${files.length} image${files.length === 1 ? '' : 's'} read, about ${words.toLocaleString()} words. `
            + `Average reading confidence ${avg}% (the engine's own estimate, not a guarantee).`
            + (failed.length ? ` No text found in: ${failed.join(', ')}.` : '')
            + ' Always check names and numbers before using the text.',
          );
        } finally {
          await worker.terminate();
        }
      } catch (e) {
        if (e instanceof Error && /No readable text/.test(e.message)) throw e;
        throw new Error('OCR could not run in this browser. Check your connection for the first-use download, then try again.');
      } finally {
        setProgress(null); setStage('');
      }
    });

  return (
    <div className="tool">
      <FileDrop
        label="Drop images with text"
        accept="image/*"
        multiple
        hint={`JPG, PNG or WebP, up to ${OCR_MAX_FILES} at a time. Clear, straight photos read best.`}
        onFiles={(f) => setFiles((prev) => [...prev, ...picked(f)])}
      />
      <FileList items={files} onRemove={(id) => setFiles(files.filter((x) => x.id !== id))} />
      <div className="field-row">
        <div className="field">
          <label htmlFor="ocr-language">Text language</label>
          <select id="ocr-language" value={language} onChange={(e) => setLanguage(e.target.value as OcrLanguage)}>
            {(Object.keys(OCR_LABELS) as OcrLanguage[]).map((code) => (
              <option key={code} value={code}>{OCR_LABELS[code]}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="ocr-layout">What is in the image?</label>
          <select id="ocr-layout" value={layout} aria-describedby="ocr-layout-note"
            onChange={(e) => setLayout(e.target.value as OcrLayout)}>
            {(Object.keys(OCR_LAYOUTS) as OcrLayout[]).map((code) => (
              <option key={code} value={code}>{OCR_LAYOUTS[code]}</option>
            ))}
          </select>
        </div>
      </div>
      <label className="check">
        <input type="checkbox" checked={keepSpacing} onChange={(e) => setKeepSpacing(e.target.checked)} />
        Keep extra spacing between words (helps with columns and code)
      </label>
      <p className="muted" id="ocr-layout-note">
        Honest limits: printed text reads far better than handwriting. Tables, columns and page layout
        are not preserved, the result is plain text in reading order, and small, blurry, rotated or
        low-contrast text will have mistakes.
      </p>
      <FirstUseNote>
        First use downloads the OCR engine from this site (about 7 MB for English, about 1 MB more
        for Urdu), then it is cached by your browser. Your images are never uploaded.
      </FirstUseNote>
      <Progress label={stage || 'Working'} value={progress} />
      <div className="tool-actions">
        <button type="button" className="btn" disabled={busy || !files.length} onClick={extract}>
          {busy ? 'Reading text...' : files.length > 1 ? `Extract text from ${files.length} images` : 'Extract text'}
        </button>
        <button type="button" className="btn btn-ghost" disabled={!text}
          aria-label="Download the extracted text as a text file"
          onClick={() => downloadBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), 'extracted-text.txt')}>
          Download .txt
        </button>
      </div>
      <ErrorBox message={error} />
      <OutputArea id="ocr-output" label="Extracted text" value={text} rows={10} />
      <StatusNote>{summary}</StatusNote>
      <Actions copyText={text} onReset={() => { setFiles([]); setText(''); setSummary(''); }} />
    </div>
  );
}

/* ---------------- HEIC to JPG ---------------- */

type HeicFormat = 'jpg' | 'png' | 'webp';
const HEIC_MIME: Record<HeicFormat, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const HEIC_MAX_FILES = 50;

export function HeicToJpg() {
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [format, setFormat] = useState<HeicFormat>('jpg');
  const [quality, setQuality] = useState(90);
  const [maxSide, setMaxSide] = useState(0); // 0 = original size
  const [results, setResults] = useState<ResultItem[]>([]);
  const [summary, setSummary] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  const { busy, error, run } = useBusy();

  const convert = () =>
    run(async () => {
      if (!files.length) throw new Error('Choose at least one HEIC photo first.');
      if (files.length > HEIC_MAX_FILES) {
        throw new Error(`Please convert at most ${HEIC_MAX_FILES} photos at a time so your device does not run out of memory.`);
      }
      setResults([]); setSummary(''); setProgress(0);
      let decode: typeof import('heic-decode').default;
      try {
        decode = (await import('heic-decode')).default;
      } catch {
        setProgress(null);
        throw new Error('The HEIC engine could not load. Check your connection and try again.');
      }
      const out: ResultItem[] = [];
      const failed: string[] = [];
      const used = new Set<string>();
      try {
        for (const [index, item] of files.entries()) {
          try {
            const buffer = await item.file.arrayBuffer();
            let decoded;
            try {
              decoded = await decode({ buffer });
            } catch {
              throw new Error('not a readable HEIC or HEIF photo');
            }
            if (!decoded.width || !decoded.height || decoded.width * decoded.height > 100_000_000) {
              throw new Error('photo dimensions are too large for this browser');
            }
            const source = document.createElement('canvas');
            source.width = decoded.width;
            source.height = decoded.height;
            const sourceCtx = source.getContext('2d');
            if (!sourceCtx) throw new Error('browser could not create the image');
            sourceCtx.putImageData(
              new ImageData(new Uint8ClampedArray(decoded.data), decoded.width, decoded.height), 0, 0,
            );
            const scale = maxSide ? Math.min(1, maxSide / Math.max(decoded.width, decoded.height)) : 1;
            const width = Math.max(1, Math.round(decoded.width * scale));
            const height = Math.max(1, Math.round(decoded.height * scale));
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (!ctx) throw new Error('browser could not create the image');
            if (format === 'jpg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, width, height); }
            ctx.drawImage(source, 0, 0, width, height);
            const blob = await new Promise<Blob | null>((resolve) =>
              canvas.toBlob(resolve, HEIC_MIME[format], format === 'png' ? undefined : quality / 100));
            if (!blob) throw new Error(`could not create a ${format.toUpperCase()}`);
            if (blob.type !== HEIC_MIME[format]) {
              throw new Error(`this browser cannot save ${format.toUpperCase()}, choose JPG or PNG`);
            }
            out.push({
              name: uniqueName(`${baseName(item.file.name)}.${format}`, used),
              blob,
              note: `${width} x ${height}, ${formatBytes(blob.size)}`,
            });
          } catch (e) {
            // One bad file must not lose the rest of the batch.
            failed.push(`${item.file.name} (${e instanceof Error ? e.message : 'could not be converted'})`);
          }
          setProgress((index + 1) / files.length);
        }
      } finally {
        setProgress(null);
      }
      if (!out.length) {
        throw new Error(`None of the photos could be converted. ${failed.join('; ')}. Make sure they are real HEIC or HEIF photos from an iPhone.`);
      }
      setResults(out);
      setSummary(
        `${out.length} of ${files.length} photo${files.length === 1 ? '' : 's'} converted to ${format.toUpperCase()}.`
        + (failed.length ? ` Skipped: ${failed.join('; ')}.` : ''),
      );
    });

  return (
    <div className="tool">
      <FileDrop
        label="Drop HEIC photos"
        accept=".heic,.heif,image/heic,image/heif"
        multiple
        hint={`iPhone HEIC or HEIF photos, up to ${HEIC_MAX_FILES} at a time.`}
        onFiles={(f) => setFiles((prev) => [...prev, ...picked(f)])}
      />
      <FileList items={files} onRemove={(id) => setFiles(files.filter((x) => x.id !== id))} />
      <div className="field-row">
        <div className="field">
          <label htmlFor="heic-format">Save as</label>
          <select id="heic-format" value={format} aria-describedby="heic-format-note"
            onChange={(e) => setFormat(e.target.value as HeicFormat)}>
            <option value="jpg">JPG, works everywhere, smallest</option>
            <option value="png">PNG, lossless, much larger files</option>
            <option value="webp">WebP, small, for websites</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="heic-max-side">Largest side</label>
          <select id="heic-max-side" value={maxSide} onChange={(e) => setMaxSide(Number(e.target.value))}>
            <option value={0}>Original size</option>
            <option value={2560}>At most 2560 px</option>
            <option value={1920}>At most 1920 px (Full HD)</option>
            <option value={1280}>At most 1280 px (sharing)</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="heic-quality">
            {format === 'png' ? 'Quality (PNG is lossless)' : `${format.toUpperCase()} quality: ${quality}%`}
          </label>
          <input id="heic-quality" type="range" min={50} max={100} value={quality} disabled={format === 'png'}
            aria-describedby="heic-format-note"
            onChange={(e) => setQuality(Number(e.target.value))} />
        </div>
      </div>
      <p className="muted" id="heic-format-note">
        Honest limits: only the main photo in each file is converted, extra frames in Live Photos and
        bursts are not extracted. The copy is re-saved from pixels, so EXIF camera, date and GPS data
        do not carry over.
      </p>
      <FirstUseNote>
        First use downloads the HEIC decoding engine from this site (about 2 MB), then it is cached
        by your browser. Your photos are never uploaded.
      </FirstUseNote>
      <Progress label="Converting photos" value={progress} />
      <div className="tool-actions">
        <button type="button" className="btn" disabled={busy || !files.length} onClick={convert}>
          {busy ? 'Converting...' : `Convert to ${format.toUpperCase()}`}
        </button>
      </div>
      <ErrorBox message={error} />
      <StatusNote>{summary}</StatusNote>
      <ResultList results={results} />
    </div>
  );
}

/* ---------------- Protect PDF ---------------- */

type ProtectMode = 'simple' | 'restricted';
type PermissionPreset = 'view' | 'print' | 'annotate';
const PERMISSION_ARGS: Record<PermissionPreset, string[]> = {
  view: ['--print=none', '--modify=none', '--extract=n'],
  print: ['--print=full', '--modify=none', '--extract=n'],
  annotate: ['--print=full', '--modify=annotate', '--extract=n'],
};
const PERMISSION_LABELS: Record<PermissionPreset, string> = {
  view: 'View only: no printing, editing or copying text',
  print: 'Allow printing, but no editing or copying text',
  annotate: 'Allow printing and comments, but no editing or copying text',
};
const PROTECT_MAX_BYTES = 100 * 1024 * 1024;

function passwordHint(password: string): string {
  if (!password) return 'At least 4 characters. Longer is stronger, a short phrase you remember beats a short code.';
  if (password.length < 4) return `${password.length} of 4 minimum characters.`;
  if (password.length < 8) return 'Usable, but short. 12 or more characters is much harder to guess.';
  if (password.length < 12) return 'Reasonable length. A few random words would be stronger still.';
  return 'Good length. Keep it somewhere safe, it cannot be recovered.';
}

export function ProtectPdf() {
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [mode, setMode] = useState<ProtectMode>('simple');
  const [preset, setPreset] = useState<PermissionPreset>('view');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [owner, setOwner] = useState('');
  const [ownerConfirm, setOwnerConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [results, setResults] = useState<ResultItem[]>([]);
  const [summary, setSummary] = useState('');
  const { busy, error, run } = useBusy();

  const mismatch = confirm.length > 0 && password !== confirm;
  const ownerMismatch = ownerConfirm.length > 0 && owner !== ownerConfirm;

  const protect = () =>
    run(async () => {
      const file = files[0]?.file;
      if (!file) throw new Error('Choose a PDF first.');
      if (file.size > PROTECT_MAX_BYTES) throw new Error('Please use a PDF under 100 MB so your device stays responsive.');
      if (password.length < 4) throw new Error('Use an open password of at least 4 characters.');
      if (password !== confirm) throw new Error('The two open passwords do not match.');
      if (password.startsWith('-')) {
        throw new Error('The password cannot start with a dash. Move the dash later in the password and try again.');
      }
      if (mode === 'restricted') {
        if (owner.length < 4) throw new Error('Use an owner password of at least 4 characters.');
        if (owner !== ownerConfirm) throw new Error('The two owner passwords do not match.');
        if (owner === password) {
          throw new Error('The owner password must be different from the open password, otherwise the restrictions do nothing.');
        }
        if (owner.startsWith('-')) {
          throw new Error('The owner password cannot start with a dash. Move the dash later in the password and try again.');
        }
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      const header = String.fromCharCode(...bytes.slice(0, 5));
      if (header !== '%PDF-') throw new Error('That file is not a PDF. Choose a file that ends in .pdf and opens in a PDF reader.');
      setResults([]); setSummary('');
      let createModule: typeof import('@neslinesli93/qpdf-wasm').default;
      try {
        createModule = (await import('@neslinesli93/qpdf-wasm')).default;
      } catch {
        throw new Error('The PDF protection engine could not load. Check your connection and try again.');
      }
      const qpdf = await createModule({ locateFile: () => '/qpdf/qpdf.wasm' });
      const fs = qpdf.FS as unknown as {
        writeFile: (path: string, data: Uint8Array) => void;
        readFile: (path: string) => Uint8Array;
      };
      fs.writeFile('/input.pdf', bytes);
      // AES-256. Simple mode uses one password to open and own the file.
      // Restricted mode separates them, which is what makes the print,
      // edit and copy permissions mean anything at all.
      const ownerPassword = mode === 'restricted' ? owner : password;
      const code = qpdf.callMain([
        '--encrypt', password, ownerPassword, '256',
        ...(mode === 'restricted' ? PERMISSION_ARGS[preset] : []),
        '--', '/input.pdf', '/output.pdf',
      ]);
      if (code !== 0) {
        throw new Error('This PDF could not be protected. It may already have a password, or it may be damaged.');
      }
      const outBytes = fs.readFile('/output.pdf');
      const blob = new Blob([outBytes.slice().buffer as ArrayBuffer], { type: 'application/pdf' });
      setResults([{
        name: downloadName(file.name, 'protected', 'pdf'),
        blob,
        note: mode === 'restricted'
          ? `AES-256, ${PERMISSION_LABELS[preset].toLowerCase()}, ${formatBytes(blob.size)}`
          : `AES-256 password protected, ${formatBytes(blob.size)}`,
      }]);
      setSummary(mode === 'restricted'
        ? 'Done. Share only the open password. Keep the owner password private, it removes the restrictions.'
        : 'Done. Anyone with the password can open and fully use this PDF.');
      setPassword(''); setConfirm(''); setOwner(''); setOwnerConfirm(''); setShow(false);
    });

  const passwordField = (
    id: string, label: string, value: string, setValue: (v: string) => void,
    placeholder: string, invalid: boolean, describedBy: string,
  ) => (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} type={show ? 'text' : 'password'} autoComplete="new-password" value={value}
        aria-invalid={invalid || undefined} aria-describedby={describedBy}
        onChange={(e) => setValue(e.target.value)} placeholder={placeholder} />
    </div>
  );

  return (
    <div className="tool">
      <FileDrop
        label="Drop a PDF to protect"
        accept="application/pdf,.pdf"
        hint="The protected copy needs your password to open, in any PDF reader. PDFs under 100 MB."
        onFiles={(f) => { setFiles(picked(f.slice(0, 1))); setResults([]); setSummary(''); }}
      />
      <FileList items={files} onRemove={(id) => {
        setFiles(files.filter((x) => x.id !== id)); setResults([]); setSummary('');
      }} />
      <div className="field">
        <label htmlFor="protect-mode">Protection style</label>
        <select id="protect-mode" value={mode} aria-describedby="protect-mode-note"
          onChange={(e) => setMode(e.target.value as ProtectMode)}>
          <option value="simple">One password to open the PDF</option>
          <option value="restricted">Open password plus restrictions (separate owner password)</option>
        </select>
      </div>
      {mode === 'restricted' && (
        <div className="field">
          <label htmlFor="protect-preset">What people with the open password may do</label>
          <select id="protect-preset" value={preset} aria-describedby="protect-mode-note"
            onChange={(e) => setPreset(e.target.value as PermissionPreset)}>
            {(Object.keys(PERMISSION_LABELS) as PermissionPreset[]).map((code) => (
              <option key={code} value={code}>{PERMISSION_LABELS[code]}</option>
            ))}
          </select>
        </div>
      )}
      <div className="field-row">
        {passwordField('protect-password', mode === 'restricted' ? 'Open password (share this)' : 'Password',
          password, setPassword, 'Choose a password', mismatch, 'protect-password-hint')}
        {passwordField('protect-confirm', 'Type it again', confirm, setConfirm,
          'Same password again', mismatch, 'protect-password-hint')}
      </div>
      {mode === 'restricted' && (
        <div className="field-row">
          {passwordField('protect-owner', 'Owner password (keep private)', owner, setOwner,
            'Different from the open password', ownerMismatch, 'protect-mode-note')}
          {passwordField('protect-owner-confirm', 'Type owner password again', ownerConfirm, setOwnerConfirm,
            'Same owner password again', ownerMismatch, 'protect-mode-note')}
        </div>
      )}
      <label className="check">
        <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
        Show passwords while I type
      </label>
      <p className="muted" id="protect-password-hint" aria-live="polite">
        {mismatch ? 'The two open passwords do not match yet. ' : ''}
        {ownerMismatch ? 'The two owner passwords do not match yet. ' : ''}
        {passwordHint(password)}
      </p>
      <p className="muted" id="protect-mode-note">
        {mode === 'restricted'
          ? 'Honest limit: restrictions are instructions to PDF readers. Well-behaved readers obey them, but they are not a lock, and anyone who can see the pages can photograph or screenshot them. The open password itself is real AES-256 encryption.'
          : 'Anyone with this password can print, edit and copy the PDF. Choose the restricted style if you want to limit that.'}
      </p>
      <FirstUseNote>
        First use downloads the PDF protection engine from this site (about 1.3 MB), then it is
        cached by your browser. Your PDF and passwords are never uploaded, and we cannot recover a
        forgotten password.
      </FirstUseNote>
      <div className="tool-actions">
        <button type="button" className="btn" disabled={busy || !files.length} onClick={protect}>
          {busy ? 'Protecting...' : 'Protect PDF'}
        </button>
      </div>
      <ErrorBox message={error} />
      <StatusNote>{summary}</StatusNote>
      <ResultList results={results} />
    </div>
  );
}
