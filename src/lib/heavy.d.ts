// heic-decode ships no TypeScript types. It decodes HEIC/HEIF to raw
// RGBA pixels using libheif compiled to WebAssembly, loaded lazily.
declare module 'heic-decode' {
  interface DecodedImage {
    width: number;
    height: number;
    data: Uint8ClampedArray;
  }
  function decode(options: { buffer: ArrayBuffer | Uint8Array }): Promise<DecodedImage>;
  export default decode;
}
