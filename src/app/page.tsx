import Link from 'next/link';
import { SavedTools, ToolSearch } from '@/components/Discovery';
import { AdSlot } from '@/components/Monetisation';
import { categories, guides, presets, site, tools } from '@/content/registry';

export default function Home() {
  const live = tools.filter((t) => t.status === 'live');
  const livePresets = presets.filter((p) => p.status === 'live');
  const liveGuides = guides.filter((g) => g.status === 'live');
  return (
    <>
      <section className="hero">
        <h1>Open the box. Fix it free.</h1>
        <p className="hero-tagline">{site.tagline}</p>
        <p className="hero-counts">
          {live.length} free tools · {livePresets.length} ready-made presets · {liveGuides.length} guides
        </p>
        <p className="hero-quick">
          Most used:{' '}
          <Link href="/tools/compress-image-to-exact-size/">photo to exact KB</Link>
          {' · '}
          <Link href="/tools/merge-pdf/">merge PDF</Link>
          {' · '}
          <Link href="/tools/heic-to-jpg/">HEIC to JPG</Link>
          {' · '}
          <Link href="/tools/passport-photo-maker/">passport photo</Link>
          {' · '}
          <Link href="/tools/image-to-text/">image to text</Link>
        </p>
      </section>

      <ToolSearch heading="Find a tool" />
      <SavedTools />
      <AdSlot />

      <h2 className="section-title">Categories</h2>
      <div className="grid">
        {categories.map((c) => {
          const count = live.filter((t) => t.category === c.slug).length;
          return (
            <Link className="card" key={c.slug} href={`/tools/${c.slug}/`}>
              <h3>{c.name}</h3>
              <p>{c.description}</p>
              <span className="card-status">{count} free tools</span>
            </Link>
          );
        })}
      </div>

      <section className="panel">
        <h2>Why FreeFixBox is free</h2>
        <p>
          Other sites charge for batch files, bigger limits, exact-size compression, OCR and
          password protection. Here every tool is free, with no sign-up, no watermark and no daily
          limits, because the work happens on your own device instead of a server we have to pay for.
        </p>
        <p>
          <Link href="/about/">About FreeFixBox</Link> · <Link href="/privacy/">Privacy</Link> ·{' '}
          <Link href="/guides/">Guides</Link>
        </p>
      </section>
    </>
  );
}
