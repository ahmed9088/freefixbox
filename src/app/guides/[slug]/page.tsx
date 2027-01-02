import { notFound } from 'next/navigation';
import Link from 'next/link';
import { guides, isIndexable, presets, tools } from '@/content/registry';
import { pageMetadata } from '@/lib/seo';
import JsonLd from '@/components/JsonLd';
import { articleSchema, breadcrumbSchema } from '@/lib/schema';

export function generateStaticParams() { return guides.map((g) => ({ slug: g.slug })); }

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = guides.find((x) => x.slug === slug);
  return g ? pageMetadata(`${g.name} | FreeFixBox Guide`, g.description, `/guides/${slug}/`, isIndexable(g.status)) : {};
}

const FALLBACK_TIPS = [
  'Keep your original file untouched and work on a copy, so you can always start again.',
  'Check the result once before you send or upload it. A ten second look catches most mistakes.',
  'Everything in this guide runs in your browser. Your file is never uploaded, which matters for ID documents and private papers.',
];

export default async function Guide({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = guides.find((x) => x.slug === slug);
  if (!g) notFound();

  const preset = presets.find((p) => p.slug === g.toolSlug);
  const owner = tools.find((t) => t.slug === g.toolSlug)
    || tools.find((t) => t.slug === preset?.parentTool);
  const related = (g.links && g.links.length > 0
    ? g.links
    : (owner?.related ?? []).map((relatedSlug) => ({
      slug: relatedSlug,
      label: tools.find((t) => t.slug === relatedSlug)?.name ?? relatedSlug,
    })))
    .filter((link) => link.slug !== g.toolSlug);
  const tips = g.tips && g.tips.length > 0 ? g.tips : FALLBACK_TIPS;
  const relatedGuides = guides
    .filter((x) => x.slug !== g.slug && x.status === 'live')
    .map((x) => ({
      guide: x,
      score: (x.toolSlug === g.toolSlug ? 2 : 0)
        + (x.links ?? []).filter((l) => related.some((r) => r.slug === l.slug)).length,
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => x.guide);

  return (
    <article className="guide">
      <JsonLd data={articleSchema(g.name, g.description, `/guides/${slug}/`)} />
      <JsonLd data={breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Guides', path: '/guides/' }, { name: g.name, path: `/guides/${slug}/` }])} />
      <p className="breadcrumb"><Link href="/guides/">Guides</Link><span className="sep" aria-hidden="true">/</span>{g.name}</p>
      <h1>{g.name}</h1>
      <p className="byline">By Ahmed Saffar Memon · Updated {g.updated ?? 'December 2026'}</p>
      <p className="page-intro">{g.description}</p>
      {g.status === 'live' && g.body ? (
        <>
          {g.detail && g.detail.length > 0 && (
            <>
              <h2>What to know first</h2>
              {g.detail.map((paragraph) => <p key={paragraph.slice(0, 40)}>{paragraph}</p>)}
            </>
          )}
          <h2>Step by step</h2>
          <ol className="guide-steps">
            {g.body.map((step) => <li key={step.slice(0, 40)}>{step}</li>)}
          </ol>
          <p><Link className="btn" href={`/tools/${g.toolSlug}/`}>Open the tool</Link></p>
          <h2>Practical tips</h2>
          <ul className="guide-tips">
            {tips.map((tip) => <li key={tip.slice(0, 40)}>{tip}</li>)}
          </ul>
          {related.length > 0 && (
            <>
              <h2>Related tools</h2>
              <div className="grid">
                {related.map((link) => {
                  const tool = tools.find((t) => t.slug === link.slug);
                  return (
                    <Link prefetch={false} className="card" key={link.slug} href={`/tools/${link.slug}/`}>
                      <span className="tile" aria-hidden="true">{link.label.charAt(0)}</span>
                      <h3>{link.label}</h3>
                      {tool && <p>{tool.description}</p>}
                    </Link>
                  );
                })}
              </div>
            </>
          )}
          {relatedGuides.length > 0 && (
            <>
              <h2>More guides</h2>
              <div className="grid">
                {relatedGuides.map((x) => (
                  <Link prefetch={false} className="card" key={x.slug} href={`/guides/${x.slug}/`}>
                    <h3>{x.name}</h3>
                    <p>{x.description}</p>
                    <span className="card-status">Read the guide</span>
                  </Link>
                ))}
              </div>
            </>
          )}
        </>
      ) : (
        <p className="muted">This guide is being prepared and will be published after review.</p>
      )}
    </article>
  );
}
