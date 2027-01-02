import './globals.css';
import type { Metadata, Viewport } from 'next';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import JsonLd from '@/components/JsonLd';
import ServiceWorker from '@/components/ServiceWorker';
import { AnalyticsScript } from '@/components/Monetisation';
import { websiteSchema } from '@/lib/schema';
import { site, siteUrl } from '@/content/registry';

export const viewport: Viewport = { themeColor: '#0b2a4a' };

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: 'FreeFixBox: Free PDF, Image and Everyday Tools',
  description: site.tagline,
  alternates: { canonical: `${siteUrl}/` },
  robots: { index: true, follow: true },
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    title: 'FreeFixBox: Free PDF, Image and Everyday Tools',
    description: site.tagline,
    url: siteUrl,
    siteName: site.name,
    type: 'website',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'FreeFixBox. Every tool is free.' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'FreeFixBox: Free PDF, Image and Everyday Tools',
    description: site.tagline,
    images: ['/og-image.png'],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <JsonLd data={websiteSchema()} />
        <AnalyticsScript />
        <Header />
        <main id="main">{children}</main>
        <Footer />
        <ServiceWorker />
      </body>
    </html>
  );
}
