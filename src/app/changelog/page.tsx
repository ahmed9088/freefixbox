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

      <h2>2 January 2027: HTML to Markdown keeps nested lists nested</h2>
      <p>
        The <a href="/tools/html-to-markdown/">HTML to Markdown</a> tool
        was flattening nested lists: a sub-item merged into its parent
        line, a numbered sub-list renumbered the list around it, and
        items written without a closing tag ran together into one word.
        Lists are now read properly, so sub-items stay indented under
        their parent, numbering stays with its own list, and every item
        stays on its own line.
      </p>

      <h2>2 January 2027: related tools now point at real next steps</h2>
      <p>
        The related tools at the foot of each tool page were checked one by
        one. Many pages were showing the same three generic cards, 45 of the
        125 live tools had no related link pointing to them from any other
        tool page, and one page suggested a tool that is still in testing.
        Every live tool now links to three working tools that genuinely
        belong with it, such as the CGPA calculator pointing at the GPA,
        grade and marks tools instead of a form photo tool, and every live
        tool is reachable from at least one other tool page. The four
        guides added today also now show January 2027 in their byline
        instead of December 2026.
      </p>

      <h2>2 January 2027: a tool that fails no longer breaks the page</h2>
      <p>
        If a tool cannot load, for example because the site was updated
        while the page was open or the connection dropped halfway, the
        page now stays in place with a plain message and the step that
        fixes it: reload the page, try the tool again, or browse the
        other tools. Before, a failed tool could leave a broken page
        with no way back. The instructions and related tools below stay
        readable either way, and nothing you entered is uploaded.
      </p>

      <h2>2 January 2027: tools you have opened now work offline</h2>
      <p>
        FreeFixBox now keeps a copy of the pages and program files you
        have already opened, in your own browser, so a tool you used
        before reopens and keeps working when your connection drops.
        Pages are always fetched fresh while you are online, so nothing
        goes stale, and the offline copy holds pages only, never your
        files or anything you type. The heavier tools still download
        their engine on first use, so their first run needs a connection.
        Clearing this site&apos;s data in your browser settings removes
        the offline copy, as the{' '}
        <a href="/privacy/">privacy page</a> explains.
      </p>

      <h2>2 January 2027: four new guides, 26 in total</h2>
      <p>
        Four guides joined the box:{' '}
        <a href="/guides/merge-documents-for-an-application/">merging
        documents into one PDF for an application</a>,{' '}
        <a href="/guides/scan-documents-with-your-phone/">scanning
        documents with your phone</a>,{' '}
        <a href="/guides/youtube-thumbnail-readable-on-a-phone/">making a
        YouTube thumbnail that stays readable on a phone</a>, and{' '}
        <a href="/guides/whatsapp-order-link-for-a-small-shop/">a WhatsApp
        order link for a small shop</a>. Each one walks through the job
        step by step with the free tool that does it.
      </p>

      <h2>2 January 2027: twelve new form size presets, 38 in total</h2>
      <p>
        The preset pages now cover the exact sizes students and job seekers
        are asked for most: image compression to{' '}
        <a href="/tools/compress-image-to-10kb/">10KB</a>,{' '}
        <a href="/tools/compress-image-to-25kb/">25KB</a>,{' '}
        <a href="/tools/compress-image-to-30kb/">30KB</a> and{' '}
        <a href="/tools/compress-image-to-1mb/">1MB</a>; PDF compression to{' '}
        <a href="/tools/compress-pdf-to-50kb/">50KB</a>,{' '}
        <a href="/tools/compress-pdf-to-300kb/">300KB</a> and{' '}
        <a href="/tools/compress-pdf-to-2mb/">2MB</a>; a{' '}
        <a href="/tools/photo-size-200x230/">200 x 230 px form photo</a>, a{' '}
        <a href="/tools/square-photo-300x300/">300 x 300 px square photo</a>,
        a <a href="/tools/passport-photo-under-20kb/">passport photo under
        20KB</a>, and signature sizes of{' '}
        <a href="/tools/signature-size-150x60/">150 x 60 px</a> and{' '}
        <a href="/tools/signature-size-600x200/">600 x 200 px</a>. Portal
        rules differ and change between advertisements, so each page says
        plainly where a size is a strict limit, where quality will soften,
        and where compression is best effort. Always match the size printed
        on your own form.
      </p>

      <h2>2 January 2027: three new tools, 125 live</h2>
      <p>
        Three tools joined the box, taking the live count to 125 of 126,
        alongside 22 guides:
      </p>
      <ul>
        <li>
          <strong><a href="/tools/zakat-calculator/">Zakat Calculator</a>.</strong>{' '}
          Zakat on cash, gold, silver, business assets and money owed to you,
          with the nisab checked on the gold or silver basis at prices you
          enter. Nothing you type leaves your device.
        </li>
        <li>
          <strong><a href="/tools/barcode-generator/">Barcode Generator</a>.</strong>{' '}
          Print-ready EAN-13, UPC-A and EAN-8 retail barcodes with the check
          digit worked out for you, downloadable as PNG or SVG for labels.
        </li>
        <li>
          <strong><a href="/tools/invoice-generator/">Invoice Generator</a>.</strong>{' '}
          A clean professional invoice with items, quantities, discount, tax
          and part payment, downloaded as a PDF ready to send to your client.
        </li>
      </ul>
      <p>
        Search also learned the everyday words for them, so &quot;bill&quot;,
        &quot;nisab&quot; and &quot;ean label&quot; land on the right tool.
        The sitemap page now lists every tool, preset and guide, and preset
        pages name the preset itself in their steps and questions. The one
        tool still in testing is the AI Background Remover, for the licence
        and download-size reasons given on its page.
      </p>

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
