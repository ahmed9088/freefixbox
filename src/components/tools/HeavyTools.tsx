'use client';
// Heavy engines: OCR (Tesseract), HEIC decode (libheif) and Protect PDF
// (qpdf). Each engine is dynamic-imported inside its click handler, so it
// loads only on its own tool page and only when the visitor runs it.
// First-use download sizes are labelled in the UI. Files never leave the
// device; engine assets are served from this site, not a third-party CDN.
import { useState } from 'react';
import { FileDrop, FileList, FirstUseNote, ResultList, picked, useBusy, type PickedFile, type ResultItem } from './fileShared';
import { Actions, ErrorBox, OutputArea } from './shared';
import { baseName, downloadName } from '@/lib/fileLogic';

function Progress({ label, value }: { label: string; value: number | null }) {
  if (value === null) return null;
  return (
    <div className="field">
      <label htmlFor="heavy-progress">{label}</label>
      <progress id="heavy-progress" value={Math.round(value * 100)} max={100} aria-label={label} />
    </div>
  );
}

/* ---------------- Image to Text (OCR) ---------------- */

type OcrLanguage = 'eng' | 'urd' | 'eng+urd';
const OCR_LABELS: Record<OcrLanguage, string> = {
  eng: 'English',
  urd: 'Urdu (best effort, please check the result)',
  'eng+urd': 'English + Urdu (best effort for Urdu)',
};

