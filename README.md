# FreeFixBox

Every tool is free. No sign-up, no limits, files never leave your device.

FreeFixBox is a minimal, simple, white, English-only toolbox by
[Ahmed Saffar Memon](https://www.itsahmed.tech). It gives away free the
things other tool sites charge for: batch processing, exact-KB compression
for student and job portals, OCR, HEIC conversion and PDF password
protection, with no sign-up, no watermark, no captcha and no daily limits.

> **Status (2 Jan 2027):** live at [freefixbox.me](https://freefixbox.me).
> **125 of 126 tools are live** with real client-side engines, plus
> **38 live presets**, **26 live guides** and **7 category hubs**. The one remaining tool, Background Remover, stays
> `migrating` and `noindex`: the available models are either very large
> downloads or carry licences (AGPL, non-commercial) that do not fit a free
> ad-supported site. It will go live only with a model that is light,
> properly licensed and quality-tested on real photos. No fake tool is
> presented as working, anywhere.

## What is inside

- **Image:** compress (batch, ZIP), exact-size 20/50/100/200KB, resize,
  convert, HEIC to JPG, remove solid background (transparent PNG for
  product photos and logos, honestly not AI), crop, rotate, blur,
  passport and form photos,
  signature sizing, metadata removal, OCR (English, Urdu option)
- **PDF:** merge, split, organise, compress (exact size too), protect with
  AES-256 password, sign (visual stamp, labelled), page numbers,
  watermark, rotate, crop, extract text and images, PDF to JPG
- **Text, creator, developer, student, calculators:** counters, cleaners,
  formatters, QR codes that never expire, captions, hashtags, CGPA and
  marks tools, citations, a zakat calculator with nisab check, an
  EAN/UPC barcode generator, a PDF invoice generator, and more
- **Discovery:** instant search with everyday synonyms ("lock pdf",
  "iphone photo", "100kb"), popular tools, favourites and recent tools
  saved only in the visitor's browser
- **Offline:** a service worker (`public/sw.js`) keeps pages and program
  files the visitor has already opened, so visited tools reopen and work
  without a connection. Navigations are network-first (never stale
  online), hashed build assets are cache-first, and the heavy engines
  are excluded from the cache to protect storage quota. Unvisited pages
  fall back to a plain `/offline/` page (noindex, not in the sitemap)
- **Failure recovery:** every tool runs inside an error boundary
  (`src/components/tools/ToolErrorBoundary.tsx`), so a lazy chunk that
  fails to load after a deploy, or a tool that throws, shows a plain
  reload / try-again message inside the tool panel instead of breaking
  the whole page. Chunk-load failures are detected in
  `src/lib/errorLogic.js` and told to reload, since retrying a missing
  file cannot work. Page-level failures use `src/app/error.tsx` with
  the same recovery options. Nothing is reported anywhere; there is no
  error tracking.
- **Trust pages:** About, Privacy, Terms, Contact, Security, Changelog,
  Licences (third-party open-source notices; full list with versions in
  `THIRD_PARTY_NOTICES.md` — note libheif inside HEIC to JPG is LGPL-3.0,
  used unmodified)

Heavy engines (Tesseract OCR, libheif, qpdf, pdf.js) load lazily, only on
their own tool page and only when the visitor runs the tool. First-use
download sizes are labelled in the UI, and engine assets are served from
this site, not a third-party CDN. Files are never uploaded; there is no
upload API.

## Stack

- Next.js App Router, TypeScript, static export (`output: 'export'`)
- One registry (`src/content/registry.json`) drives routes, hubs, search,
  sitemap and validation
- Pure tool logic in `src/lib/*.js`, unit tested; heavy engines tested in
  Node (`npm run test:heavy`)
- PWA manifest and icons, Open Graph image, security headers in
  `vercel.json`, accessibility and bundle-budget audit scripts
- `browserslist` in `package.json` is pinned to absolute minimum versions
  (`chrome >= 111` etc.) on purpose: relative queries such as
  "last 2 Chrome versions" resolved to Chrome 158/159 by Dec 2026 and,
  with Next 15.5.31, pulled the ~800 KB Next dev overlay into the
  production export (reproduced with a minimal app; "chrome 150" alone
  triggered it, "chrome 140" did not). The budget script now fails if
  dev-overlay code ever ships again. Do not switch back to relative
  queries without re-running `npm run check`.

## Develop

```bash
npm install
npm run validate      # registry integrity + live/component match
npm test              # pure tool logic tests
npm run test:heavy    # OCR, Protect PDF, search (HEIC_SAMPLE=... for HEIC)
npm run dev
npm run build         # static export in out/
npm run audit:a11y    # accessibility audit of out/
npm run check:budgets # bundle budget check of out/
npm run check         # everything above, in order
```

Copy `.env.example` to `.env.local` for local settings. Ads and analytics
are **off by default** and only turn on with explicit env flags; turning
either on requires updating the Privacy page first. No tracking is on by
default.

Canonicals, sitemap, robots and schema default to the production origin
`https://freefixbox.me`. Only set `NEXT_PUBLIC_SITE_URL` when building for
a different origin (a preview deploy, for example).

## Registry rules

- Add every tool, preset and guide to `src/content/registry.json` first.
- `npm run validate` fails on duplicate routes, invalid slugs, missing
  fields, unknown categories, unregistered preset parents, and any
  mismatch between a tool's `live` status and its component in
  `ToolWorkbench`. It also fails when a live tool does not list exactly
  three distinct live related tools, or when a live tool has no incoming
  related link from another live tool, so new tools cannot become
  orphans that only the index pages mention. Guides added after launch
  carry an `updated` month (`"January 2027"` form) for their byline;
  launch guides fall back to December 2026.
- Only `status: "live"` entries enter the sitemap and become indexable.
- A tool goes live only after its engine passes real tests. Heavy engines
  must lazy-load per tool and label their first-use download size.

## Launch state

Launched 31 Dec 2026. Historical detail: [docs/launch-checklist.md](docs/launch-checklist.md).

- **GitHub:** public repo
  [ahmed9088/freefixbox](https://github.com/ahmed9088/freefixbox), MIT licence.
- **Hosting:** Cloudflare Pages (free plan), static export, deploying from
  the GitHub repo. `https://freefixbox.me` and `https://www.freefixbox.me`
  both serve with SSL.
- **Domain:** `freefixbox.me`, registered at Namecheap, expires
  31 Dec 2027. Auto-renew was off when last checked, so renewal needs
  watching before expiry.
- **Search:** Google Search Console and Bing Webmaster Tools both accepted
  `https://freefixbox.me/sitemap.xml` (188 URLs discovered on 1 Jan 2027;
  the sitemap now lists 207 indexable pages: 125 tools, 38 presets,
  26 guides, 7 category hubs, home, tools and guides indexes, and
  8 information pages). The migrating Background Remover stays out of the
  sitemap and `noindex`.
- **Still open:** real-file QA on an iPhone HEIC photo, Urdu OCR, QR
  scanning and mobile browsers; AdSense only after the Privacy page
  discloses advertising, with ads and analytics off until then.

## Product rules

Everything free, no Pro tier, no watermark, no captcha-before-result, no
daily limits, no invented stats or testimonials, no dead buttons, minimal
simple white design, English only. Files never leave the device.
