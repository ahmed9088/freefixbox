'use client';
import { useCallback, useState } from 'react';
import { downloadName, fitDimensions, formatBytes, PHOTO_PRESETS, photoPreset } from '@/lib/fileLogic';
import { canvasToBlob, compressToExactSize, drawToCanvas, encodeAt, loadImage, type ImageFormat } from '@/lib/imageEngine';
import { ErrorBox } from './shared';
import { FileDrop, FileList, ResultList, picked, useBusy, type PickedFile, type ResultItem } from './fileShared';

export type Preset = Record<string, unknown> | undefined;
const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif';

function useImages(multiple: boolean) {
  const [items, setItems] = useState<PickedFile[]>([]);
  const [results, setResults] = useState<ResultItem[]>([]);
  const onFiles = useCallback((files: File[]) => {
    setResults([]);
    setItems((prev) => (multiple ? [...prev, ...picked(files)] : picked(files.slice(0, 1))));
  }, [multiple]);
  const remove = (id: string) => setItems((prev) => prev.filter((x) => x.id !== id));
  return { items, setItems, results, setResults, onFiles, remove };
}

function requireImages(items: PickedFile[]) {
  if (!items.length) throw new Error('Choose at least one image first.');
}

export function ImageCompressor() {
  const { items, results, setResults, onFiles, remove } = useImages(true);
  const [quality, setQuality] = useState(80);
  const [format, setFormat] = useState<ImageFormat>('jpg');
  const { busy, error, run } = useBusy();
  return (
    <div className="tool">
      <FileDrop label="Add images to compress" accept={IMAGE_ACCEPT} multiple hint="JPG, PNG or WebP. Add as many as you like." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <div className="field-row">
        <div className="field">
          <label htmlFor="compress-quality">Quality: {quality}%</label>
          <input id="compress-quality" type="range" min={10} max={100} value={quality} aria-label="Compression quality"
            onChange={(e) => setQuality(Number(e.target.value))} />
          <span className="muted">Lower quality means a smaller file. 80% suits most photos.</span>
        </div>
        <div className="field">
          <label htmlFor="compress-format">Save as</label>
          <select id="compress-format" value={format} onChange={(e) => setFormat(e.target.value as ImageFormat)}>
            <option value="jpg">JPG, smallest for photos</option>
            <option value="webp">WebP, smaller still</option>
            <option value="png">PNG, lossless</option>
          </select>
        </div>
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Compress images"
        onClick={() => run(async () => {
          requireImages(items);
          const out: ResultItem[] = [];
          for (const { file } of items) {
            const image = await loadImage(file);
            const encoded = await encodeAt(image, format, quality / 100, 1);
            const saved = file.size ? Math.round((1 - encoded.size / file.size) * 100) : 0;
            const sizeNote = saved > 0 ? `${saved}% smaller` : saved < 0 ? `${Math.abs(saved)}% larger, try JPG or lower quality` : 'same size';
            const pngNote = format === 'png' ? '. PNG is lossless, so the quality slider does not change it' : '';
            out.push({
              name: downloadName(file.name, 'compressed', format),
              blob: encoded.blob,
              note: `${formatBytes(file.size)} to ${formatBytes(encoded.size)} (${sizeNote})${pngNote}`,
            });
            image.bitmap.close();
          }
          setResults(out);
        })}>
        {busy ? 'Compressing...' : 'Compress images'}
      </button>
      <ResultList results={results} />
    </div>
  );
}

