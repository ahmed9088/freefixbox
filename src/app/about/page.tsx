import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata(
  'About FreeFixBox | FreeFixBox',
  'FreeFixBox is a free toolbox built by Ahmed Saffar Memon. Every tool is free, with no sign-up, no watermark and no daily limits, and files never leave your device.',
  '/about/',
);

export default function Page() {
  return (
    <>
      <h1>About FreeFixBox</h1>
      <p>
        FreeFixBox is a free toolbox for the small jobs people hit every day:
        compressing a photo to an exact size for a portal upload, merging or
        splitting a PDF, reading text out of a picture, making a QR code,
        cleaning up text, and dozens of similar tasks. It is built and
        maintained by Ahmed Saffar Memon, a full-stack developer based in
        Hyderabad, Sindh, Pakistan.
      </p>
      <h2>How it works</h2>
      <p>
        Every tool runs inside your browser, on your own device. When you pick
        a file, it is read by the page and processed locally. It is never
        uploaded to a server, because there is no server doing the work: this
        site is a set of static pages, and the tools are programs your browser
        downloads once and runs itself. That is also why there is nothing to
        sign up for. There are no accounts, no watermarks, no daily limits and
        no file-size paywalls. The features other sites charge for, such as
        batch processing, exact-size compression and OCR, are free here.
      </p>
      <h2>What it costs</h2>
      <p>
        Nothing. FreeFixBox is free to use, in full. Advertising and analytics
        are switched off by default; if that ever changes, it will be
        disclosed on the <a href="/privacy/">privacy page</a> before anything
        goes live, and the tools themselves will stay free.
      </p>
      <h2>Who made it</h2>
      <p>
        Ahmed builds websites and web apps for clients, and built FreeFixBox
        as a public toolbox anyone can use. You can see his work and get in
        touch through{' '}
        <a href="https://www.itsahmed.tech">itsahmed.tech</a>. If a tool is
        missing, broken, or could be better, that is the place to say so. See
        the <a href="/contact/">contact page</a> for details.
      </p>
    </>
  );
}
