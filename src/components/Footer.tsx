import Link from 'next/link'; import {infoPages,site} from '@/content/registry';
export default function Footer(){return <footer className="footer"><p><strong>FreeFixBox.</strong> {site.tagline}</p><nav>{infoPages.map(p=><Link key={p.slug} href={`/${p.slug}/`}>{p.name}</Link>)}<a href={site.makerUrl}>Built by Ahmed Saffar Memon</a></nav></footer>}
