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
  Volume2,
  Languages
} from 'lucide-react';
import { SURAHS_DATA, getSurahByNumber } from '@/lib/quran-data/surahs';
import { QURANIC_VOCABULARY_DATA } from '@/lib/quran-data/vocabulary';
import { getStoredProgress } from '@/lib/storage/user-storage';
import { useLanguage } from '@/lib/language/language-context';
import { AzanPlayerSection } from '@/components/audio/AzanPlayerSection';
import { DailyAyahShareCard, DailyAyahItem } from '@/components/home/DailyAyahShareCard';
import { GlobalSearchModal } from '@/components/search/GlobalSearchModal';

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || '';

function getDayOfYear(): number {
  const today = new Date();
  return Math.floor(
    (today.getTime() - new Date(today.getFullYear(), 0, 0).getTime()) / 1000 / 60 / 60 / 24
  );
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

export default function HomePage() {
  const { language, t } = useLanguage();

  const [dayIndex, setDayIndex] = useState(0);
  const [lastRead, setLastRead] = useState<{ surah: number; ayah: number }>({ surah: 1, ayah: 1 });
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDayIndex(getDayOfYear());
      try {
        const p = getStoredProgress();
        if (p?.last_read_surah) {
          setLastRead({ surah: p.last_read_surah, ayah: p.last_read_ayah || 1 });
        }
      } catch {
        // safe fallback
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const dailyAyah = DAILY_AYAHS[dayIndex % DAILY_AYAHS.length];
  const dailyWord = QURANIC_VOCABULARY_DATA[dayIndex % QURANIC_VOCABULARY_DATA.length];
  const lastReadMeta = getSurahByNumber(lastRead.surah) || SURAHS_DATA[0];
  const readProgressPct = Math.min(100, Math.max(4, Math.round((lastRead.ayah / lastReadMeta.verses_count) * 100)));
  const popularSurahs = POPULAR_SURAH_NUMBERS.map((n) => getSurahByNumber(n)).filter(
    (s): s is NonNullable<typeof s> => Boolean(s)
  );

  return (
    <div className="space-y-12 sm:space-y-16 pb-20">

      {/* 1. SACRED QURANLY MUSHAF HERO (2-column editorial layout) */}
      <section className="relative overflow-hidden border-b border-[var(--border)] bg-[var(--background)]">
        <div className="absolute inset-0 bg-islamic-pattern opacity-85 pointer-events-none" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(201,168,106,0.12)_0%,transparent_55%)] pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 pb-12 sm:pb-16 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">

            {/* LEFT: Sacred Typography, Headline, Two Buttons & 3 Key Pillars */}
            <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
              <p
                className="font-arabic text-3xl sm:text-4xl text-gold-gradient select-none leading-[1.8]"
                dir="rtl"
              >
                بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
              </p>

              <h1 className="text-4xl sm:text-5xl xl:text-[3.5rem] font-bold tracking-tight leading-[1.2] text-[var(--primary)] dark:text-[#fdf8ee] font-bangla-serif">
                {language === 'bn' ? (
                  <>
                    কুরআন পড়ুন, <br />
                    হৃদয়ে <span className="text-[var(--gold-dark)] dark:text-[var(--gold)]">প্রশান্তি</span> আনুন
                  </>
                ) : (
                  <>
                    Read the Quran, <br />
                    Bring <span className="text-[var(--gold-dark)] dark:text-[var(--gold)]">Serenity</span> to Your Heart
                  </>
                )}
              </h1>

              <p className="text-sm sm:text-base text-[var(--muted-foreground)] font-bangla leading-relaxed max-w-lg mx-auto lg:mx-0">
                {t(
                  'সহজ, সুন্দর ও নির্ভুল বাংলা অনুবাদসহ প্রতিদিন কুরআন পড়ার অভ্যাস গড়ুন — যেকোনো সময়, যেকোনো জায়গায়।',
                  'Build a peaceful daily habit of reading, understanding, and listening to the Holy Quran with authentic translations and Tafsir.'
                )}
              </p>

              {/* Two Clean Buttons */}
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-1">
                <Link
                  href={`/read/${lastRead.surah}`}
                  className="px-6 py-3 rounded-full bg-[#0b3d2e] hover:bg-[#082d22] text-[#fdf8ee] text-sm font-semibold inline-flex items-center gap-2 shadow-md transition-colors font-bangla"
                >
                  <BookOpen className="w-4 h-4 text-[#c9a86a]" />
                  <span>{t('পড়া শুরু করুন', 'Start Reading')}</span>
                </Link>

                <button
                  type="button"
                  onClick={() => setIsSearchOpen(true)}
                  className="px-6 py-3 rounded-full border border-[var(--border)] bg-[var(--card)] hover:border-[var(--gold)] text-[var(--foreground)] text-sm font-semibold inline-flex items-center gap-2 shadow-xs transition-colors cursor-pointer font-bangla"
                >
                  <Search className="w-4 h-4 text-[var(--gold-dark)] dark:text-[var(--gold)]" />
                  <span>{t('সূরা খুঁজুন', 'Find Surah')}</span>
                </button>
              </div>

              {/* Clean 3-Stat Strip */}
              <div className="pt-4 border-t border-[var(--border)]/80 grid grid-cols-3 gap-3 max-w-md mx-auto lg:mx-0 text-left">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[var(--gold-dark)] dark:text-[var(--gold)] shrink-0" />
                  <div className="leading-tight">
                    <div className="text-xs font-bold text-[var(--foreground)] font-bangla">{t('১১৪টি সূরা', '114 Surahs')}</div>
                    <div className="text-[10px] text-[var(--muted-foreground)] font-bangla">{t('সম্পূর্ণ কুরআন', 'Complete')}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Languages className="w-4 h-4 text-[var(--gold-dark)] dark:text-[var(--gold)] shrink-0" />
                  <div className="leading-tight">
                    <div className="text-xs font-bold text-[var(--foreground)] font-bangla">{t('বাংলা অনুবাদ', 'Bangla & EN')}</div>
                    <div className="text-[10px] text-[var(--muted-foreground)] font-bangla">{t('তাইসীরুল কুরআন', 'Saheeh Int.')}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Volume2 className="w-4 h-4 text-[var(--gold-dark)] dark:text-[var(--gold)] shrink-0" />
                  <div className="leading-tight">
                    <div className="text-xs font-bold text-[var(--foreground)] font-bangla">{t('অডিওসহ', 'With Audio')}</div>
                    <div className="text-[10px] text-[var(--muted-foreground)] font-bangla">{t('সুমধুর তিলাওয়াত', '6 Reciters')}</div>
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT: Emerald Arch Framed Open Quran Artwork */}
            <div className="lg:col-span-6 flex justify-center lg:justify-end">
              <div className="relative w-full max-w-[390px] sm:max-w-[430px] aspect-[4/5] rounded-t-full rounded-b-3xl overflow-hidden border-2 border-[#c9a86a]/70 bg-[#0b3d2e] shadow-2xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`${BASE_PATH}/images/quranly-hero.jpg`}
                  alt="Open Holy Quran on carved wooden rehal stand"
                  className="w-full h-full object-cover"
                />
                {/* Top calligraphy overlay in the emerald arch */}
                <div className="absolute top-10 sm:top-12 left-0 right-0 text-center pointer-events-none px-4">
                  <span className="font-arabic text-2xl sm:text-3xl text-[#e8d09f] drop-shadow-sm select-none">
                    ٱقْرَأْ بِٱسْمِ رَبِّكَ
                  </span>
                </div>
                {/* Soft bottom vignette */}
                <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0b3d2e]/70 to-transparent pointer-events-none" />
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* 2. CONTINUE READING CARD + DEEP EMERALD DAILY AYAH CARD */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">

        {/* Left: Continue Reading Card with Emerald Thumbnail & Progress Bar */}
        <div className="lg:col-span-6 rounded-3xl bg-[var(--card)] border border-[var(--border)] p-5 sm:p-6 flex flex-col justify-between space-y-4 shadow-xs">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-[var(--foreground)] font-bangla">
              <Bookmark className="w-4 h-4 text-[var(--gold-dark)] dark:text-[var(--gold)]" />
              <span>{t('চালিয়ে পড়ুন', 'Continue Reading')}</span>
            </span>
            <Link href="/study" className="text-[var(--primary)] dark:text-[var(--gold)] font-semibold hover:underline inline-flex items-center gap-1">
              <span>{t('সব দেখুন', 'View all')}</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            {/* Emerald Surah Calligraphy Thumbnail */}
            <div className="sm:col-span-5 rounded-2xl bg-[#0b3d2e] text-[#fdf8ee] p-5 flex flex-col items-center justify-center text-center relative overflow-hidden min-h-[145px]">
              <div className="absolute inset-0 bg-islamic-pattern opacity-30 pointer-events-none" />
              <div className="relative z-10 font-arabic text-2xl sm:text-3xl text-[#e7cf9a] leading-relaxed">
                سُورَةُ {lastReadMeta.name_ar}
              </div>
              <div className="relative z-10 text-xs font-medium text-[#fdf8ee]/85 mt-1 font-bangla">
                {language === 'bn' ? lastReadMeta.name_bn : lastReadMeta.name_en}
              </div>
              <div className="relative z-10 text-[10px] text-[#c9a86a] mt-0.5 font-bangla">
                {t(`আয়াত ${lastRead.ayah}`, `Ayah ${lastRead.ayah}`)}
              </div>
            </div>

            {/* Metadata, Progress Bar & CTA */}
            <div className="sm:col-span-7 space-y-3">
              <div>
                <h2 className="text-lg font-bold text-[var(--foreground)] font-bangla">
                  {t(`সূরা ${lastReadMeta.name_bn}`, `Surah ${lastReadMeta.name_en}`)}
                </h2>
                <p className="text-xs text-[var(--muted-foreground)] font-bangla">
                  {lastReadMeta.revelation_place === 'Meccan' ? t('মাক্কী সূরা', 'Makki Surah') : t('মাদানী সূরা', 'Madani Surah')} · {lastReadMeta.verses_count} {t('আয়াত', 'ayahs')}
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="w-full h-2 rounded-full bg-[var(--muted)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#0b3d2e] dark:bg-[#c9a86a] transition-all"
                    style={{ width: `${readProgressPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-[var(--muted-foreground)] font-bangla">
                  <span>{t(`শেষ পড়া: আয়াত ${lastRead.ayah}`, `Last read: Ayah ${lastRead.ayah}`)}</span>
                  <span className="font-semibold text-[var(--primary)] dark:text-[var(--gold)]">{readProgressPct}%</span>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <Link
                  href={`/read/${lastRead.surah}#ayah-${lastRead.surah}-${lastRead.ayah}`}
                  className="flex-1 py-2.5 px-4 rounded-full bg-[#0b3d2e] hover:bg-[#082d22] text-[#fdf8ee] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors font-bangla"
                >
                  <Play className="w-3.5 h-3.5 fill-[#c9a86a] text-[#c9a86a]" />
                  <span>{t('পড়া চালিয়ে যান', 'Resume Reading')}</span>
                </Link>
                <Link
                  href="/study"
                  className="w-9 h-9 rounded-full border border-[var(--border)] hover:border-[var(--gold)] flex items-center justify-center text-[var(--muted-foreground)] hover:text-[var(--primary)] shrink-0"
                  title={t('বুকমার্ক', 'Bookmarks')}
                  aria-label="Saved bookmarks"
                >
                  <Bookmark className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Deep Emerald Shareable Daily Ayah Card */}
        <div className="lg:col-span-6">
          <DailyAyahShareCard ayah={dailyAyah} />
        </div>
      </section>

      {/* 3. POPULAR SURAHS STRIP */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-[var(--foreground)] tracking-tight font-bangla">
              {t('জনপ্রিয় সূরা', 'Popular Surahs')}
            </h2>
            <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--gold-dark)] dark:text-[var(--gold)] font-semibold">
              POPULAR SURAHS
            </p>
          </div>
          <Link
            href="/read"
            className="text-xs font-semibold text-[var(--primary)] dark:text-[var(--gold)] hover:underline inline-flex items-center gap-1 shrink-0 font-bangla"
          >
            <span>{t('সব সূরা দেখুন', 'View all 114')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {popularSurahs.map((surah) => (
            <Link
              key={surah.number}
              href={`/read/${surah.number}`}
              className="p-4 rounded-2xl bg-[var(--card)] border border-[var(--border)] hover:border-[var(--gold)] transition-all space-y-3 group"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="w-7 h-7 rounded-lg rotate-45 bg-[var(--gold-light)] border border-[var(--gold)]/45 flex items-center justify-center shrink-0">
                  <span className="-rotate-45 text-[11px] font-bold text-[var(--gold-foreground)]">
                    {surah.number}
                  </span>
                </span>
                <span className="font-arabic text-xl text-[var(--primary)] dark:text-[var(--gold)] truncate">
                  {surah.name_ar}
                </span>
              </div>

              <div className="space-y-0.5">
                <div className="text-sm font-bold text-[var(--foreground)] group-hover:text-[var(--primary)] font-bangla truncate">
                  {language === 'bn' ? surah.name_bn : surah.name_en}
                </div>
                <div className="text-[11px] text-[var(--muted-foreground)] truncate">
                  {language === 'bn' ? surah.name_en : surah.translation_en}
                </div>
              </div>

              <div className="pt-2 border-t border-[var(--border)]/70 flex items-center justify-between text-[10px] text-[var(--muted-foreground)]">
                <span>
                  {surah.revelation_place === 'Meccan' ? t('মাক্কী', 'Makki') : t('মাদানী', 'Madani')} · {surah.verses_count} {t('আয়াত', 'v')}
                </span>
                <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 4. STUDY TOOLS (4 BIG TILES) + DAILY WORD */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              {
                href: '/listen',
                icon: Headphones,
                title: t('তিলাওয়াত', 'Recitation'),
                desc: t('৬ জন প্রসিদ্ধ ক্বারীর আয়াতভিত্তিক তিলাওয়াত ও রিপিট সুবিধা।', '6 renowned reciters with auto-scroll & repeat.')
              },
              {
                href: '/word-by-word',
                icon: Layers,
                title: t('শব্দে শব্দে', 'Word-by-Word'),
                desc: t('যেকোনো আরবি শব্দে ট্যাপ করে বাংলা-ইংরেজি অর্থ, মূলধাতু ও ব্যাকরণ।', 'Tap any Arabic word for bilingual meaning, root & grammar.')
              },
              {
                href: '/tafsir',
                icon: BookOpen,
                title: t('তাফসীর', 'Tafsir'),
                desc: t('আহসানুল বায়ান ও ইবনে কাসীরের উৎস-ভিত্তিক প্রামাণ্য ব্যাখ্যা।', 'Attributed Ahsanul Bayaan & Ibn Kathir commentaries.')
              },
              {
                href: '/ai-study',
                icon: Sparkles,
                title: 'Alem Ai',
                desc: t('কুরআন ও তাফসীর উৎস-উল্লেখসহ নির্ভরযোগ্য উত্তর।', 'Trusted answers citing Ibn Kathir & Ahsanul Bayaan.')
              }
            ].map((tile) => {
              const Icon = tile.icon;
              return (
                <Link
                  key={tile.href}
                  href={tile.href}
                  className="p-5 rounded-3xl bg-[var(--card)] border border-[var(--border)] hover:border-[var(--primary)] transition-all flex items-start gap-4 group"
                >
                  <div className="w-11 h-11 rounded-2xl bg-[var(--primary-light)] text-[var(--primary)] group-hover:bg-[#0b3d2e] group-hover:text-[#c9a86a] flex items-center justify-center shrink-0 transition-colors">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-[var(--foreground)] font-bangla">{tile.title}</h3>
                    <p className="text-xs text-[var(--muted-foreground)] leading-relaxed font-bangla">{tile.desc}</p>
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Daily Quranic Word Card */}
          <div className="lg:col-span-4 rounded-3xl bg-[var(--card)] border border-[var(--border)] p-6 flex flex-col justify-between space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--gold-dark)] dark:text-[var(--gold)]">
                {t('দৈনিক শব্দ', 'Daily Word')}
              </span>
              <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[var(--muted)] text-[var(--muted-foreground)]">
                {dailyWord.frequency}× {t('কুরআনে', 'in Quran')}
              </span>
            </div>

            <div className="text-center space-y-1.5 py-1">
              <div className="font-arabic text-5xl text-[var(--primary)] dark:text-[var(--gold)] leading-[1.8]">
                {dailyWord.arabic}
              </div>
              <div className="text-xs font-medium text-[var(--gold-dark)] dark:text-[var(--gold)]">
                {dailyWord.transliteration}
              </div>
              <div className="text-lg font-semibold text-[var(--foreground)] font-bangla-serif">
                {language === 'bn' ? dailyWord.meaning_bn : dailyWord.meaning_en}
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between text-xs">
              <span className="text-[var(--muted-foreground)]">
                Root: <span className="font-arabic text-sm text-[var(--foreground)]">{dailyWord.root}</span>
              </span>
              <Link href="/learn" className="font-semibold text-[var(--primary)] dark:text-[var(--gold)] hover:underline inline-flex items-center gap-1">
                <span>{t('ফ্ল্যাশকার্ড', 'Flashcards')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 5. SPOTIFY-STYLE ADHAN COLLECTION */}
      <AzanPlayerSection />

      <GlobalSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        language={language}
      />
    </div>
  );
}
