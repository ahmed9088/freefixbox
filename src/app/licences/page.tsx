import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata(
  'Licences | FreeFixBox',
  'FreeFixBox is built with open-source software. The third-party engines and libraries used by the tools, and their licences.',
  '/licences/',
);

export default function Page() {
  return (
    <>
      <h1>Licences</h1>
      <p>
        FreeFixBox is built with open-source software, and we are grateful to
        the people who made it. This page lists the third-party engines and
        libraries that run in your browser when you use the tools, and the
        licence each one is used under. Every licence here permits
        commercial use, including on a free site like this one.
      </p>

      <h2>Engines that download on first use</h2>
      <p>
        Heavier tools download their processing engine from this site the
        first time you run them, so ordinary pages stay light. The engine
        still runs entirely on your device; your files are never uploaded.
      </p>
      <ul>
        <li>
          <strong>pdf.js</strong> (Mozilla), used by PDF to JPG, Extract Text
          from PDF and Extract Images from PDF. Apache License 2.0.
        </li>
        <li>
          <strong>Tesseract.js and the Tesseract OCR engine</strong>, used by
          Image to Text. Apache License 2.0. The English and Urdu language
          data is MIT licensed.
        </li>
        <li>
          <strong>qpdf</strong>, used by Protect PDF to encrypt with
          AES-256. Apache License 2.0, through an ISC licensed WebAssembly
          wrapper.
        </li>
        <li>
          <strong>libheif</strong>, used by HEIC to JPG to decode iPhone
          photos, through the ISC licensed heic-decode wrapper. libheif is
          used unmodified under the GNU Lesser General Public License
          version 3 (LGPL-3.0). Its source code is available from the{' '}
          <a href="https://github.com/catdad-experiments/libheif-js">
            libheif-js project
          </a>{' '}
          and the{' '}
          <a href="https://github.com/strukturag/libheif">libheif project</a>.
        </li>
      </ul>

      <h2>Libraries in the pages themselves</h2>
      <ul>
        <li>
          <strong>Next.js</strong> (Vercel) and <strong>React</strong>{' '}
          (Meta), the framework the site is built with. MIT licence.
        </li>
        <li>
          <strong>pdf-lib</strong>, used by the PDF merge, split, edit and
          sign tools. MIT licence.
        </li>
        <li>
          <strong>qrcode</strong>, used by the QR code generators. MIT
          licence.
        </li>
      </ul>

      <h2>Full licence texts</h2>
      <p>
        The MIT and ISC licence texts are at{' '}
        <a href="https://opensource.org/licenses">opensource.org</a>, the
        Apache License 2.0 at{' '}
        <a href="https://www.apache.org/licenses/LICENSE-2.0">apache.org</a>,
        and the LGPL-3.0 at{' '}
        <a href="https://www.gnu.org/licenses/lgpl-3.0.html">gnu.org</a>. A
        complete list with exact versions is kept in the project repository
        as THIRD_PARTY_NOTICES.md. Questions about any of this can come
        through the <a href="/contact/">contact page</a>.
      </p>
    </>
  );
}
