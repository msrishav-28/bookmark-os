'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

type Command = { label: string; href: string };

const commands: Command[] = [
  { label: 'Navigate to Overview', href: '/dashboard' }, { label: 'Navigate to Roles', href: '/dashboard/roles' },
  { label: 'Navigate to Roles Board', href: '/dashboard/roles?layout=board' }, { label: 'Navigate to Hackathons', href: '/dashboard/hackathons' },
  { label: 'Navigate to Tools', href: '/dashboard/tools' }, { label: 'Navigate to Resources', href: '/dashboard/resources' },
  { label: 'Navigate to Needs review', href: '/dashboard/review' }, { label: 'Navigate to Archive', href: '/dashboard/archive' },
  { label: 'Navigate to Search', href: '/dashboard/search' }, { label: 'Navigate to Settings', href: '/dashboard/settings' },
  { label: 'Export JSON', href: '/api/export?format=json' }, { label: 'Export CSV', href: '/api/export?format=csv' },
];

export function CommandPalette() {
  const router = useRouter(); const [open, setOpen] = useState(false); const [query, setQuery] = useState(''); const [selectedIndex, setSelectedIndex] = useState(0);
  const triggerRef = useRef<HTMLButtonElement>(null); const inputRef = useRef<HTMLInputElement>(null); const trimmedQuery = query.trim();
  const visibleCommands = useMemo(() => { const filtered = commands.filter(command => !trimmedQuery || command.label.toLowerCase().includes(trimmedQuery.toLowerCase())); return trimmedQuery.length >= 2 ? [{ label: `Search bookmarks for “${trimmedQuery}”`, href: `/dashboard/search?q=${encodeURIComponent(trimmedQuery)}&mode=semantic` }, ...filtered] : filtered; }, [trimmedQuery]);

  useEffect(() => { if (open) inputRef.current?.focus(); }, [open]);
  useEffect(() => { function handleShortcut(event: KeyboardEvent) { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setOpen(current => !current); } } window.addEventListener('keydown', handleShortcut); return () => window.removeEventListener('keydown', handleShortcut); }, []);

  function close() { setOpen(false); setQuery(''); triggerRef.current?.focus(); }
  function execute(command: Command) { close(); if (command.href.startsWith('/api/')) window.location.assign(command.href); else router.push(command.href); }
  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') { event.preventDefault(); close(); }
    else if (event.key === 'ArrowDown') { event.preventDefault(); setSelectedIndex(index => visibleCommands.length ? (index + 1) % visibleCommands.length : 0); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); setSelectedIndex(index => visibleCommands.length ? (index - 1 + visibleCommands.length) % visibleCommands.length : 0); }
    else if (event.key === 'Enter' && visibleCommands[selectedIndex]) { event.preventDefault(); execute(visibleCommands[selectedIndex]); }
  }

  return <><button ref={triggerRef} className="cmd-trigger" type="button" onClick={() => setOpen(true)} aria-haspopup="dialog"><span className="cmd-label">Quick jump</span> <span className="keycap">⌘K</span></button>{open && <div className="cmd-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) close(); }}><div className="cmd-dialog" role="dialog" aria-modal="true" aria-label="Quick command palette"><div className="cmd-head"><span className="search-glyph" aria-hidden="true" /><input ref={inputRef} value={query} onChange={event => { setQuery(event.target.value); setSelectedIndex(0); }} onKeyDown={handleKeyDown} placeholder="Search commands" aria-label="Search commands" autoComplete="off" /></div><div className="cmd-list" role="listbox" aria-label="Commands">{visibleCommands.map((command, index) => <button key={command.href} className="cmd-item" type="button" role="option" aria-selected={index === selectedIndex} onMouseEnter={() => setSelectedIndex(index)} onClick={() => execute(command)}><span>{command.label}</span>{index === 0 && trimmedQuery.length >= 2 ? <span>↵</span> : null}</button>)}{!visibleCommands.length && <p className="muted">No commands found.</p>}</div><div className="cmd-foot"><span>↑↓ Navigate</span><span>↵ Open · Esc Close</span></div></div></div>}</>;
}
