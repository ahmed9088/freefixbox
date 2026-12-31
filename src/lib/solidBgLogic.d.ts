export interface Rgb { r: number; g: number; b: number }
export declare function colourDistance(a: Rgb, b: Rgb): number;
export declare function rgbToHex(c: Rgb): string;
export declare function hexToRgb(hex: string): Rgb;
export declare function cornerColour(data: Uint8ClampedArray, width: number, height: number, sample?: number): Rgb;
export declare function removeSolidBackground(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  options?: { target?: Rgb; tolerance?: number; feather?: number; output?: 'transparent' | 'white' },
): { data: Uint8ClampedArray<ArrayBuffer>; removedPixels: number; softenedPixels: number; removedPercent: number };
