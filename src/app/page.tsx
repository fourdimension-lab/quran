'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Play,
  Search,
  ArrowRight,
  BookOpen,
  Layers,
  Headphones,
  Sparkles,
  Bookmark,
  Flame,
  ScrollText
} from 'lucide-react';
import { SURAHS_DATA, getSurahByNumber } from '@/lib/quran-data/surahs';
import {
  getStoredProgress,
  hasSavedProgress,
  PROGRESS_UPDATED_EVENT
} from '@/lib/storage/user-storage';
import { useLanguage } from '@/lib/language/language-context';
import { AzanPlayerSection } from '@/components/audio/AzanPlayerSection';
import { DailyAyahShareCard, DailyAyahItem } from '@/components/home/DailyAyahShareCard';
import { GlobalSearchModal } from '@/components/search/GlobalSearchModal';
import { ProvenanceBadge, ProvenanceLegend } from '@/components/ui/ProvenanceBadge';

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || '';

function toBnDigits(value: number | string): string {
  const map = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(value).replace(/\d/g, (d) => map[Number(d)]);
}

function getDayOfYear(): number {
  const today = new Date();
  return Math.floor(
    (today.getTime() - new Date(today.getFullYear(), 0, 0).getTime()) / 1000 / 60 / 60 / 24
  );
}

function formatRelativeReadTime(iso: string, isBn: boolean): string {
  if (!iso) return '';
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return '';
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 2) return isBn ? 'এইমাত্র' : 'Just now';
  if (diffMin < 60) return isBn ? `${toBnDigits(diffMin)} মি. আগে` : `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return isBn ? `${toBnDigits(diffHr)} ঘন্টা আগে` : `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return isBn ? 'গতকাল' : 'Yesterday';
  return isBn ? `${toBnDigits(diffDay)} দিন আগে` : `${diffDay} days ago`;
}

const POPULAR_SURAH_NUMBERS = [1, 2, 18, 36, 55, 67];

const DAILY_AYAHS: DailyAyahItem[] = [
  {
    surah: 94,
    ayah: 6,
    surah_name_bn: 'আশ-শারহ',
    surah_name_en: 'Ash-Sharh',
    text_ar: 'إِنَّ مَعَ ٱلْعُسْرِ يُسْرًا',
    text_bn: 'নিশ্চয়ই কষ্টের সাথে স্বস্তি রয়েছে।',
    text_en: 'Indeed, with hardship [will be] ease.'
  },
  {
    surah: 1,
    ayah: 2,
    surah_name_bn: 'আল-ফাতিহা',
    surah_name_en: 'Al-Fatihah',
    text_ar: 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ',
    text_bn: 'সমস্ত প্রশংসা আল্লাহর জন্য, যিনি সকল সৃষ্টির প্রতিপালক।',
    text_en: '[All] praise is [due] to Allah, Lord of the worlds.'
  },
  {
    surah: 2,
    ayah: 153,
    surah_name_bn: 'আল-বাক্বারাহ',
    surah_name_en: 'Al-Baqarah',
    text_ar: 'يَٰٓأَيُّهَا ٱلَّذِينَ ءَامَنُوا۟ ٱسْتَعِينُوا۟ بِٱلصَّبْرِ وَٱلصَّلَوٰةِ ۚ إِنَّ ٱللَّهَ مَعَ ٱلصَّٰبِرِينَ',
    text_bn: 'হে মুমিনগণ! ধৈর্য ও সালাতের মাধ্যমে সাহায্য প্রার্থনা করো। নিশ্চয় আল্লাহ ধৈর্যশীলদের সাথে আছেন।',
    text_en: 'O you who have believed, seek help through patience and prayer. Indeed, Allah is with the patient.'
  },
  {
    surah: 2,
    ayah: 255,
    surah_name_bn: 'আল-বাক্বারাহ',
    surah_name_en: 'Al-Baqarah',
    text_ar: 'ٱللَّهُ لَآ إِلَٰهَ إِلَّا هُوَ ٱلْحَىُّ ٱلْقَيُّومُ',
    text_bn: 'আল্লাহ, তিনি ছাড়া কোনো সত্য উপাস্য নেই; তিনি চিরঞ্জীব, সর্বসত্তার ধারক।',
    text_en: 'Allah — there is no deity except Him, the Ever-Living, the Sustainer of existence.'
  },
  {
    surah: 112,
    ayah: 1,
    surah_name_bn: 'আল-ইখলাস',
    surah_name_en: 'Al-Ikhlas',
    text_ar: 'قُلْ هُوَ ٱللَّهُ أَحَدٌ',
    text_bn: 'বলুন, "তিনিই আল্লাহ, একক ও অদ্বিতীয়।"',
    text_en: 'Say, "He is Allah, [who is] One."'
  }
];

