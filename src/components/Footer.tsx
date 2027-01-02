import Link from 'next/link';
import { categories, infoPages, site } from '@/content/registry';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <p className="brand">
            <span className="logo" aria-hidden="true">✓</span>
            FreeFixBox
          </p>
          <p className="muted">{site.tagline}</p>
        </div>
        <div>
          <h2>Tools</h2>
          <nav aria-label="Tool categories">
            {categories.map((c) => (
              <Link key={c.slug} href={`/tools/${c.slug}/`}>{c.name}</Link>
            ))}
          </nav>
        </div>
        <div>
          <h2>FreeFixBox</h2>
          <nav aria-label="Site">
            {infoPages.map((p) => (
              <Link key={p.slug} href={`/${p.slug}/`}>{p.name}</Link>
            ))}
            <Link href="/guides/">Guides</Link>
          </nav>
        </div>
      </div>
      <div className="footer-base">
        <span>Every tool is free. Files never leave your device.</span>
        <a href={site.makerUrl}>Built by Ahmed Saffar Memon</a>
      </div>
    </footer>
  );
}
