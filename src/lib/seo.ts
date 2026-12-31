import type { Metadata } from 'next';
import { site, siteUrl } from '@/content/registry';

export function pageMetadata(
  title: string, description: string, path: string, indexable = true, keywords?: string[],
): Metadata {
  const url = `${siteUrl}${path}`;
  return {
    title,
    description,
    keywords,
    alternates: { canonical: url },
    robots: indexable ? { index: true, follow: true } : { index: false, follow: true },
    openGraph: {
      title, description, url, siteName: site.name, type: 'website',
      images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'FreeFixBox. Every tool is free.' }],
    },
    twitter: { card: 'summary_large_image', title, description, images: ['/og-image.png'] },
  };
}
export const toolTitle = (name: string) => `${name}: Free and Private, No Sign-Up | FreeFixBox`;
