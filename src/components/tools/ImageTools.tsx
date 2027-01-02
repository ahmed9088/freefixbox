'use client';
import { useCallback, useState } from 'react';
import { downloadName, formatBytes, PHOTO_PRESETS, photoPreset, resizePlan, SOCIAL_SIZES } from '@/lib/fileLogic';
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
  const [mode, setMode] = useState<'quality' | 'target' | 'maxwidth'>('quality');
  const [targetKb, setTargetKb] = useState(200);
  const [maxWidth, setMaxWidth] = useState(1600);
  const { busy, error, run } = useBusy();
  return (
    <div className="tool">
      <FileDrop label="Add images to compress" accept={IMAGE_ACCEPT} multiple hint="JPG, PNG or WebP. Add as many as you like." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <div className="chip-row" role="group" aria-label="Compression mode">
        {([['quality', 'By quality'], ['target', 'Under a size'], ['maxwidth', 'Limit width']] as const).map(([id, label]) => (
          <button key={id} type="button" className={`btn btn-ghost btn-small${mode === id ? ' chip-active' : ''}`}
            aria-pressed={mode === id} onClick={() => setMode(id)}>{label}</button>
        ))}
      </div>
      <div className="field-row">
        {mode === 'target' && (
          <div className="field">
            <label htmlFor="compress-target">Keep each image under (KB)</label>
            <input id="compress-target" type="number" min={5} max={10240} value={targetKb} onChange={(e) => setTargetKb(Number(e.target.value))} />
            <span className="muted">Quality drops first, size only if needed. PNG cannot hit a target, use JPG or WebP.</span>
          </div>
        )}
        {mode === 'maxwidth' && (
          <div className="field">
            <label htmlFor="compress-maxwidth">Maximum width (px)</label>
            <input id="compress-maxwidth" type="number" min={50} max={10000} value={maxWidth} onChange={(e) => setMaxWidth(Number(e.target.value))} />
            <span className="muted">Wider images shrink to this width, smaller ones stay as they are.</span>
          </div>
        )}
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
            let encoded;
            if (mode === 'target') {
              if (format === 'png') throw new Error('PNG is lossless and cannot fit a target size. Choose JPG or WebP.');
              if (!(targetKb >= 5)) throw new Error('Choose a target of at least 5 KB.');
              encoded = await compressToExactSize(image, targetKb * 1024, format);
            } else {
              if (mode === 'maxwidth' && !(maxWidth >= 50 && maxWidth <= 10000)) throw new Error('Choose a maximum width between 50 and 10000 px.');
              const scale = mode === 'maxwidth' && image.width > maxWidth ? maxWidth / image.width : 1;
              encoded = await encodeAt(image, format, quality / 100, scale);
            }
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
  const [format, setFormat] = useState<'jpg' | 'webp'>('jpg');
  const { busy, error, run } = useBusy();
  return (
    <div className="tool">
      <FileDrop label="Add images to fit an exact size" accept={IMAGE_ACCEPT} multiple
        hint="For portals that reject files over a set size." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <div className="field">
        <label htmlFor="exact-target">Target size (KB)</label>
        <div className="chip-row" role="group" aria-label="Common target sizes">
          {[10, 20, 25, 30, 50, 100, 200, 500, 1024].map((kb) => (
            <button key={kb} type="button" className={`btn btn-ghost btn-small${targetKb === kb ? ' chip-active' : ''}`}
              aria-label={`Set target to ${kb >= 1024 ? '1 MB' : `${kb} KB`}`} aria-pressed={targetKb === kb} onClick={() => setTargetKb(kb)}>
              {kb >= 1024 ? '1 MB' : `${kb} KB`}
            </button>
          ))}
        </div>
        <input id="exact-target" type="number" min={5} max={10240} value={targetKb}
          onChange={(e) => setTargetKb(Number(e.target.value))} />
        <span className="muted">The result will be at or under this size. Quality is lowered first, dimensions only if needed.</span>
      </div>
      <div className="field">
        <label htmlFor="exact-format">Save as</label>
        <select id="exact-format" value={format} onChange={(e) => setFormat(e.target.value as 'jpg' | 'webp')}>
          <option value="jpg">JPG, accepted by every portal</option>
          <option value="webp">WebP, smaller at the same quality</option>
        </select>
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Compress to exact size"
        onClick={() => run(async () => {
          requireImages(items);
          if (!(targetKb >= 5)) throw new Error('Choose a target of at least 5 KB.');
          const out: ResultItem[] = [];
          for (const { file } of items) {
            const image = await loadImage(file);
            const fitted = await compressToExactSize(image, targetKb * 1024, format);
            out.push({
              name: downloadName(file.name, `${targetKb}kb`, format),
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
  const [mode, setMode] = useState<'pixels' | 'percent' | 'longest-side' | 'preset'>('pixels');
  const [width, setWidth] = useState(typeof preset?.width === 'number' ? preset.width : 1200);
  const [height, setHeight] = useState(typeof preset?.height === 'number' ? preset.height : 0);
  const [percent, setPercent] = useState(50);
  const [presetId, setPresetId] = useState(SOCIAL_SIZES[0].id);
  const [fit, setFit] = useState<'keep-shape' | 'fill-crop' | 'stretch'>('fill-crop');
  const [format, setFormat] = useState<ImageFormat>('jpg');
  const { busy, error, run } = useBusy();
  const chosen = SOCIAL_SIZES.find((x) => x.id === presetId) || SOCIAL_SIZES[0];
  return (
    <div className="tool">
      <FileDrop label="Add images to resize" accept={IMAGE_ACCEPT} multiple hint="Resize one image or a whole batch the same way." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <div className="chip-row" role="group" aria-label="Resize mode">
        {([['pixels', 'Pixels'], ['percent', 'Percent'], ['longest-side', 'Longest side'], ['preset', 'Social size']] as const).map(([id, label]) => (
          <button key={id} type="button" className={`btn btn-ghost btn-small${mode === id ? ' chip-active' : ''}`}
            aria-pressed={mode === id} onClick={() => setMode(id)}>{label}</button>
        ))}
      </div>
      <div className="field-row">
        {mode === 'pixels' && (<>
          <div className="field">
            <label htmlFor="resize-width">Width (px)</label>
            <input id="resize-width" type="number" min={1} max={10000} value={width} onChange={(e) => setWidth(Number(e.target.value))} />
          </div>
          <div className="field">
            <label htmlFor="resize-height">Height (px, 0 for automatic)</label>
            <input id="resize-height" type="number" min={0} max={10000} value={height} onChange={(e) => setHeight(Number(e.target.value))} />
          </div>
        </>)}
        {mode === 'percent' && (
          <div className="field">
            <label htmlFor="resize-percent">Scale: {percent}%</label>
            <input id="resize-percent" type="range" min={5} max={200} value={percent} onChange={(e) => setPercent(Number(e.target.value))} />
            <span className="muted">50% makes each side half. Over 100% enlarges and can look soft.</span>
          </div>
        )}
        {mode === 'longest-side' && (
          <div className="field">
            <label htmlFor="resize-longest">Longest side (px)</label>
            <input id="resize-longest" type="number" min={1} max={10000} value={width} onChange={(e) => setWidth(Number(e.target.value))} />
            <span className="muted">Good for batches with mixed portrait and landscape photos.</span>
          </div>
        )}
        {mode === 'preset' && (
          <div className="field">
            <label htmlFor="resize-preset">Ready size</label>
            <select id="resize-preset" value={presetId} onChange={(e) => setPresetId(e.target.value)}>
              {SOCIAL_SIZES.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </div>
        )}
        {(mode === 'preset' || (mode === 'pixels' && height > 0)) && (
          <div className="field">
            <label htmlFor="resize-fit">When the shape differs</label>
            <select id="resize-fit" value={fit} onChange={(e) => setFit(e.target.value as typeof fit)}>
              <option value="fill-crop">Fill the size, crop the edges</option>
              <option value="keep-shape">Keep the whole image, fit inside</option>
              <option value="stretch">Stretch to the size</option>
            </select>
          </div>
        )}
        <div className="field">
          <label htmlFor="resize-format">Save as</label>
          <select id="resize-format" value={format} onChange={(e) => setFormat(e.target.value as ImageFormat)}>
            <option value="jpg">JPG</option>
            <option value="png">PNG, keeps transparency</option>
            <option value="webp">WebP</option>
          </select>
        </div>
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Resize images"
        onClick={() => run(async () => {
          requireImages(items);
          const out: ResultItem[] = [];
          for (const { file } of items) {
            const image = await loadImage(file);
            const plan = mode === 'preset'
              ? resizePlan(image.width, image.height, { mode: 'pixels', width: chosen.width, height: chosen.height, fit })
              : resizePlan(image.width, image.height, { mode, width, height, percent, fit });
            if (plan.width > 10000 || plan.height > 10000) throw new Error('That size is over 10000 px on a side. Choose a smaller size.');
            const canvas = drawToCanvas(image.bitmap, plan.width, plan.height,
              { whiteBackground: format === 'jpg', crop: plan.crop || undefined });
            const blob = await canvasToBlob(canvas, format, 0.9);
            out.push({
              name: downloadName(file.name, `${plan.width}x${plan.height}`, format),
              blob,
              note: `${image.width} x ${image.height} to ${plan.width} x ${plan.height} px, ${formatBytes(blob.size)}`,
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
  const [quality, setQuality] = useState(92);
  const [maxWidth, setMaxWidth] = useState(0);
  const [background, setBackground] = useState('#ffffff');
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
        {format === 'jpg' && <span className="muted">JPG has no transparency, so clear areas get the background colour below.</span>}
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor="convert-quality">Quality: {quality}%</label>
          <input id="convert-quality" type="range" min={30} max={100} value={quality} disabled={format === 'png'}
            onChange={(e) => setQuality(Number(e.target.value))} />
          <span className="muted">{format === 'png' ? 'PNG is lossless, quality does not apply.' : 'Lower quality means a smaller file.'}</span>
        </div>
        <div className="field">
          <label htmlFor="convert-maxwidth">Also limit width (px, 0 keeps size)</label>
          <input id="convert-maxwidth" type="number" min={0} max={10000} value={maxWidth} onChange={(e) => setMaxWidth(Number(e.target.value))} />
        </div>
        {format === 'jpg' && (
          <div className="field">
            <label htmlFor="convert-bg">Background for clear areas</label>
            <select id="convert-bg" value={background} onChange={(e) => setBackground(e.target.value)}>
              <option value="#ffffff">White</option>
              <option value="#000000">Black</option>
              <option value="#0b2a4a">Navy</option>
            </select>
          </div>
        )}
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Convert images"
        onClick={() => run(async () => {
          requireImages(items);
          const out: ResultItem[] = [];
          if (!(maxWidth === 0 || (maxWidth >= 16 && maxWidth <= 10000))) throw new Error('Limit width must be 0 (keep size) or between 16 and 10000 px.');
          for (const { file } of items) {
            const image = await loadImage(file);
            const scale = maxWidth > 0 && image.width > maxWidth ? maxWidth / image.width : 1;
            const canvas = drawToCanvas(image.bitmap, Math.round(image.width * scale), Math.round(image.height * scale),
              { background: format === 'jpg' ? background : undefined });
            const blob = await canvasToBlob(canvas, format, quality / 100);
            out.push({
              name: downloadName(file.name, 'converted', format),
              blob,
              note: `${canvas.width} x ${canvas.height} px, ${formatBytes(blob.size)}`,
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
  const [cropFrom, setCropFrom] = useState<'top' | 'centre' | 'bottom'>('top');
  const { busy, error, run } = useBusy();
  const chosen = photoPreset(presetId);
  return (
    <div className="tool">
      <FileDrop label="Add your photo" accept={IMAGE_ACCEPT} hint="One photo. It is cropped to the shape the form asks for, keeping the part you choose below." onFiles={onFiles} />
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
          <label htmlFor="photo-crop-from">Keep which part of the photo</label>
          <select id="photo-crop-from" value={cropFrom} onChange={(e) => setCropFrom(e.target.value as typeof cropFrom)}>
            <option value="top">Top (keeps the head in frame)</option>
            <option value="centre">Centre</option>
            <option value="bottom">Bottom</option>
          </select>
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
          sw = Math.min(image.width, Math.max(1, sw));
          sh = Math.min(image.height, Math.max(1, sh));
          const crop = { sx: Math.round((image.width - sw) / 2), sy: cropFrom === 'top' ? 0 : cropFrom === 'bottom' ? image.height - sh : Math.round((image.height - sh) / 2), sw, sh };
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
