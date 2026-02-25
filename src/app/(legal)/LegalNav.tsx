'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const PAGES = [
  { href: '/privacy', label: 'Privacy' },
  { href: '/terms', label: 'Terms' },
  { href: '/cookies', label: 'Cookies' },
] as const;

export default function LegalNav() {
  const pathname = usePathname();

  return (
    <nav className="relative z-10 flex items-center gap-5" aria-label="Legal pages">
      {PAGES.map(({ href, label }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            className="font-mono text-xs uppercase transition-colors"
            style={{
              letterSpacing: '.08em',
              color: active ? '#ffffff' : 'rgba(255,255,255,.32)',
            }}
            onMouseEnter={(e) => {
              if (!active) e.currentTarget.style.color = '#ffffff';
            }}
            onMouseLeave={(e) => {
              if (!active) e.currentTarget.style.color = 'rgba(255,255,255,.32)';
            }}
            aria-current={active ? 'page' : undefined}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
