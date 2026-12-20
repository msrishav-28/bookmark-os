'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type DragEvent } from 'react';
import { statuses, type Bookmark, type RoleStatus } from '@/lib/schema';
import { bookmarkTitle, formatDate } from '@/lib/utils';

export function RoleBoard({
  items,
  timezone,
  board,
  returnTo,
  total,
  page,
}: {
  items: Bookmark[];
  timezone: string;
  board: boolean;
  returnTo?: string;
  total: number;
  page: number;
}) {
  const [pending, setPending] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<RoleStatus | null>(null);
  const [optimistic, setOptimistic] = useState<Record<string, RoleStatus>>({});
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const router = useRouter();

  function detailHref(b: Bookmark) {
    return returnTo ? `/dashboard/bookmarks/${b.id}?from=${encodeURIComponent(returnTo)}` : `/dashboard/bookmarks/${b.id}`;
  }

  function currentStatus(b: Bookmark): RoleStatus {
    return optimistic[b.id] ?? b.status;
  }

  async function update(b: Bookmark, status: RoleStatus) {
    if (status === currentStatus(b)) return;
    setPending(b.id);
    setOptimistic(prev => ({ ...prev, [b.id]: status }));
    setError('');
    setNotice('');
    try {
      const response = await fetch(`/api/bookmarks/${b.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'status', status, version: b.version }),
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 409) router.refresh();
        throw new Error(data.error || 'Could not save the status.');
      }
      setNotice(`Updated ${bookmarkTitle(b)} to ${status}.${status === 'closed' ? ' Closed roles move to Archive.' : ''}`);
      router.refresh();
    } catch (e) {
      setOptimistic(prev => {
        const next = { ...prev };
        delete next[b.id];
        return next;
      });
      setError(e instanceof Error ? e.message : 'Could not save.');
    } finally {
      setPending(null);
    }
  }

  function onDragStart(e: DragEvent<HTMLElement>, b: Bookmark) {
    if (pending === b.id) return;
    e.dataTransfer.setData('text/plain', b.id);
    e.dataTransfer.effectAllowed = 'move';
    setDraggingId(b.id);
  }

  function onDrop(e: DragEvent<HTMLElement>, targetStatus: RoleStatus) {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || draggingId;
    setDraggingId(null);
    setDragOverCol(null);
    if (!id) return;
    const item = items.find(b => b.id === id);
    if (item) void update(item, targetStatus);
  }

  function control(b: Bookmark) {
    const label = b.roles?.company ? `Status for ${bookmarkTitle(b)} (${b.roles.company})` : `Status for ${bookmarkTitle(b)}`;
    return (
      <select
        aria-label={label}
        value={currentStatus(b)}
        disabled={pending === b.id}
        onChange={e => update(b, statuses.find(s => s === e.target.value) || 'saved')}
      >
        {statuses.map(s => <option key={s}>{s}</option>)}
      </select>
    );
  }

  return (
    <>
      {error && <p className="notice" role="alert">{error}</p>}
      {notice && <p className="fine-print" role="status" aria-live="polite">{notice}</p>}
      {board ? (
        <>
          <p className="fine-print" style={{ marginBottom: '12px' }}>
            Page {page} board ({items.length} of {total} active roles). Drag cards between columns or use the status menu.
          </p>
          <p className="kanban-hint">Swipe or use arrow keys to scroll board columns →</p>
          <div className="kanban" tabIndex={0} role="region" aria-label="Roles status board">
            {statuses.map(status => {
              const colItems = items.filter(b => currentStatus(b) === status);
              return (
                <section
                  key={status}
                  className={`kanban-column ${dragOverCol === status ? 'is-drop-target' : ''}`}
                  onDragOver={e => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (dragOverCol !== status) setDragOverCol(status); }}
                  onDragLeave={() => { if (dragOverCol === status) setDragOverCol(null); }}
                  onDrop={e => onDrop(e, status)}
                >
                  <h2>{status}<span>{colItems.length}</span></h2>
                  {colItems.map(b => (
                    <article
                      className={`kanban-card ${draggingId === b.id ? 'is-dragging' : ''}`}
                      key={b.id}
                      draggable={pending !== b.id}
                      onDragStart={e => onDragStart(e, b)}
                      onDragEnd={() => { setDraggingId(null); setDragOverCol(null); }}
                    >
                      <p className="row-meta">{b.roles?.company || 'Company not specified'}</p>
                      <h3><Link href={detailHref(b)}>{bookmarkTitle(b)}</Link></h3>
                      <p className="muted">{b.roles?.location || 'Location not specified'}</p>
                      <p className="row-meta">{b.roles?.deadline ? `Closes ${formatDate(b.roles.deadline, timezone)}` : 'No known deadline'}</p>
                      {control(b)}
                    </article>
                  ))}
                  {colItems.length === 0 && <p className="muted">No roles on this page.</p>}
                </section>
              );
            })}
          </div>
        </>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr><th>Opportunity</th><th>Location</th><th>Deadline</th><th>Status</th></tr>
            </thead>
            <tbody>
              {items.map(b => (
                <tr key={b.id}>
                  <td>
                    <Link className="table-title" href={detailHref(b)}>{bookmarkTitle(b)}</Link>
                    <span className="row-meta">{b.roles?.company || 'Company not specified'}</span>
                  </td>
                  <td>{b.roles?.location || 'Not specified'}</td>
                  <td>{formatDate(b.roles?.deadline ?? null, timezone)}</td>
                  <td>{control(b)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