export function ExactSizeImage({ preset }: { preset?: Preset }) {
  const { items, results, setResults, onFiles, remove } = useImages(true);
  const [targetKb, setTargetKb] = useState<number>(typeof preset?.targetKb === 'number' ? preset.targetKb : 100);
  const { busy, error, run } = useBusy();
  return (
    <div className="tool">
      <FileDrop label="Add images to fit an exact size" accept={IMAGE_ACCEPT} multiple
        hint="For portals that reject files over a set size." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <div className="field">
        <label htmlFor="exact-target">Target size (KB)</label>
        <div className="chip-row" role="group" aria-label="Common target sizes">
          {[20, 50, 100, 200, 500].map((kb) => (
            <button key={kb} type="button" className={`btn btn-ghost btn-small${targetKb === kb ? ' chip-active' : ''}`}
              aria-label={`Set target to ${kb} KB`} aria-pressed={targetKb === kb} onClick={() => setTargetKb(kb)}>
              {kb} KB
            </button>
          ))}
        </div>
        <input id="exact-target" type="number" min={5} max={10240} value={targetKb}
          onChange={(e) => setTargetKb(Number(e.target.value))} />
        <span className="muted">The result will be at or under this size. Quality is lowered first, dimensions only if needed.</span>
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Compress to exact size"
        onClick={() => run(async () => {
          requireImages(items);
          if (!(targetKb >= 5)) throw new Error('Choose a target of at least 5 KB.');
          const out: ResultItem[] = [];
          for (const { file } of items) {
            const image = await loadImage(file);
            const fitted = await compressToExactSize(image, targetKb * 1024, 'jpg');
            out.push({
              name: downloadName(file.name, `${targetKb}kb`, 'jpg'),
              blob: fitted.blob,
              note: fitted.reached
                ? `${formatBytes(file.size)} to ${formatBytes(fitted.size)}, under ${targetKb} KB at ${fitted.width} x ${fitted.height} px`
                : `Smallest possible was ${formatBytes(fitted.size)}, still over ${targetKb} KB. Try a larger target.`,
            });
            image.bitmap.close();
          }
          setResults(out);
        })}>
        {busy ? 'Fitting to size...' : `Compress to under ${targetKb} KB`}
      </button>
      <ResultList results={results} />
    </div>
  );
}

export function ImageResizer({ preset }: { preset?: Preset }) {
  const { items, results, setResults, onFiles, remove } = useImages(true);
  const [width, setWidth] = useState(typeof preset?.width === 'number' ? preset.width : 1200);
  const [height, setHeight] = useState(typeof preset?.height === 'number' ? preset.height : 0);
  const [keepRatio, setKeepRatio] = useState(typeof preset?.height !== 'number');
  const { busy, error, run } = useBusy();
  return (
    <div className="tool">
      <FileDrop label="Add images to resize" accept={IMAGE_ACCEPT} multiple hint="Resize one image or a whole batch to the same size." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <div className="field-row">
        <div className="field">
          <label htmlFor="resize-width">Width (px)</label>
          <input id="resize-width" type="number" min={1} max={10000} value={width} onChange={(e) => setWidth(Number(e.target.value))} />
        </div>
        <div className="field">
          <label htmlFor="resize-height">Height (px, 0 for automatic)</label>
          <input id="resize-height" type="number" min={0} max={10000} value={height} disabled={keepRatio}
            onChange={(e) => setHeight(Number(e.target.value))} />
        </div>
        <label className="check">
          <input type="checkbox" checked={keepRatio} onChange={(e) => setKeepRatio(e.target.checked)} />
          Keep the original shape
        </label>
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Resize images"
        onClick={() => run(async () => {
          requireImages(items);
          if (!(width >= 1)) throw new Error('Enter a width of at least 1 pixel.');
          const out: ResultItem[] = [];
          for (const { file } of items) {
            const image = await loadImage(file);
            const target = keepRatio || !height
              ? fitDimensions(image.width, image.height, width, Number.MAX_SAFE_INTEGER, true)
              : { width, height };
            const canvas = drawToCanvas(image.bitmap, target.width, target.height, { whiteBackground: true });
            const blob = await canvasToBlob(canvas, 'jpg', 0.9);
            out.push({
              name: downloadName(file.name, `${target.width}x${target.height}`, 'jpg'),
              blob,
              note: `${image.width} x ${image.height} to ${target.width} x ${target.height} px, ${formatBytes(blob.size)}`,
            });
            image.bitmap.close();
          }
          setResults(out);
        })}>
        {busy ? 'Resizing...' : 'Resize images'}
      </button>
      <ResultList results={results} />
    </div>
  );
}

