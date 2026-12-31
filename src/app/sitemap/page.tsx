import Link from 'next/link';
import {pageMetadata} from '@/lib/seo';
export const metadata=pageMetadata('Sitemap | FreeFixBox','Browse every category, tool, preset and guide from the tools directory.','/sitemap/');
export default function Page(){return <><h1>Sitemap</h1><p>Browse every category, tool, preset and guide from the tools directory.</p><p><Link href="/tools/">All tools</Link> · <Link href="/guides/">Guides</Link></p></>}
