import Link from 'next/link';

export default function ToolCard({ slug, name, description, status }: {
  slug: string; name: string; description: string; status?: string;
}) {
  return (
    <Link className="card" href={`/tools/${slug}/`}>
      <h3>{name}</h3>
      <p>{description}</p>
      {status && status !== 'live' && <span className="card-status">Coming soon</span>}
    </Link>
  );
}
