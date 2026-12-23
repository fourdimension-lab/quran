'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  BookOpen,
  Layers,
  Compass,
  Sparkles,
  GraduationCap,
  ArrowRight,
  Play,
  Search,
  Headphones,
  FileText,
  Bookmark,
  ShieldCheck
} from 'lucide-react';
import { SURAHS_DATA, getSurahByNumber } from '@/lib/quran-data/surahs';
import { QURANIC_VOCABULARY_DATA } from '@/lib/quran-data/vocabulary';
import { getStoredProgress } from '@/lib/storage/user-storage';
import { useAudioPlayer } from '@/lib/audio/audio-player-context';
import { useLanguage } from '@/lib/language/language-context';
import { AzanPlayerSection } from '@/components/audio/AzanPlayerSection';

function getDayOfYear(): number {
  const today = new Date();
  return Math.floor(
    (today.getTime() - new Date(today.getFullYear(), 0, 0).getTime()) / 1000 / 60 / 60 / 24
  );
}

const POPULAR_SURAH_NUMBERS = [1, 2, 18, 36, 55, 56, 67, 112];

export default function HomePage() {
  const router = useRouter();
  const { language, t } = useLanguage();
  const { playAyah } = useAudioPlayer();

  const [dayIndex, setDayIndex] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [lastRead, setLastRead] = useState<{ surah: number; ayah: number }>({ surah: 1, ayah: 1 });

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

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = searchQuery.trim();
    if (!raw) return;

    // Support direct surah:ayah reference like 2:255
    const refMatch = raw.match(/^(\d{1,3}):(\d{1,3})$/);
    if (refMatch) {
      const s = Number(refMatch[1]);
      const a = Number(refMatch[2]);
      const meta = getSurahByNumber(s);
      if (meta && a >= 1 && a <= meta.verses_count) {
        router.push(`/read/${s}#ayah-${s}-${a}`);
        return;
      }
    }

    const queryNum = parseInt(raw, 10);
    if (!isNaN(queryNum) && queryNum >= 1 && queryNum <= 114 && queryNum.toString() === raw) {
      router.push(`/read/${queryNum}`);
      return;
    }

    const matched = SURAHS_DATA.find(
      (s) =>
        s.name_en.toLowerCase().includes(raw.toLowerCase()) ||
        s.name_bn.includes(raw) ||
        s.name_ar.includes(raw)
    );
    if (matched) {
      router.push(`/read/${matched.number}`);
    } else {
      router.push(`/read?q=${encodeURIComponent(raw)}`);
    }
  };

  const dailyAyahsPool = [
    {
      surah: 1,
      ayah: 2,
      text_ar: 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ',
      text_en: '[All] praise is [due] to Allah, Lord of the worlds.',
      text_bn: 'সমস্ত প্রশংসা আল্লাহর জন্য, যিনি সকল সৃষ্টির প্রতিপালক।'
    },
    {
      surah: 2,
      ayah: 153,
      text_ar: 'يَٰٓأَيُّهَا ٱلَّذِينَ ءَامَنُوا۟ ٱسْتَعِينُوا۟ بِٱلصَّبْرِ وَٱلصَّلَوٰةِ ۚ إِنَّ ٱللَّهَ مَعَ ٱلصَّٰبِرِينَ',
      text_en: 'O you who have believed, seek help through patience and prayer. Indeed, Allah is with the patient.',
      text_bn: 'হে মুমিনগণ! ধৈর্য ও সালাতের মাধ্যমে সাহায্য প্রার্থনা করো। নিশ্চয় আল্লাহ ধৈর্যশীলদের সাথে আছেন।'
    },
    {
      surah: 2,
      ayah: 255,
      text_ar: 'ٱللَّهُ لَآ إِلَٰهَ إِلَّا هُوَ ٱلْحَىُّ ٱلْقَيُّومُ',
      text_en: 'Allah — there is no deity except Him, the Ever-Living, the Sustainer of existence.',
      text_bn: 'আল্লাহ, তিনি ছাড়া কোনো সত্য উপাস্য নেই; তিনি চিরঞ্জীব, সর্বসত্তার ধারক।'
    },
    {
      surah: 94,
      ayah: 5,
      text_ar: 'فَإِنَّ مَعَ ٱلْعُسْرِ يُسْرًا',
      text_en: 'For indeed, with hardship [will be] ease.',
      text_bn: 'নিশ্চয় কষ্টের সাথেই রয়েছে স্বস্তি।'
    },
    {
      surah: 112,
      ayah: 1,
      text_ar: 'قُلْ هُوَ ٱللَّهُ أَحَدٌ',
      text_en: 'Say, "He is Allah, [who is] One."',
      text_bn: 'বলুন, "তিনিই আল্লাহ, একক ও অদ্বিতীয়।"'
    }
  ];

  const dailyAyah = dailyAyahsPool[dayIndex % dailyAyahsPool.length];
  const dailyWord = QURANIC_VOCABULARY_DATA[dayIndex % QURANIC_VOCABULARY_DATA.length];
  const lastReadMeta = getSurahByNumber(lastRead.surah) || SURAHS_DATA[0];
  const popularSurahs = POPULAR_SURAH_NUMBERS.map((n) => getSurahByNumber(n)).filter(
    (s): s is NonNullable<typeof s> => Boolean(s)
  );

  return (
    <div className="space-y-12 pb-20">

      {/* 1. HERO SECTION & QURAN SEARCH */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12">
        <div className="rounded-3xl bg-[var(--card)] border border-[var(--border)] p-6 sm:p-10 lg:p-12 text-center space-y-6">
          <div className="font-arabic text-2xl sm:text-3xl text-[var(--gold)] select-none">
            بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
          </div>

          <div className="space-y-3 max-w-3xl mx-auto">
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[var(--foreground)] leading-tight">
              {t('পবিত্র কুরআন পড়ুন, বুঝুন ও শুনুন', 'Read, Reflect & Listen to the Holy Quran')}
            </h1>
            <p className="text-sm sm:text-base text-[var(--muted-foreground)] font-bangla leading-relaxed max-w-2xl mx-auto">
              {t(
                'উসমানী লিপি, বাংলা ও ইংরেজি অনুবাদ, শব্দে শব্দে অর্থ, উৎস-ভিত্তিক তাফসীর এবং Alem Ai সহ একটি শান্ত ও সুশৃঙ্খল কুরআন পাঠ অভিজ্ঞতা।',
                'A serene, distraction-free Quran reader with Uthmani text, bilingual translations, word-by-word meanings, source-attributed Tafsir, and Alem Ai.'
              )}
            </p>
          </div>

          {/* Search Input */}
          <form onSubmit={handleHeroSearch} className="max-w-xl mx-auto">
            <div className="flex items-center p-1.5 rounded-full bg-[var(--background)] border border-[var(--border)] focus-within:border-[var(--primary)] transition-colors">
              <Search className="w-4 h-4 ml-3.5 mr-2 text-[var(--muted-foreground)] shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('সূরার নাম, নম্বর বা আয়াত (যেমন: 2:255, আল-ফাতিহা)...', 'Search Surah, number, or ayah (e.g. 2:255, Al-Kahf)...')}
                className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none font-bangla"
              />
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs font-semibold transition-colors shrink-0 cursor-pointer"
              >
                {t('অনুসন্ধান', 'Search')}
              </button>
            </div>
          </form>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              href={`/read/${lastRead.surah}`}
              className="px-5 py-2.5 rounded-full bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <BookOpen className="w-4 h-4" />
              <span>{t('কুরআন পড়ুন', 'Start Reading')}</span>
            </Link>
            <Link
              href="/read"
              className="px-5 py-2.5 rounded-full border border-[var(--border)] bg-[var(--background)] hover:bg-[var(--muted)] text-[var(--foreground)] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <span>{t('১১৪ সূরার তালিকা', 'Browse 114 Surahs')}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {/* Factual Source Transparency (no unsupported 5.0 or 100% badges) */}
          <p className="text-[11px] text-[var(--muted-foreground)] pt-2 font-bangla flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--primary)]" />
            <span>{t('কুরআন অধ্যয়নে নির্ভরযোগ্য তথ্যসূত্র ও স্বচ্ছ উৎস-উল্লেখ:', 'Transparent source attribution:')}</span>
            <span>Tanzil / Quran.com API v4 · Taisirul Quran · Saheeh International · EveryAyah</span>
          </p>
        </div>
      </section>

      {/* 2. CONTINUE READING */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl bg-[var(--card)] border border-[var(--border)] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[var(--primary-light)] text-[var(--primary)] flex items-center justify-center shrink-0">
              <Bookmark className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
                {t('যেখান থেকে শেষ করেছিলেন', 'Continue Reading')}
              </div>
              <div className="text-base font-bold text-[var(--foreground)]">
                {lastReadMeta.number}. {language === 'bn' ? lastReadMeta.name_bn : lastReadMeta.name_en} · {t(`আয়াত ${lastRead.ayah}`, `Ayah ${lastRead.ayah}`)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => playAyah(lastRead.surah, lastRead.ayah)}
              className="px-3.5 py-2 rounded-xl border border-[var(--border)] hover:bg-[var(--muted)] text-xs font-semibold text-[var(--foreground)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 text-[var(--primary)]" />
              <span>{t('শুনুন', 'Listen')}</span>
            </button>
            <Link
              href={`/read/${lastRead.surah}#ayah-${lastRead.surah}-${lastRead.ayah}`}
              className="px-4 py-2 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <span>{t('পড়া চালিয়ে যান', 'Resume')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* 3. POPULAR SURAHS (Compact — full 114 list lives on /read) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[var(--foreground)] tracking-tight">
              {t('জনপ্রিয় সূরাসমূহ', 'Popular Surahs')}
            </h2>
            <p className="text-xs text-[var(--muted-foreground)] font-bangla">
              {t('দ্রুত পাঠ ও তিলাওয়াতের জন্য সর্বাধিক পঠিত সূরাগুলো', 'Quick access to frequently recited chapters')}
            </p>
          </div>
          <Link
            href="/read"
            className="text-xs font-semibold text-[var(--primary)] hover:underline inline-flex items-center gap-1 shrink-0"
          >
            <span>{t('সকল ১১৪ সূরা', 'View all 114 Surahs')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {popularSurahs.map((surah) => (
            <Link
              key={surah.number}
              href={`/read/${surah.number}`}
              className="p-4 rounded-2xl bg-[var(--card)] border border-[var(--border)] hover:border-[var(--primary)] transition-colors flex items-center justify-between gap-3 group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-[var(--primary-light)] text-[var(--primary)] text-xs font-bold flex items-center justify-center shrink-0">
                  {surah.number}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[var(--foreground)] group-hover:text-[var(--primary)] truncate">
                    {language === 'bn' ? surah.name_bn : surah.name_en}
                  </div>
                  <div className="text-[11px] text-[var(--muted-foreground)] truncate">
                    {surah.verses_count} {t('আয়াত', 'ayah')} · {surah.revelation_place}
                  </div>
                </div>
              </div>
              <span className="font-arabic text-lg text-[var(--muted-foreground)] group-hover:text-[var(--primary)] shrink-0">
                {surah.name_ar}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* 4. DAILY AYAH & DAILY VOCABULARY */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-6 rounded-2xl bg-[var(--card)] border border-[var(--border)] flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--primary)] uppercase tracking-wider">
              {t('দৈনিক আয়াত', 'Daily Ayah')}
            </span>
            <button
              type="button"
              onClick={() => playAyah(dailyAyah.surah, dailyAyah.ayah)}
              className="w-8 h-8 rounded-full bg-[var(--primary-light)] text-[var(--primary)] hover:bg-[var(--primary)] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              title="Play ayah"
            >
              <Play className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-2.5">
            <p className="font-arabic text-2xl sm:text-3xl text-[var(--foreground)] text-right leading-[2.2]" dir="rtl">
              {dailyAyah.text_ar}
            </p>
            <p className="text-sm text-[var(--foreground)] font-bangla leading-relaxed">
              {language === 'bn' ? dailyAyah.text_bn : dailyAyah.text_en}
            </p>
          </div>
          <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between text-xs">
            <span className="text-[var(--muted-foreground)]">Quran {dailyAyah.surah}:{dailyAyah.ayah}</span>
            <Link
              href={`/tafsir?surah=${dailyAyah.surah}&ayah=${dailyAyah.ayah}`}
              className="font-semibold text-[var(--primary)] hover:underline inline-flex items-center gap-1"
            >
              <span>{t('তাফসীর পড়ুন', 'Read Tafsir')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="p-6 rounded-2xl bg-[var(--card)] border border-[var(--border)] flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--primary)] uppercase tracking-wider">
              {t('দৈনিক কুরআনিক শব্দ', 'Daily Quranic Word')}
            </span>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-[var(--muted)] text-[var(--muted-foreground)]">
              {dailyWord.frequency}× {t('কুরআনে', 'in Quran')}
            </span>
          </div>
          <div className="text-center space-y-1.5 py-2">
            <div className="font-arabic text-4xl font-bold text-[var(--foreground)]">{dailyWord.arabic}</div>
            <div className="text-xs font-medium text-[var(--primary)]">{dailyWord.transliteration}</div>
            <div className="text-base font-semibold text-[var(--foreground)] font-bangla">
              {language === 'bn' ? dailyWord.meaning_bn : dailyWord.meaning_en}
            </div>
          </div>
          <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between text-xs">
            <span className="text-[var(--muted-foreground)]">
              Root: <span className="font-arabic font-semibold text-[var(--foreground)]">{dailyWord.root}</span>
            </span>
            <Link href="/learn" className="font-semibold text-[var(--primary)] hover:underline inline-flex items-center gap-1">
              <span>{t('ফ্ল্যাশকার্ড অনুশীলন', 'Practice Flashcards')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* 5–9. UNIFIED STUDY SUITE (Reading & Listening, Word-by-Word, Tafsir & Topics, Flashcards, Alem Ai) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
        <div>
          <h2 className="text-xl font-bold text-[var(--foreground)] tracking-tight">
            {t('কুরআন অধ্যয়নের বিভাগসমূহ', 'Explore Study Features')}
          </h2>
          <p className="text-xs text-[var(--muted-foreground)] font-bangla">
            {t('তিলাওয়াত, শব্দে শব্দে অর্থ, তাফসীর, ফ্ল্যাশকার্ড ও Alem Ai', 'Reading, audio recitation, word-by-word analysis, Tafsir, flashcards, and Alem Ai')}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            {
              href: '/listen',
              icon: Headphones,
              title: t('তিলাওয়াত ও অডিও স্টুডিও', 'Reading & Audio Studio'),
              desc: t('মিশারী আল-আফাসী, সুদাইস, হুসারীসহ ৬ জন ক্বারীর আয়াতভিত্তিক তিলাওয়াত ও রিপিট সুবিধা।', 'Verse-by-verse recitation from 6 renowned reciters with repeat, speed control, and fallback mirrors.')
            },
            {
              href: '/word-by-word',
              icon: Layers,
              title: t('শব্দে শব্দে অর্থ', 'Word-by-Word Learning'),
              desc: t('প্রতিটি আরবি শব্দের বাংলা ও ইংরেজি অর্থ, উচ্চারণ এবং মূলধাতু (Root) বিশ্লেষণ।', 'Click any Arabic word to inspect pronunciation, bilingual meanings, and root morphology.')
            },
            {
              href: '/tafsir',
              icon: FileText,
              title: t('তাফসীর (আহসানুল বায়ান ও ইবনে কাসীর)', 'Source-Attributed Tafsir'),
              desc: t('আয়াতভিত্তিক বাংলা ও ইংরেজি তাফসীর স্পষ্ট লেখক ও উৎস-উল্লেখসহ।', 'Browse Tafsir Ahsanul Bayaan and Ibn Kathir with clear author attribution and ayah navigation.')
            },
            {
              href: '/topics',
              icon: Compass,
              title: t('বিষয়ভিত্তিক কুরআন', 'Topics Explorer'),
              desc: t('তাওহীদ, নবীগণ, সালাত, ধৈর্য, দান ও ন্যায়বিচার সম্পর্কিত সাজানো আয়াতসমূহ।', 'Curated verses organized across Tawhid, Prophets, Prayer, Charity, Patience, and Justice.')
            },
            {
              href: '/learn',
              icon: GraduationCap,
              title: t('শব্দভাণ্ডার ও ফ্ল্যাশকার্ড', 'Vocabulary Flashcards'),
              desc: t('কুরআনের সর্বাধিক ব্যবহৃত শব্দসমূহ অনুশীলনের জন্য ফ্ল্যাশকার্ড ও কুইজ।', 'Learn high-frequency Quranic vocabulary using spaced-repetition flashcards and quizzes.')
            },
            {
              href: '/ai-study',
              icon: Sparkles,
              title: 'Alem Ai',
              desc: t('কুরআনের আয়াত ও তাফসীর তথ্যসূত্রসহ প্রশ্নের উত্তর দেওয়ার জন্য Alem Ai সহকারী।', 'Ask Alem Ai study questions with canonical Quran citations and clear scholarly disclaimers.')
            }
          ].map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.href}
                href={card.href}
                className="p-5 rounded-2xl bg-[var(--card)] border border-[var(--border)] hover:border-[var(--primary)] transition-colors space-y-3 group"
              >
                <div className="w-9 h-9 rounded-xl bg-[var(--primary-light)] text-[var(--primary)] flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-[var(--foreground)] group-hover:text-[var(--primary)] transition-colors">
                    {card.title}
                  </h3>
                  <p className="text-xs text-[var(--muted-foreground)] leading-relaxed font-bangla">
                    {card.desc}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 10. TRADITIONAL BANGLADESHI AZAN COLLECTION */}
      <AzanPlayerSection />

      {/* 11. SOURCES & ATTRIBUTION SUMMARY */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl bg-[var(--card)] border border-[var(--border)] p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-[var(--foreground)]">
              {t('তথ্যসূত্র ও স্বচ্ছ উৎস-উল্লেখ', 'Data Sources & Attribution')}
            </h2>
            <p className="text-xs text-[var(--muted-foreground)] font-bangla">
              {t(
                'এই প্ল্যাটফর্মে প্রদর্শিত কুরআনিক পাঠ, অনুবাদ, তাফসীর ও অডিও নিচের স্বীকৃত উৎসসমূহ থেকে ব্যবহৃত।',
                'Quranic script, translations, tafsir commentaries, and recitations are attributed to the following established sources.'
              )}
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {[
              { label: t('আরবি পাঠ', 'Arabic Script'), value: 'Uthmani Script via Tanzil.net / Quran.com API v4' },
              { label: t('অনুবাদ', 'Translations'), value: 'Taisirul Quran (BN) · Saheeh International (EN)' },
              { label: t('তাফসীর', 'Tafsir Sources'), value: 'Ahsanul Bayaan (BN) · Ibn Kathir (EN/BN)' },
              { label: t('অডিও তিলাওয়াত', 'Audio CDNs'), value: 'EveryAyah · Quran.com · Islamic Network' }
            ].map((item) => (
              <div key={item.label} className="p-3 rounded-xl bg-[var(--muted)]/60 border border-[var(--border)] space-y-0.5">
                <div className="font-semibold text-[var(--foreground)]">{item.label}</div>
                <div className="text-[11px] text-[var(--muted-foreground)]">{item.value}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

    </div>
  );
}
