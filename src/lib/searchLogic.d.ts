export interface SearchableTool {
  slug: string; name: string; category: string;
  description: string; status: string; keywords: string[];
}
export const SYNONYMS: Record<string, string[]>;
export const POPULAR_SLUGS: string[];
export function searchTools<T extends SearchableTool>(tools: T[], query: string, limit?: number): T[];
export const FAVOURITES_KEY: string;
export const RECENT_KEY: string;
export const MAX_RECENT: number;
export function toggleFavourite(list: string[], slug: string): string[];
export function pushRecent(list: string[], slug: string, max?: number): string[];
export function parseStoredList(raw: string | null): string[];
