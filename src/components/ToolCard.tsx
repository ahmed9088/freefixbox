import Link from 'next/link';

export default function ToolCard({ slug, name, description, status }: {
  slug: string; name: string; description: string; status?: string;
}) {
  return (
    <Link prefetch={false} className="card" href={`/tools/${slug}/`}>
      <span className="tile" aria-hidden="true">{name.charAt(0)}</span>
      <h3>{name}</h3>
      <p>{description}</p>
      {status && status !== 'live' && <span className="card-status">Coming soon</span>}
    </Link>
  );
}
