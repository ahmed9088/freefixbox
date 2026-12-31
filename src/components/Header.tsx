import Link from 'next/link';
import { categories } from '@/content/registry';

export default function Header() {
  return (
    <header className="header">
      <div className="header-inner">
        <Link className="brand" href="/">
          <span className="logo" aria-hidden="true">✓</span>
          FreeFixBox
        </Link>
        <nav aria-label="Categories">
          {categories.map((c) => (
            <Link key={c.slug} href={`/tools/${c.slug}/`}>{c.name.replace(' Tools', '')}</Link>
          ))}
          <Link href="/guides/">Guides</Link>
        </nav>
      </div>
    </header>
  );
}
