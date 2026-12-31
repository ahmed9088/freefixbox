# Third-party notices

FreeFixBox is built with open-source software. This file lists the
third-party components that ship with the site (in the browser bundle or
as first-use engine assets served from this site), their versions as
pinned in `package-lock.json`, and their licences. The same list is
published for visitors on the site's `/licences/` page.

All of these licences permit commercial use, including on a free,
ad-supported site. No AGPL or non-commercial code is bundled.

## Engines downloaded on first use

These load only when a visitor first runs the matching tool, and are
served from this site, never from a third-party CDN.

| Component | Version | Used by | Licence |
| --- | --- | --- | --- |
| pdf.js (`pdfjs-dist`) | 6.5.438 | PDF to JPG, Extract Text from PDF, Extract Images from PDF | Apache-2.0 (Mozilla) |
| Tesseract.js (`tesseract.js`) | 7.0.0 | Image to Text (OCR) | Apache-2.0 |
| Tesseract.js core (`tesseract.js-core`, the Tesseract OCR engine compiled to WebAssembly) | 7.0.0 | Image to Text (OCR) | Apache-2.0 |
| OCR language data (`@tesseract.js-data/eng`, `@tesseract.js-data/urd`) | 1.0.0 | Image to Text (OCR), English and Urdu | MIT |
| qpdf WebAssembly (`@neslinesli93/qpdf-wasm`, copyright Tommaso Pifferi) | 0.3.1 | Protect PDF (AES-256) | ISC for the wrapper; the bundled qpdf program itself is Apache-2.0 |
| HEIC decoder wrapper (`heic-decode`, copyright Kiril Vatev) | 2.1.0 | HEIC to JPG | ISC |
| libheif (`libheif-js`) | 1.23.7 | HEIC to JPG (the actual HEIF/HEVC decoding engine inside `heic-decode`) | **LGPL-3.0** |

### About the LGPL component (libheif)

`libheif-js` is the libheif library compiled to WebAssembly/JavaScript,
used **unmodified** and loaded dynamically, only on the HEIC to JPG tool
page. The LGPL-3.0 permits commercial use. Its source code is available
from the upstream projects:

- <https://github.com/catdad-experiments/libheif-js>
- <https://github.com/strukturag/libheif>

The full LGPL-3.0 text is at <https://www.gnu.org/licenses/lgpl-3.0.html>
and ships inside the `libheif-js` package (`LICENSE` file).

## Libraries in the page bundle

| Component | Version | Licence |
| --- | --- | --- |
| Next.js (`next`) | 15.5.31 | MIT (copyright Vercel, Inc.) |
| React and React DOM (`react`, `react-dom`) | 19.3.1 | MIT (copyright Meta Platforms, Inc. and affiliates) |
| pdf-lib (`pdf-lib`, copyright Andrew Dillon) | 1.17.1 | MIT |
| `@pdf-lib/standard-fonts`, `@pdf-lib/upng` | 1.0.0 / 1.0.1 | MIT |
| `pako` (inside pdf-lib) | 1.0.11 | MIT AND Zlib |
| `tslib` (inside pdf-lib) | 1.14.1 | 0BSD |
| QR code generator (`qrcode`, copyright Ryan Day) | 1.5.4 | MIT |
| `dijkstrajs`, `pngjs` (inside qrcode) | 1.0.3 / 5.0.0 | MIT |

Full licence texts: MIT and ISC at <https://opensource.org/licenses>,
Apache-2.0 at <https://www.apache.org/licenses/LICENSE-2.0>. Each
package also ships its own licence file in `node_modules`.

## Build-time only (not shipped to visitors)

These run on the build machine and are not part of the exported site:

- TypeScript (Apache-2.0) and `@types/*` packages (MIT): type checking.
- `sharp` and its `@img/sharp-libvips-*` binaries (Apache-2.0, with
  LGPL-3.0-or-later libvips parts): an optional Next.js dependency for
  image optimisation. FreeFixBox serves images unoptimized, so sharp is
  not used at runtime and none of it is in the site export.
- `caniuse-lite` (CC-BY-4.0): browser-support data used at build time.

## Updating this file

When a dependency is added, removed or upgraded, update this file and
`src/app/licences/page.tsx` in the same change, and re-check the licence
field in `package-lock.json` rather than trusting memory.
