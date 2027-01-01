'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { downloadName, formatBytes } from '@/lib/fileLogic';
import { canvasToBlob, drawToCanvas, loadImage, type ImageFormat, type LoadedImage } from '@/lib/imageEngine';
import {
  CROP_ASPECTS, FAVICON_SIZES, PASSPORT_SIZES, SOCIAL_FORMATS, borderedSize, buildIco, buildZip,
  collageLayout, cropRect, describeRgb, faviconHtml, paletteFromPixels, passportSheetLayout,
  regionRect, rotatedSize, socialFormat, watermarkPoint, webManifest,
} from '@/lib/wave4Logic';
import { CopyButton, ErrorBox } from './shared';
import { FileDrop, FileList, ResultList, picked, useBusy, type PickedFile, type ResultItem } from './fileShared';
import type { Preset } from './ImageTools';

const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif';

function useImages(multiple: boolean) {
  const [items, setItems] = useState<PickedFile[]>([]);
  const [results, setResults] = useState<ResultItem[]>([]);
  const onFiles = useCallback((files: File[]) => {
    setResults([]);
    setItems((prev) => (multiple ? [...prev, ...picked(files)] : picked(files.slice(0, 1))));
  }, [multiple]);
  const remove = (id: string) => setItems((prev) => prev.filter((x) => x.id !== id));
  return { items, results, setResults, onFiles, remove };
}

function requireImages(items: PickedFile[], count = 1) {
  if (items.length < count) throw new Error(count > 1 ? `Add at least ${count} images first.` : 'Choose an image first.');
}

/** Live preview of the first selected image, so users see before and after. */
function Preview({ file, label }: { file?: File; label: string }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!file) { setUrl(''); return; }
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  if (!url) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="tool-preview" src={url} alt={label} />;
}

function makeCanvas(width: number, height: number, white = false) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Your browser could not prepare the image. Please try again.');
  if (white) { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  return { canvas, ctx };
}

/** Draw the image cover-cropped into a target box. */
function drawCover(ctx: CanvasRenderingContext2D, image: LoadedImage, x: number, y: number, w: number, h: number) {
  const crop = cropRect(image.width, image.height, w / h);
  ctx.drawImage(image.bitmap, crop.sx, crop.sy, crop.sw, crop.sh, x, y, w, h);
}

async function fitBlob(canvas: HTMLCanvasElement, targetKb: number) {
  let blob = await canvasToBlob(canvas, 'jpg', 0.92);
  if (blob.size <= targetKb * 1024) return blob;
  let lo = 0.05; let hi = 0.92;
  for (let i = 0; i < 10; i += 1) {
    const mid = (lo + hi) / 2;
    const attempt = await canvasToBlob(canvas, 'jpg', mid);
    if (attempt.size <= targetKb * 1024) { blob = attempt; lo = mid; } else { hi = mid; }
  }
  return blob;
}

