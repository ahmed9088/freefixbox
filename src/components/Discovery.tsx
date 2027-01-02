'use client';
// Instant search, favourites and recent tools. Favourites and recent are
// stored only in this browser (localStorage). Nothing is sent anywhere.
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import popularIndex from '@/content/popularIndex.json';

// Slim client index only: the full registry stays out of the homepage bundle.
export interface Tool {
  slug: string; name: string; category: string;
  description: string; status: string; keywords: string[];
}
const popularTools = popularIndex as Tool[];
let fullIndexPromise: Promise<Tool[]> | null = null;
let fullIndex: Tool[] | null = null;
const fullIndexListeners = new Set<(tools: Tool[]) => void>();
function loadFullIndex(): Promise<Tool[]> {
  if (fullIndex) return Promise.resolve(fullIndex);
  if (!fullIndexPromise) {
    fullIndexPromise = import('@/content/toolIndex.json')
      .then((m) => {
        fullIndex = m.default as Tool[];
        fullIndexListeners.forEach((listener) => listener(fullIndex as Tool[]));
        return fullIndex;
      })
      .catch(() => {
        // Do not cache the failure: search would silently stay limited
        // to popular tools. Clearing the promise lets the next focus
        // or keystroke retry the download.
        fullIndexPromise = null;
        return popularTools;
      });
  }
  return fullIndexPromise;
}
/**
 * Popular tools immediately. The full index downloads only when the
 * visitor actually searches or has saved tools to resolve, so a plain
 * homepage visit never pays for it.
 */
function useTools(): Tool[] {
  const [tools, setTools] = useState<Tool[]>(fullIndex ?? popularTools);
  useEffect(() => {
    if (fullIndex) { setTools(fullIndex); return; }
    const listener = (loaded: Tool[]) => setTools(loaded);
    fullIndexListeners.add(listener);
    return () => { fullIndexListeners.delete(listener); };
  }, []);
  return tools;
}
import {
  FAVOURITES_KEY, RECENT_KEY, parseStoredList, pushRecent, searchTools, toggleFavourite,
} from '@/lib/searchLogic';

function readList(key: string): string[] {
  try { return parseStoredList(window.localStorage.getItem(key)); } catch { return []; }
}
function writeList(key: string, list: string[]) {
  try { window.localStorage.setItem(key, JSON.stringify(list)); } catch { /* private mode */ }
  window.dispatchEvent(new Event('freefixbox:lists'));
}
function useStoredList(key: string) {
  const [list, setList] = useState<string[]>([]);
  useEffect(() => {
    const sync = () => setList(readList(key));
    sync();
    window.addEventListener('freefixbox:lists', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('freefixbox:lists', sync);
      window.removeEventListener('storage', sync);
    };
  }, [key]);
  return list;
}

export function FavouriteButton({ slug, name }: { slug: string; name: string }) {
  const favourites = useStoredList(FAVOURITES_KEY);
  const active = favourites.includes(slug);
  return (
    <button
      type="button"
      className="btn btn-ghost btn-small fav-btn"
      aria-pressed={active}
      aria-label={active ? `Remove ${name} from favourites` : `Save ${name} to favourites`}
      onClick={() => writeList(FAVOURITES_KEY, toggleFavourite(readList(FAVOURITES_KEY), slug))}
    >
      {active ? 'Saved' : 'Save'}
    </button>
  );
}

/** Records this tool in the recent list. Renders nothing. */
export function RecentTracker({ slug }: { slug: string }) {
  useEffect(() => {
    writeList(RECENT_KEY, pushRecent(readList(RECENT_KEY), slug));
  }, [slug]);
  return null;
}

function ToolResultCard({ tool }: { tool: Tool }) {
  return (
    <div className="card tool-result">
      <Link prefetch={false} href={`/tools/${tool.slug}/`}>
        <span className="tile" aria-hidden="true">{tool.name.charAt(0)}</span>
        <h3>{tool.name}</h3>
        <p>{tool.description}</p>
        {tool.status !== 'live' && <span className="card-status">In testing</span>}
      </Link>
      <FavouriteButton slug={tool.slug} name={tool.name} />
    </div>
  );
}

export function ToolSearch({ category, heading }: { category?: string; heading?: string }) {
  const tools = useTools();
  const [query, setQuery] = useState('');
  const pool = useMemo(
    () => (category ? tools.filter((t) => t.category === category) : tools),
    [category, tools],
  );
  const results = useMemo(() => searchTools(pool, query, category ? 60 : 24), [pool, query, category]);
  const id = category ? `tool-search-${category}` : 'tool-search';
  return (
    <section className="search-block" aria-label={heading || 'Search tools'}>
      {heading && <h2 className="section-title">{heading}</h2>}
      <div className="field search-field">
        <label htmlFor={id}>Search free tools</label>
        <div className="search-wrap">
          <span className="search-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.8-3.8" /></svg>
          </span>
          <input
          id={id}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Try: compress photo, lock pdf, iphone photo, 100kb"
          autoComplete="off"
          onFocus={() => { void loadFullIndex(); }}
          />
        </div>
      </div>
      {/* Screen readers otherwise hear nothing as results change. */}
      <p className="sr-only" role="status" aria-live="polite">
        {query.trim()
          ? results.length
            ? `${results.length} tool${results.length === 1 ? '' : 's'} found for ${query.trim()}.`
            : `No tool matches ${query.trim()}.`
          : ''}
      </p>
      {!query.trim() && !category && <p className="muted search-note">Popular right now. Start typing to search all tools.</p>}
      {results.length ? (
        <div className="grid">
          {results.map((tool) => <ToolResultCard key={tool.slug} tool={tool} />)}
        </div>
      ) : (
        <p className="muted">No tool matches “{query}”. Try a simpler word, like “pdf”, “photo” or “compress”.</p>
      )}
    </section>
  );
}

export function SavedTools() {
  const tools = useTools();
  const favourites = useStoredList(FAVOURITES_KEY);
  const recent = useStoredList(RECENT_KEY);
  const hasSaved = favourites.length > 0 || recent.length > 0;
  useEffect(() => { if (hasSaved) void loadFullIndex(); }, [hasSaved]);
  const bySlug = useMemo(() => new Map(tools.map((t) => [t.slug, t])), [tools]);
  const favouriteTools = favourites.map((s) => bySlug.get(s)).filter(Boolean) as Tool[];
  const recentTools = recent
    .filter((s) => !favourites.includes(s))
    .map((s) => bySlug.get(s)).filter(Boolean) as Tool[];
  if (!favouriteTools.length && !recentTools.length) return null;
  return (
    <>
      {favouriteTools.length > 0 && (
        <section aria-label="Your favourite tools">
          <h2>Your favourites</h2>
          <div className="grid">
            {favouriteTools.map((tool) => <ToolResultCard key={tool.slug} tool={tool} />)}
          </div>
        </section>
      )}
      {recentTools.length > 0 && (
        <section aria-label="Recently used tools">
          <h2>Recently used</h2>
          <div className="grid">
            {recentTools.map((tool) => <ToolResultCard key={tool.slug} tool={tool} />)}
          </div>
          <p className="muted">Favourites and recent tools are saved only in this browser, never sent anywhere.</p>
        </section>
      )}
    </>
  );
}
