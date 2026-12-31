import Link from 'next/link';
import { guides } from '@/content/registry';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata(
  'Guides | FreeFixBox',
  'Short, practical guides for form photos, PDFs, QR codes and everyday file problems. Every tool is free and files never leave your device.',
  '/guides/',
);

export default function Guides() {
  const live = guides.filter((g) => g.status === 'live');
  return (
    <>
      <h1>Guides</h1>
      <p className="page-intro">
        Short guides for the file problems that actually stop people: a photo a portal keeps
        rejecting, a PDF too big to send, an iPhone picture Windows will not open. Each guide
        ends at a free tool that runs in your browser, so your files stay on your device.
      </p>
      <p className="muted">{live.length} guides, written by Ahmed Saffar Memon.</p>
      <div className="grid">
        {live.map((g) => (
          <Link className="card" key={g.slug} href={`/guides/${g.slug}/`}>
            <h2>{g.name}</h2>
            <p>{g.description}</p>
            <span className="card-status">Read the guide</span>
          </Link>
        ))}
      </div>
    </>
  );
}
