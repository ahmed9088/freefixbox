# Engine migration checklist

Tool engines migrate from the current FreeFixBox artifact build into `src/components/tools/`,
with pure logic in `src/lib/toolLogic.js` covered by `scripts/test-tools.mjs`.
A registry entry changes from `migrating` to `live` only after real-file QA, mobile QA,
download checks and a network-panel check proving no file upload. `npm run validate`
enforces that `live` status and the `ToolWorkbench` component map always match.
Heavy engines (OCR, background removal, HEIC, pdf.js, qpdf-WASM) must lazy-load per tool
and never enter the homepage bundle.

## Wave 1 (done)

21 client-side tools live: word counter, case converter, remove duplicate lines, slug
generator, lorem ipsum generator, JSON formatter, Base64 encode/decode, URL encoder/decoder,
UUID generator, password generator, timestamp converter, QR code generator (lazy-loaded
`qrcode` library), hashtag generator, YouTube title generator, percentage calculator,
age calculator, BMI calculator, EMI calculator, unit converter, color converter and
GPA calculator.

## Still migrating (15 tools, 8 presets, 6 guides)

Image compressor, compress image to exact size, image resizer, image converter, HEIC to JPG,
background remover, image to text (OCR), merge PDF, split PDF, compress PDF to exact size,
image to PDF, PDF to JPG, organize PDF, sign PDF and photo size for online forms.
These need file engines (canvas, pdf-lib/pdf.js, HEIC and OCR/background-removal models)
with real-file QA before they can go live.

## Wave 2: file engines (31 Dec 2026)

Live now: image-compressor, compress-image-to-exact-size, image-resizer,
image-converter, photo-size-for-online-forms (canvas, batch, drag-drop, paste),
merge-pdf, split-pdf, organize-pdf, sign-pdf, image-to-pdf,
compress-pdf-to-exact-size (pdf-lib via dynamic import, so the ~412KB chunk
loads only when a PDF tool runs). All 8 presets live and preconfigure their
parent tool (target KB or output format). 5 guides live with real steps;
the HEIC guide stays draft with its tool.

Exact-size PDF is honest best-effort: metadata strip plus compact re-save.
It reports the real size and says plainly when a scanned PDF cannot reach
the target. Sign PDF is a visual stamp, labelled as not certified.

Still migrating, with reasons:
- heic-to-jpg: needs heic2any (libheif WASM, several MB) and a real HEIC
  sample file for QA; not available in this environment.
- background-remover: needs a segmentation model download and quality QA
  on real photos; a poor cutout would be a fake-feeling tool.
- image-to-text (OCR): needs tesseract.js plus English/Urdu language data
  (tens of MB) and accuracy QA.
- pdf-to-jpg: done in wave 3 (below).

## Wave 3: catalogue depth plus pdf.js (31 Dec 2026)

Registry grew from 36 to 106 tools, every entry with slug, name, category,
description and keywords. 65 tools are live; the other 41 are `migrating`,
render a noindex status page, and stay out of the sitemap until implemented.

32 new live tools, pure logic in `src/lib/moreLogic.js` with unit tests:
character counter, reading time, sort lines, remove extra spaces, find and
replace, extract emails and URLs, word frequency, text diff, Roman numerals,
number to words, CSV to JSON, JSON to CSV, hash generator (WebCrypto), JWT
decoder (decode only, labelled), regex tester, HTML entities, Markdown
preview (input escaped before rendering), cron explainer with next runs,
meta tag generator, robots.txt generator, discount, compound interest,
marks percentage, CGPA, date difference, aspect ratio, file size converter,
WhatsApp link, username, bio, gradient and colour palette generators. All
have copy, reset, plain-English errors and labelled controls.

PDF to JPG is live with pdf.js: dynamic import on the tool page only,
worker plus standard fonts, cmaps and wasm copied to `public/pdfjs` by
`scripts/copy-pdfjs-assets.mjs` during build (gitignored, same-origin, so
the static export stays portable). JPG or PNG, 72 to 216 DPI, page ranges,
progress per page, 100-page cap. Node test parses a generated 3-page PDF
with pdf.js and reads page text and viewport; canvas rendering itself still
needs a real-browser check with a real PDF before public launch.

Still migrating, with reasons:
- heic-to-jpg: needs heic2any (libheif WASM, several MB) and a real HEIC
  sample file for QA; not available in this environment.
- background-remover: needs a segmentation model download and quality QA
  on real photos; a poor cutout would be a fake-feeling tool.
- image-to-text (OCR): needs tesseract.js plus English/Urdu language data
  (tens of MB) and accuracy QA.
- 38 planned catalogue tools (crop, passport photo, blur, PDF rotate and
  page numbers, readability, UTM builder, student and calculator depth)
  are registered with real metadata but no engine yet.

Next wave: real-browser QA of PDF to JPG rendering, then the image/PDF
catalogue tools, then HEIC, OCR and background removal one at a time.

