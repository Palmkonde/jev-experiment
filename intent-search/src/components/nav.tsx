'use client';

import { usePathname } from 'next/navigation';

// A new page needs a line here.
const PAGES = [
  ['/', 'ค้นหาอาหาร'],
  ['/bge-m3-vs-jev', 'BGE-M3 vs Jev'],
  ['/review-sentiment/labels', 'Labeller check'],
  ['/review-sentiment/summaries', 'Summary report'],
] as const;

export function Nav() {
  const path = usePathname();
  return (
    <nav className="nav">
      {/* A full load, not next/link: the open restaurant is state on '/', which a same-URL Link keeps. */}
      {PAGES.map(([href, name]) => (
        <a key={href} href={href} aria-current={path === href ? 'page' : undefined}>{name}</a>
      ))}
    </nav>
  );
}
