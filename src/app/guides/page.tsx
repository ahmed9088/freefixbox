import Link from 'next/link'; import {guides} from '@/content/registry';
export default function Guides(){return <><h1>Guides</h1><div className="grid">{guides.map(g=><Link className="card" key={g.slug} href={`/guides/${g.slug}/`}><h2>{g.name}</h2><p>{g.description}</p></Link>)}</div></>}
