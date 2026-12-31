import Link from 'next/link';
import { infoPages, site } from '@/content/registry';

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
        <nav aria-label="Site">
          {infoPages.map((p) => (
            <Link key={p.slug} href={`/${p.slug}/`}>{p.name}</Link>
          ))}
          <Link href="/guides/">Guides</Link>
          <a href={site.makerUrl}>Built by Ahmed Saffar Memon</a>
        </nav>
      </div>
    </footer>
  );
}
