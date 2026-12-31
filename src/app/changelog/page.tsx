import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata(
  'Changelog | FreeFixBox',
  'What changed on FreeFixBox, dated. New tools, fixes and improvements, newest first.',
  '/changelog/',
);

export default function Page() {
  return (
    <>
      <h1>Changelog</h1>
      <p>What changed on FreeFixBox, newest first.</p>

      <h2>31 December 2026: launch build</h2>
      <p>
        FreeFixBox was built and prepared for launch on 31 December 2026, in
        six waves of work:
      </p>
      <ul>
        <li>
          <strong>Wave 1, foundation.</strong> The site itself: a minimal,
          white, fast static site with a searchable tool catalogue, category
          pages, guides, and per-tool pages with instructions and FAQs.
          Everything free, no sign-up, files never leave the device.
        </li>
        <li>
          <strong>Wave 2, core tools.</strong> The first large set of working
          tools: image compression and resizing, PDF merge, split and
          compression, text tools, QR codes, and developer utilities, all
          running in the browser.
        </li>
        <li>
          <strong>Wave 3, exact sizes and batches.</strong> Compress an image
          or PDF to an exact target such as 20, 50, 100 or 200 KB for portal
          uploads, batch-process many images at once with a ZIP download, and
          the student tools for photos, signatures and grades.
        </li>
        <li>
          <strong>Wave 4, previews and creators.</strong> Live previews for
          image tools, colour palette extraction, social-media sizing,
          captions and hashtag helpers, and more calculators.
        </li>
        <li>
          <strong>Wave 5, heavy engines.</strong> The tools other sites charge
          for, free here: PDF to JPG rendering, PDF organise, rotate, page
          numbers, watermark and visual signature stamp, plus the engines
          behind HEIC to JPG, English and Urdu OCR, AES-256 PDF password
          protection and background removal, which download on first use so
          ordinary pages stay light. The background remover is still being
          migrated and will be switched on when it passes testing.
        </li>
        <li>
          <strong>Wave 6, launch readiness.</strong> Brand assets and social
          preview image, installable-app manifest, security headers and
          content security policy, accessibility and bundle-size audits, and
          these information pages: about, privacy, terms, contact, security,
          licences and this changelog.
        </li>
      </ul>
      <p>
        Found a bug or want a tool added? Say so through the{' '}
        <a href="/contact/">contact page</a>.
      </p>
    </>
  );
}
