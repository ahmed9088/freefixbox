export function formatBytes(bytes: number): string;
export function baseName(name: string): string;
export function downloadName(original: string, suffix: string, ext: string): string;
export function uniqueDownloadName(name: string, used: Set<string>): string;
export function uniqueDownloadNames(names: string[]): string[];
export function fileMatchesAccept(file: { name?: string; type?: string }, accept: string): boolean;
export function partitionAcceptedFiles<T extends { name?: string; type?: string }>(
  files: T[], accept: string,
): { accepted: T[]; rejected: T[] };
export function parsePageRanges(input: string, totalPages: number): number[];
export function jpegExifOrientation(bytes: Uint8Array): number;
export function fitDimensions(width: number, height: number, maxWidth: number, maxHeight: number, allowUpscale?: boolean): { width: number; height: number; scale: number };
export interface FitResult { size: number; targetBytes: number; reached: boolean; [key: string]: unknown }
export function fitToTargetBytes(
  encode: (quality: number, scale: number) => Promise<{ size: number; [key: string]: unknown }>,
  targetBytes: number,
  options?: { minQuality?: number; maxQuality?: number; minScale?: number },
): Promise<FitResult>;
export interface PhotoPreset { id: string; name: string; width: number; height: number; note: string }
export const PHOTO_PRESETS: PhotoPreset[];
export function photoPreset(id: string): PhotoPreset;
export interface SocialSize { id: string; name: string; width: number; height: number }
export const SOCIAL_SIZES: SocialSize[];
export function resizePlan(srcW: number, srcH: number, options?: {
  mode?: string; width?: number; height?: number; percent?: number; fit?: string;
}): { width: number; height: number; crop: { sx: number; sy: number; sw: number; sh: number } | null };
export function splitPageGroups(totalPages: number, options?: {
  mode?: string; ranges?: string; every?: number;
}): number[][];