export function CropImage() {
  const { items, results, setResults, onFiles, remove } = useImages(false);
  const [aspectId, setAspectId] = useState('1-1');
  const [focalX, setFocalX] = useState(50);
  const [focalY, setFocalY] = useState(50);
  const [zoom, setZoom] = useState(100);
  const { busy, error, run } = useBusy();
  return (
    <div className="tool">
      <FileDrop label="Add an image to crop" accept={IMAGE_ACCEPT} hint="Pick a shape, slide the position, then download the crop." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <Preview file={items[0]?.file} label="Your image before cropping" />
      <div className="field">
        <label htmlFor="crop-aspect">Crop shape</label>
        <select id="crop-aspect" value={aspectId} onChange={(e) => setAspectId(e.target.value)}>
          {CROP_ASPECTS.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor="crop-x">Horizontal position: {focalX}%</label>
          <input id="crop-x" type="range" min={0} max={100} value={focalX} aria-label="Horizontal crop position" onChange={(e) => setFocalX(Number(e.target.value))} />
        </div>
        <div className="field">
          <label htmlFor="crop-y">Vertical position: {focalY}%</label>
          <input id="crop-y" type="range" min={0} max={100} value={focalY} aria-label="Vertical crop position" onChange={(e) => setFocalY(Number(e.target.value))} />
        </div>
        <div className="field">
          <label htmlFor="crop-zoom">Crop size: {zoom}%</label>
          <input id="crop-zoom" type="range" min={20} max={100} value={zoom} aria-label="Crop size" onChange={(e) => setZoom(Number(e.target.value))} />
        </div>
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Crop the image"
        onClick={() => run(async () => {
          requireImages(items);
          const image = await loadImage(items[0].file);
          const aspect = CROP_ASPECTS.find((a) => a.id === aspectId)?.ratio || image.width / image.height;
          const crop = cropRect(image.width, image.height, aspect, focalX / 100, focalY / 100, zoom / 100);
          const canvas = drawToCanvas(image.bitmap, crop.sw, crop.sh, { crop });
          const blob = await canvasToBlob(canvas, 'jpg', 0.92);
          setResults([{ name: downloadName(items[0].file.name, 'cropped', 'jpg'), blob, note: `${image.width} x ${image.height} to ${crop.sw} x ${crop.sh} px, ${formatBytes(blob.size)}` }]);
          image.bitmap.close();
        })}>
        {busy ? 'Cropping...' : 'Crop image'}
      </button>
      <ResultList results={results} />
    </div>
  );
}

export function RotateFlipImage() {
  const { items, results, setResults, onFiles, remove } = useImages(true);
  const [angle, setAngle] = useState(90);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const { busy, error, run } = useBusy();
  return (
    <div className="tool">
      <FileDrop label="Add images to rotate or flip" accept={IMAGE_ACCEPT} multiple hint="Fix sideways photos in a batch." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <Preview file={items[0]?.file} label="First image before rotating" />
      <div className="field-row">
        <div className="field">
          <label htmlFor="rotate-angle">Rotate by</label>
          <select id="rotate-angle" value={angle} onChange={(e) => setAngle(Number(e.target.value))}>
            <option value={90}>90 degrees right</option>
            <option value={270}>90 degrees left</option>
            <option value={180}>180 degrees (upside down)</option>
            <option value={0}>No rotation, flip only</option>
          </select>
        </div>
        <label className="check"><input type="checkbox" checked={flipH} onChange={(e) => setFlipH(e.target.checked)} /> Flip left to right</label>
        <label className="check"><input type="checkbox" checked={flipV} onChange={(e) => setFlipV(e.target.checked)} /> Flip top to bottom</label>
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Rotate and flip images"
        onClick={() => run(async () => {
          requireImages(items);
          if (!angle && !flipH && !flipV) throw new Error('Choose a rotation or a flip first.');
          const out: ResultItem[] = [];
          for (const { file } of items) {
            const image = await loadImage(file);
            const size = rotatedSize(image.width, image.height, angle);
            const { canvas, ctx } = makeCanvas(size.width, size.height, true);
            ctx.translate(size.width / 2, size.height / 2);
            ctx.rotate(angle * Math.PI / 180);
            ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
            ctx.drawImage(image.bitmap, -image.width / 2, -image.height / 2);
            const blob = await canvasToBlob(canvas, 'jpg', 0.92);
            out.push({ name: downloadName(file.name, 'rotated', 'jpg'), blob, note: `${image.width} x ${image.height} to ${size.width} x ${size.height} px, ${formatBytes(blob.size)}` });
            image.bitmap.close();
          }
          setResults(out);
        })}>
        {busy ? 'Working...' : 'Rotate / flip images'}
      </button>
      <ResultList results={results} />
    </div>
  );
}

export function WatermarkImage() {
  const { items, results, setResults, onFiles, remove } = useImages(true);
  const [text, setText] = useState('');
  const [position, setPosition] = useState('bottom-right');
  const [opacity, setOpacity] = useState(55);
  const [sizePct, setSizePct] = useState(5);
  const [colour, setColour] = useState('#ffffff');
  const [tiled, setTiled] = useState(false);
  const { busy, error, run } = useBusy();
  return (
    <div className="tool">
      <FileDrop label="Add images to watermark" accept={IMAGE_ACCEPT} multiple hint="One image or a whole batch with the same watermark." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <Preview file={items[0]?.file} label="First image before the watermark" />
      <div className="field">
        <label htmlFor="wm-text">Watermark text</label>
        <input id="wm-text" type="text" placeholder="For example your name or shop name" value={text} onChange={(e) => setText(e.target.value)} />
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor="wm-position">Position</label>
          <select id="wm-position" value={position} onChange={(e) => setPosition(e.target.value)} disabled={tiled}>
            <option value="bottom-right">Bottom right</option>
            <option value="bottom-left">Bottom left</option>
            <option value="top-right">Top right</option>
            <option value="top-left">Top left</option>
            <option value="centre">Centre</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="wm-opacity">Opacity: {opacity}%</label>
          <input id="wm-opacity" type="range" min={10} max={100} value={opacity} aria-label="Watermark opacity" onChange={(e) => setOpacity(Number(e.target.value))} />
        </div>
        <div className="field">
          <label htmlFor="wm-size">Text size: {sizePct}% of width</label>
          <input id="wm-size" type="range" min={2} max={14} value={sizePct} aria-label="Watermark text size" onChange={(e) => setSizePct(Number(e.target.value))} />
        </div>
        <div className="field">
          <label htmlFor="wm-colour">Text colour</label>
          <input id="wm-colour" type="color" value={colour} onChange={(e) => setColour(e.target.value)} />
        </div>
        <label className="check"><input type="checkbox" checked={tiled} onChange={(e) => setTiled(e.target.checked)} /> Repeat across the image</label>
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Add watermark to images"
        onClick={() => run(async () => {
          requireImages(items);
          if (!text.trim()) throw new Error('Type the watermark text first.');
          const out: ResultItem[] = [];
          for (const { file } of items) {
            const image = await loadImage(file);
            const { canvas, ctx } = makeCanvas(image.width, image.height);
            ctx.drawImage(image.bitmap, 0, 0);
            const fontSize = Math.max(14, Math.round(image.width * sizePct / 100));
            ctx.font = `700 ${fontSize}px system-ui, sans-serif`;
            ctx.globalAlpha = opacity / 100;
            ctx.fillStyle = colour;
            ctx.shadowColor = 'rgba(0,0,0,0.45)';
            ctx.shadowBlur = Math.max(2, fontSize / 12);
            const textWidth = ctx.measureText(text.trim()).width;
            if (tiled) {
              ctx.save();
              ctx.translate(image.width / 2, image.height / 2);
              ctx.rotate(-Math.PI / 9);
              for (let y = -image.height; y < image.height; y += fontSize * 4) {
                for (let x = -image.width; x < image.width; x += textWidth + fontSize * 3) ctx.fillText(text.trim(), x, y);
              }
              ctx.restore();
            } else {
              const point = watermarkPoint(image.width, image.height, textWidth, fontSize, position, Math.round(image.width * 0.03));
              ctx.fillText(text.trim(), point.x, point.y);
            }
            const blob = await canvasToBlob(canvas, 'jpg', 0.92);
            out.push({ name: downloadName(file.name, 'watermarked', 'jpg'), blob, note: `${image.width} x ${image.height} px, ${formatBytes(blob.size)}` });
            image.bitmap.close();
          }
          setResults(out);
        })}>
        {busy ? 'Adding watermark...' : 'Add watermark'}
      </button>
      <ResultList results={results} />
    </div>
  );
}

export function BorderImage() {
  const { items, results, setResults, onFiles, remove } = useImages(true);
  const [border, setBorder] = useState(24);
  const [radius, setRadius] = useState(0);
  const [colour, setColour] = useState('#ffffff');
  const { busy, error, run } = useBusy();
  return (
    <div className="tool">
      <FileDrop label="Add images for a border" accept={IMAGE_ACCEPT} multiple hint="Add a clean frame, rounded corners, or both." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <Preview file={items[0]?.file} label="First image before the border" />
      <div className="field-row">
        <div className="field">
          <label htmlFor="border-width">Border width: {border} px</label>
          <input id="border-width" type="range" min={0} max={200} value={border} aria-label="Border width" onChange={(e) => setBorder(Number(e.target.value))} />
        </div>
        <div className="field">
          <label htmlFor="border-radius">Rounded corners: {radius} px</label>
          <input id="border-radius" type="range" min={0} max={200} value={radius} aria-label="Corner radius" onChange={(e) => setRadius(Number(e.target.value))} />
        </div>
        <div className="field">
          <label htmlFor="border-colour">Border colour</label>
          <input id="border-colour" type="color" value={colour} onChange={(e) => setColour(e.target.value)} />
        </div>
      </div>
      <p className="muted">Rounded corners save as PNG so the corners stay transparent.</p>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Add border to images"
        onClick={() => run(async () => {
          requireImages(items);
          if (!border && !radius) throw new Error('Move the border or corner slider first.');
          const out: ResultItem[] = [];
          for (const { file } of items) {
            const image = await loadImage(file);
            const size = borderedSize(image.width, image.height, border);
            const { canvas, ctx } = makeCanvas(size.width, size.height);
            const r = Math.min(radius, size.width / 2, size.height / 2);
            ctx.beginPath();
            ctx.roundRect(0, 0, size.width, size.height, r);
            ctx.clip();
            ctx.fillStyle = colour;
            ctx.fillRect(0, 0, size.width, size.height);
            ctx.drawImage(image.bitmap, size.border, size.border);
            const format: ImageFormat = radius > 0 ? 'png' : 'jpg';
            const blob = await canvasToBlob(canvas, format, 0.92);
            out.push({ name: downloadName(file.name, 'bordered', format), blob, note: `${size.width} x ${size.height} px, ${formatBytes(blob.size)}` });
            image.bitmap.close();
          }
          setResults(out);
        })}>
        {busy ? 'Working...' : 'Add border'}
      </button>
      <ResultList results={results} />
    </div>
  );
}

export function BlurImage() {
  const { items, results, setResults, onFiles, remove } = useImages(false);
  const [mode, setMode] = useState<'blur' | 'pixelate'>('blur');
  const [strength, setStrength] = useState(18);
  const [x, setX] = useState(50); const [y, setY] = useState(35);
  const [w, setW] = useState(45); const [h, setH] = useState(35);
  const { busy, error, run } = useBusy();
  const slider = (id: string, label: string, value: number, set: (n: number) => void) => (
    <div className="field">
      <label htmlFor={id}>{label}: {value}%</label>
      <input id={id} type="range" min={1} max={100} value={value} aria-label={label} onChange={(e) => set(Number(e.target.value))} />
    </div>
  );
  return (
    <div className="tool">
      <FileDrop label="Add an image to blur part of" accept={IMAGE_ACCEPT} hint="Hide a face, number plate or document detail before sharing." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <Preview file={items[0]?.file} label="Your image before blurring" />
      <div className="field-row">
        <div className="field">
          <label htmlFor="blur-mode">Effect</label>
          <select id="blur-mode" value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
            <option value="blur">Blur</option>
            <option value="pixelate">Pixelate</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="blur-strength">Strength: {strength}</label>
          <input id="blur-strength" type="range" min={4} max={60} value={strength} aria-label="Blur strength" onChange={(e) => setStrength(Number(e.target.value))} />
        </div>
      </div>
      <div className="field-row">
        {slider('blur-x', 'Area left to right', x, setX)}
        {slider('blur-y', 'Area top to bottom', y, setY)}
        {slider('blur-w', 'Area width', w, setW)}
        {slider('blur-h', 'Area height', h, setH)}
      </div>
      <p className="muted">The sliders place the hidden area. Check the result before sharing, and use a stronger setting for anything sensitive.</p>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Blur the selected area"
        onClick={() => run(async () => {
          requireImages(items);
          const image = await loadImage(items[0].file);
          const region = regionRect(image.width, image.height, x, y, w, h);
          const { canvas, ctx } = makeCanvas(image.width, image.height);
          ctx.drawImage(image.bitmap, 0, 0);
          let effect: 'blur' | 'pixelate' = mode;
          if (mode === 'blur') {
            const pad = strength * 2;
            const patch = makeCanvas(region.width + pad * 2, region.height + pad * 2);
            patch.ctx.filter = `blur(${strength}px)`;
            if (!patch.ctx.filter || patch.ctx.filter === 'none') {
              effect = 'pixelate'; // Safari < 18 has no canvas filter; never leave the area readable
            } else {
            patch.ctx.drawImage(image.bitmap, region.x - pad, region.y - pad, region.width + pad * 2, region.height + pad * 2, 0, 0, patch.canvas.width, patch.canvas.height);
            ctx.save();
            ctx.beginPath(); ctx.rect(region.x, region.y, region.width, region.height); ctx.clip();
            ctx.drawImage(patch.canvas, region.x - pad, region.y - pad);
            ctx.restore();
            }
          }
          if (effect === 'pixelate') {
            const smallW = Math.max(2, Math.round(region.width / strength));
            const smallH = Math.max(2, Math.round(region.height / strength));
            const small = makeCanvas(smallW, smallH);
            small.ctx.drawImage(image.bitmap, region.x, region.y, region.width, region.height, 0, 0, smallW, smallH);
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(small.canvas, region.x, region.y, region.width, region.height);
          }
          const blob = await canvasToBlob(canvas, 'jpg', 0.92);
          setResults([{ name: downloadName(items[0].file.name, effect === 'blur' ? 'blurred' : 'pixelated', 'jpg'), blob, note: `${effect === 'blur' ? 'Blurred' : mode === 'blur' ? 'Pixelated (this browser cannot blur, so the area was pixelated instead)' : 'Pixelated'} area ${region.width} x ${region.height} px, ${formatBytes(blob.size)}` }]);
          image.bitmap.close();
        })}>
        {busy ? 'Working...' : mode === 'blur' ? 'Blur this area' : 'Pixelate this area'}
      </button>
      <ResultList results={results} />
    </div>
  );
}

export function PassportPhotoMaker() {
  const { items, results, setResults, onFiles, remove } = useImages(false);
  const [sizeId, setSizeId] = useState(PASSPORT_SIZES[0].id);
  const [copies, setCopies] = useState(8);
  const [targetKb, setTargetKb] = useState(100);
  const [focalY, setFocalY] = useState(35);
  const { busy, error, run } = useBusy();
  const size = PASSPORT_SIZES.find((s) => s.id === sizeId) || PASSPORT_SIZES[0];
  return (
    <div className="tool">
      <FileDrop label="Add your portrait photo" accept={IMAGE_ACCEPT} hint="One clear photo facing the camera. You get a single photo and a printable A4 sheet." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <Preview file={items[0]?.file} label="Your portrait before cropping" />
      <div className="field-row">
        <div className="field">
          <label htmlFor="passport-size">Photo size</label>
          <select id="passport-size" value={sizeId} onChange={(e) => setSizeId(e.target.value)}>
            {PASSPORT_SIZES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <span className="muted">Output: {size.width} x {size.height} px.</span>
        </div>
        <div className="field">
          <label htmlFor="passport-copies">Copies on the A4 sheet</label>
          <select id="passport-copies" value={copies} onChange={(e) => setCopies(Number(e.target.value))}>
            {[4, 6, 8, 9, 12].map((n) => <option key={n} value={n}>{n} copies</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="passport-kb">Single photo under (KB)</label>
          <input id="passport-kb" type="number" min={10} max={2048} value={targetKb} onChange={(e) => setTargetKb(Number(e.target.value))} />
        </div>
        <div className="field">
          <label htmlFor="passport-y">Face position: {focalY}%</label>
          <input id="passport-y" type="range" min={0} max={100} value={focalY} aria-label="Vertical face position" onChange={(e) => setFocalY(Number(e.target.value))} />
          <span className="muted">Lower keeps more of the top of the head.</span>
        </div>
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Make passport photos"
        onClick={() => run(async () => {
          requireImages(items);
          const image = await loadImage(items[0].file);
          const crop = cropRect(image.width, image.height, size.width / size.height, 0.5, focalY / 100);
          const single = drawToCanvas(image.bitmap, size.width, size.height, { whiteBackground: true, crop });
          const singleBlob = await fitBlob(single, targetKb);
          const layout = passportSheetLayout(size.width, size.height, copies);
          const sheet = makeCanvas(layout.sheetW, layout.sheetH, true);
          sheet.ctx.strokeStyle = '#d7dee6';
          for (const pos of layout.positions) {
            sheet.ctx.drawImage(single, pos.x, pos.y);
            sheet.ctx.strokeRect(pos.x, pos.y, size.width, size.height);
          }
          const sheetBlob = await canvasToBlob(sheet.canvas, 'jpg', 0.92);
          setResults([
            { name: downloadName(items[0].file.name, `passport-${size.width}x${size.height}`, 'jpg'), blob: singleBlob, note: `Single photo ${size.width} x ${size.height} px, ${formatBytes(singleBlob.size)}${singleBlob.size <= targetKb * 1024 ? `, under ${targetKb} KB` : ''}` },
            { name: downloadName(items[0].file.name, `passport-sheet-${copies}`, 'jpg'), blob: sheetBlob, note: `Printable A4 sheet, ${copies} copies at 300 dpi, ${formatBytes(sheetBlob.size)}` },
          ]);
          image.bitmap.close();
        })}>
        {busy ? 'Making photos...' : 'Make passport photos'}
      </button>
      <ResultList results={results} />
    </div>
  );
}

export function SignatureResizer({ preset }: { preset?: Preset }) {
  const { items, results, setResults, onFiles, remove } = useImages(false);
  const [width, setWidth] = useState(typeof preset?.width === 'number' ? preset.width : 300);
  const [height, setHeight] = useState(typeof preset?.height === 'number' ? preset.height : 100);
  const [targetKb, setTargetKb] = useState(typeof preset?.targetKb === 'number' ? preset.targetKb : 20);
  const [clean, setClean] = useState(true);
  const { busy, error, run } = useBusy();
  return (
    <div className="tool">
      <FileDrop label="Add your signature image" accept={IMAGE_ACCEPT} hint="A photo or scan of your signature on plain paper works best." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <Preview file={items[0]?.file} label="Your signature before resizing" />
      <div className="field-row">
        <div className="field">
          <label htmlFor="sig-width">Width (px)</label>
          <input id="sig-width" type="number" min={50} max={2000} value={width} onChange={(e) => setWidth(Number(e.target.value))} />
        </div>
        <div className="field">
          <label htmlFor="sig-height">Height (px)</label>
          <input id="sig-height" type="number" min={20} max={1000} value={height} onChange={(e) => setHeight(Number(e.target.value))} />
        </div>
        <div className="field">
          <label htmlFor="sig-kb">Keep under (KB)</label>
          <input id="sig-kb" type="number" min={5} max={1024} value={targetKb} onChange={(e) => setTargetKb(Number(e.target.value))} />
        </div>
        <label className="check"><input type="checkbox" checked={clean} onChange={(e) => setClean(e.target.checked)} /> Clean the paper background to white</label>
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Resize the signature"
        onClick={() => run(async () => {
          requireImages(items);
          if (!(width >= 50) || !(height >= 20)) throw new Error('Enter a width of at least 50 px and a height of at least 20 px.');
          const image = await loadImage(items[0].file);
          const { canvas, ctx } = makeCanvas(width, height, true);
          const scale = Math.min(width / image.width, height / image.height);
          const w = Math.round(image.width * scale); const h = Math.round(image.height * scale);
          ctx.drawImage(image.bitmap, Math.round((width - w) / 2), Math.round((height - h) / 2), w, h);
          if (clean) {
            const data = ctx.getImageData(0, 0, width, height);
            for (let i = 0; i < data.data.length; i += 4) {
              const lum = 0.299 * data.data[i] + 0.587 * data.data[i + 1] + 0.114 * data.data[i + 2];
              if (lum > 205) { data.data[i] = 255; data.data[i + 1] = 255; data.data[i + 2] = 255; }
              else if (lum > 150) {
                const lift = (lum - 150) / 55;
                data.data[i] += (255 - data.data[i]) * lift * 0.7;
                data.data[i + 1] += (255 - data.data[i + 1]) * lift * 0.7;
                data.data[i + 2] += (255 - data.data[i + 2]) * lift * 0.7;
              }
            }
            ctx.putImageData(data, 0, 0);
          }
          const blob = await fitBlob(canvas, targetKb);
          setResults([{ name: downloadName(items[0].file.name, `signature-${width}x${height}`, 'jpg'), blob, note: `${width} x ${height} px, ${formatBytes(blob.size)}${blob.size <= targetKb * 1024 ? `, under ${targetKb} KB` : `, still over ${targetKb} KB`}` }]);
          image.bitmap.close();
        })}>
        {busy ? 'Resizing...' : 'Resize signature'}
      </button>
      <ResultList results={results} />
    </div>
  );
}

export function RemoveImageMetadata() {
  const { items, results, setResults, onFiles, remove } = useImages(true);
  const [format, setFormat] = useState<ImageFormat>('jpg');
  const { busy, error, run } = useBusy();
  return (
    <div className="tool">
      <FileDrop label="Add photos to clean" accept={IMAGE_ACCEPT} multiple hint="Remove hidden camera, time and location data before sharing." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <div className="field">
        <label htmlFor="meta-format">Save cleaned photos as</label>
        <select id="meta-format" value={format} onChange={(e) => setFormat(e.target.value as ImageFormat)}>
          <option value="jpg">JPG</option>
          <option value="png">PNG</option>
        </select>
        <span className="muted">
          Honest note: the photo is re-saved from its pixels, so EXIF camera and GPS data, timestamps and
          thumbnails do not carry over. The picture itself looks the same. JPG re-saving can soften quality a
          little, choose PNG if that matters.
        </span>
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Remove image metadata"
        onClick={() => run(async () => {
          requireImages(items);
          const out: ResultItem[] = [];
          for (const { file } of items) {
            const image = await loadImage(file);
            const canvas = drawToCanvas(image.bitmap, image.width, image.height, { whiteBackground: format === 'jpg' });
            const blob = await canvasToBlob(canvas, format, 0.95);
            out.push({ name: downloadName(file.name, 'clean', format), blob, note: `${formatBytes(file.size)} to ${formatBytes(blob.size)}, metadata removed` });
            image.bitmap.close();
          }
          setResults(out);
        })}>
        {busy ? 'Cleaning...' : 'Remove metadata'}
      </button>
      <ResultList results={results} />
    </div>
  );
}

export function ImageColorPicker() {
  const { items, onFiles, remove } = useImages(false);
  const [pickedColour, setPickedColour] = useState<{ hex: string; rgb: string; hsl: string } | null>(null);
  const [palette, setPalette] = useState<Array<{ hex: string; rgb: string; hsl: string }>>([]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { busy, error, run } = useBusy();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const canvas = canvasRef.current;
      if (!items.length || !canvas) { setPalette([]); setPickedColour(null); return; }
      try {
        const image = await loadImage(items[0].file);
        if (cancelled) { image.bitmap.close(); return; }
        const scale = Math.min(1, 900 / image.width);
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(image.bitmap, 0, 0, canvas.width, canvas.height);
        if (ctx) setPalette(paletteFromPixels(ctx.getImageData(0, 0, canvas.width, canvas.height).data, 8));
        image.bitmap.close();
      } catch { /* error surfaces on pick */ }
    })();
    return () => { cancelled = true; };
  }, [items]);

  return (
    <div className="tool">
      <FileDrop label="Add an image to pick colours from" accept={IMAGE_ACCEPT} hint="Tap or click any point, or copy a colour from the palette below." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <canvas
        ref={canvasRef} className="tool-preview" role="img"
        aria-label="Your image. Click a point to pick its colour."
        onClick={(e) => run(async () => {
          const canvas = canvasRef.current;
          if (!canvas || !items.length) throw new Error('Add an image first.');
          const rect = canvas.getBoundingClientRect();
          const px = Math.floor((e.clientX - rect.left) * canvas.width / rect.width);
          const py = Math.floor((e.clientY - rect.top) * canvas.height / rect.height);
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error('Your browser could not read that colour.');
          const [r, g, b] = ctx.getImageData(Math.max(0, px), Math.max(0, py), 1, 1).data;
          setPickedColour(describeRgb(r, g, b));
        })}
      />
      <ErrorBox message={error} />
      {busy && <p className="muted">Reading colour...</p>}
      {pickedColour && (
        <div className="colour-result" aria-live="polite">
          <span className="swatch colour-swatch" style={{ background: pickedColour.hex }} aria-hidden="true" />
          <div>
            <strong>{pickedColour.hex}</strong>
            <p className="muted">{pickedColour.rgb} · {pickedColour.hsl}</p>
          </div>
          <CopyButton text={pickedColour.hex} label={`Copy ${pickedColour.hex}`} />
        </div>
      )}
      {palette.length > 0 && (
        <>
          <h3>Colours in this image</h3>
          <ul className="palette-list" aria-label="Colour palette from your image">
            {palette.map((colour) => (
              <li key={colour.hex}>
                <span className="swatch colour-swatch" style={{ background: colour.hex }} aria-hidden="true" />
                <span><strong>{colour.hex}</strong><br /><span className="muted">{colour.rgb}</span></span>
                <CopyButton text={colour.hex} label={`Copy ${colour.hex}`} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

export function FaviconGenerator() {
  const { items, results, setResults, onFiles, remove } = useImages(false);
  const [siteName, setSiteName] = useState('My Website');
  const [padding, setPadding] = useState(0);
  const { busy, error, run } = useBusy();
  return (
    <div className="tool">
      <FileDrop label="Add your logo or icon image" accept={IMAGE_ACCEPT} hint="A square image works best. You get every favicon size in one ZIP." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <Preview file={items[0]?.file} label="Your logo before making favicons" />
      <div className="field-row">
        <div className="field">
          <label htmlFor="favicon-name">Website name (for the manifest)</label>
          <input id="favicon-name" type="text" value={siteName} onChange={(e) => setSiteName(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="favicon-pad">Padding: {padding}%</label>
          <input id="favicon-pad" type="range" min={0} max={30} value={padding} aria-label="Icon padding" onChange={(e) => setPadding(Number(e.target.value))} />
        </div>
      </div>
      <p className="muted">The ZIP holds favicon.ico, PNG icons from 16 to 512 px, an Apple touch icon, site.webmanifest and the HTML to paste into your page head.</p>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Generate favicon package"
        onClick={() => run(async () => {
          requireImages(items);
          const image = await loadImage(items[0].file);
          const files: Array<{ name: string; bytes: Uint8Array }> = [];
          const icoEntries: Array<{ size: number; bytes: Uint8Array }> = [];
          const names: Record<number, string> = {
            16: 'favicon-16x16.png', 32: 'favicon-32x32.png', 48: 'favicon-48x48.png',
            64: 'favicon-64x64.png', 128: 'favicon-128x128.png', 180: 'apple-touch-icon.png',
            192: 'android-chrome-192x192.png', 512: 'android-chrome-512x512.png',
          };
          for (const size of FAVICON_SIZES) {
            const { canvas, ctx } = makeCanvas(size, size);
            const inner = Math.round(size * (1 - padding / 50));
            const offset = Math.round((size - inner) / 2);
            drawCover(ctx, image, offset, offset, inner, inner);
            const blob = await canvasToBlob(canvas, 'png');
            const bytes = new Uint8Array(await blob.arrayBuffer());
            files.push({ name: names[size], bytes });
            if ([16, 32, 48].includes(size)) icoEntries.push({ size, bytes });
          }
          const encoder = new TextEncoder();
          files.push({ name: 'favicon.ico', bytes: buildIco(icoEntries) });
          files.push({ name: 'site.webmanifest', bytes: encoder.encode(webManifest(siteName.trim() || 'My Website')) });
          files.push({ name: 'favicon-html.txt', bytes: encoder.encode(`${faviconHtml()}\n`) });
          const zip = buildZip(files);
          setResults([{
            name: 'freefixbox-favicons.zip',
            blob: new Blob([zip.buffer as ArrayBuffer], { type: 'application/zip' }),
            note: `${files.length} files, ${formatBytes(zip.byteLength)}`,
          }]);
          image.bitmap.close();
        })}>
        {busy ? 'Generating...' : 'Generate favicon ZIP'}
      </button>
      <ResultList results={results} />
    </div>
  );
}

export function ImageCollageMaker() {
  const { items, results, setResults, onFiles, remove } = useImages(true);
  const [columns, setColumns] = useState(3);
  const [gap, setGap] = useState(12);
  const [shape, setShape] = useState('square');
  const [colour, setColour] = useState('#ffffff');
  const { busy, error, run } = useBusy();
  return (
    <div className="tool">
      <FileDrop label="Add photos for your collage" accept={IMAGE_ACCEPT} multiple hint="Two or more photos, arranged in a clean grid." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <div className="field-row">
        <div className="field">
          <label htmlFor="collage-cols">Columns</label>
          <select id="collage-cols" value={columns} onChange={(e) => setColumns(Number(e.target.value))}>
            {[2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} columns</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="collage-shape">Photo shape</label>
          <select id="collage-shape" value={shape} onChange={(e) => setShape(e.target.value)}>
            <option value="square">Square</option>
            <option value="portrait">Portrait 4:5</option>
            <option value="wide">Wide 16:9</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="collage-gap">Spacing: {gap} px</label>
          <input id="collage-gap" type="range" min={0} max={60} value={gap} aria-label="Collage spacing" onChange={(e) => setGap(Number(e.target.value))} />
        </div>
        <div className="field">
          <label htmlFor="collage-colour">Background colour</label>
          <input id="collage-colour" type="color" value={colour} onChange={(e) => setColour(e.target.value)} />
        </div>
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Make the collage"
        onClick={() => run(async () => {
          requireImages(items, 2);
          const cellW = 600;
          const cellH = shape === 'portrait' ? 750 : shape === 'wide' ? 338 : 600;
          const layout = collageLayout(items.length, columns, cellW, cellH, gap);
          const { canvas, ctx } = makeCanvas(layout.width, layout.height);
          ctx.fillStyle = colour;
          ctx.fillRect(0, 0, layout.width, layout.height);
          for (const [i, { file }] of items.entries()) {
            const image = await loadImage(file);
            drawCover(ctx, image, layout.positions[i].x, layout.positions[i].y, cellW, cellH);
            image.bitmap.close();
          }
          const blob = await canvasToBlob(canvas, 'jpg', 0.92);
          setResults([{ name: 'freefixbox-collage.jpg', blob, note: `${items.length} photos, ${layout.width} x ${layout.height} px, ${formatBytes(blob.size)}` }]);
        })}>
        {busy ? 'Making collage...' : 'Make collage'}
      </button>
      <ResultList results={results} />
    </div>
  );
}

export function SvgToPng() {
  const { items, results, setResults, onFiles, remove } = useImages(false);
  const [width, setWidth] = useState(1024);
  const [background, setBackground] = useState<'transparent' | 'white'>('transparent');
  const { busy, error, run } = useBusy();
  return (
    <div className="tool">
      <FileDrop label="Add an SVG file" accept="image/svg+xml,.svg" hint="Convert a logo or icon to a crisp PNG at any size." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <div className="field-row">
        <div className="field">
          <label htmlFor="svg-width">PNG width (px)</label>
          <input id="svg-width" type="number" min={16} max={4096} value={width} onChange={(e) => setWidth(Number(e.target.value))} />
        </div>
        <div className="field">
          <label htmlFor="svg-bg">Background</label>
          <select id="svg-bg" value={background} onChange={(e) => setBackground(e.target.value as typeof background)}>
            <option value="transparent">Transparent</option>
            <option value="white">White</option>
          </select>
        </div>
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label="Convert SVG to PNG"
        onClick={() => run(async () => {
          requireImages(items);
          if (!(width >= 16)) throw new Error('Enter a width of at least 16 pixels.');
          const file = items[0].file;
          const text = await file.text();
          if (!/<svg[\s>]/i.test(text)) throw new Error(`"${file.name}" does not look like an SVG file.`);
          const viewBox = text.match(/viewBox\s*=\s*"([\d.\s-]+)"/i)?.[1].trim().split(/\s+/).map(Number);
          const attrW = Number(text.match(/<svg[^>]*\swidth\s*=\s*"([\d.]+)/i)?.[1]);
          const attrH = Number(text.match(/<svg[^>]*\sheight\s*=\s*"([\d.]+)/i)?.[1]);
          const ratio = viewBox && viewBox[2] > 0 && viewBox[3] > 0 ? viewBox[3] / viewBox[2]
            : attrW > 0 && attrH > 0 ? attrH / attrW : 1;
          const height = Math.max(1, Math.round(width * ratio));
          const url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }));
          try {
            const img = new Image();
            await new Promise<void>((resolve, reject) => {
              img.onload = () => resolve();
              img.onerror = () => reject(new Error('This SVG could not be drawn. It may reference outside files, which browsers block for safety.'));
              img.src = url;
            });
            const { canvas, ctx } = makeCanvas(width, height, background === 'white');
            ctx.drawImage(img, 0, 0, width, height);
            const blob = await canvasToBlob(canvas, 'png');
            setResults([{ name: downloadName(file.name, `${width}px`, 'png'), blob, note: `${width} x ${height} px, ${formatBytes(blob.size)}` }]);
          } finally { URL.revokeObjectURL(url); }
        })}>
        {busy ? 'Converting...' : 'Convert to PNG'}
      </button>
      <ResultList results={results} />
    </div>
  );
}

export function SocialMediaImageResizer({ preset }: { preset?: Preset }) {
  const { items, results, setResults, onFiles, remove } = useImages(true);
  const initial = typeof preset?.formatId === 'string' ? preset.formatId : 'instagram-post';
  const [formatId, setFormatId] = useState(SOCIAL_FORMATS.some((f) => f.id === initial) ? initial : 'instagram-post');
  const [focalY, setFocalY] = useState(50);
  const { busy, error, run } = useBusy();
  const format = socialFormat(formatId);
  return (
    <div className="tool">
      <FileDrop label="Add images to resize for social media" accept={IMAGE_ACCEPT} multiple hint="Exact platform sizes, centre-cropped so nothing stretches." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <Preview file={items[0]?.file} label="First image before resizing" />
      <div className="field-row">
        <div className="field">
          <label htmlFor="social-format">Platform size</label>
          <select id="social-format" value={formatId} onChange={(e) => setFormatId(e.target.value)}>
            {SOCIAL_FORMATS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="social-y">Vertical position: {focalY}%</label>
          <input id="social-y" type="range" min={0} max={100} value={focalY} aria-label="Vertical crop position" onChange={(e) => setFocalY(Number(e.target.value))} />
          <span className="muted">Lower keeps faces near the top in frame.</span>
        </div>
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-label={`Resize to ${format.name}`}
        onClick={() => run(async () => {
          requireImages(items);
          const out: ResultItem[] = [];
          for (const { file } of items) {
            const image = await loadImage(file);
            const crop = cropRect(image.width, image.height, format.width / format.height, 0.5, focalY / 100);
            const canvas = drawToCanvas(image.bitmap, format.width, format.height, { whiteBackground: true, crop });
            const blob = await canvasToBlob(canvas, 'jpg', 0.92);
            out.push({ name: downloadName(file.name, format.id, 'jpg'), blob, note: `${format.width} x ${format.height} px, ${formatBytes(blob.size)}` });
            image.bitmap.close();
          }
          setResults(out);
        })}>
        {busy ? 'Resizing...' : `Resize to ${format.width} x ${format.height}`}
      </button>
      <ResultList results={results} />
    </div>
  );
}
