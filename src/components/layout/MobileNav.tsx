'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpen, FileText, Volume2, Bookmark, Sparkles } from 'lucide-react';
import { useLanguage } from '@/lib/language/language-context';

export function MobileNav() {
  const pathname = usePathname();
  const { language } = useLanguage();

  const items = [
    { href: '/read/1', label: language === 'bn' ? 'পড়ুন' : 'Read', icon: BookOpen, match: (p: string) => p === '/' || p.startsWith('/read') },
    { href: '/tafsir', label: language === 'bn' ? 'তাফসীর' : 'Tafsir', icon: FileText, match: (p: string) => p.startsWith('/tafsir') },
    { href: '/listen', label: language === 'bn' ? 'শুনুন' : 'Listen', icon: Volume2, match: (p: string) => p.startsWith('/listen') },
    { href: '/study', label: language === 'bn' ? 'সংগ্রহ' : 'Saved', icon: Bookmark, match: (p: string) => p.startsWith('/study') },
    { href: '/ai-study', label: 'Alem Ai', icon: Sparkles, match: (p: string) => p.startsWith('/ai-study') || p.startsWith('/ai-search') },
  ];

  return (
    <nav
      className="lg:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--border)] bg-[var(--card)]/96 backdrop-blur-md"
      aria-label="Mobile navigation"
    >
      <div className="grid grid-cols-5 h-14">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = item.match(pathname);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                isActive
                  ? 'text-[var(--primary)] font-semibold'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="leading-none">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
