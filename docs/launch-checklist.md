# FreeFixBox launch checklist

Final steps to take FreeFixBox public. Nothing here has been done yet:
no GitHub repo, no domain purchase, no deploy. Items marked **Ahmed**
need Ahmed's own decision, account or payment.

## 1. Before anything public

- [ ] `npm run check` passes (registry validation, tool tests, typecheck,
      build).
- [ ] `node scripts/audit-a11y.mjs` passes against the fresh `out/`.
- [ ] `node scripts/check-budgets.mjs` passes against the fresh `out/`.
- [ ] Brand assets regenerated if the logo ever changes:
      `node scripts/generate-brand-assets.mjs` (deterministic output,
      commit the files in `public/`).
- [ ] Real-file QA by Ahmed (section 7) done on the production build.

## 2. GitHub repo (**Ahmed** decides)

- [ ] Create the repository, suggested name `freefixbox`.
- [ ] **Ahmed decides public or private.** Public fits the "files never
      leave your device" promise because anyone can audit the code, and it
      doubles as portfolio proof. Private keeps options open if the tools
      ever become a product. Either works technically.
- [ ] Push `main`. Confirm `node_modules/`, `out/`, `.next/` and
      `.env*.local` are not committed (`.gitignore` already covers them,
      plus the generated `public/pdfjs/`).
- [ ] Turn on branch protection / required checks if the repo is public,
      and enable Dependabot alerts.

## 3. Hosting: read this before choosing Vercel Hobby

- [ ] **Vercel Hobby is non-commercial only.** If FreeFixBox will carry
      ads, sponsorship, donations tied to the site, or act as a client
      lead funnel for Ahmed's business, that is commercial use and needs
      Vercel Pro (or another host). Do not launch a monetised site on
      Hobby and hope nobody notices.
- [ ] Alternatives that allow commercial static hosting: Cloudflare Pages,
      Netlify, GitHub Pages (no custom headers, so `vercel.json` security
      headers would need another solution), or a small VPS.
- [ ] Whichever host: confirm `vercel.json` headers actually apply (or port
      them), especially the Content-Security-Policy. Test a heavy tool
      (PDF to JPG, OCR) after deploy; if the CSP blocks a worker or wasm
      file, the tool will fail silently in the console.
- [ ] Note on the CSP: `script-src` includes `'unsafe-inline'` because
      Next.js static export embeds inline hydration scripts; without it the
      tools do not run at all. Tightening this later means a build step
      that hashes inline scripts, or a server that can issue nonces. Do not
      just remove it.

## 4. Domain (**Ahmed** buys)

- [ ] Recheck `freefixbox.com` availability and price at purchase time.
      On 31 Dec 2026 Porkbun showed it available at $11.81 for the first
      year, renewing at $11.81/year, not premium. Prices and availability
      change; verify before paying, and check the renewal price, not only
      the first year.
- [ ] Enable WHOIS privacy (free at Porkbun), auto-renew, registrar lock,
      and two-factor authentication on the registrar account.
- [ ] Point DNS at the host: apex (`freefixbox.com`) and `www`, with one
      redirecting to the other. Decide which is canonical and be consistent
      everywhere (site URL env var, Search Console, social links).
- [ ] Wait for HTTPS certificate issuance, then confirm the HSTS header is
      being served. Only submit to the HSTS preload list once the domain
      and all subdomains are permanently HTTPS.

## 5. Environment and site identity

- [ ] Set `NEXT_PUBLIC_SITE_URL` in the host dashboard to the real origin
      with no trailing slash (for example `https://freefixbox.com`), then
      redeploy. Canonical URLs, Open Graph tags, sitemap and robots all
      derive from it; the fallback in code is a guess until this is set.
- [ ] Leave `NEXT_PUBLIC_ENABLE_ADS=false` and
      `NEXT_PUBLIC_ENABLE_ANALYTICS=false` at launch. See section 8.
- [ ] Open Graph test: share the homepage URL in a private chat / use a
      preview checker and confirm `og-image.png` (1200x630) renders with
      the logo and wordmark readable. Check WhatsApp and LinkedIn previews
      specifically, since that is where links will travel.
