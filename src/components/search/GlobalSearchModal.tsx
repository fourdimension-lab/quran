'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Search,
  X,
  BookOpen,
  ArrowRight,
  CornerDownLeft,
  Compass,
  Sparkles,
  History,
  Trash2,
  Hash
} from 'lucide-react';
import { searchQuran, getAyahByKey } from '@/lib/quran-data/quran-service';
import { getSurahByNumber } from '@/lib/quran-data/surahs';
import { QURAN_TOPICS_DATA } from '@/lib/quran-data/topics';
import { Surah, Ayah, QuranTopic } from '@/types/quran';
import { ProvenanceBadge } from '@/components/ui/ProvenanceBadge';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: 'en' | 'bn';
}

type SearchTab = 'all' | 'surahs' | 'ayahs' | 'topics';

const RECENT_SEARCH_KEY = 'quranly_recent_searches';

function bnToAsciiDigits(input: string): string {
  const map: Record<string, string> = {
    '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4',
    '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9'
  };
  return input.replace(/[০-৯]/g, (d) => map[d] || d);
}

function readRecentSearches(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(RECENT_SEARCH_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string').slice(0, 6) : [];
  } catch {
    return [];
  }
}

export function GlobalSearchModal({ isOpen, onClose, language }: GlobalSearchModalProps) {
  const isBn = language === 'bn';
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<SearchTab>('all');
  const [results, setResults] = useState<{ surahs: Surah[]; ayahs: Ayah[]; directAyah: Ayah | null }>({
    surahs: [],
    ayahs: [],
    directAyah: null
  });
  const [isSearching, setIsSearching] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  const handleClose = () => {
    setQuery('');
    setActiveTab('all');
    setResults({ surahs: [], ayahs: [], directAyah: null });
    onClose();
  };

  const saveRecentSearch = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((x) => x !== clean)].slice(0, 6);
      try {
        localStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(next));
      } catch {
        // ignore storage failures
      }
      return next;
    });
  };

  const clearRecentSearches = () => {
    setRecentSearches([]);
    try {
      localStorage.removeItem(RECENT_SEARCH_KEY);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => {
      setRecentSearches(readRecentSearches());
    }, 0);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setQuery('');
        setActiveTab('all');
        setResults({ surahs: [], ayahs: [], directAyah: null });
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  // Instant client-side Topic search across Bangla, English, Arabic, categories & descriptions
  const matchingTopics = useMemo<QuranTopic[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return QURAN_TOPICS_DATA.filter((topic) =>
      topic.title_en.toLowerCase().includes(q) ||
      topic.title_bn.toLowerCase().includes(q) ||
      topic.title_ar.includes(query.trim()) ||
      topic.category.toLowerCase().includes(q) ||
      topic.category_bn.toLowerCase().includes(q) ||
      topic.description_en.toLowerCase().includes(q) ||
      topic.description_bn.toLowerCase().includes(q) ||
      topic.slug.includes(q)
    );
  }, [query]);

  // Debounced Surah + Ayah + Direct Surah:Ayah Jump search
  useEffect(() => {
    if (!isOpen) return;

    const timer = setTimeout(async () => {
      const trimmed = query.trim();
      if (!trimmed) {
        setResults({ surahs: [], ayahs: [], directAyah: null });
        return;
      }

      setIsSearching(true);
      try {
        const ascii = bnToAsciiDigits(trimmed);
        const directMatch = /^([1-9]\d{0,2})\s*[:\-]\s*([1-9]\d{0,2})$/.exec(ascii);
        let directAyah: Ayah | null = null;
        if (directMatch) {
          const s = Number(directMatch[1]);
          const a = Number(directMatch[2]);
          const meta = getSurahByNumber(s);
          if (meta && a >= 1 && a <= meta.verses_count) {
            directAyah = await getAyahByKey(s, a);
          }
        }

        const res = await searchQuran(ascii);
        setResults({
          surahs: res.surahs,
          ayahs: res.ayahs.filter(
            (v) => !directAyah || !(v.surah_number === directAyah.surah_number && v.ayah_number === directAyah.ayah_number)
          ),
          directAyah
        });
      } catch (err) {
        console.warn('Search error:', err);
      } finally {
        setIsSearching(false);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [query, isOpen]);

  if (!isOpen) return null;

  const ayahTotal = results.ayahs.length + (results.directAyah ? 1 : 0);
  const totalMatches = results.surahs.length + ayahTotal + matchingTopics.length;
  const showSurahs = activeTab === 'all' || activeTab === 'surahs';
  const showAyahs = activeTab === 'all' || activeTab === 'ayahs';
  const showTopics = activeTab === 'all' || activeTab === 'topics';

  const quickChips = isBn
    ? ['২:২৫৫', 'ইয়াসিন', 'সবর', 'তাওহীদ', 'নামাজ', 'আল-মুলক']
    : ['2:255', 'Yasin', 'patience', 'tawhid', 'prayer', 'Al-Mulk'];

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-12 sm:pt-20 px-3 sm:px-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label={isBn ? 'কুরআন গ্লোবাল সার্চ' : 'Global Quran Search'}
    >
      <div
        className="w-full max-w-2xl bg-[var(--card)] border border-[var(--border)] rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Bar */}
        <div className="p-3.5 sm:p-4 border-b border-[var(--border)] flex items-center gap-3">
          <Search className="w-5 h-5 text-[var(--primary)] dark:text-[var(--gold)] shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isBn
                ? 'সূরা, আয়াত (যেমন ২:২৫৫), আরবি শব্দ বা বিষয় খুঁজুন...'
                : 'Search Surahs, Ayahs (e.g. 2:255), Arabic, or Topics...'
            }
            className="w-full bg-transparent text-sm sm:text-base text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:outline-hidden font-bangla"
            autoFocus
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-1.5 rounded-lg text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={handleClose}
            className="px-2 py-1 text-[11px] font-semibold rounded-lg border border-[var(--border)] bg-[var(--muted)] text-[var(--muted-foreground)] cursor-pointer shrink-0"
          >
            ESC
          </button>
        </div>

        {/* Filter Tabs (All / Surahs / Ayahs / Topics) */}
        {query.trim() && (
          <div className="px-4 py-2 border-b border-[var(--border)] bg-[var(--background)]/60 flex items-center gap-1.5 overflow-x-auto text-xs font-bangla">
            {([
              { id: 'all', label: isBn ? `সব (${totalMatches})` : `All (${totalMatches})` },
              { id: 'surahs', label: isBn ? `সূরা (${results.surahs.length})` : `Surahs (${results.surahs.length})` },
              { id: 'ayahs', label: isBn ? `আয়াত (${ayahTotal})` : `Ayahs (${ayahTotal})` },
              { id: 'topics', label: isBn ? `বিষয় (${matchingTopics.length})` : `Topics (${matchingTopics.length})` }
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1 rounded-full font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-[#0b3d2e] text-[#fdf8ee]'
                    : 'text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {/* Results Container */}
        <div className="max-h-[60vh] overflow-y-auto p-4 space-y-5">
          {isSearching && (
            <div className="py-8 text-center text-xs sm:text-sm text-[var(--muted-foreground)] font-bangla animate-pulse">
              {isBn
                ? 'সূরা, আয়াত ও বিষয়ভিত্তিক ডেটাবেজে অনুসন্ধান চলছে...'
                : 'Searching Surahs, canonical Ayahs, and Topics...'}
            </div>
          )}

          {/* Empty Query: Quick Chips + Recent Searches */}
          {!isSearching && !query.trim() && (
            <div className="space-y-5 py-2">
              <div className="text-center space-y-2">
                <BookOpen className="w-7 h-7 mx-auto text-[var(--gold-dark)] dark:text-[var(--gold)] opacity-80" />
                <p className="text-xs sm:text-sm text-[var(--muted-foreground)] font-bangla">
                  {isBn
                    ? 'সূরার নাম, নম্বর (৩৬), আয়াত রেফারেন্স (২:২৫৫), আরবি শব্দ বা বিষয় লিখুন।'
                    : 'Try a Surah name, number (36), verse key (2:255), Arabic word, or topic.'}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                  {quickChips.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setQuery(chip)}
                      className="px-3 py-1 rounded-full border border-[var(--border)] bg-[var(--background)] hover:border-[var(--gold)] text-xs font-medium text-[var(--foreground)] font-bangla cursor-pointer transition-colors"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>

              {recentSearches.length > 0 && (
                <div className="space-y-2 pt-3 border-t border-[var(--border)]">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--muted-foreground)] font-bangla">
                    <span className="inline-flex items-center gap-1">
                      <History className="w-3.5 h-3.5" />
                      {isBn ? 'সাম্প্রতিক অনুসন্ধান' : 'Recent Searches'}
                    </span>
                    <button
                      type="button"
                      onClick={clearRecentSearches}
                      className="inline-flex items-center gap-1 text-rose-600 hover:underline cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>{isBn ? 'মুছুন' : 'Clear'}</span>
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {recentSearches.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => setQuery(term)}
                        className="px-2.5 py-1 rounded-lg bg-[var(--muted)] hover:bg-[var(--primary-light)] text-xs text-[var(--foreground)] font-bangla cursor-pointer"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Popular Topics Shortcut */}
              <div className="space-y-2 pt-3 border-t border-[var(--border)]">
                <div className="text-[11px] font-semibold text-[var(--muted-foreground)] inline-flex items-center gap-1 font-bangla">
                  <Compass className="w-3.5 h-3.5 text-[var(--gold-dark)] dark:text-[var(--gold)]" />
                  <span>{isBn ? 'জনপ্রিয় বিষয়সমূহ' : 'Explore Topics'}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {QURAN_TOPICS_DATA.slice(0, 6).map((topic) => (
                    <Link
                      key={topic.id}
                      href={`/topics/${topic.slug}`}
                      onClick={handleClose}
                      className="px-2.5 py-1 rounded-lg border border-[var(--border)] hover:border-[var(--primary)] bg-[var(--background)] text-xs text-[var(--foreground)] font-bangla transition-colors"
                    >
                      {isBn ? topic.title_bn : topic.title_en}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* No Results + Ask Alem Ai fallback */}
          {!isSearching && query.trim() && totalMatches === 0 && (
            <div className="py-8 text-center space-y-3 font-bangla">
              <p className="text-sm text-[var(--muted-foreground)]">
                {isBn
                  ? `“${query}” এর জন্য সরাসরি কোনো মিল পাওয়া যায়নি।`
                  : `No exact matches found for “${query}”.`}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Link
                  href={`/ai-study?q=${encodeURIComponent(query.trim())}`}
                  onClick={() => {
                    saveRecentSearch(query);
                    handleClose();
                  }}
                  className="px-4 py-2 rounded-xl bg-[#0b3d2e] text-[#fdf8ee] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#082d22]"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#c9a86a]" />
                  <span>{isBn ? 'Alem Ai-কে জিজ্ঞাসা করুন' : 'Ask Alem Ai'}</span>
                </Link>
                <Link
                  href="/topics"
                  onClick={handleClose}
                  className="px-4 py-2 rounded-xl border border-[var(--border)] text-xs font-semibold text-[var(--foreground)] hover:border-[var(--gold)]"
                >
                  {isBn ? 'সব বিষয় দেখুন' : 'Browse Topics'}
                </Link>
              </div>
            </div>
          )}

          {/* Direct Ayah Reference Jump (e.g. 2:255) */}
          {!isSearching && showAyahs && results.directAyah && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--muted-foreground)] uppercase tracking-wider font-bangla">
                <span className="inline-flex items-center gap-1">
                  <Hash className="w-3.5 h-3.5 text-[var(--gold-dark)] dark:text-[var(--gold)]" />
                  {isBn ? 'সরাসরি আয়াত রেফারেন্স' : 'Direct Verse Reference'}
                </span>
                <ProvenanceBadge kind="quran" compact />
              </div>
              <Link
                href={`/read/${results.directAyah.surah_number}#ayah-${results.directAyah.surah_number}-${results.directAyah.ayah_number}`}
                onClick={() => {
                  saveRecentSearch(query);
                  handleClose();
                }}
                className="block p-4 rounded-2xl border-2 border-[var(--gold)]/60 bg-[var(--primary-light)]/50 hover:border-[var(--primary)] transition-all space-y-2 group"
              >
                <div className="flex items-center justify-between text-xs font-bold text-[var(--primary)] dark:text-[var(--gold)] font-bangla">
                  <span>
                    {isBn
                      ? `সূরা ${getSurahByNumber(results.directAyah.surah_number)?.name_bn || results.directAyah.surah_number} [${results.directAyah.surah_number}:${results.directAyah.ayah_number}]`
                      : `Surah ${getSurahByNumber(results.directAyah.surah_number)?.name_en || results.directAyah.surah_number} [${results.directAyah.surah_number}:${results.directAyah.ayah_number}]`}
                  </span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </div>
                <p className="font-arabic text-xl text-[var(--foreground)] text-right leading-[2]" dir="rtl">
                  {results.directAyah.text_ar}
                </p>
                <p className="text-xs text-[var(--foreground)]/85 font-bangla-serif leading-relaxed line-clamp-2">
                  {isBn ? results.directAyah.translation_bn : results.directAyah.translation_en}
                </p>
              </Link>
            </div>
          )}

          {/* Surah Matches */}
          {!isSearching && showSurahs && results.surahs.length > 0 && (
            <div className="space-y-2">
              <span className="text-[11px] font-semibold tracking-wider text-[var(--muted-foreground)] uppercase font-bangla">
                {isBn ? `সূরাসমূহ (${results.surahs.length})` : `Matching Surahs (${results.surahs.length})`}
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {results.surahs.map((s) => (
                  <Link
                    key={s.number}
                    href={`/read/${s.number}`}
                    onClick={() => {
                      saveRecentSearch(query);
                      handleClose();
                    }}
                    className="p-3 rounded-2xl border border-[var(--border)] bg-[var(--background)] hover:border-[var(--primary)] hover:bg-[var(--primary-light)]/40 transition-all flex items-center justify-between gap-2 group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-7 h-7 rounded-lg bg-[var(--primary-light)] text-[var(--primary)] text-xs font-bold flex items-center justify-center shrink-0">
                        {s.number}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[var(--foreground)] group-hover:text-[var(--primary)] font-bangla truncate">
                          {isBn ? s.name_bn : s.name_en}
                        </div>
                        <div className="text-[11px] text-[var(--muted-foreground)] truncate font-bangla">
                          {isBn ? s.translation_bn : s.translation_en} · {s.verses_count} {isBn ? 'আয়াত' : 'verses'}
                        </div>
                      </div>
                    </div>
                    <span className="font-arabic text-base text-[var(--foreground)] group-hover:text-[var(--primary)] shrink-0">
                      {s.name_ar}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Topic Matches */}
          {!isSearching && showTopics && matchingTopics.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold tracking-wider text-[var(--muted-foreground)] uppercase inline-flex items-center gap-1 font-bangla">
                  <Compass className="w-3.5 h-3.5 text-[var(--gold-dark)] dark:text-[var(--gold)]" />
                  {isBn ? `বিষয়ভিত্তিক (${matchingTopics.length})` : `Matching Topics (${matchingTopics.length})`}
                </span>
                <ProvenanceBadge kind="editorial" compact />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {matchingTopics.map((topic) => (
                  <Link
                    key={topic.id}
                    href={`/topics/${topic.slug}`}
                    onClick={() => {
                      saveRecentSearch(query);
                      handleClose();
                    }}
                    className="p-3 rounded-2xl border border-[var(--border)] bg-[var(--background)] hover:border-[var(--gold)] transition-all space-y-1 group"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[var(--foreground)] group-hover:text-[var(--primary)] font-bangla truncate">
                        {isBn ? topic.title_bn : topic.title_en}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--gold-light)] text-[var(--gold-foreground)] font-semibold shrink-0 font-bangla">
                        {topic.verses.length} {isBn ? 'আয়াত' : 'refs'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--muted-foreground)] line-clamp-2 font-bangla">
                      {isBn ? topic.description_bn : topic.description_en}
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Ayah Matches */}
          {!isSearching && showAyahs && results.ayahs.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold tracking-wider text-[var(--muted-foreground)] uppercase font-bangla">
                  {isBn ? `আয়াতসমূহ (${results.ayahs.length})` : `Matching Verses (${results.ayahs.length})`}
                </span>
                <ProvenanceBadge kind="quran" compact />
              </div>
              <div className="space-y-2">
                {results.ayahs.map((a) => {
                  const sMeta = getSurahByNumber(a.surah_number);
                  return (
                    <Link
                      key={`${a.surah_number}:${a.ayah_number}`}
                      href={`/read/${a.surah_number}#ayah-${a.surah_number}-${a.ayah_number}`}
                      onClick={() => {
                        saveRecentSearch(query);
                        handleClose();
                      }}
                      className="block p-3 rounded-2xl border border-[var(--border)] bg-[var(--background)] hover:border-[var(--primary)] transition-all space-y-1.5 group"
                    >
                      <div className="flex items-center justify-between text-xs text-[var(--primary)] dark:text-[var(--gold)] font-semibold font-bangla">
                        <span>
                          {isBn
                            ? `সূরা ${sMeta?.name_bn || a.surah_number} [${a.surah_number}:${a.ayah_number}]`
                            : `Surah ${sMeta?.name_en || a.surah_number} [${a.surah_number}:${a.ayah_number}]`}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                      </div>
                      <p className="font-arabic text-lg text-[var(--foreground)] text-right leading-[1.9]" dir="rtl">
                        {a.text_ar}
                      </p>
                      <p className="text-xs text-[var(--foreground)]/80 line-clamp-2 font-bangla-serif">
                        {isBn ? a.translation_bn : a.translation_en}
                      </p>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="p-3 bg-[var(--muted)] border-t border-[var(--border)] text-[11px] text-[var(--muted-foreground)] flex flex-wrap items-center justify-between gap-2 font-bangla">
          <span>{isBn ? 'সূরা, আয়াত (২:২৫৫), আরবি ও বিষয়ভিত্তিক অনুসন্ধান' : 'Search across Surahs, Ayahs, Arabic, Bangla, English & Topics'}</span>
          <span className="flex items-center gap-1">
            <CornerDownLeft className="w-3 h-3" /> {isBn ? 'খুলতে ক্লিক করুন' : 'Select to open'}
          </span>
        </div>
      </div>
    </div>
  );
}
