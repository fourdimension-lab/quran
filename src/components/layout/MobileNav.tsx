'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, BookOpen, Search, Radio, Bookmark } from 'lucide-react';
import { useLanguage } from '@/lib/language/language-context';
import { GlobalSearchModal } from '@/components/search/GlobalSearchModal';

export function MobileNav() {
  const pathname = usePathname();
  const { language, t } = useLanguage();
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  return (
    <>
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--border)] nav-glass"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-5 h-14">
          <Link
            href="/"
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium font-bangla ${
              pathname === '/' ? 'text-[var(--primary)] dark:text-[var(--gold)] font-semibold' : 'text-[var(--muted-foreground)]'
            }`}
          >
            <Home className="w-4 h-4" />
            <span>{t('হোম', 'Home')}</span>
          </Link>

          <Link
            href="/read"
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium font-bangla ${
              pathname.startsWith('/read') ? 'text-[var(--primary)] dark:text-[var(--gold)] font-semibold' : 'text-[var(--muted-foreground)]'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>{t('সূরা', 'Surahs')}</span>
          </Link>

          <button
            type="button"
            onClick={() => setIsSearchOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[var(--muted-foreground)] hover:text-[var(--primary)] cursor-pointer font-bangla"
          >
            <Search className="w-4 h-4" />
            <span>{t('খুঁজুন', 'Search')}</span>
          </button>

          <Link
            href="/#azan"
            onClick={(e) => {
              if (pathname === '/') {
                const el = document.getElementById('azan');
                if (el) {
                  e.preventDefault();
                  el.scrollIntoView({ behavior: 'smooth' });
                }
              }
            }}
            className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[var(--muted-foreground)] hover:text-[var(--primary)] font-bangla"
          >
            <Radio className="w-4 h-4" />
            <span>{t('আযান', 'Adhan')}</span>
          </Link>

          <Link
            href="/study"
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium font-bangla ${
              pathname.startsWith('/study') ? 'text-[var(--primary)] dark:text-[var(--gold)] font-semibold' : 'text-[var(--muted-foreground)]'
            }`}
          >
            <Bookmark className="w-4 h-4" />
            <span>{t('বুকমার্ক', 'Saved')}</span>
          </Link>
        </div>
      </nav>

      <GlobalSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        language={language}
      />
    </>
  );
}
