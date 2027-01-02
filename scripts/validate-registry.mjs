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
  if (t.status === 'live') {
    // Related cards are the main contextual links between tool pages.
    // A live page must offer three distinct, working next steps, never a
    // card for a tool that is still in testing.
    const related = t.related || [];
    if (related.length !== 3) errors.push(`tool ${t.slug} needs exactly 3 related tools, has ${related.length}`);
    if (new Set(related).size !== related.length) errors.push(`tool ${t.slug} lists a related tool twice`);
    for (const slug of related) {
      const target = r.tools.find((x) => x.slug === slug);
      if (target && target.status !== 'live') {
        errors.push(`tool ${t.slug} lists ${slug} as related but it is ${target.status}, not live`);
      }
    }
  }
}
// No live tool may be left without a contextual link in: every live tool
// needs at least one incoming related link from another live tool, so new
// tools cannot quietly become orphans that only the index pages mention.
const relatedIncoming = new Map(r.tools.map((t) => [t.slug, 0]));
for (const t of r.tools) {
  if (t.status !== 'live') continue;
  for (const slug of t.related || []) {
    if (relatedIncoming.has(slug)) relatedIncoming.set(slug, relatedIncoming.get(slug) + 1);
  }
}
for (const t of r.tools) {
  if (t.status === 'live' && relatedIncoming.get(t.slug) === 0) {
    errors.push(`tool ${t.slug} has no incoming related link from any live tool`);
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
const presetSlugs = new Set(r.presets.map((p) => p.slug));
const presetDescriptions = new Map();
const presetConfigs = new Map();
for (const p of r.presets) {
  if (p.status === 'live' && p.description.length < 90) {
    errors.push(`preset ${p.slug} live description too thin (${p.description.length} chars)`);
  }
  // Preset pages must not be near-duplicates of each other: every live
  // preset needs its own description and its own preconfigured values.
  if (p.status === 'live') {
    if (presetDescriptions.has(p.description)) {
      errors.push(`preset ${p.slug} duplicates the description of ${presetDescriptions.get(p.description)}`);
    }
    presetDescriptions.set(p.description, p.slug);
    const config = `${p.parentTool}:${JSON.stringify(p.preset)}`;
    if (presetConfigs.has(config)) {
      errors.push(`preset ${p.slug} preconfigures the same values as ${presetConfigs.get(config)}`);
    }
    presetConfigs.set(config, p.slug);
  }
}
for (const g of r.guides) {
  req(g, ['slug', 'name', 'toolSlug', 'description', 'status'], 'guide ' + g.slug);
  if (!toolSlugs.has(g.toolSlug) && !presetSlugs.has(g.toolSlug)) {
    errors.push(`guide ${g.slug} toolSlug ${g.toolSlug} is not a tool or preset`);
  }
  if (g.status === 'live' && (!Array.isArray(g.body) || g.body.length < 3)) {
    errors.push(`guide ${g.slug} is live but has no real body steps`);
  }
  // The byline date must be a real month the guide was written or updated,
  // in the exact form the guide page prints.
  if (g.updated !== undefined
    && !/^(January|February|March|April|May|June|July|August|September|October|November|December) \d{4}$/.test(g.updated)) {
    errors.push(`guide ${g.slug} updated "${g.updated}" is not in "Month YYYY" form`);
  }
  for (const link of g.links || []) {
    if (!toolSlugs.has(link.slug) && !presetSlugs.has(link.slug)) {
      errors.push(`guide ${g.slug} links to unknown ${link.slug}`);
    }
    if (link.slug === g.toolSlug) errors.push(`guide ${g.slug} links to its own tool as related`);
  }
}
const infoSeen = new Set();
for (const p of r.infoPages) {
  req(p, ['slug', 'name'], 'infoPage ' + p.slug);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.slug || '')) errors.push(`infoPage ${p.slug} has invalid slug`);
  if (infoSeen.has(p.slug)) errors.push(`duplicate infoPage ${p.slug}`);
  infoSeen.add(p.slug);
}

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
  const fresh = r.tools.map((t) => ({
    slug: t.slug, name: t.name, category: t.category,
    description: t.description, status: t.status, keywords: t.keywords,
  }));
  if (JSON.stringify(index) !== JSON.stringify(fresh)) {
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
