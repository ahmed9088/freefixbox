import { notFound } from 'next/navigation';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import ToolCard from '@/components/ToolCard';
import { FavouriteButton, RecentTracker, ToolSearch } from '@/components/Discovery';
import { AdSlot } from '@/components/Monetisation';
import JsonLd from '@/components/JsonLd';
import { categories, guides, isIndexable, presets, tools } from '@/content/registry';
import { pageMetadata, toolTitle } from '@/lib/seo';
import { breadcrumbSchema, faqSchema, toolSchema } from '@/lib/schema';
import { howToSteps, toolFaqs } from '@/lib/toolContent';

// Tool engines load only on tool pages, never in the homepage bundle.
const ToolWorkbench = dynamic(() => import('@/components/tools/ToolWorkbench'), {
  loading: () => (
    <section className="panel tool-panel" aria-label="Tool">
      <div className="tool-skeleton" aria-live="polite" aria-label="Loading the tool">
        <span className="skeleton-line skeleton-label" />
        <span className="skeleton-line skeleton-input" />
        <span className="skeleton-line skeleton-input" />
        <span className="skeleton-line skeleton-button" />
        <span className="sr-only">Loading the tool</span>
      </div>
    </section>
  ),
});

export function generateStaticParams() {
  return [...categories, ...tools, ...presets].map((x) => ({ slug: x.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const category = categories.find((x) => x.slug === slug);
  if (category) {
    return pageMetadata(
      `${category.name}: Free, Private and No Sign-Up | FreeFixBox`,
      category.description,
      `/tools/${slug}/`,
    );
  }
  const item = tools.find((x) => x.slug === slug) || presets.find((x) => x.slug === slug);
  if (!item) return {};
  const parent = 'parentTool' in item ? tools.find((t) => t.slug === item.parentTool) : undefined;
  const keywords = 'keywords' in item
    ? item.keywords
    : [...new Set([item.name.toLowerCase(), ...(parent ? parent.keywords : [])])];
  return pageMetadata(toolTitle(item.name), item.description, `/tools/${slug}/`, isIndexable(item.status), keywords);
}

export default async function ToolRoute({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const category = categories.find((x) => x.slug === slug);
  if (category) {
    return (
      <>
        <JsonLd data={breadcrumbSchema([{ name: 'Home', path: '/' }, { name: category.name, path: `/tools/${slug}/` }])} />
        <h1>{category.name}</h1>
        <p className="page-intro">{category.description}</p>
        <p className="muted">
          {tools.filter((t) => t.category === slug && t.status === 'live').length} tools in
          this category. Search, or browse the list below.
        </p>
        <ToolSearch category={slug} heading={`Search ${category.name.toLowerCase()}`} />
        <div className="grid">
          {tools.filter((t) => t.category === slug).map((t) => <ToolCard key={t.slug} {...t} />)}
        </div>
        <AdSlot />
      </>
    );
  }

  const tool = tools.find((x) => x.slug === slug);
  const preset = presets.find((x) => x.slug === slug);
  const item = tool || preset;
  if (!item) notFound();

  const parentTool = preset ? tools.find((t) => t.slug === preset.parentTool) : undefined;
  const liveSlug = tool?.status === 'live' ? tool.slug : preset?.status === 'live' && parentTool?.status === 'live' ? parentTool.slug : null;
  const relatedSlugs = preset && parentTool
    ? [parentTool.slug, ...(parentTool.related ?? []).filter((s) => s !== parentTool.slug)]
    : (tool?.related ?? []);
  const related = relatedSlugs
    .map((relatedSlug) => tools.find((t) => t.slug === relatedSlug))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));
  const owner = tool ?? parentTool;
  const ownerCategory = owner ? categories.find((c) => c.slug === owner.category) : undefined;
  const toolPresets = owner
    ? presets.filter((p) => p.parentTool === owner.slug && p.status === 'live' && p.slug !== slug)
    : [];
  const relevantGuides = guides.filter(
    (g) => g.status === 'live' && (g.toolSlug === slug || g.toolSlug === owner?.slug
      || (g.links ?? []).some((link) => link.slug === slug || link.slug === owner?.slug)),
  );
  const faqs = owner && liveSlug ? toolFaqs(owner, item.name) : [];

  return (
    <>
      <JsonLd data={toolSchema(item.name, item.description, `/tools/${slug}/`)} />
      <JsonLd data={breadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'Tools', path: '/tools/' },
        ...(ownerCategory ? [{ name: ownerCategory.name, path: `/tools/${ownerCategory.slug}/` }] : []),
        { name: item.name, path: `/tools/${slug}/` },
      ])} />
      {faqs.length > 0 && <JsonLd data={faqSchema(faqs)} />}
      <p className="breadcrumb">
        <Link href="/tools/">Tools</Link>
        {ownerCategory && <><span className="sep" aria-hidden="true">/</span><Link href={`/tools/${ownerCategory.slug}/`}>{ownerCategory.name}</Link></>}
        <span className="sep" aria-hidden="true">/</span>{item.name}
      </p>
      <div className="tool-head">
        <div>
          <h1>{item.name}</h1>
          <p className="page-intro">{item.description}</p>
        </div>
        {tool && (
          <p>
            <FavouriteButton slug={tool.slug} name={tool.name} />
            <RecentTracker slug={tool.slug} />
          </p>
        )}
      </div>

      {liveSlug ? (
        <>
          <ToolWorkbench slug={liveSlug} preset={preset?.preset} />
          <section className="panel">
            <h2>How it works</h2>
            <ol className="steps">
              {owner && howToSteps(owner, item.name).map((step) => <li key={step.slice(0, 40)}>{step}</li>)}
            </ol>
          </section>
          {faqs.length > 0 && (
            <section className="panel">
              <h2>Before you use it</h2>
              <div className="faq-list">
                {faqs.map((faq) => (
                  <details className="faq" key={faq.q}>
                    <summary>{faq.q}</summary>
                    <p>{faq.a}</p>
                  </details>
                ))}
              </div>
            </section>
          )}
        </>
      ) : (
        <section className="panel">
          <h2>In testing</h2>
          <p>
            This tool is not live yet. It stays out of search results until its engine passes
            real-file quality tests, because a poor result would feel fake. Everything else in
            the box is free and working now.
          </p>
          <p><Link className="btn" href="/tools/">Browse working tools</Link></p>
        </section>
      )}

      <AdSlot />
      {toolPresets.length > 0 && (
        <>
          <h2>Ready-made presets</h2>
          <div className="grid">
            {toolPresets.map((p) => (
              <Link className="card" key={p.slug} href={`/tools/${p.slug}/`}>
                <span className="tile" aria-hidden="true">{p.name.charAt(0)}</span>
                <h3>{p.name}</h3>
                <p>{p.description}</p>
              </Link>
            ))}
          </div>
        </>
      )}
      {relevantGuides.length > 0 && (
        <>
          <h2>Guides for this tool</h2>
          <div className="grid">
            {relevantGuides.map((g) => (
              <Link className="card" key={g.slug} href={`/guides/${g.slug}/`}>
                <span className="tile" aria-hidden="true">{g.name.charAt(0)}</span>
                <h3>{g.name}</h3>
                <p>{g.description}</p>
              </Link>
            ))}
          </div>
        </>
      )}
      {related.length > 0 && (
        <>
          <h2>Related tools</h2>
          <div className="grid">
            {related.map((t) => <ToolCard key={t.slug} {...t} />)}
          </div>
        </>
      )}
    </>
  );
}
