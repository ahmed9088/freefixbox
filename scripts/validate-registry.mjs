import fs from 'node:fs';

const r = JSON.parse(fs.readFileSync(new URL('../src/content/registry.json', import.meta.url), 'utf8'));
const errors = [];
const seen = new Map();
const req = (obj, fields, label) => fields.forEach((f) => {
  if (obj[f] === undefined || obj[f] === '') errors.push(`${label} missing ${f}`);
});

for (const c of r.categories) req(c, ['slug', 'name', 'description'], 'category');
const catSlugs = new Set(r.categories.map((c) => c.slug));

for (const [group, items] of [['tool', r.tools], ['preset', r.presets], ['guide', r.guides], ['category', r.categories]]) {
  for (const item of items) {
    const key = `${group}:${item.slug}`;
    const route = group === 'guide' ? `/guides/${item.slug}` : `/tools/${item.slug}`;
    if (seen.has(route)) errors.push(`duplicate route ${route} (${seen.get(route)} and ${key})`);
    seen.set(route, key);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.slug || '')) errors.push(`${key} has invalid slug`);
  }
}

const toolSlugs = new Set(r.tools.map((t) => t.slug));
for (const t of r.tools) {
  req(t, ['slug', 'name', 'category', 'description', 'status', 'engine', 'keywords'], 'tool ' + t.slug);
  if (!catSlugs.has(t.category)) errors.push(`tool ${t.slug} has unknown category ${t.category}`);
  if (!Array.isArray(t.keywords) || t.keywords.length < 3) errors.push(`tool ${t.slug} needs at least 3 keywords`);
  if (t.status === 'live' && t.description.length < 60) errors.push(`tool ${t.slug} live description too thin`);
  for (const related of t.related || []) {
    if (!toolSlugs.has(related)) errors.push(`tool ${t.slug} related ${related} is not in the registry`);
    if (related === t.slug) errors.push(`tool ${t.slug} lists itself as related`);
  }
}
for (const p of r.presets) {
  req(p, ['slug', 'name', 'parentTool', 'preset', 'description', 'status'], 'preset ' + p.slug);
  if (!toolSlugs.has(p.parentTool)) errors.push(`preset ${p.slug} parent ${p.parentTool} not in registry yet`);
  const parent = r.tools.find((t) => t.slug === p.parentTool);
  if (p.status === 'live' && parent && parent.status !== 'live') {
    errors.push(`preset ${p.slug} is live but parent ${p.parentTool} is ${parent.status}`);
  }
  if (p.status === 'live' && (!p.preset || !Object.keys(p.preset).length)) {
    errors.push(`preset ${p.slug} is live but preconfigures nothing`);
  }
}
for (const g of r.guides) req(g, ['slug', 'name', 'toolSlug', 'description', 'status'], 'guide ' + g.slug);

// A tool may only be "live" when a real component exists in the workbench map,
// and every component in the map must be marked live. This stops placeholder
// pages from ever being indexed as working tools.
const workbench = fs.readFileSync(new URL('../src/components/tools/ToolWorkbench.tsx', import.meta.url), 'utf8');
const componentSlugs = new Set([...workbench.matchAll(/'([a-z0-9-]+)':\s*lazy\(/g)].map((m) => m[1]));
for (const t of r.tools) {
  if (t.status === 'live' && !componentSlugs.has(t.slug)) {
    errors.push(`tool ${t.slug} is live but has no component in ToolWorkbench`);
  }
  if (t.status !== 'live' && componentSlugs.has(t.slug)) {
    errors.push(`tool ${t.slug} has a component but is not marked live`);
  }
}

// The client search index must match the registry, or search goes stale.
try {
  const index = JSON.parse(fs.readFileSync(new URL('../src/content/toolIndex.json', import.meta.url), 'utf8'));
  const fresh = r.tools.map((t) => t.slug).join(',');
  if (index.map((t) => t.slug).join(',') !== fresh) {
    errors.push('toolIndex.json is stale: run node scripts/generate-search-index.mjs');
  }
} catch {
  errors.push('toolIndex.json missing: run node scripts/generate-search-index.mjs');
}

if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
const live = r.tools.filter((t) => t.status === 'live').length;
console.log(
  `Registry OK: ${r.categories.length} categories, ${r.tools.length} tools (${live} live, ${r.tools.length - live} migrating), ` +
  `${r.presets.length} presets, ${r.guides.length} guides. Target: ${r.inventoryTarget.totalPages} pages.`,
);
