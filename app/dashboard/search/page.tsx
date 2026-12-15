import { Suspense } from 'react';
import { pageUser } from '@/lib/auth';
import { env } from '@/lib/env';
import { SearchForm } from '@/components/search-form';

export default async function SearchPage() {
  const user = await pageUser();
  const embeddingsEnabled = env().LLM_EMBEDDINGS_ENABLED === 'true';
  return (
    <>
      <div className="page-heading compact">
        <div>
          <h1>Find that thing.</h1>
          <p>Your library, in your own words.</p>
        </div>
        <span className="ai-tag">{embeddingsEnabled ? 'HYBRID SEARCH' : 'FULL-TEXT SEARCH'}</span>
      </div>
      <Suspense fallback={<div className="empty-state"><div className="loader" /><p>Loading search…</p></div>}>
        <SearchForm timezone={user.timezone} embeddingsEnabled={embeddingsEnabled} />
      </Suspense>
    </>
  );
}
