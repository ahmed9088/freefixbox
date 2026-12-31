import {site,siteUrl} from '@/content/registry';
export const websiteSchema=()=>({'@context':'https://schema.org','@type':'WebSite',name:site.name,url:siteUrl,description:site.tagline});
export const breadcrumbSchema=(items:{name:string;path:string}[])=>({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:items.map((i,x)=>({'@type':'ListItem',position:x+1,name:i.name,item:`${siteUrl}${i.path}`}))});
export const toolSchema=(name:string,description:string,path:string)=>({'@context':'https://schema.org','@type':'WebApplication',name,description,url:`${siteUrl}${path}`,applicationCategory:'UtilitiesApplication',operatingSystem:'Any',offers:{'@type':'Offer',price:'0',priceCurrency:'USD'}});
export const faqSchema=(faqs:{q:string;a:string}[])=>({'@context':'https://schema.org','@type':'FAQPage',mainEntity:faqs.map(f=>({'@type':'Question',name:f.q,acceptedAnswer:{'@type':'Answer',text:f.a}}))});