interface SavedState {
  hasProgress: boolean;
  surah: number;
  ayah: number;
  timestamp: string;
  streakDays: number;
}

export default function HomePage() {
  const { language, t } = useLanguage();
  const isBn = language === 'bn';

  const [dayIndex, setDayIndex] = useState(0);
  const [saved, setSaved] = useState<SavedState>({
    hasProgress: false,
    surah: 1,
    ayah: 1,
    timestamp: '',
    streakDays: 0
  });
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  useEffect(() => {
    const syncProgress = () => {
      const exists = hasSavedProgress();
      if (exists) {
        const p = getStoredProgress();
        setSaved({
          hasProgress: true,
          surah: p.last_read_surah,
          ayah: p.last_read_ayah || 1,
          timestamp: p.last_read_timestamp || '',
          streakDays: p.streak_days || 1
        });
      } else {
        setSaved({
          hasProgress: false,
          surah: 1,
          ayah: 1,
          timestamp: '',
          streakDays: 0
        });
      }
    };

    const timer = window.setTimeout(() => {
      setDayIndex(getDayOfYear());
      syncProgress();
    }, 0);

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'alquran_progress') syncProgress();
    };
    window.addEventListener('storage', handleStorage);
    window.addEventListener(PROGRESS_UPDATED_EVENT, syncProgress);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener(PROGRESS_UPDATED_EVENT, syncProgress);
    };
  }, []);

  const dailyAyah = DAILY_AYAHS[dayIndex % DAILY_AYAHS.length];
  const lastReadMeta = getSurahByNumber(saved.surah) || SURAHS_DATA[0];
  const readProgressPct = saved.hasProgress
    ? Math.min(100, Math.max(1, Math.round((saved.ayah / lastReadMeta.verses_count) * 100)))
    : 0;
  const popularSurahs = POPULAR_SURAH_NUMBERS.map((n) => getSurahByNumber(n)).filter(
    (s): s is NonNullable<typeof s> => Boolean(s)
  );
  const relativeTime = formatRelativeReadTime(saved.timestamp, isBn);

  return (
    <div className="space-y-12 sm:space-y-16 pb-20">

      {/* 1. SERENE MUSHAF HERO — Reader-first focus with generous breathing room */}
      <section className="relative overflow-hidden border-b border-[var(--border)] bg-[var(--background)]">
        <div className="absolute inset-0 bg-islamic-pattern opacity-60 pointer-events-none" />

        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-7 sm:pt-14 pb-8 sm:pb-14 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">

            {/* LEFT: Sacred Typography, Headline, Primary Reader CTA & Unified Search Trigger */}
            <div className="lg:col-span-7 space-y-5 text-center lg:text-left">
              <p
                className="font-arabic text-3xl sm:text-4xl text-gold-gradient select-none leading-[1.8]"
                dir="rtl"
              >
                بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
              </p>

              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.22] text-[var(--primary)] dark:text-[#fdf8ee] font-bangla-serif">
                {isBn ? (
                  <>
                    কুরআন পড়ুন, হৃদয়ে{' '}
                    <span className="text-[var(--gold-dark)] dark:text-[var(--gold)]">প্রশান্তি</span> আনুন
                  </>
                ) : (
                  <>
                    Read the Quran, Bring{' '}
                    <span className="text-[var(--gold-dark)] dark:text-[var(--gold)]">Serenity</span> to Your Heart
                  </>
                )}
              </h1>

              <p className="text-sm sm:text-base text-[var(--muted-foreground)] font-bangla leading-relaxed max-w-xl mx-auto lg:mx-0">
                {t(
                  'উসমানী লিপি, বাংলা-ইংরেজি অনুবাদ, শব্দার্থ, প্রামাণ্য তাফসীর ও সুমধুর তিলাওয়াত — একটি শান্ত ও মনোযোগী কুরআন রিডার।',
                  'A calm, distraction-free Quran reader with Uthmani script, Bangla & English translations, word analysis, authentic Tafsir, and audio recitation.'
                )}
              </p>

              {/* Inline Global Search Trigger + Primary Reader CTA */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3 pt-1 max-w-xl mx-auto lg:mx-0">
                <Link
                  href={saved.hasProgress ? `/read/${saved.surah}#ayah-${saved.surah}-${saved.ayah}` : '/read/1'}
                  className="px-6 py-3 rounded-full bg-[#0b3d2e] hover:bg-[#082d22] text-[#fdf8ee] text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-md transition-colors font-bangla shrink-0"
                >
                  <BookOpen className="w-4 h-4 text-[#c9a86a]" />
                  <span>
                    {saved.hasProgress
                      ? t('পড়া চালিয়ে যান', 'Continue Reading')
                      : t('পড়া শুরু করুন', 'Start Reading')}
                  </span>
                </Link>

                <button
                  type="button"
                  onClick={() => setIsSearchOpen(true)}
                  className="flex-1 min-w-0 px-4 py-3 rounded-full border border-[var(--border)] bg-[var(--card)] hover:border-[var(--gold)] text-[var(--muted-foreground)] text-xs sm:text-sm font-medium inline-flex items-center justify-between gap-3 shadow-2xs transition-colors cursor-pointer font-bangla"
                >
                  <span className="inline-flex items-center gap-2 truncate">
                    <Search className="w-4 h-4 text-[var(--gold-dark)] dark:text-[var(--gold)] shrink-0" />
                    <span className="truncate">{t('সূরা, আয়াত (২:২৫৫) বা বিষয় খুঁজুন...', 'Search Surahs, 2:255, or topics...')}</span>
                  </span>
                  <kbd className="hidden md:inline-block px-2 py-0.5 rounded-md bg-[var(--muted)] border border-[var(--border)] text-[10px] font-mono shrink-0">
                    Ctrl K
                  </kbd>
                </button>
              </div>
            </div>

            {/* RIGHT: Compact Framed Quran Artwork */}
            <div className="lg:col-span-5 flex justify-center lg:justify-end">
              <div className="relative w-full max-w-[205px] sm:max-w-[260px] lg:max-w-[330px] aspect-[5/6] lg:aspect-[4/5] rounded-t-full rounded-b-2xl sm:rounded-b-3xl overflow-hidden border-2 border-[#c9a86a]/65 bg-[#0b3d2e] shadow-xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`${BASE_PATH}/images/quranly-hero.jpg`}
                  alt="Open Holy Quran on carved wooden rehal stand"
                  className="w-full h-full object-cover object-[center_65%] lg:object-center"
                />
                <div className="absolute top-5 sm:top-7 lg:top-8 left-0 right-0 text-center pointer-events-none px-3 sm:px-4">
                  <span className="font-arabic text-base sm:text-xl lg:text-2xl text-[#e8d09f] drop-shadow-sm select-none">
                    ٱقْرَأْ بِٱسْمِ رَبِّكَ
                  </span>
                </div>
                <div className="absolute inset-x-0 bottom-0 h-12 sm:h-16 bg-gradient-to-t from-[#0b3d2e]/75 to-transparent pointer-events-none" />
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* 2. PROMINENT QURAN READER SHOWCASE + CONTINUE READING */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--gold-dark)] dark:text-[var(--gold)] font-bangla">
              {t('কুরআন রিডার', 'Featured Experience')}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[var(--foreground)] font-bangla">
              {t('মনোযোগী ও শান্ত কুরআন পাঠ', 'A Calm, Distraction-Free Reader')}
            </h2>
          </div>
          <Link
            href="/read"
            className="text-xs sm:text-sm font-semibold text-[var(--primary)] dark:text-[var(--gold)] hover:underline inline-flex items-center gap-1 font-bangla"
          >
            <span>{t('১১৪ সূরার তালিকা', 'Browse all 114 Surahs')}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Live Mushaf Preview Frame — Gives the Quran Reader real visual prominence */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-7 rounded-3xl bg-[var(--card)] border border-[var(--border)] overflow-hidden flex flex-col justify-between shadow-sm">
            {/* Reader Mini Header */}
            <div className="px-5 py-3 bg-[#0b3d2e] text-[#fdf8ee] flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <BookOpen className="w-4 h-4 text-[#c9a86a] shrink-0" />
                <span className="font-semibold font-bangla truncate">
                  {t(
                    `সূরা ${lastReadMeta.name_bn} · আয়াত ${toBnDigits(saved.ayah)}`,
                    `Surah ${lastReadMeta.name_en} · Ayah ${saved.ayah}`
                  )}
                </span>
              </div>
              <ProvenanceBadge kind="quran" compact />
            </div>

            {/* Clean Surah Opening / Preview Body */}
            <div className="p-6 sm:p-8 bg-gradient-to-b from-[#faf3e4]/60 to-transparent dark:from-[#122620]/50 space-y-5 flex-1 flex flex-col justify-center text-center">
              <p className="font-arabic text-3xl sm:text-4xl text-[var(--primary)] dark:text-[#e7cf9a] leading-[2.2]" dir="rtl">
                {saved.hasProgress
                  ? `سُورَةُ ${lastReadMeta.name_ar}`
                  : 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ'}
              </p>
              <p className="text-sm sm:text-base text-[var(--foreground)]/85 font-bangla-serif leading-relaxed max-w-lg mx-auto">
                {saved.hasProgress
                  ? t(
                      `আপনার সর্বশেষ পাঠকৃত অবস্থান: সূরা ${lastReadMeta.name_bn} (${lastReadMeta.name_en}), আয়াত ${toBnDigits(saved.ayah)} / ${toBnDigits(lastReadMeta.verses_count)}।`,
                      `Your saved place: Surah ${lastReadMeta.name_en} (${lastReadMeta.translation_en}), Ayah ${saved.ayah} of ${lastReadMeta.verses_count}.`
                    )
                  : t(
                      '“সমস্ত প্রশংসা আল্লাহর জন্য, যিনি সকল সৃষ্টির প্রতিপালক।” — সূরা আল-ফাতিহা [১:২]',
                      '“[All] praise is [due] to Allah, Lord of the worlds.” — Surah Al-Fatihah [1:2]'
                    )}
              </p>

              {/* Popular Quick-Jump Pills right inside the Reader Showcase */}
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {popularSurahs.map((s) => (
                  <Link
                    key={s.number}
                    href={`/read/${s.number}`}
                    className="px-3 py-1.5 rounded-full border border-[var(--border)] bg-[var(--background)] hover:border-[var(--gold)] hover:bg-[var(--primary-light)]/50 text-xs font-medium text-[var(--foreground)] font-bangla transition-colors inline-flex items-center gap-1.5"
                  >
                    <span className="text-[var(--gold-dark)] dark:text-[var(--gold)] font-bold">
                      {isBn ? toBnDigits(s.number) : s.number}
                    </span>
                    <span>{isBn ? s.name_bn : s.name_en}</span>
                  </Link>
                ))}
              </div>
            </div>

            {/* Footer Action Strip: Genuine Saved Progress OR First-Time Welcome */}
            <div className="px-5 py-4 border-t border-[var(--border)] bg-[var(--background)]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {saved.hasProgress ? (
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs font-bangla">
                    <span className="font-semibold text-[var(--foreground)] inline-flex items-center gap-1.5">
                      <Bookmark className="w-3.5 h-3.5 text-[var(--gold-dark)] dark:text-[var(--gold)]" />
                      <span>
                        {t(
                          `সংরক্ষিত অগ্রগতি: ${toBnDigits(readProgressPct)}%`,
                          `Saved progress: ${readProgressPct}%`
                        )}
                      </span>
                      {relativeTime && (
                        <span className="text-[var(--muted-foreground)] font-normal">· {relativeTime}</span>
                      )}
                    </span>
                    {saved.streakDays > 0 && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                        <Flame className="w-3.5 h-3.5" />
                        {isBn ? `${toBnDigits(saved.streakDays)} দিন` : `${saved.streakDays}d streak`}
                      </span>
                    )}
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[var(--muted)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#0b3d2e] dark:bg-[#c9a86a] transition-all"
                      style={{ width: `${readProgressPct}%` }}
                    />
                  </div>
                </div>
              ) : (
                <div className="text-xs text-[var(--muted-foreground)] font-bangla">
                  {t(
                    'আপনার এখনো কোনো সংরক্ষিত পাঠ নেই। পড়া শুরু করলে অবস্থান স্বয়ংক্রিয়ভাবে এই ব্রাউজারে সেভ হবে।',
                    'No saved session yet. Your exact Surah and Ayah will save locally once you begin reading.'
                  )}
                </div>
              )}

              <Link
                href={saved.hasProgress ? `/read/${saved.surah}#ayah-${saved.surah}-${saved.ayah}` : '/read/1'}
                className="px-5 py-2.5 rounded-full bg-[#0b3d2e] hover:bg-[#082d22] text-[#fdf8ee] text-xs font-semibold inline-flex items-center justify-center gap-2 shrink-0 font-bangla transition-colors"
              >
                <Play className="w-3.5 h-3.5 fill-[#c9a86a] text-[#c9a86a]" />
                <span>{saved.hasProgress ? t('পড়া চালিয়ে যান', 'Resume Reading') : t('রিডার খুলুন', 'Open Reader')}</span>
              </Link>
            </div>
          </div>

          {/* Right: Daily Ayah Card (Calm, Shareable) */}
          <div className="lg:col-span-5">
            <DailyAyahShareCard ayah={dailyAyah} />
          </div>
        </div>
      </section>

      {/* 3. COMPACT STUDY TOOLS ROW — Calm & Uncluttered */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[
            {
              href: '/tafsir',
              icon: ScrollText,
              title: t('প্রামাণ্য তাফসীর', 'Authentic Tafsir'),
              desc: t('ইবনে কাসীর ও আহসানুল বায়ান', 'Ibn Kathir & Ahsanul Bayaan')
            },
            {
              href: '/word-by-word',
              icon: Layers,
              title: t('শব্দে শব্দে', 'Word-by-Word'),
              desc: t('অর্থ, মূলধাতু ও ব্যাকরণ', 'Meanings, roots & grammar')
            },
            {
              href: '/listen',
              icon: Headphones,
              title: t('তিলাওয়াত', 'Recitation'),
              desc: t('৬ জন প্রসিদ্ধ ক্বারী', '6 renowned reciters')
            },
            {
              href: '/ai-study',
              icon: Sparkles,
              title: 'Alem Ai',
              desc: t('উৎস-উল্লেখসহ প্রশ্নোত্তর', 'Cited study assistant')
            }
          ].map((tile) => {
            const Icon = tile.icon;
            return (
              <Link
                key={tile.href}
                href={tile.href}
                className="p-4 sm:p-5 rounded-2xl bg-[var(--card)] border border-[var(--border)] hover:border-[var(--gold)] transition-all flex flex-col gap-2.5 group"
              >
                <div className="w-10 h-10 rounded-xl bg-[var(--primary-light)] text-[var(--primary)] group-hover:bg-[#0b3d2e] group-hover:text-[#c9a86a] flex items-center justify-center transition-colors">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-[var(--foreground)] font-bangla">{tile.title}</h3>
                  <p className="text-xs text-[var(--muted-foreground)] font-bangla mt-0.5">{tile.desc}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 4. REFINED ADHAN COLLECTION & AUDIO PLAYER */}
      <AzanPlayerSection />

      {/* 5. SOURCE ATTRIBUTION & AI DISTINCTION LEGEND */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <ProvenanceLegend />
      </section>

      <GlobalSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        language={language}
      />
    </div>
  );
}
