import Link from 'next/link';
import { pageMetadata } from '@/lib/seo';

// Fallback shown by the service worker when a page is opened offline
// before it has ever been visited. Not in the sitemap and noindex:
// it is a utility page, not content.
export const metadata = pageMetadata(
  'Offline | FreeFixBox',
  'You are offline. FreeFixBox tools you have already opened keep working without a connection, because they run on your device.',
  '/offline/',
  false,
);

export default function Page() {
  return (
    <>
      <h1>You are offline</h1>
      <p className="page-intro">
        This page has not been opened on this device yet, so there is no
        saved copy to show without a connection.
      </p>
      <section className="panel">
        <h2>What still works</h2>
        <p>
          Tools and pages you have already opened on this device reopen
          offline, and they keep working because every tool runs locally
          in your browser. Your files never leave your device, online or
          offline.
        </p>
        <p>
          A few heavier tools download their engine the first time you use
          them, so their first run needs a connection. After that first
          download your browser keeps the engine for next time.
        </p>
        <p>
          <Link className="btn" href="/tools/">Browse tools</Link>{' '}
          <Link className="btn btn-ghost" href="/">Home</Link>
        </p>
      </section>
    </>
  );
}
