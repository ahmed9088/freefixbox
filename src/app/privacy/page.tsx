import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata(
  'Privacy | FreeFixBox',
  'Your files are processed locally in your browser and never leave your device. No accounts, no uploads. Analytics and advertising are off by default and will be disclosed here before they are ever switched on.',
  '/privacy/',
);

export default function Page() {
  return (
    <>
      <h1>Privacy</h1>
      <p className="muted">Last updated 31 December 2026.</p>

      <h2>Your files stay on your device</h2>
      <p>
        Every FreeFixBox tool runs locally in your browser. When you select a
        photo, a PDF or any other file, it is read and processed on your own
        device and the result is generated there too. Your files are never
        uploaded to FreeFixBox, never sent to a third party, and never stored
        anywhere by us. We could not look at your files if we wanted to: they
        never reach us. You can verify this yourself in your browser&apos;s
        network panel, as described on the{' '}
        <a href="/security/">security page</a>.
      </p>

      <h2>One exception: Voice Notes</h2>
      <p>
        Voice Notes uses your browser&apos;s built-in speech recognition.
        In Chrome, that recognition is provided by Google speech services,
        so the audio you dictate may leave your device for recognition, as
        the tool itself states before you start. No other tool sends your
        files or typed input anywhere, and the finished notes stay in your
        browser tab.
      </p>

      <h2>No accounts</h2>
      <p>
        There is no sign-up, no login and no user profile. We do not ask for
        your name, email address or phone number, and there is no account
        database to leak.
      </p>

      <h2>Cookies, analytics and advertising</h2>
      <p>
        Analytics and advertising are <strong>off by default</strong> and are
        currently off. The site does not set tracking cookies, does not load
        advertising scripts, and does not run analytics. Both features exist
        in the code only behind environment flags that default to off.
      </p>
      <p>
        If analytics or advertising are ever switched on, this page will be
        updated first, before they go live, naming exactly what is loaded,
        which company provides it, and what data it collects. Nothing will be
        enabled silently. Even then, your files would still be processed
        locally and never uploaded; that part does not change.
      </p>

      <h2>What your browser downloads</h2>
      <p>
        A few heavier tools download their processing engine the first time
        you use them, from this same website, and your browser may cache it
        for next time. For example, the PDF rendering tools fetch a renderer of about
        1.7 MB plus any font or character maps your PDF needs, the OCR tool fetches a recognition engine and language data
        (roughly 7 MB for English, about 1 MB more for Urdu), and the PDF
        password tool fetches an encryption engine of about 1.3 MB. These are
        program files coming <em>to</em> your device. Nothing about your
        files goes the other way.
      </p>

      <h2>Hosting logs</h2>
      <p>
        Like almost every website, the hosting provider that serves these
        static pages may keep standard server logs, such as the page
        requested, your IP address and browser type, for security and
        reliability. Those logs contain no file contents, because your files
        are never sent.
      </p>

      <h2>Questions</h2>
      <p>
        Privacy questions can be sent through{' '}
        <a href="https://www.itsahmed.tech">itsahmed.tech</a>, as explained on
        the <a href="/contact/">contact page</a>.
      </p>
    </>
  );
}
