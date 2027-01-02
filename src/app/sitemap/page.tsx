import Link from 'next/link';
import { categories, guides, infoPages, presets, tools } from '@/content/registry';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata(
  'Sitemap | FreeFixBox',
  'Every FreeFixBox category, tool, preset and guide on one page. All free, no sign-up, files never leave your device.',
  '/sitemap/',
);

export default function Page() {
  const liveTools = tools.filter((t) => t.status === 'live');
  const livePresets = presets.filter((p) => p.status === 'live');
  const liveGuides = guides.filter((g) => g.status === 'live');
  return (
    <>
      <h1>Sitemap</h1>
      <p className="page-intro">
        Every page in the box: {liveTools.length} free tools, {livePresets.length} ready-made
        presets and {liveGuides.length} guides. No sign-up, and files never leave your device.
      </p>

      <h2>Categories</h2>
      <ul>
        <li><Link href="/tools/">All tools</Link></li>
        {categories.map((c) => (
          <li key={c.slug}><Link href={`/tools/${c.slug}/`}>{c.name}</Link></li>
        ))}
        <li><Link href="/guides/">Guides</Link></li>
      </ul>

      {categories.map((c) => (
        <section key={c.slug}>
          <h2>{c.name}</h2>
          <ul>
            {liveTools
              .filter((t) => t.category === c.slug)
              .map((t) => (
                <li key={t.slug}><Link href={`/tools/${t.slug}/`}>{t.name}</Link></li>
              ))}
          </ul>
        </section>
      ))}

      <h2>Ready-made presets</h2>
      <ul>
        {livePresets.map((p) => (
          <li key={p.slug}><Link href={`/tools/${p.slug}/`}>{p.name}</Link></li>
        ))}
      </ul>

      <h2>Guides</h2>
      <ul>
        {liveGuides.map((g) => (
          <li key={g.slug}><Link href={`/guides/${g.slug}/`}>{g.name}</Link></li>
        ))}
      </ul>

      <h2>About FreeFixBox</h2>
      <ul>
        {infoPages.map((p) => (
          <li key={p.slug}><Link href={`/${p.slug}/`}>{p.name}</Link></li>
        ))}
      </ul>
    </>
  );
}
