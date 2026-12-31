import { notFound } from 'next/navigation';
import Link from 'next/link';
import { guides, isIndexable } from '@/content/registry';
import { pageMetadata } from '@/lib/seo';

export function generateStaticParams() { return guides.map((g) => ({ slug: g.slug })); }

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = guides.find((x) => x.slug === slug);
  return g ? pageMetadata(`${g.name} | FreeFixBox Guide`, g.description, `/guides/${slug}/`, isIndexable(g.status)) : {};
}

export default async function Guide({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = guides.find((x) => x.slug === slug);
  if (!g) notFound();
  return (
    <>
      <p className="muted"><Link href="/guides/">Guides</Link> / {g.name}</p>
      <h1>{g.name}</h1>
      <p>{g.description}</p>
      {g.status === 'live' && g.body ? (
        <>
          <ol>
            {g.body.map((step) => <li key={step.slice(0, 40)}>{step}</li>)}
          </ol>
          <p><Link className="btn" href={`/tools/${g.toolSlug}/`}>Open the tool</Link></p>
          {g.links && g.links.length > 0 && (
            <>
              <h2>Related tools</h2>
              <ul>
                {g.links.map((link) => (
                  <li key={link.slug}><Link href={`/tools/${link.slug}/`}>{link.label}</Link></li>
                ))}
              </ul>
            </>
          )}
        </>
      ) : (
        <p className="muted">This guide is being prepared and will be published after review.</p>
      )}
    </>
  );
}
