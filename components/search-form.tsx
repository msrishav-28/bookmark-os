'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { z } from 'zod';
import { bookmarkSchema, type Bookmark } from '@/lib/schema';
import { BookmarkCard } from './bookmark-card';

type SearchMode = 'semantic' | 'keyword';

function readMode(value: string | null, embeddingsEnabled: boolean): SearchMode {
  if (value === 'semantic' || value === 'keyword') return value;
  return embeddingsEnabled ? 'semantic' : 'keyword';
}

function readArchived(value: string | null) {
  return value === 'true' || value === '1' || value === 'on';
}

export function SearchForm({ timezone, embeddingsEnabled = true }: { timezone: string; embeddingsEnabled?: boolean }) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialQuery = searchParams.get('q') ?? '';
  const initialMode = readMode(searchParams.get('mode'), embeddingsEnabled);
  const initialArchived = readArchived(searchParams.get('archived'));
  const initialSearch = useRef({
    query: initialQuery,
    mode: initialMode,
    archived: initialArchived,
  });
  const [query, setQuery] = useState(initialQuery);
  const [mode, setMode] = useState<SearchMode>(initialMode);
  const [archived, setArchived] = useState(initialArchived);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [items, setItems] = useState<Bookmark[] | null>(null);
  const [canRetryKeyword, setCanRetryKeyword] = useState(false);
  const requestSeq = useRef(0);
  const activeRequest = useRef<AbortController | null>(null);
  const initialSearchStarted = useRef(false);
  const lastQuery = useRef('');

  const runSearch = useCallback(async (searchQuery: string, searchMode: SearchMode, includeArchived: boolean) => {
    const sequence = ++requestSeq.current;
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    setPending(true);
    setError('');
    setItems(null);

    try {
      const response = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: searchQuery, mode: searchMode, includeArchived }),
        signal: controller.signal,
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(typeof data.error === 'string' ? data.error : 'Search could not finish.');
      }
      const results = z.array(bookmarkSchema).parse(data.items);
      if (requestSeq.current === sequence) setItems(results);
    } catch (caught) {
      if (requestSeq.current === sequence && !controller.signal.aborted) {
        setError(caught instanceof Error ? caught.message : 'Search could not finish.');
      }
    } finally {
      if (requestSeq.current === sequence) {
        activeRequest.current = null;
        setPending(false);
      }
    }
  }, []);

  useEffect(() => {
    if (initialSearchStarted.current) return;
    initialSearchStarted.current = true;
    const restoredQuery = initialSearch.current.query.trim();
    if (restoredQuery.length >= 2) {
      lastQuery.current = restoredQuery;
      setCanRetryKeyword(true);
      void runSearch(restoredQuery, initialSearch.current.mode, initialSearch.current.archived);
    }
  }, [initialSearch, runSearch]);

  function invalidateSearch() {
    requestSeq.current += 1;
    activeRequest.current?.abort();
    activeRequest.current = null;
    setPending(false);
  }

  function updateSearchUrl(searchQuery: string, searchMode: SearchMode, includeArchived: boolean) {
    const params = new URLSearchParams({ q: searchQuery, mode: searchMode });
    if (includeArchived) params.set('archived', 'true');
    router.replace(`/dashboard/search?${params.toString()}`, { scroll: false });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedQuery = query.trim();
    if (trimmedQuery.length < 2) {
      invalidateSearch();
      setItems(null);
      setError('Enter at least 2 characters to search.');
      return;
    }

    lastQuery.current = trimmedQuery;
    setCanRetryKeyword(true);
    setError('');
    updateSearchUrl(trimmedQuery, mode, archived);
    await runSearch(trimmedQuery, mode, archived);
  }

  function switchMode(value: string) {
    if (value !== 'semantic' && value !== 'keyword') return;
    invalidateSearch();
    setMode(value);
    setItems(null);
    setError('');
  }

  function switchArchived(includeArchived: boolean) {
    invalidateSearch();
    setArchived(includeArchived);
    setItems(null);
    setError('');
  }

  function retryWithKeyword() {
    const retryQuery = lastQuery.current;
    setMode('keyword');
    setError('');
    updateSearchUrl(retryQuery, 'keyword', archived);
    void runSearch(retryQuery, 'keyword', archived);
  }

  const statusSummary = pending
    ? 'Looking through your library…'
    : items === null
      ? null
      : items.length
        ? `${items.length} results · up to 30 shown · ${mode === 'semantic' ? 'ranked by meaning' : 'matching words'}`
        : 'No matches yet.';

  return (
    <>
      <form className="search-form" onSubmit={submit}>
        <label className="sr-only" htmlFor="query">Search your bookmarks</label>
        <div className="big-search">
          <span className="search-glyph" aria-hidden="true" />
          <input
            id="query"
            name="query"
            value={query}
            onChange={event => setQuery(event.target.value)}
            maxLength={300}
            placeholder="What are you looking for?"
          />
          <button className="button primary" disabled={pending}>
            {pending ? 'Searching…' : 'Search'}
          </button>
        </div>
        <div className="search-options">
          <label>
            Search by
            <select value={mode} onChange={event => switchMode(event.target.value)}>
              <option value="semantic">Meaning</option>
              <option value="keyword">Exact words</option>
            </select>
          </label>
          <label className="checkbox-label">
            <input
              type="checkbox"
              name="archived"
              checked={archived}
              onChange={event => switchArchived(event.target.checked)}
            />
            Include archive
          </label>
        </div>
      </form>

      {error && (
        <div role="alert" className="notice">
          <p>{error}</p>
          {mode === 'semantic' && canRetryKeyword && (
            <button type="button" className="text-button" onClick={retryWithKeyword}>
              Switch to exact words and search again
            </button>
          )}
        </div>
      )}

      {statusSummary && (
        <div aria-live="polite">
          <p className="row-meta">{statusSummary}</p>
        </div>
      )}
      {pending ? (
        <div className="empty-state"><div className="loader" /><p>Looking through your library…</p></div>
      ) : items === null ? (
        <div className="search-guidance">
          <h2>You remember the idea.<br /><span>We’ll help find the save.</span></h2>
          <p>Try “remote internships for students” or “a tool for building APIs”. Meaning search includes posts whose search indexing has finished.</p>
        </div>
      ) : items.length ? (
        <div className="bookmark-list results-fade">
          {items.map(bookmark => <BookmarkCard key={bookmark.id} bookmark={bookmark} timezone={timezone} />)}
        </div>
      ) : (
        <div className="empty-state">
          <h2>No matches yet.</h2>
          <p>Try fewer words, include the archive, or finish processing pending bookmarks.</p>
        </div>
      )}
    </>
  );
}
