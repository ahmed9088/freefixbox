import { notFound } from 'next/navigation';
import Link from 'next/link';
import { guides, isIndexable, presets, tools } from '@/content/registry';
import { pageMetadata } from '@/lib/seo';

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

  return (
    <article className="guide">
      <p className="breadcrumb"><Link href="/guides/">Guides</Link><span className="sep" aria-hidden="true">/</span>{g.name}</p>
      <h1>{g.name}</h1>
      <p className="byline">By Ahmed Saffar Memon · Updated December 2026</p>
      <p className="page-intro">{g.description}</p>
      {g.status === 'live' && g.body ? (
        <>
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
                    <Link className="card" key={link.slug} href={`/tools/${link.slug}/`}>
                      <span className="tile" aria-hidden="true">{link.label.charAt(0)}</span>
                      <h3>{link.label}</h3>
                      {tool && <p>{tool.description}</p>}
                    </Link>
                  );
                })}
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
