'use client';
// Remove Solid Background: plain-colour background to transparent PNG.
// This is deliberately NOT an AI background remover. It matches one solid
// colour (product photos, logos, screenshots) with tolerance and feather,
// entirely on the device. The AI Background Remover stays in testing.
import { useCallback, useEffect, useRef, useState } from 'react';
import { FileDrop, ResultList, useBusy, type ResultItem } from './fileShared';
import { canvasToBlob, drawToCanvas, loadImage, type LoadedImage } from '@/lib/imageEngine';
import {
  cornerColour, hexToRgb, removeSolidBackground, rgbToHex, type Rgb,
} from '@/lib/solidBgLogic';

export function RemoveSolidBackground() {
  const [image, setImage] = useState<LoadedImage | null>(null);
  const [fileName, setFileName] = useState('image');
  const [target, setTarget] = useState<Rgb>({ r: 255, g: 255, b: 255 });
  const [tolerance, setTolerance] = useState(18);
  const [feather, setFeather] = useState(12);
  const [output, setOutput] = useState<'transparent' | 'white'>('transparent');
  const [results, setResults] = useState<ResultItem[]>([]);
  const [note, setNote] = useState('');
  const previewRef = useRef<HTMLCanvasElement>(null);
  const pixelsRef = useRef<{ data: Uint8ClampedArray; width: number; height: number } | null>(null);
  const { busy, error, setError, run } = useBusy();

  const drawPreview = useCallback((img: LoadedImage) => {
    const canvas = previewRef.current;
    if (!canvas) return;
    const scale = Math.min(1, 640 / img.width);
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.drawImage(img.bitmap, 0, 0, canvas.width, canvas.height);
  }, []);

  useEffect(() => { if (image) drawPreview(image); }, [image, drawPreview]);

  const onFiles = useCallback((files: File[]) => {
    const file = files[0];
    if (!file) return;
    void run(async () => {
      const img = await loadImage(file);
      const full = drawToCanvas(img.bitmap, img.width, img.height);
      const ctx = full.getContext('2d');
      if (!ctx) throw new Error('Your browser could not read this image. Please try again.');
      const pixels = ctx.getImageData(0, 0, img.width, img.height);
      pixelsRef.current = { data: pixels.data, width: img.width, height: img.height };
      setImage(img);
      setFileName(file.name.replace(/\.[^.]+$/, '') || 'image');
      setResults([]);
      try {
        const corner = cornerColour(pixels.data, img.width, img.height);
        setTarget(corner);
        setNote(`Background colour picked from the corners: ${rgbToHex(corner)}. Click the background in the preview to change it.`);
      } catch {
        setNote('Click the background in the preview to pick its colour.');
      }
    });
  }, [run]);

  const pickColour = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = previewRef.current;
    const pixels = pixelsRef.current;
    if (!canvas || !pixels) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.min(pixels.width - 1, Math.max(0, Math.floor(((e.clientX - rect.left) / rect.width) * pixels.width)));
    const y = Math.min(pixels.height - 1, Math.max(0, Math.floor(((e.clientY - rect.top) / rect.height) * pixels.height)));
    const i = (y * pixels.width + x) * 4;
    const picked = { r: pixels.data[i], g: pixels.data[i + 1], b: pixels.data[i + 2] };
    setTarget(picked);
    setNote(`Background colour: ${rgbToHex(picked)}. Now adjust tolerance if needed and remove the background.`);
  };

  const apply = () => {
    const pixels = pixelsRef.current;
    if (!pixels) { setError('Add an image first.'); return; }
    void run(async () => {
      const result = removeSolidBackground(pixels.data, pixels.width, pixels.height, {
        target, tolerance, feather, output,
      });
      const canvas = document.createElement('canvas');
      canvas.width = pixels.width;
      canvas.height = pixels.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Your browser could not prepare the result. Please try again.');
      ctx.putImageData(new ImageData(result.data, pixels.width, pixels.height), 0, 0);
      const blob = await canvasToBlob(canvas, 'png');
      setResults([{
        name: `${fileName}-${output === 'white' ? 'white-background' : 'transparent'}.png`,
        blob,
        note: `${pixels.width} x ${pixels.height} PNG, ${result.removedPercent}% of pixels removed`,
      }]);
      setNote(result.removedPercent < 1
        ? 'Almost nothing matched that colour. Click the background in the preview, or raise the tolerance.'
        : `Removed ${result.removedPercent}% of the image as background. If edges look rough, raise feather a little.`);
    });
  };

  return (
    <div className="tool">
      <p className="muted">
        For product photos, logos and screenshots on a plain, solid background. This is not an
        AI background remover and cannot cut a person out of a busy photo. It matches one solid
        colour and makes it transparent, free, with no sign-up.
      </p>
      <FileDrop
        label="Add an image with a solid background"
        accept="image/*"
        hint="JPG, PNG or WebP. Best on a plain white or single-colour background."
        onFiles={onFiles}
      />
      {image && (
        <>
          <div className="field">
            <label htmlFor="solid-bg-preview">Preview. Click the background to pick its colour.</label>
            <canvas
              id="solid-bg-preview"
              ref={previewRef}
              className="tool-preview solid-bg-preview"
              onClick={pickColour}
              role="img"
              aria-label="Image preview. Click the background area to pick the colour to remove."
            />
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="solid-bg-colour">Background colour</label>
              <input
                id="solid-bg-colour"
                type="color"
                value={rgbToHex(target)}
                onChange={(e) => setTarget(hexToRgb(e.target.value))}
              />
            </div>
            <div className="field">
              <label htmlFor="solid-bg-tolerance">Tolerance: {tolerance}</label>
              <input
                id="solid-bg-tolerance"
                type="range" min={0} max={60} value={tolerance}
                onChange={(e) => setTolerance(Number(e.target.value))}
              />
            </div>
            <div className="field">
              <label htmlFor="solid-bg-feather">Edge feather: {feather}</label>
              <input
                id="solid-bg-feather"
                type="range" min={0} max={40} value={feather}
                onChange={(e) => setFeather(Number(e.target.value))}
              />
            </div>
            <div className="field">
              <label htmlFor="solid-bg-output">Result background</label>
              <select
                id="solid-bg-output"
                value={output}
                onChange={(e) => setOutput(e.target.value as 'transparent' | 'white')}
              >
                <option value="transparent">Transparent (PNG)</option>
                <option value="white">White</option>
              </select>
            </div>
          </div>
          <div className="tool-actions">
            <button type="button" className="btn" disabled={busy} aria-label="Remove the solid background" onClick={apply}>
              {busy ? 'Working...' : 'Remove background'}
            </button>
          </div>
        </>
      )}
      {note && <p className="muted" aria-live="polite">{note}</p>}
      {error && <p className="tool-error" role="alert">{error}</p>}
      <ResultList results={results} />
    </div>
  );
}
