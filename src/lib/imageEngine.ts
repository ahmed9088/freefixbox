// Canvas image engine. Browser only, imported by image tool components.
import { fitToTargetBytes } from './fileLogic';

export type ImageFormat = 'jpg' | 'png' | 'webp';
export const FORMAT_MIME: Record<ImageFormat, string> = {
  jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
};

export interface LoadedImage { bitmap: ImageBitmap; width: number; height: number }

export async function loadImage(file: File): Promise<LoadedImage> {
  if (!file.type.startsWith('image/')) {
    throw new Error(`"${file.name}" is not an image. Choose a JPG, PNG or WebP image.`);
  }
  try {
    const bitmap = await createImageBitmap(file);
    return { bitmap, width: bitmap.width, height: bitmap.height };
  } catch {
    throw new Error(`"${file.name}" could not be opened as an image. It may be damaged, or in a format this browser cannot read.`);
  }
}

export function drawToCanvas(
  source: ImageBitmap, width: number, height: number,
  options: { whiteBackground?: boolean; background?: string; crop?: { sx: number; sy: number; sw: number; sh: number } } = {},
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Your browser could not prepare the image. Please try again.');
  if (options.whiteBackground || options.background) { ctx.fillStyle = options.background || '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  if (options.crop) {
    const { sx, sy, sw, sh } = options.crop;
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  } else {
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  }
  return canvas;
}

export function canvasToBlob(canvas: HTMLCanvasElement, format: ImageFormat, quality = 0.85): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) { reject(new Error('The image could not be saved in that format. Try JPG instead.')); return; }
        // Some browsers silently fall back to PNG for WebP; never hand back
        // a file whose extension does not match its real format.
        if (blob.type && blob.type !== FORMAT_MIME[format]) {
          reject(new Error(`This browser cannot save ${format.toUpperCase()} images. Choose JPG or PNG instead.`));
          return;
        }
        resolve(blob);
      },
      FORMAT_MIME[format],
      format === 'png' ? undefined : quality,
    );
  });
}

/** Encode at a quality and scale, returning the blob and its size for the search. */
export async function encodeAt(image: LoadedImage, format: ImageFormat, quality: number, scale: number) {
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const canvas = drawToCanvas(image.bitmap, width, height, { whiteBackground: format === 'jpg' });
  const blob = await canvasToBlob(canvas, format, quality);
  return { blob, size: blob.size, width, height, quality, scale };
}

/** Compress one image to at or under targetBytes, shrinking dimensions only when quality alone is not enough. */
export async function compressToExactSize(image: LoadedImage, targetBytes: number, format: ImageFormat = 'jpg') {
  const result = await fitToTargetBytes(
    (quality, scale) => encodeAt(image, format, quality, scale),
    targetBytes,
  );
  return result as typeof result & { blob: Blob; width: number; height: number; quality: number; scale: number };
}
