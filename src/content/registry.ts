import data from './registry.json';
export type Status='live'|'migrating'|'draft'|'planned';
export interface Category{slug:string;name:string;description:string}
export interface Tool{slug:string;name:string;category:string;description:string;status:Status;engine:string;keywords:string[];related:string[]}
export interface Preset{slug:string;name:string;parentTool:string;preset:Record<string,unknown>;description:string;status:Status}
export interface Guide{slug:string;name:string;toolSlug:string;description:string;status:Status;updated?:string;body?:string[];detail?:string[];tips?:string[];links?:Array<{slug:string;label:string}>}
export const site=data.site; export const inventoryTarget=data.inventoryTarget;
export const categories=data.categories as Category[]; export const tools=data.tools as Tool[];
export const presets=data.presets as Preset[]; export const guides=data.guides as Guide[];
export const infoPages=data.infoPages;
export const siteUrl=(process.env.NEXT_PUBLIC_SITE_URL||'https://freefixbox.me').replace(/\/$/,'');
export const isIndexable=(s:Status)=>s==='live';