- [ ] Confirm favicon, Apple touch icon and the install prompt (manifest
      icons 192/512/maskable) look right on Android and iOS home screens.
- [ ] Layout currently only references `/favicon.svg` in metadata.
      Consider adding the PNG favicon, `apple-touch-icon.png` and
      `og-image.png` to the root metadata so every page carries them.

## 6. Search engines

- [ ] Google Search Console: add the domain property, verify via DNS TXT.
- [ ] Submit `https://freefixbox.com/sitemap.xml` (adjust to the canonical
      host chosen in section 4).
- [ ] Bing Webmaster Tools: import from Search Console or verify and
      submit the same sitemap.
- [ ] Spot-check that only live tools are indexable and migrating/planned
      tools stay out of the sitemap and carry noindex.
- [ ] Request indexing for the homepage and a few flagship tool pages;
      let the rest be discovered through the sitemap.

## 7. Real-file QA for Ahmed

Run these on the deployed site (or a production build), with real files,
before announcing:

- [ ] iPhone HEIC photo converts to JPG correctly (portrait and landscape).
- [ ] OCR on a real photo of printed English text; then Urdu text.
      Check accuracy and how long the first-use engine download takes on
      mobile data.
- [ ] Background remover: still migrating. Do not announce it until it is
      switched on and tested with a real portrait photo, including hair
      edges.
- [ ] Protect PDF: set a password, download, and open the result in a
      separate reader (Adobe / browser) to confirm it asks for the password
      and opens with it. Also confirm a wrong password is rejected.
- [ ] Exact-KB compression: compress a photo to 50 KB and upload it to a
      real student/job portal that enforces that limit.
- [ ] Mobile Safari (iPhone) and mobile Chrome (Android): homepage, one
      image tool, one PDF tool, download of the result, and the install /
      add-to-home-screen flow.
- [ ] One slow-connection pass: heavy tools should explain the first-use
      download instead of appearing stuck.

## 8. Ads and analytics: only when ready

Both are off by default behind env flags (`.env.example`). Turning either
on is a deliberate, disclosed change:

### AdSense

- [ ] Site live on the real domain with original content, working tools,
      about/privacy/contact pages, and some real traffic first. Applying
      with an empty or half-migrated site risks rejection.
- [ ] **Update `/privacy/` before enabling ads**, naming Google AdSense
      and advertising cookies. This is a hard rule for this project.
- [ ] Add the AdSense domains to the CSP in `public/_headers`
      (Cloudflare production) and `vercel.json`
      (`script-src`, `connect-src`, `img-src`, `frame-src`); the current
      policy will block ad scripts, which is intentional while ads are off.
- [ ] Set `NEXT_PUBLIC_ADSENSE_CLIENT` and `NEXT_PUBLIC_ENABLE_ADS=true`,
      redeploy, and verify ads load without breaking tools or layout.
- [ ] Confirm the hosting plan allows commercial use (section 3). Ads on
      Vercel Hobby breach its terms.

### Analytics

- [ ] Prefer a cookieless, privacy-friendly provider (for example
      Plausible or Umami) so the privacy promise stays as true as possible.
- [ ] **Update `/privacy/` before enabling analytics**, naming the
      provider and what it collects.
- [ ] Add the analytics domain to the CSP (`script-src` and
      `connect-src`).
- [ ] Set `NEXT_PUBLIC_ANALYTICS_SRC`, `NEXT_PUBLIC_ANALYTICS_DOMAIN` and
      `NEXT_PUBLIC_ENABLE_ANALYTICS=true`, redeploy, and confirm pageviews
      register and tools still run.

## 9. After launch

- [ ] Watch Search Console coverage for the first weeks; fix any
      soft-404 or duplicate-canonical warnings.
- [ ] Re-run `scripts/audit-a11y.mjs` and `scripts/check-budgets.mjs`
      after every significant change, not only at launch.
- [ ] Keep the changelog page updated with dated entries.
- [ ] Announce: LinkedIn, Instagram, and the itsahmed.tech portfolio.