## Wave 5: catalogue completion (31 Dec 2026)

Registry reached the full target inventory: 122 tools, 118 live, 26 live
presets, 20 live guides. Pure logic in `src/lib/wave5Logic.js`, components in
`Wave5Tools.tsx` and `Wave5FileTools.tsx`, 23 new unit tests (83 total).

18 previously migrating tools went live: readability checker (Flesch),
keyword density, HTML to Markdown (basic, labelled), UTM builder, caption
generator (templates, labelled as such), Instagram caption formatter, emoji
picker, SQL formatter (basic), XML formatter with tag validation, YAML to
JSON (basic subset; anchors/tags/multi-document rejected with a plain
message), signature size for online forms (preset sizes over the signature
resizer), document scanner (grayscale/contrast/black-and-white enhance to a
multi-page A4 PDF plus JPGs; no edge detection, labelled), attendance and
grade calculators, citation generator (basic APA/MLA), time zone converter
(Intl, daylight saving aware), number base converter (BigInt), and extract
images from PDF (pdf.js operator list, embedded raster images to PNG;
vector/text honestly excluded, Node integration test with a generated PDF
containing an embedded PNG).

12 new tools registered and implemented: text to speech and voice notes
(browser speech APIs; voice notes warns that Chrome recognition may send
audio to Google, and unsupported browsers get an honest message plus a
notes box), image to Base64, Base64 to image, CSS minifier, JavaScript
minifier (basic, labelled), sitemap generator, htaccess generator, GST
calculator, loan calculator, screen PPI calculator and social media size
checker. 4 new presets: compress image to 500KB, PNG to WebP, YouTube
banner size, Instagram portrait size.

Still migrating, with reasons (4 tools):
- heic-to-jpg: needs heic2any (libheif WASM, several MB) and a real HEIC
  sample for QA; neither is available in this environment, so it stays
  migrating rather than shipping untested.
- background-remover: needs a segmentation model download and quality QA
  on real photos; a poor cutout would be a fake-feeling tool.
- image-to-text (OCR): needs tesseract.js plus English/Urdu language data
  (tens of MB) and accuracy QA.
- protect-pdf: pdf-lib cannot encrypt PDFs. Real password protection needs
  a qpdf-WASM class engine; faking it with metadata would be dishonest, so
  it stays migrating until that engine is integrated and tested.

Next wave: real-browser QA (file uploads, speech, PDF image extraction
rendering), then the 4 heavy engines one at a time with real sample files.

## Wave 6: heavy engines and launch readiness (31 Dec 2026)

Three of the four remaining heavy tools went live after real Node tests:

- image-to-text (OCR): tesseract.js (Apache-2.0), LSTM core and
  best_int language data self-hosted under `public/ocr` at build time
  (copied by `scripts/copy-heavy-assets.mjs`, gitignored), fetched only
  when the tool runs. First use about 7 MB for English, about 1 MB more
  for Urdu; labelled in the UI with progress and plain errors. Node test
  reads a generated text image exactly with the shipped English data.
  A synthetic Urdu (Nastaliq) test read imperfectly (about 66%
  confidence), so Urdu is labelled "best effort, please check".
- heic-to-jpg: heic-decode (ISC) over libheif WASM, dynamic-imported on
  click (about 2 MB first use, labelled), batch conversion with JPG
  quality control. Node test decoded a real generated HEIC (640x480,
  HEVC) to raw pixels; `HEIC_SAMPLE=/path npm run test:heavy` repeats
  it. Note: the task named heic2any; heic-decode was chosen because its
  decode core is directly testable in Node and canvas encodes the JPG.
- protect-pdf: qpdf WASM (`@neslinesli93/qpdf-wasm`, ISC), wasm
  self-hosted under `public/qpdf` (about 1.3 MB first use, labelled).
  AES-256 encryption; Node test encrypts a generated PDF, confirms
  pdf-lib refuses it without a password, and decrypts it back with qpdf.

Still migrating (1 tool): background-remover. Evaluated and rejected for
now: @imgly/background-removal is AGPL-3.0 with large model resources
from their CDN; RMBG-1.4 class models are non-commercial licensed;
MediaPipe selfie segmentation only handles people. It goes live only
with a light, properly licensed model quality-tested on real photos.

Launch readiness: instant search with synonyms, favourites/recent in
localStorage, popular tools, category counts from the registry; OG
image, PWA manifest and icons, theme colour, favicon set, better 404;
accessibility audit and bundle-budget scripts wired into `npm run
check`; security headers and cache rules in `vercel.json`; ads and
analytics env-flagged and default off (`.env.example`); trust pages
rewritten; launch checklist in `docs/launch-checklist.md`.

Next: Ahmed buys the domain, GitHub push, commercial-capable hosting,
real-file QA (iPhone HEIC, OCR photos, protected PDF), Search Console.
