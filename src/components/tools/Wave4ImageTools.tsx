'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { downloadName, formatBytes } from '@/lib/fileLogic';
import { canvasToBlob, drawToCanvas, loadImage, type ImageFormat, type LoadedImage } from '@/lib/imageEngine';
import {
  CROP_ASPECTS, FAVICON_SIZES, PASSPORT_SIZES, SOCIAL_FORMATS, aspectRatio, averageRgb,
  borderLayout, buildIco, buildZip, collageLayout, cropRect, describeRgb, faviconHtml, fitRect,
  paletteFromPixels, parseSvgSize, passportSheetLayout, regionRect, rotatedSize, socialFormat,
  watermarkPoint, webManifest,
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
  const move = (index: number, direction: -1 | 1) => setItems((prev) => {
    const next = [...prev];
    const target = index + direction;
    if (target < 0 || target >= next.length) return prev;
    [next[index], next[target]] = [next[target], next[index]];
    return next;
  });
  return { items, results, setResults, onFiles, remove, move };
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

/** Output format picker shared by the image tools. PNG keeps transparency. */
function FormatField({ id, value, onChange }: { id: string; value: ImageFormat; onChange: (f: ImageFormat) => void }) {
  return (
    <div className="field">
      <label htmlFor={id}>Save as</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value as ImageFormat)}>
        <option value="jpg">JPG (smallest for photos)</option>
        <option value="png">PNG (keeps transparency)</option>
        <option value="webp">WebP (small, keeps transparency)</option>
      </select>
    </div>
  );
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
  const [customW, setCustomW] = useState(21);
  const [customH, setCustomH] = useState(9);
  const [format, setFormat] = useState<ImageFormat>('jpg');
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
          <option value="custom">Custom shape (type your own)</option>
        </select>
      </div>
      {aspectId === 'custom' && (
        <div className="field-row">
          <div className="field">
            <label htmlFor="crop-custom-w">Custom width part</label>
            <input id="crop-custom-w" type="number" min={1} max={100} value={customW} onChange={(e) => setCustomW(Number(e.target.value))} />
          </div>
          <div className="field">
            <label htmlFor="crop-custom-h">Custom height part</label>
            <input id="crop-custom-h" type="number" min={1} max={100} value={customH} onChange={(e) => setCustomH(Number(e.target.value))} />
            <span className="muted">For example 21 and 9 for a wide banner shape.</span>
          </div>
        </div>
      )}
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
        <FormatField id="crop-format" value={format} onChange={setFormat} />
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-busy={busy} aria-label="Crop the image"
        onClick={() => run(async () => {
          requireImages(items);
          const image = await loadImage(items[0].file);
          const aspect = aspectId === 'custom'
            ? aspectRatio(customW, customH)
            : CROP_ASPECTS.find((a) => a.id === aspectId)?.ratio || image.width / image.height;
          const crop = cropRect(image.width, image.height, aspect, focalX / 100, focalY / 100, zoom / 100);
          const canvas = drawToCanvas(image.bitmap, crop.sw, crop.sh, { crop, whiteBackground: format === 'jpg' });
          const blob = await canvasToBlob(canvas, format, 0.92);
          setResults([{ name: downloadName(items[0].file.name, 'cropped', format), blob, note: `${image.width} x ${image.height} to ${crop.sw} x ${crop.sh} px, ${formatBytes(blob.size)}` }]);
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
  const [angleMode, setAngleMode] = useState('90');
  const [customAngle, setCustomAngle] = useState(5);
  const [background, setBackground] = useState<'transparent' | 'white' | 'black'>('white');
  const [format, setFormat] = useState<ImageFormat>('jpg');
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
          <select id="rotate-angle" value={angleMode} onChange={(e) => setAngleMode(e.target.value)}>
            <option value="90">90 degrees right</option>
            <option value="270">90 degrees left</option>
            <option value="180">180 degrees (upside down)</option>
            <option value="0">No rotation, flip only</option>
            <option value="custom">Custom angle (straighten a tilted photo)</option>
          </select>
        </div>
        {angleMode === 'custom' && (
          <div className="field">
            <label htmlFor="rotate-custom">Custom angle: {customAngle} degrees</label>
            <input id="rotate-custom" type="range" min={-180} max={180} value={customAngle} aria-label="Custom rotation angle in degrees" onChange={(e) => setCustomAngle(Number(e.target.value))} />
            <span className="muted">Small angles straighten a horizon. Corners are filled with the background below.</span>
          </div>
        )}
        <div className="field">
          <label htmlFor="rotate-bg">Corner background</label>
          <select id="rotate-bg" value={background} onChange={(e) => setBackground(e.target.value as typeof background)}>
            <option value="white">White</option>
            <option value="black">Black</option>
            <option value="transparent">Transparent (PNG or WebP)</option>
          </select>
        </div>
        <FormatField id="rotate-format" value={format} onChange={setFormat} />
        <label className="check"><input type="checkbox" checked={flipH} onChange={(e) => setFlipH(e.target.checked)} /> Flip left to right</label>
        <label className="check"><input type="checkbox" checked={flipV} onChange={(e) => setFlipV(e.target.checked)} /> Flip top to bottom</label>
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-busy={busy} aria-label="Rotate and flip images"
        onClick={() => run(async () => {
          requireImages(items);
          const angle = angleMode === 'custom' ? customAngle : Number(angleMode);
          if (!angle && !flipH && !flipV) throw new Error('Choose a rotation or a flip first.');
          const outFormat: ImageFormat = background === 'transparent' && format === 'jpg' ? 'png' : format;
          const out: ResultItem[] = [];
          for (const { file } of items) {
            const image = await loadImage(file);
            const size = rotatedSize(image.width, image.height, angle);
            const { canvas, ctx } = makeCanvas(size.width, size.height, background === 'white' || outFormat === 'jpg');
            if (background === 'black') { ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, size.width, size.height); }
            ctx.translate(size.width / 2, size.height / 2);
            ctx.rotate(angle * Math.PI / 180);
            ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
            ctx.drawImage(image.bitmap, -image.width / 2, -image.height / 2);
            const blob = await canvasToBlob(canvas, outFormat, 0.92);
            out.push({ name: downloadName(file.name, 'rotated', outFormat), blob, note: `${angle} degrees, ${image.width} x ${image.height} to ${size.width} x ${size.height} px, ${formatBytes(blob.size)}` });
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
  const [style, setStyle] = useState<'plain' | 'outline' | 'pill'>('plain');
  const [rotation, setRotation] = useState(0);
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
            <option value="top-centre">Top centre</option>
            <option value="bottom-centre">Bottom centre</option>
            <option value="middle-left">Middle left</option>
            <option value="middle-right">Middle right</option>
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
        <div className="field">
          <label htmlFor="wm-style">Text style</label>
          <select id="wm-style" value={style} onChange={(e) => setStyle(e.target.value as typeof style)}>
            <option value="plain">Plain text with soft shadow</option>
            <option value="outline">Outlined text (readable on busy photos)</option>
            <option value="pill">Text on a dark label</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="wm-rotation">Tilt: {rotation} degrees</label>
          <input id="wm-rotation" type="range" min={-45} max={45} value={rotation} disabled={tiled} aria-label="Watermark tilt in degrees" onChange={(e) => setRotation(Number(e.target.value))} />
        </div>
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-busy={busy} aria-label="Add watermark to images"
        onClick={() => run(async () => {
          requireImages(items);
          if (!text.trim()) throw new Error('Type the watermark text first.');
          const out: ResultItem[] = [];
          for (const { file } of items) {
            const image = await loadImage(file);
            const { canvas, ctx } = makeCanvas(image.width, image.height, true);
            ctx.drawImage(image.bitmap, 0, 0);
            const fontSize = Math.max(14, Math.round(image.width * sizePct / 100));
            ctx.font = `700 ${fontSize}px system-ui, sans-serif`;
            ctx.globalAlpha = opacity / 100;
            ctx.fillStyle = colour;
            ctx.shadowColor = 'rgba(0,0,0,0.45)';
            ctx.shadowBlur = Math.max(2, fontSize / 12);
            const label = text.trim();
            const textWidth = ctx.measureText(label).width;
            const drawAt = (x: number, y: number) => {
              if (style === 'pill') {
                const padX = fontSize * 0.45; const padY = fontSize * 0.28;
                ctx.save();
                ctx.shadowBlur = 0;
                ctx.fillStyle = 'rgba(11, 42, 74, 0.72)';
                ctx.beginPath();
                ctx.roundRect(x - padX, y - fontSize - padY + fontSize * 0.18, textWidth + padX * 2, fontSize + padY * 2, fontSize * 0.35);
                ctx.fill();
                ctx.restore();
                ctx.fillStyle = colour;
              }
              if (style === 'outline') {
                ctx.save();
                ctx.shadowBlur = 0;
                ctx.lineWidth = Math.max(2, fontSize / 9);
                ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)';
                ctx.strokeText(label, x, y);
                ctx.restore();
                ctx.fillStyle = colour;
              }
              ctx.fillText(label, x, y);
            };
            if (tiled) {
              ctx.save();
              ctx.translate(image.width / 2, image.height / 2);
              ctx.rotate(-Math.PI / 9);
              for (let y = -image.height; y < image.height; y += fontSize * 4) {
                for (let x = -image.width; x < image.width; x += textWidth + fontSize * 3) drawAt(x, y);
              }
              ctx.restore();
            } else {
              const point = watermarkPoint(image.width, image.height, textWidth, fontSize, position, Math.round(image.width * 0.03));
              if (rotation) {
                ctx.save();
                ctx.translate(point.x + textWidth / 2, point.y - fontSize / 2);
                ctx.rotate(rotation * Math.PI / 180);
                drawAt(-textWidth / 2, fontSize / 2);
                ctx.restore();
              } else {
                drawAt(point.x, point.y);
              }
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
  const [frameStyle, setFrameStyle] = useState<'solid' | 'polaroid' | 'double'>('solid');
  const [innerColour, setInnerColour] = useState('#0b2a4a');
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
        <div className="field">
          <label htmlFor="border-style">Frame style</label>
          <select id="border-style" value={frameStyle} onChange={(e) => setFrameStyle(e.target.value as typeof frameStyle)}>
            <option value="solid">Even border all round</option>
            <option value="polaroid">Polaroid (deep space under the photo)</option>
            <option value="double">Double frame (thin inner line)</option>
          </select>
        </div>
        {frameStyle === 'double' && (
          <div className="field">
            <label htmlFor="border-inner-colour">Inner line colour</label>
            <input id="border-inner-colour" type="color" value={innerColour} onChange={(e) => setInnerColour(e.target.value)} />
          </div>
        )}
      </div>
      <p className="muted">Rounded corners save as PNG so the corners stay transparent.</p>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-busy={busy} aria-label="Add border to images"
        onClick={() => run(async () => {
          requireImages(items);
          if (!border && !radius) throw new Error('Move the border or corner slider first.');
          if (frameStyle !== 'solid' && !border) throw new Error('This frame style needs a border width above zero.');
          const out: ResultItem[] = [];
          for (const { file } of items) {
            const image = await loadImage(file);
            const size = borderLayout(image.width, image.height, border, frameStyle);
            const { canvas, ctx } = makeCanvas(size.width, size.height);
            const r = Math.min(radius, size.width / 2, size.height / 2);
            ctx.beginPath();
            ctx.roundRect(0, 0, size.width, size.height, r);
            ctx.clip();
            ctx.fillStyle = colour;
            ctx.fillRect(0, 0, size.width, size.height);
            ctx.drawImage(image.bitmap, size.imageX, size.imageY);
            if (frameStyle === 'double' && size.innerInset) {
              ctx.strokeStyle = innerColour;
              ctx.lineWidth = Math.max(2, Math.round(border / 6));
              const inset = Math.max(2, Math.round(border / 2));
              ctx.strokeRect(inset, inset, size.width - inset * 2, size.height - inset * 2);
            }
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
  const [mode, setMode] = useState<'blur' | 'pixelate' | 'black' | 'white'>('blur');
  const [shape, setShape] = useState<'rectangle' | 'ellipse'>('rectangle');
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
            <option value="black">Solid black box (strongest hiding)</option>
            <option value="white">Solid white box</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="blur-shape">Area shape</label>
          <select id="blur-shape" value={shape} onChange={(e) => setShape(e.target.value as typeof shape)}>
            <option value="rectangle">Rectangle</option>
            <option value="ellipse">Ellipse (good for faces)</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="blur-strength">Strength: {strength}</label>
          <input id="blur-strength" type="range" min={4} max={60} value={strength} disabled={mode === 'black' || mode === 'white'} aria-label="Blur strength" onChange={(e) => setStrength(Number(e.target.value))} />
        </div>
      </div>
      <div className="field-row">
        {slider('blur-x', 'Area left to right', x, setX)}
        {slider('blur-y', 'Area top to bottom', y, setY)}
        {slider('blur-w', 'Area width', w, setW)}
        {slider('blur-h', 'Area height', h, setH)}
      </div>
      <p className="muted" id="blur-hint">The sliders place the hidden area. Check the result before sharing. For anything sensitive, a solid box hides more than blur, which can sometimes be partly reversed.</p>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-busy={busy} aria-label="Blur the selected area"
        onClick={() => run(async () => {
          requireImages(items);
          const image = await loadImage(items[0].file);
          const region = regionRect(image.width, image.height, x, y, w, h);
          const { canvas, ctx } = makeCanvas(image.width, image.height, true);
          ctx.drawImage(image.bitmap, 0, 0);
          const clipArea = () => {
            ctx.beginPath();
            if (shape === 'ellipse') {
              ctx.ellipse(region.x + region.width / 2, region.y + region.height / 2, region.width / 2, region.height / 2, 0, 0, Math.PI * 2);
            } else {
              ctx.rect(region.x, region.y, region.width, region.height);
            }
            ctx.clip();
          };
          let effect: 'blur' | 'pixelate' | 'black' | 'white' = mode;
          if (mode === 'black' || mode === 'white') {
            ctx.save();
            clipArea();
            ctx.fillStyle = mode === 'black' ? '#000000' : '#ffffff';
            ctx.fillRect(region.x, region.y, region.width, region.height);
            ctx.restore();
          }
          if (mode === 'blur') {
            const pad = strength * 2;
            const patch = makeCanvas(region.width + pad * 2, region.height + pad * 2);
            patch.ctx.filter = `blur(${strength}px)`;
            if (!patch.ctx.filter || patch.ctx.filter === 'none') {
              effect = 'pixelate'; // Safari < 18 has no canvas filter; never leave the area readable
            } else {
            patch.ctx.drawImage(image.bitmap, region.x - pad, region.y - pad, region.width + pad * 2, region.height + pad * 2, 0, 0, patch.canvas.width, patch.canvas.height);
            ctx.save();
            clipArea();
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
            ctx.save();
            clipArea();
            ctx.drawImage(small.canvas, region.x, region.y, region.width, region.height);
            ctx.restore();
          }
          const blob = await canvasToBlob(canvas, 'jpg', 0.92);
          const effectName = effect === 'blur' ? 'Blurred'
            : effect === 'black' ? 'Covered with a black box'
            : effect === 'white' ? 'Covered with a white box'
            : mode === 'blur' ? 'Pixelated (this browser cannot blur, so the area was pixelated instead)' : 'Pixelated';
          setResults([{ name: downloadName(items[0].file.name, effect === 'blur' ? 'blurred' : effect === 'pixelate' ? 'pixelated' : 'covered', 'jpg'), blob, note: `${effectName} ${shape} area ${region.width} x ${region.height} px, ${formatBytes(blob.size)}` }]);
          image.bitmap.close();
        })}>
        {busy ? 'Working...' : mode === 'blur' ? 'Blur this area' : mode === 'pixelate' ? 'Pixelate this area' : 'Cover this area'}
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
  const [focalX, setFocalX] = useState(50);
  const [output, setOutput] = useState<'both' | 'single' | 'sheet'>('both');
  const [paper, setPaper] = useState<'a4' | 'letter'>('a4');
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
          <select id="passport-copies" value={copies} disabled={output === 'single'} onChange={(e) => setCopies(Number(e.target.value))}>
            {[4, 6, 8, 9, 12].map((n) => <option key={n} value={n}>{n} copies</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="passport-kb">Single photo under (KB)</label>
          <input id="passport-kb" type="number" min={10} max={2048} value={targetKb} disabled={output === 'sheet'} onChange={(e) => setTargetKb(Number(e.target.value))} />
        </div>
        <div className="field">
          <label htmlFor="passport-y">Face position up and down: {focalY}%</label>
          <input id="passport-y" type="range" min={0} max={100} value={focalY} aria-label="Vertical face position" onChange={(e) => setFocalY(Number(e.target.value))} />
          <span className="muted">Lower keeps more of the top of the head.</span>
        </div>
        <div className="field">
          <label htmlFor="passport-x">Face position left to right: {focalX}%</label>
          <input id="passport-x" type="range" min={0} max={100} value={focalX} aria-label="Horizontal face position" onChange={(e) => setFocalX(Number(e.target.value))} />
        </div>
        <div className="field">
          <label htmlFor="passport-output">What to make</label>
          <select id="passport-output" value={output} onChange={(e) => setOutput(e.target.value as typeof output)}>
            <option value="both">Single photo and printable sheet</option>
            <option value="single">Single photo only (for online forms)</option>
            <option value="sheet">Printable sheet only</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="passport-paper">Sheet paper</label>
          <select id="passport-paper" value={paper} disabled={output === 'single'} onChange={(e) => setPaper(e.target.value as typeof paper)}>
            <option value="a4">A4</option>
            <option value="letter">US Letter</option>
          </select>
        </div>
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-busy={busy} aria-label="Make passport photos"
        onClick={() => run(async () => {
          requireImages(items);
          if (!(targetKb >= 10 && targetKb <= 2048)) throw new Error('Choose a single-photo size limit between 10 and 2048 KB.');
          const image = await loadImage(items[0].file);
          const crop = cropRect(image.width, image.height, size.width / size.height, focalX / 100, focalY / 100);
          const single = drawToCanvas(image.bitmap, size.width, size.height, { whiteBackground: true, crop });
          const out: ResultItem[] = [];
          if (output !== 'sheet') {
            const singleBlob = await fitBlob(single, targetKb);
            out.push({ name: downloadName(items[0].file.name, `passport-${size.width}x${size.height}`, 'jpg'), blob: singleBlob, note: `Single photo ${size.width} x ${size.height} px, ${formatBytes(singleBlob.size)}${singleBlob.size <= targetKb * 1024 ? `, under ${targetKb} KB` : `, still over ${targetKb} KB`}` });
          }
          if (output !== 'single') {
            const [sheetW, sheetH] = paper === 'letter' ? [2550, 3300] : [2480, 3508];
            const layout = passportSheetLayout(size.width, size.height, copies, sheetW, sheetH);
            const sheet = makeCanvas(layout.sheetW, layout.sheetH, true);
            sheet.ctx.strokeStyle = '#d7dee6';
            for (const pos of layout.positions) {
              sheet.ctx.drawImage(single, pos.x, pos.y);
              sheet.ctx.strokeRect(pos.x, pos.y, size.width, size.height);
            }
            const sheetBlob = await canvasToBlob(sheet.canvas, 'jpg', 0.92);
            out.push({ name: downloadName(items[0].file.name, `passport-sheet-${copies}`, 'jpg'), blob: sheetBlob, note: `Printable ${paper === 'letter' ? 'US Letter' : 'A4'} sheet, ${copies} copies at 300 dpi, ${formatBytes(sheetBlob.size)}` });
          }
          setResults(out);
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
  const [fitMode, setFitMode] = useState<'fit' | 'fill' | 'stretch'>('fit');
  const [background, setBackground] = useState<'white' | 'transparent'>('white');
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
        <label className="check"><input type="checkbox" checked={clean} onChange={(e) => setClean(e.target.checked)} /> Clean the paper background</label>
        <div className="field">
          <label htmlFor="sig-fit">How the signature fills the box</label>
          <select id="sig-fit" value={fitMode} onChange={(e) => setFitMode(e.target.value as typeof fitMode)}>
            <option value="fit">Fit whole signature (no cropping)</option>
            <option value="fill">Fill the box (edges may crop)</option>
            <option value="stretch">Stretch to the box exactly</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="sig-bg">Background</label>
          <select id="sig-bg" value={background} onChange={(e) => setBackground(e.target.value as typeof background)}>
            <option value="white">White JPG (for forms)</option>
            <option value="transparent">Transparent PNG (place over documents)</option>
          </select>
          <span className="muted">{background === 'transparent' ? 'Paper becomes see-through, ink stays. PNG size cannot be squeezed to a KB limit as tightly as JPG.' : 'Best when a form asks for an exact size in KB.'}</span>
        </div>
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-busy={busy} aria-label="Resize the signature"
        onClick={() => run(async () => {
          requireImages(items);
          if (!Number.isInteger(width) || !Number.isInteger(height) || !(width >= 50 && width <= 2000) || !(height >= 20 && height <= 1000)) throw new Error('Enter a width between 50 and 2000 px and a height between 20 and 1000 px.');
          if (!(targetKb >= 5)) throw new Error('Choose a size limit of at least 5 KB.');
          const image = await loadImage(items[0].file);
          const { canvas, ctx } = makeCanvas(width, height, background === 'white');
          const rect = fitRect(image.width, image.height, width, height, fitMode === 'fill' ? 'cover' : fitMode);
          ctx.drawImage(image.bitmap, rect.x, rect.y, rect.width, rect.height);
          if (clean || background === 'transparent') {
            const data = ctx.getImageData(0, 0, width, height);
            for (let i = 0; i < data.data.length; i += 4) {
              const lum = 0.299 * data.data[i] + 0.587 * data.data[i + 1] + 0.114 * data.data[i + 2];
              if (background === 'transparent') {
                // Pixels outside the fitted signature (or already clear in the
                // source) must stay clear, not become opaque black ink.
                if (data.data[i + 3] < 16) { data.data[i + 3] = 0; continue; }
                // Paper (bright) fades to see-through; ink (dark) stays solid.
                data.data[i + 3] = Math.round(255 * Math.min(1, Math.max(0, (235 - lum) / 90)));
              } else if (lum > 205) { data.data[i] = 255; data.data[i + 1] = 255; data.data[i + 2] = 255; }
              else if (lum > 150) {
                const lift = (lum - 150) / 55;
                data.data[i] += (255 - data.data[i]) * lift * 0.7;
                data.data[i + 1] += (255 - data.data[i + 1]) * lift * 0.7;
                data.data[i + 2] += (255 - data.data[i + 2]) * lift * 0.7;
              }
            }
            ctx.putImageData(data, 0, 0);
          }
          const outFormat: ImageFormat = background === 'transparent' ? 'png' : 'jpg';
          const blob = outFormat === 'png' ? await canvasToBlob(canvas, 'png') : await fitBlob(canvas, targetKb);
          setResults([{ name: downloadName(items[0].file.name, `signature-${width}x${height}`, outFormat), blob, note: `${width} x ${height} px ${outFormat.toUpperCase()}, ${formatBytes(blob.size)}${blob.size <= targetKb * 1024 ? `, under ${targetKb} KB` : `, still over ${targetKb} KB`}` }]);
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
  const [quality, setQuality] = useState(95);
  const [maxSide, setMaxSide] = useState(0);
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
          <option value="webp">WebP</option>
        </select>
        <span className="muted">
          Honest note: the photo is re-saved from its pixels, so EXIF camera and GPS data, timestamps and
          thumbnails do not carry over. The picture itself looks the same. JPG re-saving can soften quality a
          little, choose PNG if that matters.
        </span>
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor="meta-quality">Quality: {quality}%</label>
          <input id="meta-quality" type="range" min={50} max={100} value={quality} disabled={format === 'png'} aria-label="Output quality" onChange={(e) => setQuality(Number(e.target.value))} />
          <span className="muted">{format === 'png' ? 'PNG is lossless, so quality does not apply.' : 'Higher keeps more detail and a bigger file.'}</span>
        </div>
        <div className="field">
          <label htmlFor="meta-max-side">Also shrink the longest side to</label>
          <select id="meta-max-side" value={maxSide} onChange={(e) => setMaxSide(Number(e.target.value))}>
            <option value={0}>Keep original size</option>
            <option value={2048}>2048 px maximum</option>
            <option value={1600}>1600 px maximum</option>
            <option value={1024}>1024 px maximum</option>
          </select>
        </div>
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-busy={busy} aria-label="Remove image metadata"
        onClick={() => run(async () => {
          requireImages(items);
          const out: ResultItem[] = [];
          for (const { file } of items) {
            const image = await loadImage(file);
            const scale = maxSide && Math.max(image.width, image.height) > maxSide
              ? maxSide / Math.max(image.width, image.height) : 1;
            const outW = Math.max(1, Math.round(image.width * scale));
            const outH = Math.max(1, Math.round(image.height * scale));
            const canvas = drawToCanvas(image.bitmap, outW, outH, { whiteBackground: format === 'jpg' });
            const blob = await canvasToBlob(canvas, format, quality / 100);
            out.push({ name: downloadName(file.name, 'clean', format), blob, note: `${outW} x ${outH} px, ${formatBytes(file.size)} to ${formatBytes(blob.size)}, metadata removed` });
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
  const [sampleSize, setSampleSize] = useState(1);
  const [pickX, setPickX] = useState(50);
  const [pickY, setPickY] = useState(50);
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

  const pickAt = (xPct: number, yPct: number) => run(async () => {
    const canvas = canvasRef.current;
    if (!canvas || !items.length || !canvas.width) throw new Error('Add an image first.');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Your browser could not read that colour.');
    const px = Math.min(canvas.width - 1, Math.max(0, Math.floor(xPct / 100 * canvas.width)));
    const py = Math.min(canvas.height - 1, Math.max(0, Math.floor(yPct / 100 * canvas.height)));
    const half = Math.floor(sampleSize / 2);
    const x0 = Math.max(0, px - half); const y0 = Math.max(0, py - half);
    const w = Math.min(sampleSize, canvas.width - x0); const h = Math.min(sampleSize, canvas.height - y0);
    const data = ctx.getImageData(x0, y0, w, h).data;
    setPickedColour(sampleSize === 1 ? describeRgb(data[0], data[1], data[2]) : averageRgb(data));
  });

  return (
    <div className="tool">
      <FileDrop label="Add an image to pick colours from" accept={IMAGE_ACCEPT} hint="Tap or click any point, use the position sliders, or copy a colour from the palette below." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      {items.length > 0 && (
      <canvas
        ref={canvasRef} className="tool-preview" role="img" tabIndex={0}
        aria-label="Your image. Click a point to pick its colour, or focus here and use the arrow keys to move the pick point."
        aria-describedby="colour-picker-keys"
        onClick={(e) => {
          const canvas = canvasRef.current;
          if (!canvas) return;
          const rect = canvas.getBoundingClientRect();
          const xPct = Math.round((e.clientX - rect.left) / rect.width * 100);
          const yPct = Math.round((e.clientY - rect.top) / rect.height * 100);
          setPickX(Math.min(100, Math.max(0, xPct)));
          setPickY(Math.min(100, Math.max(0, yPct)));
          pickAt(xPct, yPct);
        }}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 10 : 2;
          let nextX = pickX; let nextY = pickY;
          if (e.key === 'ArrowLeft') nextX = Math.max(0, pickX - step);
          else if (e.key === 'ArrowRight') nextX = Math.min(100, pickX + step);
          else if (e.key === 'ArrowUp') nextY = Math.max(0, pickY - step);
          else if (e.key === 'ArrowDown') nextY = Math.min(100, pickY + step);
          else return;
          e.preventDefault();
          setPickX(nextX); setPickY(nextY);
          pickAt(nextX, nextY);
        }}
      />
      )}
      <p className="muted" id="colour-picker-keys">Keyboard: focus the image and press arrow keys to move the pick point (hold Shift for bigger steps), or use the sliders below.</p>
      <div className="field-row">
        <div className="field">
          <label htmlFor="colour-x">Pick point left to right: {pickX}%</label>
          <input id="colour-x" type="range" min={0} max={100} value={pickX} aria-label="Pick point horizontal position" onChange={(e) => setPickX(Number(e.target.value))} />
        </div>
        <div className="field">
          <label htmlFor="colour-y">Pick point top to bottom: {pickY}%</label>
          <input id="colour-y" type="range" min={0} max={100} value={pickY} aria-label="Pick point vertical position" onChange={(e) => setPickY(Number(e.target.value))} />
        </div>
        <div className="field">
          <label htmlFor="colour-sample">Sample size</label>
          <select id="colour-sample" value={sampleSize} onChange={(e) => setSampleSize(Number(e.target.value))}>
            <option value={1}>Single pixel (exact)</option>
            <option value={3}>3 x 3 average</option>
            <option value={5}>5 x 5 average</option>
            <option value={9}>9 x 9 average (smooths photo noise)</option>
          </select>
        </div>
      </div>
      <button type="button" className="btn" disabled={busy} aria-busy={busy} aria-label="Pick the colour at the chosen position" onClick={() => pickAt(pickX, pickY)}>
        {busy ? 'Reading colour...' : 'Pick colour at this position'}
      </button>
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
          <CopyButton text={pickedColour.rgb} label={`Copy ${pickedColour.rgb}`} />
          <CopyButton text={pickedColour.hsl} label={`Copy ${pickedColour.hsl}`} />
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
  const [fitMode, setFitMode] = useState<'cover' | 'contain'>('cover');
  const [background, setBackground] = useState<'transparent' | 'white' | 'custom'>('transparent');
  const [bgColour, setBgColour] = useState('#0b2a4a');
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
        <div className="field">
          <label htmlFor="favicon-fit">How the logo fills the square</label>
          <select id="favicon-fit" value={fitMode} onChange={(e) => setFitMode(e.target.value as typeof fitMode)}>
            <option value="cover">Fill the square (edges may crop)</option>
            <option value="contain">Fit whole logo (nothing cropped)</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="favicon-bg">Background</label>
          <select id="favicon-bg" value={background} onChange={(e) => setBackground(e.target.value as typeof background)}>
            <option value="transparent">Transparent</option>
            <option value="white">White</option>
            <option value="custom">My brand colour</option>
          </select>
        </div>
        {background === 'custom' && (
          <div className="field">
            <label htmlFor="favicon-bg-colour">Background colour</label>
            <input id="favicon-bg-colour" type="color" value={bgColour} onChange={(e) => setBgColour(e.target.value)} />
          </div>
        )}
      </div>
      <p className="muted">The ZIP holds favicon.ico, PNG icons from 16 to 512 px, an Apple touch icon, site.webmanifest and the HTML to paste into your page head.</p>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-busy={busy} aria-label="Generate favicon package"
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
            if (background !== 'transparent') {
              ctx.fillStyle = background === 'white' ? '#ffffff' : bgColour;
              ctx.fillRect(0, 0, size, size);
            }
            const inner = Math.max(1, Math.round(size * (1 - padding / 50)));
            const offset = Math.round((size - inner) / 2);
            if (fitMode === 'cover') {
              drawCover(ctx, image, offset, offset, inner, inner);
            } else {
              const rect = fitRect(image.width, image.height, inner, inner, 'contain');
              ctx.drawImage(image.bitmap, offset + rect.x, offset + rect.y, rect.width, rect.height);
            }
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
  const { items, results, setResults, onFiles, remove, move } = useImages(true);
  const [columns, setColumns] = useState(3);
  const [gap, setGap] = useState(12);
  const [shape, setShape] = useState('square');
  const [colour, setColour] = useState('#ffffff');
  const [layoutMode, setLayoutMode] = useState<'grid' | 'strip-h' | 'strip-v'>('grid');
  const [fitMode, setFitMode] = useState<'cover' | 'contain'>('cover');
  const [cellSize, setCellSize] = useState(600);
  const { busy, error, run } = useBusy();
  return (
    <div className="tool">
      <FileDrop label="Add photos for your collage" accept={IMAGE_ACCEPT} multiple hint="Two or more photos, arranged in a clean grid." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} onMove={move} />
      <p className="muted">Use the Up and Down buttons beside each photo to change the order in the collage.</p>
      <div className="field-row">
        <div className="field">
          <label htmlFor="collage-layout">Layout</label>
          <select id="collage-layout" value={layoutMode} onChange={(e) => setLayoutMode(e.target.value as typeof layoutMode)}>
            <option value="grid">Grid</option>
            <option value="strip-h">One row across</option>
            <option value="strip-v">One column down</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="collage-cols">Columns</label>
          <select id="collage-cols" value={columns} disabled={layoutMode !== 'grid'} onChange={(e) => setColumns(Number(e.target.value))}>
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
        <div className="field">
          <label htmlFor="collage-fit">How photos fill their cell</label>
          <select id="collage-fit" value={fitMode} onChange={(e) => setFitMode(e.target.value as typeof fitMode)}>
            <option value="cover">Fill the cell (edges may crop)</option>
            <option value="contain">Fit whole photo (background shows)</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="collage-cell">Photo size in the collage</label>
          <select id="collage-cell" value={cellSize} onChange={(e) => setCellSize(Number(e.target.value))}>
            <option value={400}>400 px cells (smaller file)</option>
            <option value={600}>600 px cells</option>
            <option value={900}>900 px cells (sharper, bigger file)</option>
          </select>
        </div>
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-busy={busy} aria-label="Make the collage"
        onClick={() => run(async () => {
          requireImages(items, 2);
          const cellW = cellSize;
          const cellH = Math.round(cellSize * (shape === 'portrait' ? 1.25 : shape === 'wide' ? 9 / 16 : 1));
          const effectiveColumns = layoutMode === 'strip-h' ? items.length : layoutMode === 'strip-v' ? 1 : columns;
          const layout = collageLayout(items.length, effectiveColumns, cellW, cellH, gap);
          if (layout.width > 12000 || layout.height > 12000) {
            throw new Error('That collage would be over 12000 px on a side. Choose smaller cells or fewer photos in one row.');
          }
          const { canvas, ctx } = makeCanvas(layout.width, layout.height);
          ctx.fillStyle = colour;
          ctx.fillRect(0, 0, layout.width, layout.height);
          for (const [i, { file }] of items.entries()) {
            const image = await loadImage(file);
            const pos = layout.positions[i];
            if (fitMode === 'cover') {
              drawCover(ctx, image, pos.x, pos.y, cellW, cellH);
            } else {
              const rect = fitRect(image.width, image.height, cellW, cellH, 'contain');
              ctx.drawImage(image.bitmap, pos.x + rect.x, pos.y + rect.y, rect.width, rect.height);
            }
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
  const [sizeBy, setSizeBy] = useState<'width' | 'height'>('width');
  const [format, setFormat] = useState<ImageFormat>('png');
  const [background, setBackground] = useState<'transparent' | 'white' | 'custom'>('transparent');
  const [bgColour, setBgColour] = useState('#ffffff');
  const { busy, error, run } = useBusy();
  return (
    <div className="tool">
      <FileDrop label="Add an SVG file" accept="image/svg+xml,.svg" hint="Convert a logo or icon to a crisp PNG, JPG or WebP at any size." onFiles={onFiles} />
      <FileList items={items} onRemove={remove} />
      <div className="field-row">
        <div className="field">
          <label htmlFor="svg-size-by">Set the size by</label>
          <select id="svg-size-by" value={sizeBy} onChange={(e) => setSizeBy(e.target.value as typeof sizeBy)}>
            <option value="width">Width</option>
            <option value="height">Height</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="svg-width">{sizeBy === 'width' ? 'Output width (px)' : 'Output height (px)'}</label>
          <input id="svg-width" type="number" min={16} max={8192} value={width} onChange={(e) => setWidth(Number(e.target.value))} />
          <span className="muted">The other side follows the SVG shape automatically.</span>
        </div>
        <FormatField id="svg-format" value={format} onChange={setFormat} />
        <div className="field">
          <label htmlFor="svg-bg">Background</label>
          <select id="svg-bg" value={background} onChange={(e) => setBackground(e.target.value as typeof background)}>
            <option value="transparent">Transparent</option>
            <option value="white">White</option>
            <option value="custom">My colour</option>
          </select>
          {format === 'jpg' && background === 'transparent' && (
            <span className="muted">JPG cannot be transparent, so white will be used.</span>
          )}
        </div>
        {background === 'custom' && (
          <div className="field">
            <label htmlFor="svg-bg-colour">Background colour</label>
            <input id="svg-bg-colour" type="color" value={bgColour} onChange={(e) => setBgColour(e.target.value)} />
          </div>
        )}
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-busy={busy} aria-label="Convert SVG to PNG"
        onClick={() => run(async () => {
          requireImages(items);
          if (!Number.isInteger(width) || !(width >= 16 && width <= 8192)) throw new Error(`Enter a whole-number ${sizeBy} between 16 and 8192 pixels.`);
          const file = items[0].file;
          const text = await file.text();
          if (!/<svg[\s>]/i.test(text)) throw new Error(`"${file.name}" does not look like an SVG file.`);
          const { ratio } = parseSvgSize(text);
          const outW = sizeBy === 'width' ? width : Math.max(1, Math.round(width / ratio));
          const height = sizeBy === 'width' ? Math.max(1, Math.round(width * ratio)) : width;
          if (outW > 8192 || height > 8192) {
            throw new Error(`That would make a ${outW} x ${height} px image, over the 8192 px limit. Choose a smaller size.`);
          }
          const url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }));
          try {
            const img = new Image();
            await new Promise<void>((resolve, reject) => {
              img.onload = () => resolve();
              img.onerror = () => reject(new Error('This SVG could not be drawn. It may reference outside files, which browsers block for safety.'));
              img.src = url;
            });
            const fill = background === 'custom' ? bgColour
              : background === 'white' || format === 'jpg' ? '#ffffff' : '';
            const { canvas, ctx } = makeCanvas(outW, height);
            if (fill) { ctx.fillStyle = fill; ctx.fillRect(0, 0, outW, height); }
            ctx.drawImage(img, 0, 0, outW, height);
            const blob = await canvasToBlob(canvas, format, 0.92);
            setResults([{ name: downloadName(file.name, `${outW}x${height}`, format), blob, note: `${outW} x ${height} px ${format.toUpperCase()}, ${formatBytes(blob.size)}` }]);
          } finally { URL.revokeObjectURL(url); }
        })}>
        {busy ? 'Converting...' : `Convert to ${format.toUpperCase()}`}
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
  const [focalX, setFocalX] = useState(50);
  const [fitMode, setFitMode] = useState<'crop' | 'pad' | 'blur-pad'>('crop');
  const [padColour, setPadColour] = useState('#ffffff');
  const [outFormat, setOutFormat] = useState<ImageFormat>('jpg');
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
          <label htmlFor="social-fit">How the image fills the size</label>
          <select id="social-fit" value={fitMode} onChange={(e) => setFitMode(e.target.value as typeof fitMode)}>
            <option value="crop">Crop to fill (no empty space)</option>
            <option value="pad">Fit whole image on a colour background</option>
            <option value="blur-pad">Fit whole image on a blurred background</option>
          </select>
        </div>
        {fitMode === 'pad' && (
          <div className="field">
            <label htmlFor="social-pad-colour">Background colour</label>
            <input id="social-pad-colour" type="color" value={padColour} onChange={(e) => setPadColour(e.target.value)} />
          </div>
        )}
        <div className="field">
          <label htmlFor="social-x">Horizontal position: {focalX}%</label>
          <input id="social-x" type="range" min={0} max={100} value={focalX} disabled={fitMode !== 'crop'} aria-label="Horizontal crop position" onChange={(e) => setFocalX(Number(e.target.value))} />
        </div>
        <div className="field">
          <label htmlFor="social-y">Vertical position: {focalY}%</label>
          <input id="social-y" type="range" min={0} max={100} value={focalY} disabled={fitMode !== 'crop'} aria-label="Vertical crop position" onChange={(e) => setFocalY(Number(e.target.value))} />
          <span className="muted">Lower keeps faces near the top in frame. Position applies to crop mode.</span>
        </div>
        <FormatField id="social-out-format" value={outFormat} onChange={setOutFormat} />
      </div>
      <ErrorBox message={error} />
      <button type="button" className="btn" disabled={busy} aria-busy={busy} aria-label={`Resize to ${format.name}`}
        onClick={() => run(async () => {
          requireImages(items);
          const out: ResultItem[] = [];
          for (const { file } of items) {
            const image = await loadImage(file);
            let canvas: HTMLCanvasElement;
            if (fitMode === 'crop') {
              const crop = cropRect(image.width, image.height, format.width / format.height, focalX / 100, focalY / 100);
              canvas = drawToCanvas(image.bitmap, format.width, format.height, { whiteBackground: outFormat === 'jpg', crop });
            } else {
              const made = makeCanvas(format.width, format.height);
              canvas = made.canvas;
              const { ctx } = made;
              if (fitMode === 'pad') {
                ctx.fillStyle = padColour;
                ctx.fillRect(0, 0, format.width, format.height);
              } else {
                // Blurred backdrop: the same photo, cover-cropped, blurred and
                // darkened. If this browser has no canvas filter, the darkened
                // cover still fills the frame honestly.
                const cover = fitRect(image.width, image.height, format.width, format.height, 'cover');
                ctx.save();
                ctx.filter = 'blur(40px) brightness(0.75)';
                const blurSupported = !!ctx.filter && ctx.filter !== 'none';
                ctx.drawImage(image.bitmap, cover.x - 60, cover.y - 60, cover.width + 120, cover.height + 120);
                ctx.restore();
                if (!blurSupported) {
                  ctx.fillStyle = 'rgba(11, 42, 74, 0.35)';
                  ctx.fillRect(0, 0, format.width, format.height);
                }
              }
              const rect = fitRect(image.width, image.height, format.width, format.height, 'contain');
              ctx.drawImage(image.bitmap, rect.x, rect.y, rect.width, rect.height);
            }
            const blob = await canvasToBlob(canvas, outFormat, 0.92);
            out.push({ name: downloadName(file.name, format.id, outFormat), blob, note: `${format.width} x ${format.height} px, ${fitMode === 'crop' ? 'cropped to fill' : fitMode === 'pad' ? 'whole image on colour background' : 'whole image on blurred background'}, ${formatBytes(blob.size)}` });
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
