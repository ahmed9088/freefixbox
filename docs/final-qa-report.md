# FreeFixBox final QA report (wave 7, 31 Dec 2026)

State of the production repo after wave 7 final polish. Nothing has been
pushed to GitHub, no domain has been bought, and nothing is deployed.
Design stays minimal, simple and white; copy is English only; every tool
is free with no sign-up and no limits; files never leave the device.

## Counts

| Item | Count |
| --- | --- |
| Registry tools | 123 |
| Live tools | 122 |
| Migrating tools | 1 (Background Remover, see below) |
| Live presets | 26 |
| Live guides | 22 |
| Category hubs | 7 |
| Info pages | 8 (incl. Licences) |
| Built HTML pages | 191 |
| Sitemap URLs | 188 (live pages only; the migrating tool is `noindex` and excluded) |

## Wave 7 changes

1. **Remove Solid Background** is a new live tool
   (`/tools/remove-solid-background/`). It makes one plain solid colour
   transparent with click-to-pick colour, automatic corner-colour
   detection, tolerance and feather sliders, edge decontamination so no
   halo of the old colour remains, and transparent-PNG or white output.
   The page, its FAQ and its guide label it plainly: it is **not** an AI
   background remover and cannot cut a person out of a busy photo. It is
   for product photos, logos and screenshots. A synthetic-image unit test
   covers corner detection, full removal, feathered edges, white output
   and input immutability. A matching guide,
   "Make a logo or product photo transparent", is live.
2. **Internal linking on every live tool page:** category breadcrumb,
   related tools (minimum 3 per live tool, registry-enforced), ready-made
   presets of the tool, relevant guides (34 live tools now link to at
   least one guide), a category-aware "How it works" and a visible FAQ
   whose text and FAQPage schema come from one source
   (`src/lib/toolContent.ts`), so they always match. No thin duplicate
   pages were added.
3. **Code splitting:** every tool engine is now lazy-loaded per tool
   (`ToolWorkbench` dynamic imports), and client search ships a slim
   popular-tools index (3.6 KB) with the full 123-tool index
   code-split in after idle or on search focus. The full registry
   (93 KB JSON) no longer enters the homepage bundle. Homepage JS
   dropped from 504.6 KB to 364.2 KB raw (Next.js reports 111 kB First
   Load, gzip). The remaining weight is almost all the React/Next
   framework itself. The 110 KB polyfill bundle is `noModule`, so modern
   browsers never download it; the budget script now reports it
   separately instead of counting it.

## Audit fixes (31 Dec 2026, after wave 7)

An independent audit found, and this pass fixed:

1. **Licence notices.** libheif inside HEIC to JPG is LGPL-3.0 (only the
   heic-decode wrapper is ISC). Added `THIRD_PARTY_NOTICES.md` and a
   `/licences/` page linked from the footer, covering pdf.js, Tesseract
   and its language data, qpdf, libheif, pdf-lib, qrcode and the direct
   framework dependencies, with build-time-only items (sharp/libvips,
   TypeScript) called out as not shipped. This added one info page:
   191 HTML pages, 188 sitemap URLs.
2. **First-use labels on the pdf.js tools.** PDF to JPG, Extract Text
   from PDF and Extract Images from PDF now show the same first-use
   download label as OCR/HEIC/Protect: about 1.7 MB (pdf.js bundle plus
   worker, measured from the export) plus font/character maps as
   needed. The Privacy page figure was corrected from 1.3 MB to match.
3. **Bundle budget failure was real, and is fixed.** The audit build
   shipped an 801 KB Next.js dev-overlay chunk on every page (homepage
   JS 1,237 KB raw, budget fail). Root cause, reproduced with a minimal
   Next 15.5.31 app: the relative browserslist queries
   ("last 2 Chrome versions" etc.) resolved to Chrome 158/159 by
   Dec 2026, and browserslist targets that new pull the dev overlay
   into the production export ("chrome 150" alone reproduced it;
   "chrome 140", "defaults" and absolute minimums did not;
   `experimental.devtoolSegmentExplorer: false` did not remove it).
   Fix: `package.json` browserslist is pinned to absolute minimums
   (`chrome >= 111`, `edge >= 111`, `firefox >= 111`, `safari >= 16.4`).
   Homepage JS is back to 362.7 KB raw and `npm run check` passes end
   to end. The budget script now also fails on dev-overlay content
   markers, so this cannot silently return. Still verify the deployed
   bundle once after first deploy, as with any host change.

## Checks (all run 31 Dec 2026)

`npm run check` passes end to end:

- Registry validation: OK, including live-status/component-map match and
  search-index freshness.
- Tool logic tests: **84 passed** (includes the new synthetic solid
  background test).
- Heavy/discovery tests: **6 passed**. Total **90 tests**.
- TypeScript: clean.
- Production build (static export): **191 HTML pages**, no errors.
- Accessibility audit: **passed**, no errors. Contrast pairs verified AA
  (sky `#0a72ad` on white 5.22:1, white on navy 14.54:1).