export function ImageConverter({ preset }: { preset?: Preset }) {
  const { items, results, setResults, onFiles, remove } = useImages(true);
  const initial = (typeof preset?.to === 'string' ? preset.to : 'jpg') as ImageFormat;
  const [format, setFormat] = useState<ImageFormat>(['jpg', 'png', 'webp'].includes(initial) ? initial : 'jpg');
  const { busy, error, run } = useBusy();
  return (
    <div className="tool">
      <FileDrop label="Add images to convert" accept={IMAGE_ACCEPT} multiple hint="JPG, PNG, WebP, GIF, BMP or AVIF in, your choice out." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <div className="field">
        <label htmlFor="convert-format">Convert to</label>
        <select id="convert-format" value={format} onChange={(e) => setFormat(e.target.value as ImageFormat)}>
          <option value="jpg">JPG</option>
          <option value="png">PNG</option>
          <option value="webp">WebP</option>
        </select>
        {format === 'jpg' && <span className="muted">Transparent areas become white in JPG, since JPG has no transparency.</span>}
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Convert images"
        onClick={() => run(async () => {
          requireImages(items);
          const out: ResultItem[] = [];
          for (const { file } of items) {
            const image = await loadImage(file);
            const canvas = drawToCanvas(image.bitmap, image.width, image.height, { whiteBackground: format === 'jpg' });
            const blob = await canvasToBlob(canvas, format, 0.92);
            out.push({
              name: downloadName(file.name, 'converted', format),
              blob,
              note: `${image.width} x ${image.height} px, ${formatBytes(blob.size)}`,
            });
            image.bitmap.close();
          }
          setResults(out);
        })}>
        {busy ? 'Converting...' : `Convert to ${format.toUpperCase()}`}
      </button>
      <ResultList results={results} />
    </div>
  );
}

export function PhotoSizeForForms({ preset }: { preset?: Preset }) {
  const { items, results, setResults, onFiles, remove } = useImages(false);
  const initialPreset = typeof preset?.presetId === 'string' && PHOTO_PRESETS.some((x) => x.id === preset.presetId)
    ? preset.presetId : PHOTO_PRESETS[1].id;
  const [presetId, setPresetId] = useState(initialPreset);
  const [targetKb, setTargetKb] = useState(typeof preset?.targetKb === 'number' ? preset.targetKb : 50);
  const { busy, error, run } = useBusy();
  const chosen = photoPreset(presetId);
  return (
    <div className="tool">
      <FileDrop label="Add your photo" accept={IMAGE_ACCEPT} hint="One photo. It is centre-cropped to the shape the form asks for." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <div className="field-row">
        <div className="field">
          <label htmlFor="photo-preset">Size the form asks for</label>
          <select id="photo-preset" value={presetId} onChange={(e) => setPresetId(e.target.value)}>
            {PHOTO_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <span className="muted">{chosen.note}</span>
        </div>
        <div className="field">
          <label htmlFor="photo-target">Also keep under (KB)</label>
          <input id="photo-target" type="number" min={5} max={2048} value={targetKb} onChange={(e) => setTargetKb(Number(e.target.value))} />
          <span className="muted">Many portals reject photos over 50 KB or 100 KB.</span>
        </div>
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Prepare photo for the form"
        onClick={() => run(async () => {
          requireImages(items);
          if (!(targetKb >= 5)) throw new Error('Choose a size limit of at least 5 KB.');
          const file = items[0].file;
          const image = await loadImage(file);
          const targetRatio = chosen.width / chosen.height;
          const sourceRatio = image.width / image.height;
          let sw = image.width; let sh = image.height;
          if (sourceRatio > targetRatio) sw = Math.round(image.height * targetRatio);
          else sh = Math.round(image.width / targetRatio);
          const crop = { sx: Math.round((image.width - sw) / 2), sy: Math.round((image.height - sh) / 2), sw, sh };
          const canvas = drawToCanvas(image.bitmap, chosen.width, chosen.height, { whiteBackground: true, crop });
          let blob = await canvasToBlob(canvas, 'jpg', 0.9);
          if (blob.size > targetKb * 1024) {
            let lo = 0.05; let hi = 0.9;
            for (let i = 0; i < 10; i += 1) {
              const mid = (lo + hi) / 2;
              const attempt = await canvasToBlob(canvas, 'jpg', mid);
              if (attempt.size <= targetKb * 1024) { blob = attempt; lo = mid; } else { hi = mid; }
            }
          }
          setResults([{
            name: downloadName(file.name, `${chosen.width}x${chosen.height}`, 'jpg'),
            blob,
            note: `${chosen.width} x ${chosen.height} px, ${formatBytes(blob.size)}${blob.size <= targetKb * 1024 ? `, under ${targetKb} KB` : `, still over ${targetKb} KB, try a larger limit`}`,
          }]);
          image.bitmap.close();
        })}>
        {busy ? 'Preparing...' : 'Prepare my photo'}
      </button>
      <ResultList results={results} />
    </div>
  );
}
