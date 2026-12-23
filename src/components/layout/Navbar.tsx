'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BookOpen,
  Search,
  Sparkles,
  Bookmark,
  Moon,
  Sun,
  Volume2,
  Menu,
  X,
  FileText,
  Compass,
  Layers,
  Radio,
  GraduationCap,
  ChevronDown
} from 'lucide-react';
import { GlobalSearchModal } from '../search/GlobalSearchModal';
import { SURAHS_DATA } from '@/lib/quran-data/surahs';
import { useLanguage } from '@/lib/language/language-context';

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { language, setLanguage } = useLanguage();

  const [isDark, setIsDark] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSurahJumperOpen, setIsSurahJumperOpen] = useState(false);
  const [surahFilterQuery, setSurahFilterQuery] = useState('');

  const jumperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const savedTheme = localStorage.getItem('alquran_theme');
    const isDarkMode = savedTheme
      ? savedTheme === 'dark'
      : window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }

    const hydrateTimer = window.setTimeout(() => {
      setIsDark(isDarkMode);
    }, 0);

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        setIsSurahJumperOpen(false);
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    const handleClickOutside = (e: MouseEvent) => {
      if (jumperRef.current && !jumperRef.current.contains(e.target as Node)) {
        setIsSurahJumperOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);

    return () => {
      window.clearTimeout(hydrateTimer);
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    localStorage.setItem('alquran_theme', nextDark ? 'dark' : 'light');
    if (nextDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  };

  const filteredSurahs = SURAHS_DATA.filter((s) => {
    const q = surahFilterQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      s.number.toString().includes(q) ||
      s.name_en.toLowerCase().includes(q) ||
      s.name_ar.includes(q) ||
      s.name_bn.toLowerCase().includes(q) ||
      s.translation_en.toLowerCase().includes(q)
    );
  });

  const centerNavItems = [
    { href: '/read/1', label: language === 'bn' ? 'পড়ুন' : 'Read', icon: BookOpen, activeMatch: (p: string) => p === '/' || p.startsWith('/read') },
    { href: '/tafsir', label: language === 'bn' ? 'তাফসীর' : 'Tafsir', icon: FileText, activeMatch: (p: string) => p.startsWith('/tafsir') },
    { href: '/word-by-word', label: language === 'bn' ? 'শব্দার্থ' : 'Words', icon: Layers, activeMatch: (p: string) => p.startsWith('/word-by-word') },
    { href: '/topics', label: language === 'bn' ? 'বিষয়' : 'Topics', icon: Compass, activeMatch: (p: string) => p.startsWith('/topics') },
    { href: '/listen', label: language === 'bn' ? 'শুনুন' : 'Listen', icon: Volume2, activeMatch: (p: string) => p.startsWith('/listen') },
    { href: '/study', label: language === 'bn' ? 'সংগ্রহ' : 'Saved', icon: Bookmark, activeMatch: (p: string) => p.startsWith('/study') },
    { href: '/ai-study', label: 'Alem Ai', icon: Sparkles, activeMatch: (p: string) => p.startsWith('/ai-study') || p.startsWith('/ai-search') },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 w-full nav-glass border-b border-[var(--border)] transition-colors">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 h-14 flex items-center justify-between gap-2">

          {/* Left: Quranly Brand Emblem */}
          <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
            <span className="relative w-9 h-9 rounded-xl bg-[#0b3d2e] border border-[#c9a86a]/60 text-[#c9a86a] flex items-center justify-center shadow-xs">
              <BookOpen className="w-4 h-4" />
            </span>
            <div className="flex flex-col leading-none">
              <span className="text-lg font-bold tracking-tight text-[var(--primary)] dark:text-[#fdf8ee]">
                Quranly
              </span>
              <span className="text-[10px] font-medium text-[var(--gold-dark)] dark:text-[var(--gold)] font-bangla tracking-wide">
                কুরআন
              </span>
            </div>
          </Link>

          {/* Center: Minimal Icon Navigation (matching reference calm bar) */}
          <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
            {centerNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = item.activeMatch(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={item.label}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[var(--primary-light)] text-[var(--primary)] font-semibold'
                      : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right: Quick Surah Jumper, Language, Theme, Search, Drawer */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Compact Surah Jumper */}
            <div ref={jumperRef} className="relative hidden md:block">
              <button
                onClick={() => setIsSurahJumperOpen((prev) => !prev)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--muted)] text-xs font-medium text-[var(--foreground)] transition-colors cursor-pointer"
                title="Jump to any Surah (1–114)"
              >
                <span>{language === 'bn' ? 'সূরা' : 'Surahs'}</span>
                <ChevronDown className={`w-3.5 h-3.5 text-[var(--muted-foreground)] transition-transform ${isSurahJumperOpen ? 'rotate-180' : ''}`} />
              </button>

              {isSurahJumperOpen && (
                <div className="absolute right-0 top-full mt-2 w-72 max-h-96 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-xl overflow-hidden z-50 flex flex-col">
                  <div className="p-2.5 border-b border-[var(--border)]">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)]" />
                      <input
                        type="text"
                        value={surahFilterQuery}
                        onChange={(e) => setSurahFilterQuery(e.target.value)}
                        placeholder={language === 'bn' ? 'সূরা খুঁজুন...' : 'Search Surah...'}
                        autoFocus
                        className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] outline-none focus:border-[var(--primary)]"
                      />
                    </div>
                  </div>
                  <div className="overflow-y-auto max-h-72 p-1.5 space-y-0.5">
                    {filteredSurahs.map((surah) => (
                      <button
                        key={surah.number}
                        onClick={() => {
                          router.push(`/read/${surah.number}`);
                          setIsSurahJumperOpen(false);
                        }}
                        className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-[var(--muted)] text-left transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-xs font-medium text-[var(--muted-foreground)] w-6 shrink-0">
                            {surah.number}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[var(--foreground)] truncate">
                              {language === 'bn' ? surah.name_bn : surah.name_en}
                            </div>
                            <div className="text-[11px] text-[var(--muted-foreground)] truncate">
                              {surah.translation_en}
                            </div>
                          </div>
                        </div>
                        <span className="font-arabic text-sm text-[var(--muted-foreground)] shrink-0">
                          {surah.name_ar}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Language Toggle Pill */}
            <div className="flex items-center p-0.5 rounded-xl border border-[var(--border)] bg-[var(--muted)] text-xs font-semibold">
              <button
                onClick={() => setLanguage('bn')}
                className={`px-2 py-1 rounded-lg text-[11px] transition-colors cursor-pointer ${
                  language === 'bn'
                    ? 'bg-[var(--card)] text-[var(--primary)] shadow-2xs'
                    : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                }`}
                title="বাংলা"
              >
                বাং
              </button>
              <button
                onClick={() => setLanguage('en')}
                className={`px-2 py-1 rounded-lg text-[11px] transition-colors cursor-pointer ${
                  language === 'en'
                    ? 'bg-[var(--card)] text-[var(--primary)] shadow-2xs'
                    : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                }`}
                title="English"
              >
                EN
              </button>
            </div>

            {/* Dark/Light Theme Button */}
            <button
              onClick={toggleTheme}
              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[var(--muted)] text-[var(--foreground)] transition-colors cursor-pointer"
              title="Toggle theme"
              aria-label="Toggle theme"
            >
              {isDark ? <Sun className="w-4 h-4 text-[var(--gold)]" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Search Icon */}
            <button
              onClick={() => setIsSearchOpen(true)}
              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[var(--muted)] text-[var(--foreground)] transition-colors cursor-pointer"
              title="Search (Ctrl+K)"
              aria-label="Search Quran"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Menu Button */}
            <button
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              className="lg:hidden w-8 h-8 rounded-xl flex items-center justify-center hover:bg-[var(--muted)] text-[var(--foreground)] transition-colors cursor-pointer"
              aria-label="Toggle menu"
            >
              {isMobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Clean Mobile Menu Drawer */}
        {isMobileMenuOpen && (
          <div className="lg:hidden border-t border-[var(--border)] bg-[var(--card)] px-4 py-4 shadow-lg space-y-3">
            <div className="grid grid-cols-2 gap-2">
              {[
                { href: '/read', label: language === 'bn' ? '১১৪ সূরা' : '114 Surahs', icon: BookOpen },
                { href: '/tafsir', label: language === 'bn' ? 'তাফসীর' : 'Tafsir', icon: FileText },
                { href: '/word-by-word', label: language === 'bn' ? 'শব্দার্থ' : 'Word-by-Word', icon: Layers },
                { href: '/topics', label: language === 'bn' ? 'বিষয়ভিত্তিক' : 'Topics', icon: Compass },
                { href: '/listen', label: language === 'bn' ? 'তিলাওয়াত' : 'Listen', icon: Volume2 },
                { href: '/#azan', label: language === 'bn' ? 'আযান' : 'Azan', icon: Radio },
                { href: '/learn', label: language === 'bn' ? 'ফ্ল্যাশকার্ড' : 'Vocabulary', icon: GraduationCap },
                { href: '/ai-study', label: 'Alem Ai', icon: Sparkles },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="flex items-center gap-2.5 p-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] hover:border-[var(--primary)] text-xs font-medium text-[var(--foreground)] transition-colors"
                  >
                    <Icon className="w-4 h-4 text-[var(--primary)] shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>

            <div className="pt-2 border-t border-[var(--border)] flex items-center justify-between text-xs">
              <Link
                href="/study"
                onClick={() => setIsMobileMenuOpen(false)}
                className="flex items-center gap-1.5 text-[var(--foreground)] font-medium"
              >
                <Bookmark className="w-3.5 h-3.5 text-[var(--primary)]" />
                <span>{language === 'bn' ? 'সংরক্ষিত নোট ও বুকমার্ক' : 'Saved Bookmarks & Notes'}</span>
              </Link>
              <Link
                href="/miracles"
                onClick={() => setIsMobileMenuOpen(false)}
                className="text-[var(--muted-foreground)] hover:text-[var(--primary)]"
              >
                {language === 'bn' ? 'নিদর্শন' : 'Signs'}
              </Link>
            </div>
          </div>
        )}
      </header>

      <GlobalSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        language={language}
      />
    </>
  );
}