- Bundle budgets: **passed with 1 warning** — homepage JS 362.7 KB raw
  against the 350 KB warning line (the warning line is raw bytes and
  the framework alone is most of it). No chunk fails; the three chunks
  over 350 KB are dynamic-import-only lazy engines no page loads up
  front. The budget script also guards against the Next dev overlay
  shipping (see audit fixes below).

## Heavy engines: sizes and licences

Downloaded only when the visitor first runs that tool, served from this
site, never from a third-party CDN. Sizes are the exported asset folders.

| Engine | Used by | Export size | Licence |
| --- | --- | --- | --- |
| pdf.js (`pdfjs-dist` 6.5.438) | PDF to JPG, extract text, extract images | 4.41 MB (worker 1.24 MB; first use about 1.7 MB plus fonts/maps as needed, now labelled on all three tools) | Apache-2.0 |
| Tesseract.js 7.0.0 + eng/urd data | Image to Text (OCR) | 15.06 MB (3 core variants ~3.8 MB each; browser picks one) | Apache-2.0, data MIT |
| qpdf WASM (`@neslinesli93/qpdf-wasm` 0.3.1) | Protect PDF (AES-256) | 1.27 MB | ISC |
| HEIC wrapper (`heic-decode` 2.1.0) | HEIC to JPG | lazy JS chunk | ISC |
| libheif (`libheif-js` 1.23.7, the decoding engine inside heic-decode) | HEIC to JPG | lazy JS chunk | **LGPL-3.0**, used unmodified; source at github.com/catdad-experiments/libheif-js and github.com/strukturag/libheif |
| pdf-lib 1.17.1 | PDF merge/split/edit family | lazy JS chunk ~412 KB | MIT |
| qrcode 1.5.4 | QR generators | lazy JS chunk | MIT |

All licences permit commercial use on a free ad-supported site. No AGPL
or non-commercial code is bundled. (An earlier version of this table
wrongly listed libheif as ISC; that is only the heic-decode wrapper's
licence. The engine itself is LGPL-3.0.) Full notices with versions are
in `THIRD_PARTY_NOTICES.md` and on the site's `/licences/` page, linked
from the footer.

## Why Background Remover is still migrating

The honest blocker is unchanged: the in-browser AI models available are
either very large downloads (tens of MB, painful on mobile data) or carry
licences (AGPL, non-commercial, or paid API terms) that do not fit a free
ad-supported site. Shipping a poor or illegally licensed cutout would
break the "no fake tools" rule, so the page stays `migrating` and
`noindex`, explains why, and now points visitors to Remove Solid
Background, which genuinely solves the plain-background case today. It
goes live only with a light, properly licensed model quality-tested on
real photos.

## Ahmed's real-file QA list (before launch)

Automated tests use synthetic files. Before going public, Ahmed should
run these once on the production build, ideally on his phone too:

1. Remove Solid Background: a real product photo and a logo on white;
   check edges at tolerance 10, 18 and 30, transparent and white output.
2. Image to Text (OCR): an English document photo and an Urdu page;
   confirm first-use download label and result quality.
3. HEIC to JPG: a real iPhone photo.
4. Exact-size image and PDF at 20/50/100/200 KB; confirm portal-style
   targets are met and the reported size is truthful.
5. Protect PDF: open the result in another reader and confirm the
   password is asked; wrong password must fail.
6. PDF to JPG and Extract Images on a scanned PDF.
7. Sign PDF: visual stamp placement; confirm the "not a certified
   e-signature" label is visible.
8. Batch image compress with ZIP download; batch PDF merge order.
9. Passport Photo and Photo Size for Forms with a real portrait.
10. Search: "100kb", "lock pdf", "iphone photo", "transparent logo";
    favourites and recent tools survive a reload.
11. Network panel spot-check on any file tool: no upload request leaves
    the browser.
12. Mobile pass: homepage, one image tool, one PDF tool, guides.

## Launch decisions still open (Ahmed)

1. **Domain:** `freefixbox.com` was available at Porkbun on 31 Dec 2026
   at $11.81/year renewing at $11.81/year with free WHOIS privacy
   (Hostinger was dearer over 3 years). Recheck price and availability
   at purchase time; Ahmed buys it himself.
2. **GitHub push:** repo is ready locally; Ahmed decides public or
   private and when to push. Nothing has been pushed.
3. **Commercial hosting:** Vercel Hobby is non-commercial only. A
   monetised FreeFixBox (ads, sponsorship, client-lead funnel) needs
   Vercel Pro or an alternative such as Cloudflare Pages. Decide before
   deploy, and verify `vercel.json` security headers/CSP on the chosen
   host with a heavy tool (OCR, PDF to JPG) after deploy.
4. **Ads/analytics:** off by default behind env flags. Turning either on
   requires updating the Privacy page first.
