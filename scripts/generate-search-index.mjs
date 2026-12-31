// Generates src/content/toolIndex.json: the slim tool list the client
// search downloads. The full registry (guides, presets, info pages) stays
// server-side, so the homepage bundle does not carry it.
// Run after editing registry.json:  node scripts/generate-search-index.mjs
// scripts/validate-registry.mjs fails if the index is stale.
import fs from 'node:fs';

const registry = JSON.parse(
  fs.readFileSync(new URL('../src/content/registry.json', import.meta.url), 'utf8'),
);
const index = registry.tools.map((t) => ({
  slug: t.slug,
  name: t.name,
  category: t.category,
  description: t.description,
  status: t.status,
  keywords: t.keywords,
}));
fs.writeFileSync(
  new URL('../src/content/toolIndex.json', import.meta.url),
  `${JSON.stringify(index)}\n`,
);
// Popular subset ships with the homepage; the full index lazy-loads.
const searchLogic = fs.readFileSync(new URL('../src/lib/searchLogic.js', import.meta.url), 'utf8');
const popularSlugs = [...searchLogic.matchAll(/'([a-z0-9-]+)',/g)]
  .map((m) => m[1])
  .filter((slug, i, all) => index.some((t) => t.slug === slug) && all.indexOf(slug) === i)
  .slice(0, 24);
const popular = popularSlugs.map((slug) => index.find((t) => t.slug === slug));
fs.writeFileSync(
  new URL('../src/content/popularIndex.json', import.meta.url),
  `${JSON.stringify(popular)}\n`,
);
console.log(`Search index written: ${index.length} tools, ${popular.length} popular.`);
