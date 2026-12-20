'use client';

import { useRef, type PointerEvent, type ReactNode } from 'react';

export function SpotlightSurface({
  children,
  className = '',
  as = 'div',
}: {
  children: ReactNode;
  className?: string;
  as?: 'div' | 'article';
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const raf = useRef(0);

  function handlePointerMove(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== 'mouse') return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = ref.current;
    if (!el) return;
    const { clientX, clientY } = e;
    if (raf.current) cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      const rect = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${clientX - rect.left}px`);
      el.style.setProperty('--my', `${clientY - rect.top}px`);
    });
  }

  const Tag = as;
  return (
    <Tag
      ref={ref as never}
      className={`spotlight-surface ${className}`.trim()}
      onPointerMove={handlePointerMove}
    >
      {children}
    </Tag>
  );
}
