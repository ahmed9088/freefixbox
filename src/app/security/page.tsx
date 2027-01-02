import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata(
  'Security | FreeFixBox',
  'FreeFixBox tools run locally in your browser, so your files are never uploaded. Here is how to verify that yourself, and how to report a vulnerability.',
  '/security/',
);

export default function Page() {
  return (
    <>
      <h1>Security</h1>

      <h2>The short version</h2>
      <p>
        FreeFixBox has no file server to breach, because your files are never
        sent anywhere. Every tool runs locally in your browser: the page
        downloads the tool&apos;s program code, and that code reads and
        processes your file on your own device. There are no accounts and no
        passwords stored by us.
      </p>

      <h2>Verify it yourself</h2>
      <p>
        You do not have to take our word for it. Open any tool, then open your
        browser&apos;s developer tools and look at the Network panel (in
        Chrome or Edge, press F12 and choose Network; in Firefox, the same;
        in Safari, enable the Develop menu first). Clear the list, then pick a
        file and run the tool. You will see no upload of your file: at most,
        the first use of a heavier tool downloads its processing engine from
        this site, which is program code arriving, not your data leaving.
        Downloading your result also happens locally, straight from the page.
        The two speech tools are the stated exception: Voice Notes
        recognition, and Text to Speech with a voice marked online, are
        provided by your browser maker and may use that provider&apos;s
        service, as both tools and the privacy page state.
      </p>

      <h2>Passwords and signatures</h2>
      <p>
        When you protect a PDF, it is encrypted on your device with AES-256
        using the password you choose. The password is never transmitted, and
        we cannot recover it for you. The signature tool places a visual stamp
        only; it is not a certified digital signature. Both points are also
        stated in the <a href="/terms/">terms</a>.
      </p>

      <h2>Site protections</h2>
      <p>
        The site is served over HTTPS with a restrictive content security
        policy: scripts, workers and connections are limited to this site
        itself, framing by other sites is denied, and browser features the
        tools do not need, such as camera and location are switched off. The
        microphone is available only to the Voice Notes tool, only after
        you press start and allow it in your browser. Analytics and advertising are off by default, as
        described on the <a href="/privacy/">privacy page</a>, so there are no
        third-party trackers to worry about.
      </p>

      <h2>Reporting a vulnerability</h2>
      <p>
        If you find a security problem, please report it through{' '}
        <a href="https://www.itsahmed.tech">itsahmed.tech</a> with enough
        detail to reproduce it. Please give us a reasonable chance to fix it
        before publishing details. Reports are genuinely appreciated.
      </p>
    </>
  );
}