export function ImageToTextOcr() {
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [language, setLanguage] = useState<OcrLanguage>('eng');
  const [text, setText] = useState('');
  const [confidence, setConfidence] = useState<number | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [stage, setStage] = useState('');
  const { busy, error, run } = useBusy();

  const extract = () =>
    run(async () => {
      const file = files[0]?.file;
      if (!file) throw new Error('Choose an image first.');
      setText(''); setConfidence(null); setProgress(0); setStage('Loading the OCR engine');
      try {
        const { createWorker } = await import('tesseract.js');
        const worker = await createWorker(language, 1, {
          workerPath: '/ocr/worker.min.js',
          corePath: '/ocr',
          langPath: '/ocr/lang',
          gzip: true,
          logger: (m) => {
            setStage(m.status === 'recognizing text' ? 'Reading text from your image' : 'Loading the OCR engine');
            setProgress(m.progress);
          },
        });
        try {
          const { data } = await worker.recognize(file);
          if (!data.text.trim()) {
            throw new Error('No readable text was found. Try a sharper, straighter photo with bigger text.');
          }
          setText(data.text.trim());
          setConfidence(Math.round(data.confidence));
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
        label="Drop an image with text"
        accept="image/*"
        hint="JPG, PNG or WebP. Clear, straight photos read best."
        onFiles={(f) => setFiles(picked(f))}
      />
      <FileList items={files} onRemove={(id) => setFiles(files.filter((x) => x.id !== id))} />
      <div className="field">
        <label htmlFor="ocr-language">Text language</label>
        <select id="ocr-language" value={language} onChange={(e) => setLanguage(e.target.value as OcrLanguage)}>
          {(Object.keys(OCR_LABELS) as OcrLanguage[]).map((code) => (
            <option key={code} value={code}>{OCR_LABELS[code]}</option>
          ))}
        </select>
      </div>
      <FirstUseNote>
        First use downloads the OCR engine from this site (about 7 MB for English, about 1 MB more
        for Urdu), then it is cached by your browser. Your image is never uploaded.
      </FirstUseNote>
      <Progress label={stage || 'Working'} value={progress} />
      <div className="tool-actions">
        <button type="button" className="btn" disabled={busy || !files.length} onClick={extract}>
          {busy ? 'Reading text...' : 'Extract text'}
        </button>
      </div>
      <ErrorBox message={error} />
      <OutputArea id="ocr-output" label="Extracted text" value={text} rows={10} />
      {confidence !== null && <p className="muted">Reading confidence: {confidence}%. Always check names and numbers before using the text.</p>}
      <Actions copyText={text} onReset={() => { setFiles([]); setText(''); setConfidence(null); }} />
    </div>
  );
}

/* ---------------- HEIC to JPG ---------------- */

export function HeicToJpg() {
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [quality, setQuality] = useState(90);
  const [results, setResults] = useState<ResultItem[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const { busy, error, run } = useBusy();

  const convert = () =>
    run(async () => {
      if (!files.length) throw new Error('Choose at least one HEIC photo first.');
      setResults([]); setProgress(0);
      let decode: typeof import('heic-decode').default;
      try {
        decode = (await import('heic-decode')).default;
      } catch {
        setProgress(null);
        throw new Error('The HEIC engine could not load. Check your connection and try again.');
      }
      const out: ResultItem[] = [];
      try {
        for (const [index, item] of files.entries()) {
          const buffer = await item.file.arrayBuffer();
          let decoded;
          try {
            decoded = await decode({ buffer });
          } catch {
            throw new Error(`${item.file.name} could not be decoded. Make sure it is a real HEIC or HEIF photo from an iPhone.`);
          }
          const canvas = document.createElement('canvas');
          canvas.width = decoded.width;
          canvas.height = decoded.height;
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error('Your browser could not create the JPG. Try a smaller photo.');
          ctx.putImageData(new ImageData(new Uint8ClampedArray(decoded.data), decoded.width, decoded.height), 0, 0);
          const blob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob(resolve, 'image/jpeg', quality / 100));
          if (!blob) throw new Error(`Could not create a JPG from ${item.file.name}.`);
          out.push({
            name: `${baseName(item.file.name)}.jpg`,
            blob,
            note: `${decoded.width} x ${decoded.height}`,
          });
          setProgress((index + 1) / files.length);
        }
        setResults(out);
      } finally {
        setProgress(null);
      }
    });

  return (
    <div className="tool">
      <FileDrop
        label="Drop HEIC photos"
        accept=".heic,.heif,image/heic,image/heif"
        multiple
        hint="iPhone HEIC or HEIF photos. Convert several at once, free with no limits."
        onFiles={(f) => setFiles([...files, ...picked(f)])}
      />
      <FileList items={files} onRemove={(id) => setFiles(files.filter((x) => x.id !== id))} />
      <div className="field">
        <label htmlFor="heic-quality">JPG quality: {quality}%</label>
        <input id="heic-quality" type="range" min={50} max={100} value={quality}
          onChange={(e) => setQuality(Number(e.target.value))} />
      </div>
      <FirstUseNote>
        First use downloads the HEIC decoding engine from this site (about 2 MB), then it is cached
        by your browser. Your photos are never uploaded.
      </FirstUseNote>
      <Progress label="Converting photos" value={progress} />
      <div className="tool-actions">
        <button type="button" className="btn" disabled={busy || !files.length} onClick={convert}>
          {busy ? 'Converting...' : 'Convert to JPG'}
        </button>
      </div>
      <ErrorBox message={error} />
      <ResultList results={results} />
    </div>
  );
}

/* ---------------- Protect PDF ---------------- */

export function ProtectPdf() {
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [results, setResults] = useState<ResultItem[]>([]);
  const { busy, error, run } = useBusy();

  const protect = () =>
    run(async () => {
      const file = files[0]?.file;
      if (!file) throw new Error('Choose a PDF first.');
      if (password.length < 4) throw new Error('Use a password of at least 4 characters.');
      if (password !== confirm) throw new Error('The two passwords do not match.');
      setResults([]);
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
      fs.writeFile('/input.pdf', new Uint8Array(await file.arrayBuffer()));
      // AES-256 encryption. The same password opens and owns the file,
      // which is what most people expect from "protect this PDF".
      const code = qpdf.callMain([
        '--encrypt', password, password, '256', '--', '/input.pdf', '/output.pdf',
      ]);
      if (code !== 0) {
        throw new Error('This PDF could not be protected. It may already have a password, or it may be damaged.');
      }
      const bytes = fs.readFile('/output.pdf');
      const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
      setResults([{ name: downloadName(file.name, 'protected', 'pdf'), blob, note: 'AES-256 password protected' }]);
      setPassword(''); setConfirm('');
    });

  return (
    <div className="tool">
      <FileDrop
        label="Drop a PDF to protect"
        accept="application/pdf,.pdf"
        hint="The protected copy needs your password to open, in any PDF reader."
        onFiles={(f) => setFiles(picked(f))}
      />
      <FileList items={files} onRemove={(id) => setFiles(files.filter((x) => x.id !== id))} />
      <div className="field-row">
        <div className="field">
          <label htmlFor="protect-password">Password</label>
          <input id="protect-password" type="password" autoComplete="new-password" value={password}
            onChange={(e) => setPassword(e.target.value)} placeholder="Choose a password" />
        </div>
        <div className="field">
          <label htmlFor="protect-confirm">Type it again</label>
          <input id="protect-confirm" type="password" autoComplete="new-password" value={confirm}
            onChange={(e) => setConfirm(e.target.value)} placeholder="Same password again" />
        </div>
      </div>
      <FirstUseNote>
        First use downloads the PDF protection engine from this site (about 1.3 MB), then it is
        cached by your browser. Your PDF and password are never uploaded, and we cannot recover a
        forgotten password.
      </FirstUseNote>
      <div className="tool-actions">
        <button type="button" className="btn" disabled={busy || !files.length} onClick={protect}>
          {busy ? 'Protecting...' : 'Protect PDF'}
        </button>
      </div>
      <ErrorBox message={error} />
      <ResultList results={results} />
    </div>
  );
}
