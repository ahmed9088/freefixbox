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
        <p className="hero-stats">
          <span><strong>{live.length}</strong> free tools</span>
          <span className="dot" aria-hidden="true">·</span>
          <span><strong>{livePresets.length}</strong> ready-made presets</span>
          <span className="dot" aria-hidden="true">·</span>
          <span><strong>{liveGuides.length}</strong> guides</span>
        </p>
        <p className="hero-popular">
          <span className="label">Popular:</span>
          <Link className="chip-link" href="/tools/compress-image-to-exact-size/">Photo to exact KB</Link>
          <Link className="chip-link" href="/tools/merge-pdf/">Merge PDF</Link>
          <Link className="chip-link" href="/tools/heic-to-jpg/">HEIC to JPG</Link>
          <Link className="chip-link" href="/tools/passport-photo-maker/">Passport photo</Link>
          <Link className="chip-link" href="/tools/image-to-text/">Image to text</Link>
        </p>
      </section>

      <div className="trust-row">
        <div className="trust-item"><span className="tick" aria-hidden="true">✓</span><div><strong>Files stay on your device</strong><span>Every tool runs in your browser</span></div></div>
        <div className="trust-item"><span className="tick" aria-hidden="true">✓</span><div><strong>No sign-up</strong><span>Open a tool and start right away</span></div></div>
        <div className="trust-item"><span className="tick" aria-hidden="true">✓</span><div><strong>No watermark, no limits</strong><span>Batch files and exact sizes included</span></div></div>
        <div className="trust-item"><span className="tick" aria-hidden="true">✓</span><div><strong>Free, all of it</strong><span>What others charge for is free here</span></div></div>
      </div>

      <ToolSearch heading="Find a tool" />
      <SavedTools />
      <AdSlot />

      <h2 className="section-title">Categories</h2>
      <p className="section-sub">Pick a category, or search above. Every tool opens ready to use.</p>
      <div className="grid">
        {categories.map((c) => {
          const count = live.filter((t) => t.category === c.slug).length;
          return (
            <Link className="card" key={c.slug} href={`/tools/${c.slug}/`}>
              <span className="tile" aria-hidden="true">{c.name.charAt(0)}</span>
              <h3>{c.name}</h3>
              <p>{c.description}</p>
              <span className="card-status">{count} free tools</span>
            </Link>
          );
        })}
      </div>

      <section className="why">
        <h2>Why FreeFixBox is free</h2>
        <div className="why-grid">
          <div className="why-item">
            <h3>Your device does the work</h3>
            <p>
              Other sites charge because your files run on their servers. Here the work happens
              in your own browser, so there is no server bill to pass on to you.
            </p>
          </div>
          <div className="why-item">
            <h3>Private by design</h3>
            <p>
              Photos, CNIC scans and documents never leave your phone or computer. Nothing is
              uploaded, stored or seen by anyone else.
            </p>
          </div>
          <div className="why-item">
            <h3>No catches</h3>
            <p>
              Batch files, exact-size compression, OCR and password protection are all free,
              with no sign-up, no watermark and no daily limits.
            </p>
          </div>
        </div>
        <p className="why-links">
          <Link href="/about/">About FreeFixBox</Link> · <Link href="/privacy/">Privacy</Link> ·{' '}
          <Link href="/guides/">Guides</Link>
        </p>
      </section>
    </>
  );
}
