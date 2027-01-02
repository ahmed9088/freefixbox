import type { MetadataRoute } from 'next';
import { categories, guides, infoPages, isIndexable, presets, siteUrl, tools } from '@/content/registry';

export const dynamic = 'force-static';

// Only indexable (live) pages are listed. No lastModified: the registry
// carries no per-page dates, and stamping every URL with the build time
// would claim pages changed when they did not.
export default function sitemap(): MetadataRoute.Sitemap {
  const entries: Array<{ path: string; priority: number }> = [
    { path: '/', priority: 1 },
    { path: '/tools/', priority: 0.9 },
    { path: '/guides/', priority: 0.8 },
    ...categories.map((c) => ({ path: `/tools/${c.slug}/`, priority: 0.8 })),
    ...tools
      .filter((t) => isIndexable(t.status))
      .map((t) => ({ path: `/tools/${t.slug}/`, priority: 0.7 })),
    ...presets
      .filter((p) => isIndexable(p.status))
      .map((p) => ({ path: `/tools/${p.slug}/`, priority: 0.6 })),
    ...guides
      .filter((g) => isIndexable(g.status))
      .map((g) => ({ path: `/guides/${g.slug}/`, priority: 0.6 })),
    ...infoPages.map((p) => ({ path: `/${p.slug}/`, priority: 0.4 })),
  ];
  return entries.map(({ path, priority }) => ({ url: `${siteUrl}${path}`, priority }));
}
