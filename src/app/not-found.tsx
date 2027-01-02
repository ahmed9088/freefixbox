import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Page Not Found | FreeFixBox',
  description: 'That page is not in the box. Search the free tools, or start from a popular one. No sign-up, files never leave your device.',
  robots: { index: false, follow: true },
};
import { ToolSearch } from '@/components/Discovery';
import { POPULAR_SLUGS } from '@/lib/searchLogic';
import { tools } from '@/content/registry';

export default function NotFound() {
  const popular = POPULAR_SLUGS
    .map((slug) => tools.find((t) => t.slug === slug))
    .filter(Boolean)
    .slice(0, 6);
  return (
    <>
      <section className="hero">
        <h1>Page not found</h1>
        <p>That page is not in the box. Search for the tool you need, or start from a popular one.</p>
      </section>
      <ToolSearch heading="Search free tools" />
      <h2>Popular tools</h2>
      <ul>
        {popular.map((t) => (
          <li key={t!.slug}><Link href={`/tools/${t!.slug}/`}>{t!.name}</Link></li>
        ))}
      </ul>
      <p><Link href="/">Home</Link> · <Link href="/tools/">All tools</Link> · <Link href="/guides/">Guides</Link></p>
    </>
  );
}
