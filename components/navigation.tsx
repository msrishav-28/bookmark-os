'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

const links = [
  ['Overview', '/dashboard'],
  ['Roles', '/dashboard/roles'],
  ['Hackathons', '/dashboard/hackathons'],
  ['Tools', '/dashboard/tools'],
  ['Resources', '/dashboard/resources'],
  ['Needs review', '/dashboard/review'],
  ['Archive', '/dashboard/archive'],
] as const;

export function Navigation() {
  const path = usePathname();
  const navRef = useRef<HTMLElement | null>(null);
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [indicator, setIndicator] = useState<{ left: number; width: number; visible: boolean }>({
    left: 0,
    width: 0,
    visible: false,
  });

  const measure = useCallback(() => {
    const active = linkRefs.current[path];
    if (!active) {
      setIndicator(prev => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    setIndicator({ left: active.offsetLeft, width: active.offsetWidth, visible: true });
    if (typeof active.scrollIntoView === 'function') {
      active.scrollIntoView({ behavior: 'auto', block: 'nearest', inline: 'nearest' });
    }
  }, [path]);

  useLayoutEffect(() => {
    measure();
  }, [measure]);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(nav);
    return () => ro.disconnect();
  }, [measure]);

  return (
    <nav ref={navRef} className="section-nav" aria-label="Workspace">
      {links.map(([label, href]) => (
        <Link
          key={href}
          ref={el => { linkRefs.current[href] = el; }}
          href={href}
          aria-current={path === href ? 'page' : undefined}
        >
          {label}
        </Link>
      ))}
      <span
        aria-hidden="true"
        className="nav-indicator"
        style={{
          width: `${indicator.width}px`,
          transform: `translateX(${indicator.left}px)`,
          opacity: indicator.visible ? 1 : 0,
        }}
      />
    </nav>
  );
}
