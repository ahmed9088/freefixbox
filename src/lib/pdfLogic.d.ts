export function pdfPageCount(bytes: Uint8Array | ArrayBuffer): Promise<number>;
export function mergePdfs(list: Array<Uint8Array | ArrayBuffer>): Promise<Uint8Array>;
export function extractPdfPages(bytes: Uint8Array | ArrayBuffer, indices: number[]): Promise<Uint8Array>;
export function organizePdf(bytes: Uint8Array | ArrayBuffer, order: number[]): Promise<Uint8Array>;
export function signPdf(
  bytes: Uint8Array | ArrayBuffer,
  options?: { pngBytes?: Uint8Array | null; jpgBytes?: Uint8Array | null; text?: string; pageIndex?: number; allPages?: boolean; x?: number; y?: number; widthFraction?: number },
): Promise<Uint8Array>;
export function imagesToPdf(
  images: Array<{ bytes: Uint8Array | ArrayBuffer; type: 'jpg' | 'png' }>,
  options?: { pageSize?: 'a4' | 'letter' | 'fit'; margin?: number; orientation?: 'auto' | 'portrait' | 'landscape'; fit?: 'fit' | 'fill' },
): Promise<Uint8Array>;
export function compressPdfBestEffort(
  bytes: Uint8Array | ArrayBuffer,
  targetBytes: number,
): Promise<{ bytes: Uint8Array; originalSize: number; size: number; targetBytes: number; reached: boolean; keptOriginal: boolean }>;

export function rotatePdfPages(bytes: Uint8Array | ArrayBuffer, options?: { angle?: number; indices?: number[] | null }): Promise<Uint8Array>;
export function addPageNumbers(bytes: Uint8Array | ArrayBuffer, options?: { position?: string; format?: string; startAt?: number; skipFirst?: boolean; fontSize?: number }): Promise<Uint8Array>;
export function addPdfWatermark(bytes: Uint8Array | ArrayBuffer, options: { text: string; opacity?: number; angle?: number; fontSize?: number; indices?: number[] | null }): Promise<Uint8Array>;
export function getPdfMetadata(bytes: Uint8Array | ArrayBuffer): Promise<{ title: string; author: string; subject: string; keywords: string; creator: string; producer: string; pages: number }>;
export function setPdfMetadata(bytes: Uint8Array | ArrayBuffer, input: { title?: string; author?: string; subject?: string; keywords?: string }, options?: { clearCreatorProducer?: boolean }): Promise<Uint8Array>;
export function cropPdfPages(bytes: Uint8Array | ArrayBuffer, options: { margins: { left: number; right: number; top: number; bottom: number }; indices?: number[] | null }): Promise<Uint8Array>;
export function deletePdfPages(bytes: Uint8Array | ArrayBuffer, indices: number[]): Promise<{ bytes: Uint8Array; kept: number; removed: number; total: number }>;
