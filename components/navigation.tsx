'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
const links=[['Overview','/dashboard'],['Roles','/dashboard/roles'],['Hackathons','/dashboard/hackathons'],['Tools','/dashboard/tools'],['Resources','/dashboard/resources'],['Needs review','/dashboard/review'],['Archive','/dashboard/archive']];
export function Navigation() {
  const path=usePathname();
  return <nav className="section-nav" aria-label="Workspace">{links.map(([label,href])=><Link key={href} href={href} aria-current={path===href?'page':undefined}>{label}</Link>)}</nav>;
}
