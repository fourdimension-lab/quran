'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import {
  Search,
  Bookmark,
  Pause,
  Send,
  X,
  RotateCcw,
  RefreshCw,
  PanelLeft,
  AlertCircle,
  Loader2,
  Moon,
  Sun,
  Maximize2,
  Minimize2,
  ChevronLeft,
  ChevronRight,
  Volume2,
  SlidersHorizontal
} from 'lucide-react';
import { Ayah, QuranWord, AISearchResult, TafsirEntry } from '@/types/quran';
import { SURAHS_DATA, getSurahByNumber } from '@/lib/quran-data/surahs';
import { PRELOADED_AYAHS } from '@/lib/quran-data/ayahs-data';
import { getSurahAyahs } from '@/lib/quran-data/quran-service';
import { getTafsirForAyah, fetchTafsirForAyah, TAFSIR_SOURCES } from '@/lib/quran-data/tafsir';
import { queryAIStudyAssistant } from '@/lib/ai/ai-service';
import { useAudioPlayer } from '@/lib/audio/audio-player-context';
import { useLanguage } from '@/lib/language/language-context';
import { updateReadingProgress } from '@/lib/storage/user-storage';
import { QuranlyLogo } from '@/components/brand/QuranlyLogo';
import { ProvenanceBadge } from '@/components/ui/ProvenanceBadge';
import { AyahCard } from './AyahCard';
import { WordDetailSheet } from './WordDetailSheet';
import { TafsirDrawer } from './TafsirDrawer';
import { RelatedAyahsDrawer } from './RelatedAyahsDrawer';

interface QuranReaderProps {
  initialSurahNumber?: number;
  initialActiveWordByWordAyah?: number | null;
}

const toBanglaDigits = (num: number) =>
  num.toString().replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);

