import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata(
  'Terms | FreeFixBox',
  'FreeFixBox is free to use, with no account and no warranty. Check important outputs before submitting them. The PDF signature is a visual stamp, not a certified e-signature.',
  '/terms/',
);

export default function Page() {
  return (
    <>
      <h1>Terms of use</h1>
      <p className="muted">Last updated 31 December 2026.</p>

      <h2>Free to use</h2>
      <p>
        FreeFixBox is free for personal and commercial use. There is no
        account, no subscription and no usage limit. You own the files you
        create with these tools; we claim no rights over your inputs or your
        outputs, which in any case never leave your device.
      </p>

      <h2>Check your outputs</h2>
      <p>
        The tools are provided as they are, without warranty. They are built
        carefully and tested, but you are responsible for checking the result
        before you rely on it, especially for official submissions: confirm
        that a compressed photo still looks right and meets the portal&apos;s
        size limit, that a merged PDF has every page, and that OCR text is
        accurate before you paste it anywhere important. Keep your original
        files; FreeFixBox never modifies them, it creates new ones.
      </p>

      <h2>Signatures and passwords</h2>
      <p>
        The PDF signature tool places a <strong>visual stamp</strong> of your
        signature on the page. It is not a certified digital signature and
        does not prove identity or detect later tampering. If a document
        legally requires a certified e-signature, use a certified signing
        service instead.
      </p>
      <p>
        The protect-PDF tool encrypts with AES-256 using the password you set.
        That encryption is real, which also means a forgotten password cannot
        be recovered by us or anyone else. Store your password somewhere safe.
      </p>

      <h2>Fair use</h2>
      <p>
        Do not use FreeFixBox to break the law, to infringe other
        people&apos;s rights, or to attack the site itself. Because everything
        runs on your device, what you process is your responsibility.
      </p>

      <h2>Changes</h2>
      <p>
        Tools may be added, improved or removed over time, and these terms may
        be updated. Material changes will be noted on the{' '}
        <a href="/changelog/">changelog</a>. Continuing to use the site after a
        change means you accept the updated terms.
      </p>
    </>
  );
}
