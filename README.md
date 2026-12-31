# FreeFixBox

Every tool is free. No sign-up, no limits, files never leave your device.

FreeFixBox is a minimal, simple, white, English-only toolbox by
[Ahmed Saffar Memon](https://www.itsahmed.tech). It gives away free the
things other tool sites charge for: batch processing, exact-KB compression
for student and job portals, OCR, HEIC conversion and PDF password
protection, with no sign-up, no watermark, no captcha and no daily limits.

> **Status (31 Dec 2026, wave 7):** **122 of 123 tools are live** with real
> client-side engines, plus **26 live presets**, **22 live guides** and
> **7 category hubs**. The one remaining tool, Background Remover, stays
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
  marks tools, citations, and more
- **Discovery:** instant search with everyday synonyms ("lock pdf",
  "iphone photo", "100kb"), popular tools, favourites and recent tools
  saved only in the visitor's browser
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

Set `NEXT_PUBLIC_SITE_URL` to the real production origin before a public
build so canonicals, sitemap and schema use the right domain. The default
is the planned domain and must not be treated as live until Ahmed buys it.

## Registry rules

- Add every tool, preset and guide to `src/content/registry.json` first.
- `npm run validate` fails on duplicate routes, invalid slugs, missing
  fields, unknown categories, unregistered preset parents, and any
  mismatch between a tool's `live` status and its component in
  `ToolWorkbench`.
- Only `status: "live"` entries enter the sitemap and become indexable.
- A tool goes live only after its engine passes real tests. Heavy engines
  must lazy-load per tool and label their first-use download size.

## Launch checklist

Full detail: [docs/launch-checklist.md](docs/launch-checklist.md).

1. **GitHub:** Ahmed creates the repository under his account (name and
   public/private are his decision) and pushes. This repo has **not**
   been pushed yet.
2. **Hosting:** import into Vercel (framework preset Next.js, no server
   functions needed). **Vercel Hobby warning:** Hobby is
   personal/non-commercial. FreeFixBox is intended for ads, sponsorship
   and client leads, so use Vercel Pro or a host whose terms allow
   commercial use before monetising. Ahmed decides hosting.
3. **Domain:** `freefixbox.com` was available on Porkbun on 31 Dec 2026
   at **$11.81/year** with the same renewal and free WHOIS privacy.
   Recheck price and availability before purchase. Ahmed buys it in his
   own account and enables privacy, auto-renew, registrar lock and 2FA.
4. **DNS:** add apex + `www` in Vercel, copy the exact DNS records Vercel
   shows into Porkbun, verify HTTPS and the canonical redirect, set
   `NEXT_PUBLIC_SITE_URL`, redeploy.
5. **Search Console:** submit `/sitemap.xml` in Google Search Console and
   Bing Webmaster Tools, then check indexing of tool and guide pages.
6. **Real-file QA (Ahmed):** iPhone HEIC photo, OCR on a real English and
   Urdu photo, Protect PDF open-with-password test, exact-KB upload to a
   real portal, mobile Safari and Chrome. See the checklist doc.
7. **Money, later:** apply for AdSense only after the site is live on the
   real domain with trust pages; ads and analytics stay off until Ahmed
   sets the env flags and the Privacy page discloses them.

## Product rules

Everything free, no Pro tier, no watermark, no captcha-before-result, no
daily limits, no invented stats or testimonials, no dead buttons, minimal
simple white design, English only. Files never leave the device.