export function QuranReader({
  initialSurahNumber = 1,
  initialActiveWordByWordAyah = null
}: QuranReaderProps) {
  const { language, t } = useLanguage();
  const { isPlaying, currentSurah: playingSurah, playAyah, pause, setSurah } = useAudioPlayer();

  const preloadedInitial = PRELOADED_AYAHS[initialSurahNumber];
  const [currentSurahNumber, setCurrentSurahNumber] = useState(initialSurahNumber);
  const [ayahs, setAyahs] = useState<Ayah[]>(preloadedInitial || []);
  const [isLoading, setIsLoading] = useState(!preloadedInitial);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  // Left emerald sidebar
  const [sidebarSearch, setSidebarSearch] = useState('');
  const [sidebarTab, setSidebarTab] = useState<'surah' | 'juz'>('surah');
  const [isLeftDrawerOpen, setIsLeftDrawerOpen] = useState(false);

  // Right top card (তাফসীর | শব্দার্থ) & mobile drawer
  const [infoTab, setInfoTab] = useState<'tafsir' | 'words'>('tafsir');
  const [selectedTafsirSource, setSelectedTafsirSource] = useState('ahsanul-bayaan');
  const [isRightDrawerOpen, setIsRightDrawerOpen] = useState(false);

  // Active focused Ayah (drives top Tafsir/Words card & Alem Ai context)
  const [focusedAyahNum, setFocusedAyahNum] = useState<number>(initialActiveWordByWordAyah || 1);
  const [activeWordByWordAyah, setActiveWordByWordAyah] = useState<number | null>(initialActiveWordByWordAyah);

  // Real Tafsir state for focused Ayah
  const focusedKey = `${currentSurahNumber}:${focusedAyahNum}`;
  const [tafsirState, setTafsirState] = useState<{ key: string; items: TafsirEntry[] }>({
    key: focusedKey,
    items: getTafsirForAyah(currentSurahNumber, focusedAyahNum)
  });
  const [isLoadingTafsir, setIsLoadingTafsir] = useState(false);

  // Alem Ai bottom emerald card state
  const [aiQuery, setAiQuery] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<AISearchResult | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const aiInputRef = useRef<HTMLInputElement>(null);

  // Display preferences
  const [arabicFontSize, setArabicFontSize] = useState(32);
  const [showEnglish, setShowEnglish] = useState(true);
  const [showBangla, setShowBangla] = useState(true);
  const [focusMode, setFocusMode] = useState(false);
  const [isDark, setIsDark] = useState(false);

  // Modals / Drawers
  const [selectedWord, setSelectedWord] = useState<QuranWord | null>(null);
  const [selectedTafsirAyah, setSelectedTafsirAyah] = useState<Ayah | null>(null);
  const [selectedRelatedAyah, setSelectedRelatedAyah] = useState<{ surah: number; ayah: number } | null>(null);

  const currentSurah = getSurahByNumber(currentSurahNumber) || SURAHS_DATA[0];
  const isThisSurahPlaying = isPlaying && playingSurah === currentSurahNumber;
  const focusedAyahObj = useMemo(
    () => ayahs.find((a) => a.ayah_number === focusedAyahNum) || ayahs[0] || null,
    [ayahs, focusedAyahNum]
  );

  const availableTafsirs = useMemo(() => {
    if (tafsirState.key === focusedKey) return tafsirState.items;
    return getTafsirForAyah(currentSurahNumber, focusedAyahNum);
  }, [tafsirState, focusedKey, currentSurahNumber, focusedAyahNum]);

  const activeTafsir = useMemo(
    () => availableTafsirs.find((e) => e.source_id === selectedTafsirSource) || availableTafsirs[0] || null,
    [availableTafsirs, selectedTafsirSource]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setIsDark(document.documentElement.classList.contains('dark'));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const toggleDarkMode = () => {
    const next = !isDark;
    setIsDark(next);
    localStorage.setItem('alquran_theme', next ? 'dark' : 'light');
    if (next) document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  };

  // Load Surah ayahs and preserve any explicit hash Ayah (#ayah-S-A) instead of clobbering progress back to 1
  useEffect(() => {
    let isMounted = true;
    setSurah(currentSurahNumber);

    const hashMatch =
      typeof window !== 'undefined'
        ? /^#ayah-(\d+)-(\d+)$/.exec(window.location.hash)
        : null;
    const hashSurah = hashMatch ? Number(hashMatch[1]) : null;
    const hashAyah = hashMatch ? Number(hashMatch[2]) : null;
    const targetInitialAyah = hashSurah === currentSurahNumber && hashAyah ? hashAyah : 1;

    getSurahAyahs(currentSurahNumber)
      .then((data) => {
        if (!isMounted) return;
        setAyahs(data);
        setLoadError(null);
        setIsLoading(false);
        const clampedAyah = Math.min(Math.max(1, targetInitialAyah), data.length || 1);
        if (targetInitialAyah > 1) {
          setFocusedAyahNum(clampedAyah);
          setTimeout(() => {
            const el = document.getElementById(`ayah-${currentSurahNumber}-${clampedAyah}`);
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 250);
        }
        updateReadingProgress(currentSurahNumber, clampedAyah);
      })
      .catch((err) => {
        if (!isMounted) return;
        setAyahs([]);
        setLoadError(err instanceof Error ? err.message : 'Could not load Surah data.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [currentSurahNumber, setSurah, reloadToken]);

  // Fetch real Tafsir for focused Ayah
  useEffect(() => {
    let cancelled = false;
    const key = `${currentSurahNumber}:${focusedAyahNum}`;
    const timer = window.setTimeout(() => setIsLoadingTafsir(true), 0);

    fetchTafsirForAyah(currentSurahNumber, focusedAyahNum)
      .then((items) => {
        if (!cancelled) setTafsirState({ key, items });
      })
      .finally(() => {
        if (!cancelled) setIsLoadingTafsir(false);
      });

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [currentSurahNumber, focusedAyahNum]);

  const handleSelectSurah = (num: number) => {
    if (num !== currentSurahNumber) {
      const pre = PRELOADED_AYAHS[num];
      setAyahs(pre || []);
      setIsLoading(!pre);
      setLoadError(null);
      setActiveWordByWordAyah(null);
      setFocusedAyahNum(1);
      setAiResult(null);
      setAiError(null);
      setCurrentSurahNumber(num);
    }
    setIsLeftDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateToAyah = (surahNum: number, ayahNum: number) => {
    if (surahNum !== currentSurahNumber) {
      const pre = PRELOADED_AYAHS[surahNum];
      setAyahs(pre || []);
      setIsLoading(!pre);
      setLoadError(null);
      setCurrentSurahNumber(surahNum);
    }
    setFocusedAyahNum(ayahNum);
    updateReadingProgress(surahNum, ayahNum);
    setTimeout(() => {
      const el = document.getElementById(`ayah-${surahNum}-${ayahNum}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 300);
  };

  const handleAskAlemAi = async (questionText: string) => {
    const q = questionText.trim();
    if (!q) return;
    setAiLoading(true);
    setAiError(null);
    setAiQuery(q);

    const customApiKey = typeof window !== 'undefined' ? localStorage.getItem('gemini_free_api_key')?.trim() : undefined;
    const modelName = typeof window !== 'undefined' ? localStorage.getItem('gemini_model') || undefined : undefined;
    const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';

    try {
      let data: AISearchResult | null = null;
      if (!customApiKey) {
        try {
          const res = await fetch(`${basePath}/api/ai/study`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              query: q,
              surahContext: currentSurahNumber,
              ayahContext: focusedAyahNum,
              language,
              modelName
            })
          });
          if (res.ok) data = (await res.json()) as AISearchResult;
        } catch {
          // Static export fallback
        }
      }

      if (!data) {
        data = await queryAIStudyAssistant({
          query: q,
          surahContext: currentSurahNumber,
          ayahContext: focusedAyahNum,
          language,
          customApiKey: customApiKey || undefined,
          modelName
        });
      }

      setAiResult(data);
    } catch {
      setAiError(t('উত্তর তৈরি করা যায়নি। আবার চেষ্টা করুন।', 'Could not generate a response.'));
    } finally {
      setAiLoading(false);
    }
  };

  const filteredSurahs = useMemo(() => {
    const q = sidebarSearch.toLowerCase().trim();
    if (!q) return SURAHS_DATA;
    return SURAHS_DATA.filter(
      (s) =>
        s.number.toString().includes(q) ||
        s.name_en.toLowerCase().includes(q) ||
        s.name_bn.includes(q) ||
        s.name_ar.includes(q) ||
        s.translation_en.toLowerCase().includes(q)
    );
  }, [sidebarSearch]);

  /* ---------------- LEFT: DEEP EMERALD SIDEBAR ---------------- */
  const leftSidebar = (
    <div className="h-full rounded-2xl lg:rounded-3xl bg-[#0b3d2e] text-[#fdf8ee] flex flex-col overflow-hidden shadow-md border border-[#c9a86a]/25">
      {/* Sidebar Brand Header */}
      <div className="px-4 pt-4 pb-3 flex items-center gap-2.5 border-b border-white/10 shrink-0">
        <QuranlyLogo className="w-9 h-9 rounded-xl shrink-0" />
        <div className="min-w-0">
          <div className="text-base font-bold tracking-tight text-[#fdf8ee] leading-none">Quranly</div>
          <div className="text-[10px] text-[#c9a86a] font-bangla mt-1 truncate">
            {t('বাংলা কুরআন রিডার', 'Bangla Quran Reader')}
          </div>
        </div>
      </div>

      {/* Search Bar + Surah/Juz Tabs */}
      <div className="p-3 space-y-2.5 border-b border-white/10 shrink-0">
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#fdf8ee]/55" />
          <input
            type="text"
            value={sidebarSearch}
            onChange={(e) => setSidebarSearch(e.target.value)}
            placeholder={t('সূরা খুঁজুন...', 'Search Surah...')}
            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-white/10 border border-white/10 focus:border-[#c9a86a] text-[#fdf8ee] placeholder:text-[#fdf8ee]/50 outline-none font-bangla"
          />
        </div>

        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarTab('surah')}
              className={`pb-1 font-semibold border-b-2 transition-colors cursor-pointer font-bangla ${
                sidebarTab === 'surah'
                  ? 'border-[#c9a86a] text-[#fdf8ee]'
                  : 'border-transparent text-[#fdf8ee]/60 hover:text-[#fdf8ee]'
              }`}
            >
              {t('সূরা', 'Surah')}
            </button>
            <button
              type="button"
              onClick={() => setSidebarTab('juz')}
              className={`pb-1 font-semibold border-b-2 transition-colors cursor-pointer font-bangla ${
                sidebarTab === 'juz'
                  ? 'border-[#c9a86a] text-[#fdf8ee]'
                  : 'border-transparent text-[#fdf8ee]/60 hover:text-[#fdf8ee]'
              }`}
            >
              {t('পারা', 'Juz')}
            </button>
          </div>
          <span className="text-[10px] text-[#e7cf9a] font-bangla">{t('১১৪টি সূরা', '114 Surahs')}</span>
        </div>
      </div>

      {/* Scrollable Surah / Juz List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {sidebarTab === 'juz'
          ? Array.from({ length: 30 }, (_, i) => i + 1).map((juzNum) => {
              const startSurah = SURAHS_DATA.find((s) => s.juz_start === juzNum) || SURAHS_DATA[0];
              return (
                <button
                  key={juzNum}
                  type="button"
                  onClick={() => handleSelectSurah(startSurah.number)}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs hover:bg-white/10 text-[#fdf8ee]/90 transition-colors cursor-pointer font-bangla"
                >
                  <span className="font-semibold">{t(`পারা ${toBanglaDigits(juzNum)}`, `Juz ${juzNum}`)}</span>
                  <span className="text-[11px] text-[#c9a86a] truncate max-w-[110px]">
                    {language === 'bn' ? startSurah.name_bn : startSurah.name_en}
                  </span>
                </button>
              );
            })
          : filteredSurahs.map((s) => {
              const active = s.number === currentSurahNumber;
              return (
                <button
                  key={s.number}
                  type="button"
                  onClick={() => handleSelectSurah(s.number)}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#fdf8ee] text-[#0b3d2e] shadow-xs'
                      : 'hover:bg-white/8 text-[#fdf8ee]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                        active
                          ? 'bg-[#0b3d2e] text-[#fdf8ee]'
                          : 'bg-white/10 text-[#e7cf9a]'
                      }`}
                    >
                      {language === 'bn' ? toBanglaDigits(s.number) : s.number}
                    </span>
                    <div className="min-w-0">
                      <div className={`text-xs font-bold truncate font-bangla ${active ? 'text-[#0b3d2e]' : 'text-[#fdf8ee]'}`}>
                        {language === 'bn' ? s.name_bn : s.name_en}
                      </div>
                      <div className={`text-[10px] truncate ${active ? 'text-[#0b3d2e]/70' : 'text-[#fdf8ee]/55'}`}>
                        {s.name_en} · {s.verses_count} {t('আয়াত', 'v')}
                      </div>
                    </div>
                  </div>
                  <span className={`font-arabic text-base shrink-0 ${active ? 'text-[#9e7d41]' : 'text-[#c9a86a]/90'}`}>
                    {s.name_ar}
                  </span>
                </button>
              );
            })}
      </div>

      {/* Pinned Daily Verse Mini Card */}
      <div className="p-3 border-t border-white/10 bg-[#082d22] shrink-0">
        <div className="flex items-start gap-2.5">
          <span className="w-7 h-7 rounded-full bg-[#c9a86a]/15 text-[#c9a86a] flex items-center justify-center shrink-0 mt-0.5">
            <Moon className="w-3.5 h-3.5" />
          </span>
          <div className="text-[11px] leading-snug font-bangla">
            <div className="font-semibold text-[#e7cf9a]">{t('প্রতিদিনের আয়াত', 'Daily Verse')}</div>
            <p className="text-[#fdf8ee]/80 mt-0.5">
              “নিশ্চয়ই আল্লাহ ধৈর্যশীলদের সাথে আছেন।”
            </p>
            <span className="text-[10px] text-[#c9a86a]/85">— সূরা বাকারা : ১৫৩</span>
          </div>
        </div>
      </div>
    </div>
  );

  /* ---------------- RIGHT: SPLIT TAFSIR CARD + DEEP EMERALD ALEM AI CARD ---------------- */
  const rightPanel = (
    <div className="flex flex-col h-full gap-3">
      {/* TOP CARD: তাফসীর | শব্দার্থ */}
      <div className="rounded-2xl bg-[var(--card)] border border-[var(--border)] flex-1 min-h-0 flex flex-col overflow-hidden shadow-xs">
        <div className="px-4 pt-3 pb-2 border-b border-[var(--border)] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-4 text-xs">
            <button
              type="button"
              onClick={() => setInfoTab('tafsir')}
              className={`pb-1.5 font-bold border-b-2 transition-colors cursor-pointer font-bangla ${
                infoTab === 'tafsir'
                  ? 'border-[#c9a86a] text-[var(--primary)] dark:text-[#fdf8ee]'
                  : 'border-transparent text-[var(--muted-foreground)]'
              }`}
            >
              {t('তাফসীর', 'Tafsir')}
            </button>
            <button
              type="button"
              onClick={() => setInfoTab('words')}
              className={`pb-1.5 font-bold border-b-2 transition-colors cursor-pointer font-bangla ${
                infoTab === 'words'
                  ? 'border-[#c9a86a] text-[var(--primary)] dark:text-[#fdf8ee]'
                  : 'border-transparent text-[var(--muted-foreground)]'
              }`}
            >
              {t('শব্দার্থ', 'Words')}
            </button>
          </div>
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[var(--primary-light)] text-[var(--primary)]">
            {currentSurahNumber}:{focusedAyahNum}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
          {infoTab === 'tafsir' ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="font-bold text-sm text-[var(--foreground)] font-bangla">
                  {t(`আয়াত ${toBanglaDigits(focusedAyahNum)} এর তাফসীর`, `Tafsir of Ayah ${focusedAyahNum}`)}
                </div>
                <ProvenanceBadge kind="tafsir" compact />
              </div>

              {isLoadingTafsir && !activeTafsir ? (
                <div className="py-8 flex flex-col items-center gap-2 text-[var(--muted-foreground)]">
                  <Loader2 className="w-4 h-4 animate-spin text-[var(--primary)]" />
                  <span className="font-bangla">{t('তাফসীর লোড হচ্ছে...', 'Loading tafsir...')}</span>
                </div>
              ) : activeTafsir ? (
                <>
                  <p className="text-[var(--foreground)]/85 font-bangla-serif leading-[1.8] text-[13px] line-clamp-6">
                    {activeTafsir.text}
                  </p>

                  {/* Source Chips */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                    <div className="flex flex-wrap gap-1.5">
                      {TAFSIR_SOURCES.slice(0, 2).map((src) => (
                        <button
                          key={src.id}
                          type="button"
                          onClick={() => setSelectedTafsirSource(src.id)}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border cursor-pointer transition-colors ${
                            selectedTafsirSource === src.id
                              ? 'bg-[var(--primary-light)] border-[var(--primary)]/40 text-[var(--primary)]'
                              : 'bg-[var(--muted)] border-transparent text-[var(--muted-foreground)]'
                          }`}
                        >
                          {src.id === 'ahsanul-bayaan' ? 'আহসানুল বায়ান' : 'ইবনে কাসীর'}
                        </button>
                      ))}
                    </div>
                    <Link
                      href={`/tafsir?surah=${currentSurahNumber}&ayah=${focusedAyahNum}`}
                      className="text-[11px] font-semibold text-[var(--primary)] dark:text-[var(--gold)] hover:underline font-bangla"
                    >
                      {t('আরও পড়ুন →', 'Read more →')}
                    </Link>
                  </div>

                  {activeTafsir.authentic_hadith_refs && activeTafsir.authentic_hadith_refs[0] && (
                    <div className="p-3 rounded-xl bg-[var(--primary-light)]/75 border border-[var(--gold)]/30 text-[11px] text-[var(--foreground)] font-bangla leading-relaxed">
                      “{activeTafsir.authentic_hadith_refs[0]}”
                    </div>
                  )}
                </>
              ) : (
                <div className="py-6 text-center text-[var(--muted-foreground)] font-bangla space-y-2">
                  <p>{t('এই আয়াতের তাফসীর এখন পাওয়া যাচ্ছে না।', 'Tafsir unavailable right now.')}</p>
                  <Link
                    href={`/tafsir?surah=${currentSurahNumber}&ayah=${focusedAyahNum}`}
                    className="text-[var(--primary)] font-semibold hover:underline inline-block"
                  >
                    {t('তাফসীর পাতায় খুলুন →', 'Open in Tafsir Explorer →')}
                  </Link>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-1.5">
              {focusedAyahObj?.words && focusedAyahObj.words.length > 0 ? (
                focusedAyahObj.words.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setSelectedWord(w)}
                    className="w-full p-2.5 rounded-xl bg-[var(--background)] border border-[var(--border)] hover:border-[var(--gold)] flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--foreground)] font-bangla truncate">
                        {w.translation_bn || w.translation_en}
                      </div>
                      <div className="text-[10px] text-[var(--muted-foreground)] truncate">{w.translation_en}</div>
                    </div>
                    <span className="font-arabic text-lg text-[var(--primary)] dark:text-[var(--gold)] shrink-0">
                      {w.arabic}
                    </span>
                  </button>
                ))
              ) : (
                <p className="text-[var(--muted-foreground)] text-center py-6 font-bangla">
                  {t('শব্দার্থ দেখতে কোনো আয়াত নির্বাচন করুন।', 'Select an ayah to inspect word meanings.')}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Previous / Next Ayah Footer */}
        <div className="px-4 py-2.5 border-t border-[var(--border)] flex items-center justify-between text-xs font-semibold shrink-0 font-bangla">
          <button
            type="button"
            disabled={focusedAyahNum <= 1}
            onClick={() => handleNavigateToAyah(currentSurahNumber, focusedAyahNum - 1)}
            className="text-[var(--muted-foreground)] hover:text-[var(--primary)] disabled:opacity-35 inline-flex items-center gap-0.5 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>{t('পূর্ববর্তী', 'Prev')}</span>
          </button>
          <button
            type="button"
            disabled={focusedAyahNum >= currentSurah.verses_count}
            onClick={() => handleNavigateToAyah(currentSurahNumber, focusedAyahNum + 1)}
            className="text-[var(--primary)] dark:text-[var(--gold)] hover:underline disabled:opacity-35 inline-flex items-center gap-0.5 cursor-pointer"
          >
            <span>{t('পরবর্তী', 'Next')}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* BOTTOM CARD: DEEP EMERALD ALEM AI ASSISTANT */}
      <div className="rounded-2xl bg-[#0b3d2e] text-[#fdf8ee] border border-[#c9a86a]/40 overflow-hidden flex flex-col shadow-md shrink-0">
        <div className="px-4 pt-3.5 pb-2.5 flex items-center gap-2.5">
          <QuranlyLogo className="w-8 h-8 rounded-lg shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <div className="text-sm font-bold text-[#e7cf9a] leading-tight">Alem Ai</div>
              <span className="px-1.5 py-0.5 rounded-full border border-dashed border-[#c9a86a] bg-[#c9a86a]/15 text-[#f0dca8] text-[9px] font-semibold">
                {t('AI (তাফসীর নয়)', 'AI')}
              </span>
            </div>
            <div className="text-[10px] text-[#fdf8ee]/70 font-bangla">
              {t('কুরআন সম্পর্কে জিজ্ঞাসা করুন', 'Ask about the Quran')}
            </div>
          </div>
          {aiResult && (
            <button
              type="button"
              onClick={() => {
                setAiResult(null);
                setAiQuery('');
              }}
              className="ml-auto text-[10px] text-[#e7cf9a] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{t('নতুন', 'New')}</span>
            </button>
          )}
        </div>

        <div className="px-3.5 pb-2.5 max-h-36 overflow-y-auto text-[11px] font-bangla">
          {aiLoading ? (
            <div className="p-2.5 rounded-xl bg-white/10 text-[#fdf8ee]/85 flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#c9a86a]" />
              <span>{t('উত্তর প্রস্তুত হচ্ছে...', 'Consulting sources...')}</span>
            </div>
          ) : aiError ? (
            <div className="p-2.5 rounded-xl bg-rose-500/20 text-rose-100">{aiError}</div>
          ) : aiResult ? (
            <div className="p-2.5 rounded-xl bg-white/10 text-[#fdf8ee]/90 space-y-2 leading-relaxed">
              {aiResult.source_mode === 'unavailable' ? (
                <div className="space-y-1.5">
                  <p className="text-[#e7cf9a] font-semibold">
                    {t('লাইভ AI সংযুক্ত নয়', 'Live AI Offline')}
                  </p>
                  <p className="text-[#fdf8ee]/80">{aiResult.error_message}</p>
                  <Link
                    href={`/ai-study?surah=${currentSurahNumber}&ayah=${focusedAyahNum}&q=${encodeURIComponent(aiQuery)}`}
                    className="inline-block text-[#c9a86a] font-semibold hover:underline"
                  >
                    {t('Alem Ai সেটিংস খুলুন →', 'Open Alem Ai Settings →')}
                  </Link>
                </div>
              ) : (
                <>
                  {aiResult.source_mode === 'grounded_lookup' && (
                    <span className="inline-block px-1.5 py-0.5 rounded-full bg-[#c9a86a]/20 text-[#e7cf9a] text-[9px] font-semibold">
                      {t('প্রামাণ্য তাফসীর উদ্ধৃতি', 'Sourced Excerpt')}
                    </span>
                  )}
                  <p className="line-clamp-5 whitespace-pre-line">{aiResult.answer}</p>
                  <div className="flex flex-wrap items-center justify-between gap-1 pt-1 border-t border-white/10 text-[9px]">
                    <div className="flex flex-wrap gap-1">
                      <span className="text-[#c9a86a] font-semibold">{t('উৎস:', 'Sources:')}</span>
                      <span className="px-1.5 py-0.5 rounded-full bg-white/10">Ibn Kathir</span>
                      <span className="px-1.5 py-0.5 rounded-full bg-white/10">Ahsanul Bayaan</span>
                    </div>
                    <Link
                      href={`/ai-study?surah=${currentSurahNumber}&ayah=${focusedAyahNum}&q=${encodeURIComponent(aiQuery)}`}
                      className="text-[#c9a86a] hover:underline font-semibold"
                    >
                      {t('পূর্ণ উত্তর →', 'Full →')}
                    </Link>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="p-2.5 rounded-xl bg-white/10 text-[#fdf8ee]/85 leading-relaxed">
              {t(
                `আসসালামু আলাইকুম! সূরা ${currentSurah.name_bn} বা আয়াত ${currentSurahNumber}:${focusedAyahNum} সম্পর্কে কী জানতে চান?`,
                `Assalamu Alaikum! Ask Alem Ai about Surah ${currentSurah.name_en} [${currentSurahNumber}:${focusedAyahNum}].`
              )}
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAskAlemAi(aiQuery);
          }}
          className="px-3.5 pb-2 flex items-center gap-1.5"
        >
          <input
            ref={aiInputRef}
            type="text"
            value={aiQuery}
            onChange={(e) => setAiQuery(e.target.value)}
            placeholder={t('আপনার প্রশ্ন লিখুন...', 'Ask Alem Ai...')}
            className="flex-1 min-w-0 px-3 py-1.5 rounded-xl bg-white/10 border border-white/15 focus:border-[#c9a86a] text-xs text-[#fdf8ee] placeholder:text-[#fdf8ee]/50 outline-none font-bangla"
          />
          <button
            type="submit"
            disabled={aiLoading || !aiQuery.trim()}
            className="w-8 h-8 rounded-xl bg-[#c9a86a] hover:bg-[#d9bc82] disabled:opacity-40 text-[#0b3d2e] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            aria-label="Send to Alem Ai"
          >
            {aiLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
          </button>
        </form>

        {/* Pre-made quick prompt chips */}
        <div className="px-3.5 pb-3 flex flex-wrap gap-1.5 text-[10px] font-bangla">
          {[
            t('আয়াতের ব্যাখ্যা দিন', 'Explain ayah'),
            t('মূল শিক্ষা কী?', 'Main lesson?')
          ].map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => handleAskAlemAi(prompt)}
              className="px-2 py-0.5 rounded-full bg-white/10 hover:bg-[#c9a86a]/25 text-[#e7cf9a] border border-white/10 cursor-pointer transition-colors"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--background)] pb-32">
      <div className="max-w-[1460px] mx-auto px-2 sm:px-4 pt-3 sm:pt-4">
        <div className="flex items-start gap-3 sm:gap-4">

          {/* LEFT EMERALD SIDEBAR (Desktop) */}
          {!focusMode && (
            <aside className="hidden lg:block w-[268px] shrink-0 sticky top-[68px] h-[calc(100vh-146px)]">
              {leftSidebar}
            </aside>
          )}

          {/* CENTER WARM PAPER READING CANVAS */}
          <main className={`flex-1 min-w-0 rounded-2xl lg:rounded-3xl bg-[var(--card)] border border-[var(--border)] overflow-hidden shadow-xs ${focusMode ? 'max-w-4xl mx-auto' : ''}`}>
            {/* Breadcrumb + Reader Toolbar */}
            <div className="sticky top-14 z-20 flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-2.5 border-b border-[var(--border)] bg-[var(--card)]/96 backdrop-blur-md">
              <div className="flex items-center gap-2 min-w-0 text-xs font-bangla">
                {!focusMode && (
                  <button
                    type="button"
                    onClick={() => setIsLeftDrawerOpen(true)}
                    className="lg:hidden p-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--muted)] text-[var(--foreground)] cursor-pointer shrink-0"
                    aria-label="Open Surah list"
                  >
                    <PanelLeft className="w-4 h-4" />
                  </button>
                )}
                <Link href="/" className="text-[var(--muted-foreground)] hover:text-[var(--primary)] hidden sm:inline">
                  {t('হোম', 'Home')}
                </Link>
                <span className="text-[var(--muted-foreground)]/60 hidden sm:inline">/</span>
                <span className="font-bold text-[var(--foreground)] truncate">
                  {t(`সূরা ${currentSurah.name_bn}`, `Surah ${currentSurah.name_en}`)}
                </span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <Link
                  href="/study"
                  className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border)] hover:bg-[var(--muted)] text-[11px] font-medium text-[var(--foreground)] font-bangla"
                >
                  <Bookmark className="w-3 h-3 text-[var(--gold-dark)] dark:text-[var(--gold)]" />
                  <span>{t('বুকমার্ক', 'Saved')}</span>
                </Link>

                <div className="hidden sm:flex items-center rounded-lg border border-[var(--border)] bg-[var(--background)] px-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setArabicFontSize((s) => Math.max(22, s - 2))}
                    className="px-2 py-1 font-semibold hover:text-[var(--primary)] cursor-pointer"
                  >
                    A-
                  </button>
                  <button
                    type="button"
                    onClick={() => setArabicFontSize((s) => Math.min(52, s + 2))}
                    className="px-2 py-1 font-semibold hover:text-[var(--primary)] cursor-pointer"
                  >
                    A+
                  </button>
                </div>

                {!focusMode && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = !(showBangla || showEnglish);
                      setShowBangla(next);
                      setShowEnglish(next);
                    }}
                    className={`px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer font-bangla ${
                      showBangla || showEnglish
                        ? 'border-[var(--primary)]/35 bg-[var(--primary-light)] text-[var(--primary)]'
                        : 'border-[var(--border)] text-[var(--muted-foreground)]'
                    }`}
                  >
                    {t('অনুবাদ', 'Trans')}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setFocusMode((prev) => !prev)}
                  className={`px-2 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer font-bangla ${
                    focusMode
                      ? 'bg-[#0b3d2e] text-[#c9a86a] border-[#0b3d2e]'
                      : 'border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--muted)]'
                  }`}
                  title={t('হিফজ ফোকাস মোড', 'Hifz Focus Mode')}
                >
                  {focusMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  <span className="hidden md:inline">{focusMode ? t('বের হন', 'Exit') : t('ফোকাস', 'Focus')}</span>
                </button>

                <button
                  type="button"
                  onClick={toggleDarkMode}
                  className="p-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--muted)] text-[var(--foreground)] cursor-pointer"
                  aria-label="Toggle night mode"
                >
                  {isDark ? <Sun className="w-3.5 h-3.5 text-[var(--gold)]" /> : <Moon className="w-3.5 h-3.5" />}
                </button>

                {!focusMode && (
                  <button
                    type="button"
                    onClick={() => setIsRightDrawerOpen(true)}
                    className="xl:hidden p-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--muted)] text-[var(--primary)] cursor-pointer"
                    aria-label="Open Tafsir and Alem Ai panel"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Ornate Gold Arch Surah Title Banner */}
            <div className="relative px-4 sm:px-8 pt-8 pb-6 text-center bg-gradient-to-b from-[#faf2e2] to-[var(--card)] dark:from-[#122620] dark:to-[var(--card)] border-b border-[var(--border)] overflow-hidden">
              <div className="absolute inset-0 bg-islamic-pattern opacity-60 pointer-events-none" />
              <div className="relative z-10 max-w-md mx-auto rounded-t-[3rem] rounded-b-2xl border border-[var(--gold)]/45 bg-[var(--card)]/70 dark:bg-[#0b3d2e]/40 px-6 pt-5 pb-4 space-y-2">
                <h1 className="text-2xl sm:text-3xl font-bold text-[var(--primary)] dark:text-[#fdf8ee] font-bangla-serif">
                  {t(`সূরা ${currentSurah.name_bn}`, `Surah ${currentSurah.name_en}`)}
                </h1>
                <p className="text-xs text-[var(--muted-foreground)]">{currentSurah.name_en} · {currentSurah.translation_en}</p>

                <div className="flex flex-wrap items-center justify-center gap-2 pt-1 text-[11px] font-bangla">
                  <span className="px-2.5 py-0.5 rounded-full bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)]">
                    {currentSurah.revelation_place === 'Meccan' ? t('মাক্কী সূরা', 'Makki') : t('মাদানী সূরা', 'Madani')}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)]">
                    {language === 'bn' ? toBanglaDigits(currentSurah.verses_count) : currentSurah.verses_count} {t('আয়াত', 'ayahs')}
                  </span>
                  <button
                    type="button"
                    onClick={() => (isThisSurahPlaying ? pause() : playAyah(currentSurahNumber, 1))}
                    className="px-2.5 py-0.5 rounded-full bg-[#0b3d2e] text-[#fdf8ee] hover:bg-[#082d22] inline-flex items-center gap-1 cursor-pointer"
                  >
                    {isThisSurahPlaying ? <Pause className="w-3 h-3 text-[#c9a86a]" /> : <Volume2 className="w-3 h-3 text-[#c9a86a]" />}
                    <span>{isThisSurahPlaying ? t('থামান', 'Pause') : t('শুনুন', 'Listen')}</span>
                  </button>
                </div>
              </div>

              {currentSurah.bismillah_pre && (
                <div className="relative z-10 pt-5 select-none">
                  <span className="font-arabic text-3xl sm:text-4xl text-[var(--primary)] dark:text-[#e7cf9a]">
                    بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                  </span>
                </div>
              )}
            </div>

            {/* Loading / Error / Ayah Stream */}
            {isLoading && (
              <div className="p-8 space-y-6">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="space-y-3 animate-pulse">
                    <div className="h-5 w-14 rounded-full bg-[var(--muted)]" />
                    <div className="h-8 w-3/4 ml-auto rounded-lg bg-[var(--muted)]" />
                    <div className="h-4 w-5/6 rounded-md bg-[var(--muted)]" />
                  </div>
                ))}
              </div>
            )}

            {!isLoading && loadError && (
              <div className="py-16 px-6 text-center space-y-3">
                <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
                <h2 className="text-base font-semibold text-[var(--foreground)] font-bangla">
                  {t('আয়াত লোড করা যায়নি', 'Unable to load Surah')}
                </h2>
                <p className="text-xs text-[var(--muted-foreground)] max-w-md mx-auto">{loadError}</p>
                <button
                  type="button"
                  onClick={() => {
                    setIsLoading(true);
                    setLoadError(null);
                    setReloadToken((n) => n + 1);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#0b3d2e] text-white text-xs font-semibold cursor-pointer"
                >
                  {t('আবার চেষ্টা করুন', 'Retry')}
                </button>
              </div>
            )}

            {!isLoading && !loadError && (
              <div className="divide-y divide-[var(--border)]">
                {ayahs.map((ayah) => (
                  <AyahCard
                    key={`${ayah.surah_number}:${ayah.ayah_number}`}
                    ayah={ayah}
                    isSelected={focusedAyahNum === ayah.ayah_number}
                    onToggleSelect={(num) => setFocusedAyahNum(num)}
                    focusMode={focusMode}
                    showEnglish={showEnglish}
                    showBangla={showBangla}
                    showTransliteration={false}
                    showWordByWord={false}
                    isWordByWordActive={activeWordByWordAyah === ayah.ayah_number}
                    onToggleWordByWord={(num) => setActiveWordByWordAyah((prev) => (prev === num ? null : num))}
                    arabicFontSize={arabicFontSize}
                    onSelectWord={(w) => setSelectedWord(w)}
                    onOpenTafsir={(a) => setSelectedTafsirAyah(a)}
                    onOpenRelated={(a) => setSelectedRelatedAyah({ surah: a.surah_number, ayah: a.ayah_number })}
                    onAskAlemAi={(a) => {
                      setFocusedAyahNum(a.ayah_number);
                      setIsRightDrawerOpen(true);
                      setTimeout(() => aiInputRef.current?.focus(), 150);
                    }}
                  />
                ))}
              </div>
            )}
          </main>

          {/* RIGHT SPLIT PANEL (Desktop xl+) */}
          {!focusMode && (
            <aside className="hidden xl:block w-[328px] shrink-0 sticky top-[68px] h-[calc(100vh-146px)]">
              {rightPanel}
            </aside>
          )}
        </div>
      </div>

      {/* Mobile Left Drawer */}
      {isLeftDrawerOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex"
          onClick={() => setIsLeftDrawerOpen(false)}
        >
          <div className="w-[300px] max-w-[85vw] h-full p-2.5 flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-end pb-1.5">
              <button
                type="button"
                onClick={() => setIsLeftDrawerOpen(false)}
                className="w-8 h-8 rounded-full bg-[var(--card)] text-[var(--foreground)] flex items-center justify-center cursor-pointer"
                aria-label="Close Surah list"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0">{leftSidebar}</div>
          </div>
        </div>
      )}

      {/* Mobile/Tablet Right Drawer (Tafsir + Words + Alem Ai) */}
      {isRightDrawerOpen && (
        <div
          className="xl:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-end"
          onClick={() => setIsRightDrawerOpen(false)}
        >
          <div className="w-[340px] max-w-[92vw] h-full p-2.5 flex flex-col bg-[var(--background)]" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between pb-1.5 px-1">
              <span className="text-xs font-bold text-[var(--foreground)] font-bangla">
                {t('তাফসীর ও Alem Ai', 'Tafsir & Alem Ai')}
              </span>
              <button
                type="button"
                onClick={() => setIsRightDrawerOpen(false)}
                className="w-7 h-7 rounded-full hover:bg-[var(--muted)] flex items-center justify-center cursor-pointer"
                aria-label="Close panel"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0">{rightPanel}</div>
          </div>
        </div>
      )}

      <WordDetailSheet
        word={selectedWord}
        onClose={() => setSelectedWord(null)}
        onSelectOccurAyah={(s, a) => handleNavigateToAyah(s, a)}
      />

      <TafsirDrawer
        ayah={selectedTafsirAyah}
        onClose={() => setSelectedTafsirAyah(null)}
        onNavigateToAyah={(s, a) => handleNavigateToAyah(s, a)}
        onOpenRelated={() => {
          if (selectedTafsirAyah) {
            setSelectedRelatedAyah({
              surah: selectedTafsirAyah.surah_number,
              ayah: selectedTafsirAyah.ayah_number
            });
            setSelectedTafsirAyah(null);
          }
        }}
      />

      {selectedRelatedAyah && (
        <RelatedAyahsDrawer
          surahNumber={selectedRelatedAyah.surah}
          ayahNumber={selectedRelatedAyah.ayah}
          onClose={() => setSelectedRelatedAyah(null)}
          onNavigateToAyah={(s, a) => handleNavigateToAyah(s, a)}
        />
      )}
    </div>
  );
}
