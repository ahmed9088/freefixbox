import Link from 'next/link';
import ToolCard from '@/components/ToolCard';
import { ToolSearch } from '@/components/Discovery';
import { categories, presets, tools } from '@/content/registry';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata(
  'All Tools | FreeFixBox',
  'Every FreeFixBox tool, free with no sign-up and no limits. Files never leave your device.',
  '/tools/',
);

export default function ToolsPage() {
  const live = tools.filter((t) => t.status === 'live');
  return (
    <>
      <h1>All tools</h1>
      <p className="muted">
        {live.length} free tools, private and no sign-up. Files never leave your device.
      </p>
      <ToolSearch heading="Search all tools" />
      {categories.map((c) => {
        const inCategory = tools.filter((t) => t.category === c.slug);
        const liveCount = inCategory.filter((t) => t.status === 'live').length;
        return (
          <section key={c.slug}>
            <h2><Link href={`/tools/${c.slug}/`}>{c.name}</Link></h2>
            <p className="muted">{c.description} {liveCount} free tools.</p>
            <div className="grid">
              {inCategory.map((t) => <ToolCard key={t.slug} {...t} />)}
            </div>
          </section>
        );
      })}
      <h2>Presets</h2>
      <p className="muted">Ready-made settings for common jobs, like exact KB sizes for online forms.</p>
      <div className="grid">
        {presets.map((p) => <ToolCard key={p.slug} {...p} />)}
      </div>
    </>
  );
}
