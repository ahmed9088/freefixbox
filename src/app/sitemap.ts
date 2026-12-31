import type {MetadataRoute} from 'next'; import {categories,guides,infoPages,isIndexable,presets,siteUrl,tools} from '@/content/registry';
export const dynamic='force-static';
export default function sitemap():MetadataRoute.Sitemap{const now=new Date();const urls=['/','/tools/','/guides/',...infoPages.map(p=>`/${p.slug}/`),...categories.map(c=>`/tools/${c.slug}/`),...tools.filter(t=>isIndexable(t.status)).map(t=>`/tools/${t.slug}/`),...presets.filter(p=>isIndexable(p.status)).map(p=>`/tools/${p.slug}/`),...guides.filter(g=>isIndexable(g.status)).map(g=>`/guides/${g.slug}/`)];
return urls.map(url=>({url:`${siteUrl}${url}`,lastModified:now,changeFrequency:'weekly',priority:url==='/'?1:0.7}));}
