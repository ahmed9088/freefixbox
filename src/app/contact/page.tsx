import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata(
  'Contact | FreeFixBox',
  'Contact Ahmed Saffar Memon, the maker of FreeFixBox, through itsahmed.tech. Bug reports, tool requests and business enquiries are all welcome there.',
  '/contact/',
);

export default function Page() {
  return (
    <>
      <h1>Contact</h1>
      <p>
        FreeFixBox is built and maintained by Ahmed Saffar Memon. The way to
        reach him is through his website:{' '}
        <a href="https://www.itsahmed.tech">itsahmed.tech</a>.
      </p>
      <p>
        There is no separate FreeFixBox mailbox yet, and we would rather say
        that plainly than publish an address nobody reads. Until a real
        mailbox exists, itsahmed.tech is the contact point for everything:
      </p>
      <ul>
        <li>A tool that is broken, confusing, or gives a wrong result.</li>
        <li>A tool you wish existed here.</li>
        <li>Privacy or security questions, including vulnerability reports.</li>
        <li>Business enquiries, such as a website or web app of your own.</li>
      </ul>
      <p>
        If you are reporting a problem with a tool, it helps to say which tool
        it was, what kind of file you used, and what happened. Please do not
        send the file itself unless it is not sensitive: your files are
        private by design, and most bugs can be described without them.
      </p>
    </>
  );
}
