'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Search,
  Sparkles,
  Bookmark,
  Play,
  Pause,
  Send,
  Mic,
  X,
  ArrowRight,
  RotateCcw,
  RefreshCw,
  PanelLeft,
  SlidersHorizontal,
  Volume2,
  Radio,
  AlertCircle,
  Loader2,
  Layers,
  Moon,
  Sun,
  Maximize2,
  Minimize2
} from 'lucide-react';
import { Ayah, QuranWord, AISearchResult } from '@/types/quran';
import { SURAHS_DATA, getSurahByNumber } from '@/lib/quran-data/surahs';
import { PRELOADED_AYAHS } from '@/lib/quran-data/ayahs-data';
import { getSurahAyahs } from '@/lib/quran-data/quran-service';
import { RECITERS_DATA } from '@/lib/quran-data/reciters';
import { queryAIStudyAssistant } from '@/lib/ai/ai-service';
import { useAudioPlayer } from '@/lib/audio/audio-player-context';
import { useLanguage } from '@/lib/language/language-context';
import { updateReadingProgress } from '@/lib/storage/user-storage';
import { AyahCard } from './AyahCard';
import { WordDetailSheet } from './WordDetailSheet';
import { TafsirDrawer } from './TafsirDrawer';
import { RelatedAyahsDrawer } from './RelatedAyahsDrawer';

interface QuranReaderProps {
  initialSurahNumber?: number;
  initialActiveWordByWordAyah?: number | null;
}

interface SpeechRecognitionEventLike {
  results?: ArrayLike<ArrayLike<{ transcript?: string }>>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
}

interface WindowWithSpeech extends Window {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
}

export function QuranReader({
  initialSurahNumber = 1,
  initialActiveWordByWordAyah = null
}: QuranReaderProps) {
  const { language, t } = useLanguage();
  const {
    isPlaying,
    isBuffering,
    currentSurah: playingSurah,
    reciterId,
    playbackRate,
    repeatMode,
    playAyah,
    pause,
    setSurah,
    setReciter,
    setSpeed,
    setRepeat
  } = useAudioPlayer();

  const preloadedInitial = PRELOADED_AYAHS[initialSurahNumber];
  const [currentSurahNumber, setCurrentSurahNumber] = useState(initialSurahNumber);
  const [ayahs, setAyahs] = useState<Ayah[]>(preloadedInitial || []);
  const [isLoading, setIsLoading] = useState(!preloadedInitial);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  // Left sidebar state
  const [sidebarSearch, setSidebarSearch] = useState('');
  const [jumpAyahInput, setJumpAyahInput] = useState('');
  const [sidebarTab, setSidebarTab] = useState<'surah' | 'juz' | 'place'>('surah');
  const [isLeftDrawerOpen, setIsLeftDrawerOpen] = useState(false);

  // Right assistant panel state (View | Alem Ai | Recite)
  const [rightTab, setRightTab] = useState<'view' | 'alem' | 'recite'>('alem');
  const [isRightDrawerOpen, setIsRightDrawerOpen] = useState(false);

  // Selected Ayah context chips for Alem Ai
  const [selectedAyahNums, setSelectedAyahNums] = useState<number[]>([]);

  // Alem Ai panel state
  const [aiQuery, setAiQuery] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<AISearchResult | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const aiInputRef = useRef<HTMLInputElement>(null);

  // Single-Ayah inline word-by-word toggle
  const [activeWordByWordAyah, setActiveWordByWordAyah] = useState<number | null>(initialActiveWordByWordAyah);

  // Display preferences
  const [arabicFontSize, setArabicFontSize] = useState(32);
  const [showEnglish, setShowEnglish] = useState(true);
  const [showBangla, setShowBangla] = useState(true);
  const [showTransliteration, setShowTransliteration] = useState(false);
  const [showWordByWord, setShowWordByWord] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [isDark, setIsDark] = useState(false);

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

  // Modals / Drawers
  const [selectedWord, setSelectedWord] = useState<QuranWord | null>(null);
  const [selectedTafsirAyah, setSelectedTafsirAyah] = useState<Ayah | null>(null);
  const [selectedRelatedAyah, setSelectedRelatedAyah] = useState<{ surah: number; ayah: number } | null>(null);

  const currentSurah = getSurahByNumber(currentSurahNumber) || SURAHS_DATA[0];
  const isThisSurahPlaying = isPlaying && playingSurah === currentSurahNumber;

  useEffect(() => {
    let isMounted = true;
    setSurah(currentSurahNumber);

    getSurahAyahs(currentSurahNumber)
      .then((data) => {
        if (!isMounted) return;
        setAyahs(data);
        setLoadError(null);
        setIsLoading(false);
        updateReadingProgress(currentSurahNumber, 1);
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

  const handleSelectSurah = (num: number) => {
    if (num !== currentSurahNumber) {
      setIsLoading(true);
      setLoadError(null);
      setActiveWordByWordAyah(null);
      setSelectedAyahNums([]);
      setAiResult(null);
      setAiError(null);
      setCurrentSurahNumber(num);
    }
    setIsLeftDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRetryLoad = () => {
    setIsLoading(true);
    setLoadError(null);
    setReloadToken((n) => n + 1);
  };

  const handleNavigateToAyah = (surahNum: number, ayahNum: number) => {
    if (surahNum !== currentSurahNumber) {
      setIsLoading(true);
      setLoadError(null);
      setCurrentSurahNumber(surahNum);
    }
    setTimeout(() => {
      const el = document.getElementById(`ayah-${surahNum}-${ayahNum}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 350);
  };

  const handleJumpAyahSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseInt(jumpAyahInput.trim(), 10);
    if (!isNaN(num) && num >= 1 && num <= currentSurah.verses_count) {
      handleNavigateToAyah(currentSurahNumber, num);
      setSelectedAyahNums((prev) => (prev.includes(num) ? prev : [...prev, num].slice(-4)));
      setJumpAyahInput('');
      setIsLeftDrawerOpen(false);
    }
  };

  const handleToggleSelectAyah = (ayahNum: number) => {
    setSelectedAyahNums((prev) =>
      prev.includes(ayahNum) ? prev.filter((n) => n !== ayahNum) : [...prev, ayahNum].slice(-4)
    );
  };

  const handleAskAlemAiFromAyah = (ayah: Ayah) => {
    setSelectedAyahNums((prev) => (prev.includes(ayah.ayah_number) ? prev : [...prev, ayah.ayah_number].slice(-4)));
    setRightTab('alem');
    setIsRightDrawerOpen(true);
    setTimeout(() => aiInputRef.current?.focus(), 150);
  };

  const handleAskAlemAi = async (questionText: string) => {
    const q = questionText.trim();
    if (!q) return;
    setAiLoading(true);
    setAiError(null);
    setAiQuery(q);

    const primaryAyah = selectedAyahNums[0];
    const customApiKey = typeof window !== 'undefined' ? localStorage.getItem('gemini_free_api_key')?.trim() : undefined;
    const modelName = typeof window !== 'undefined' ? localStorage.getItem('gemini_model') || undefined : undefined;

    try {
      let data: AISearchResult | null = null;
      try {
        const res = await fetch('/api/ai/study', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: q,
            surahContext: currentSurahNumber,
            ayahContext: primaryAyah,
            language,
            customApiKey: customApiKey || undefined,
            modelName
          })
        });
        if (res.ok) {
          data = (await res.json()) as AISearchResult;
        }
      } catch {
        // Static environment fallback
      }

      if (!data) {
        data = await queryAIStudyAssistant({
          query: q,
          surahContext: currentSurahNumber,
          ayahContext: primaryAyah,
          language,
          customApiKey: customApiKey || undefined,
          modelName
        });
      }

      setAiResult(data);
    } catch {
      setAiError(t('উত্তর তৈরি করা যায়নি। আবার চেষ্টা করুন।', 'Could not generate a response. Please try again.'));
    } finally {
      setAiLoading(false);
    }
  };

  const handleMicClick = () => {
    const win = typeof window !== 'undefined' ? (window as WindowWithSpeech) : undefined;
    const SpeechRecognition = win?.SpeechRecognition || win?.webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    try {
      const recognition = new SpeechRecognition();
      recognition.lang = language === 'bn' ? 'bn-BD' : 'en-US';
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);
      recognition.onerror = () => setIsListening(false);
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        if (transcript) {
          setAiQuery(transcript);
          handleAskAlemAi(transcript);
        }
      };
      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  const filteredSurahs = useMemo(() => {
    const q = sidebarSearch.toLowerCase().trim();
    return SURAHS_DATA.filter((s) => {
      if (sidebarTab === 'place' && s.revelation_place !== currentSurah.revelation_place) return false;
      if (!q) return true;
      return (
        s.number.toString().includes(q) ||
        s.name_en.toLowerCase().includes(q) ||
        s.name_bn.includes(q) ||
        s.name_ar.includes(q) ||
        s.translation_en.toLowerCase().includes(q)
      );
    });
  }, [sidebarSearch, sidebarTab, currentSurah.revelation_place]);

  const suggestedQuestions = useMemo(() => {
    if (language === 'bn') {
      return [
        'এই আয়াতের তাফসীর সহজে বুঝিয়ে দাও',
        'এই সূরার মূল শিক্ষা কী?',
        `সূরা ${currentSurah.name_bn} নাযিলের প্রেক্ষাপট কী?`
      ];
    }
    return [
      'Explain this ayah tafsir simply',
      `What is the main lesson of Surah ${currentSurah.name_en}?`,
      `What is the revelation context of Surah ${currentSurah.name_en}?`
    ];
  }, [language, currentSurah.name_bn, currentSurah.name_en]);

  /* ---------------- Reusable Left Sidebar Content ---------------- */
  const leftSidebarContent = (
    <div className="flex flex-col h-full gap-3">
      {/* Surah Info Card with serene geometric crest */}
      <div className="rounded-2xl bg-[var(--card)] border border-[var(--border)] overflow-hidden shrink-0">
        <div className="relative h-24 bg-gradient-to-br from-[#eef4f2] via-[#e4eeea] to-[#d6e7e1] dark:from-[#162721] dark:via-[#12201b] dark:to-[#0e1a16] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-islamic-pattern opacity-40" />
          <span className="font-arabic text-3xl text-[var(--primary)]/85 relative z-10 select-none">
            سُورَةُ {currentSurah.name_ar}
          </span>
          <Link
            href="/study"
            className="absolute top-2.5 right-2.5 w-7 h-7 rounded-lg bg-[var(--card)]/90 border border-[var(--border)] flex items-center justify-center text-[var(--muted-foreground)] hover:text-[var(--primary)] transition-colors"
            title="View bookmarks"
          >
            <Bookmark className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="p-3.5 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-base font-bold text-[var(--foreground)] truncate">
              {language === 'bn' ? currentSurah.name_bn : currentSurah.name_en}
            </h1>
            <p className="text-xs text-[var(--muted-foreground)] truncate">
              {language === 'bn' ? currentSurah.translation_bn : currentSurah.translation_en}
            </p>
          </div>
          <div className="text-right text-[11px] text-[var(--muted-foreground)] shrink-0">
            <div>{currentSurah.revelation_place}</div>
            <div>{currentSurah.verses_count} ayah</div>
          </div>
        </div>
      </div>

      {/* Surah Search + Navigation List */}
      <div className="rounded-2xl bg-[var(--card)] border border-[var(--border)] flex-1 min-h-0 flex flex-col overflow-hidden">
        <div className="p-2.5 space-y-2 border-b border-[var(--border)]">
          <div className="flex items-center gap-1.5">
            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)]" />
              <input
                type="text"
                value={sidebarSearch}
                onChange={(e) => setSidebarSearch(e.target.value)}
                placeholder={t('সূরা খুঁজুন', 'Search Surah')}
                className="w-full pl-8 pr-2 py-1.5 text-xs rounded-lg bg-[var(--muted)] border border-transparent focus:border-[var(--primary)] focus:bg-[var(--card)] outline-none text-[var(--foreground)]"
              />
            </div>
            <form onSubmit={handleJumpAyahSubmit} className="w-20 shrink-0">
              <input
                type="number"
                min={1}
                max={currentSurah.verses_count}
                value={jumpAyahInput}
                onChange={(e) => setJumpAyahInput(e.target.value)}
                placeholder="Ayah →"
                className="w-full px-2 py-1.5 text-xs rounded-lg bg-[var(--muted)] border border-transparent focus:border-[var(--primary)] focus:bg-[var(--card)] outline-none text-[var(--foreground)]"
              />
            </form>
          </div>

          <div className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-[var(--muted)] text-[11px] font-medium">
            {([
              { id: 'surah', label: t('সূরা', 'Surah') },
              { id: 'juz', label: t('পারা', 'Juz') },
              { id: 'place', label: currentSurah.revelation_place === 'Meccan' ? t('মাক্কী', 'Makkah') : t('মাদানী', 'Madinah') }
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSidebarTab(tab.id)}
                className={`py-1 rounded-md transition-colors cursor-pointer ${
                  sidebarTab === tab.id
                    ? 'bg-[var(--card)] text-[var(--foreground)] font-semibold shadow-2xs'
                    : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
          {sidebarTab === 'juz'
            ? Array.from({ length: 30 }, (_, i) => i + 1).map((juzNum) => {
                const startSurah = SURAHS_DATA.find((s) => s.juz_start === juzNum) || SURAHS_DATA[0];
                return (
                  <button
                    key={juzNum}
                    type="button"
                    onClick={() => handleSelectSurah(startSurah.number)}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs hover:bg-[var(--muted)] text-[var(--foreground)] transition-colors cursor-pointer"
                  >
                    <span className="font-semibold">{t(`পারা ${juzNum}`, `Juz ${juzNum}`)}</span>
                    <span className="text-[11px] text-[var(--muted-foreground)] truncate max-w-[120px]">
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
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--primary-light)] text-[var(--primary)] font-semibold'
                        : 'hover:bg-[var(--muted)] text-[var(--foreground)]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`text-[11px] w-5 shrink-0 ${active ? 'text-[var(--primary)] font-bold' : 'text-[var(--muted-foreground)]'}`}>
                        {s.number}
                      </span>
                      <span className="text-xs truncate">
                        {language === 'bn' ? s.name_bn : s.name_en}
                      </span>
                    </div>
                    <span className="text-[11px] text-[var(--muted-foreground)] truncate max-w-[90px] shrink-0">
                      {s.translation_en}
                    </span>
                  </button>
                );
              })}
        </div>
      </div>
    </div>
  );

  /* ---------------- Reusable Right Panel Content ---------------- */
  const rightPanelContent = (
    <div className="rounded-2xl bg-[var(--card)] border border-[var(--border)] h-full flex flex-col overflow-hidden">
      {/* Segmented Top Tabs: View | Alem Ai | Recite */}
      <div className="p-2 border-b border-[var(--border)] shrink-0">
        <div className="grid grid-cols-3 gap-1 p-0.5 rounded-xl bg-[var(--muted)] text-xs font-medium">
          <button
            type="button"
            onClick={() => setRightTab('view')}
            className={`py-1.5 rounded-lg transition-colors cursor-pointer ${
              rightTab === 'view'
                ? 'bg-[var(--card)] text-[var(--foreground)] font-semibold shadow-2xs'
                : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
            }`}
          >
            {t('ভিউ', 'View')}
          </button>
          <button
            type="button"
            onClick={() => setRightTab('alem')}
            className={`py-1.5 rounded-lg transition-colors cursor-pointer ${
              rightTab === 'alem'
                ? 'bg-[var(--card)] text-[var(--primary)] font-semibold shadow-2xs'
                : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
            }`}
          >
            Alem Ai
          </button>
          <button
            type="button"
            onClick={() => setRightTab('recite')}
            className={`py-1.5 rounded-lg transition-colors cursor-pointer ${
              rightTab === 'recite'
                ? 'bg-[var(--card)] text-[var(--foreground)] font-semibold shadow-2xs'
                : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
            }`}
          >
            {t('তিলাওয়াত', 'Recite')}
          </button>
        </div>
      </div>

      {/* TAB 1: VIEW SETTINGS */}
      {rightTab === 'view' && (
        <div className="p-4 space-y-5 overflow-y-auto flex-1 text-xs">
          <div className="space-y-2">
            <div className="flex items-center justify-between font-medium text-[var(--foreground)]">
              <span>{t('আরবি ফন্ট সাইজ', 'Arabic font size')}</span>
              <span className="font-mono text-[var(--muted-foreground)]">{arabicFontSize}px</span>
            </div>
            <input
              type="range"
              min={22}
              max={46}
              value={arabicFontSize}
              onChange={(e) => setArabicFontSize(Number(e.target.value))}
              className="w-full accent-[var(--primary)] cursor-pointer"
            />
          </div>

          <div className="space-y-2.5 pt-2 border-t border-[var(--border)]">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
              {t('প্রদর্শন সেটিংস', 'Display options')}
            </div>
            {[
              { label: t('বাংলা অনুবাদ (তাইসীরুল কুরআন)', 'Bangla Translation'), checked: showBangla, onChange: setShowBangla },
              { label: t('ইংরেজি অনুবাদ (Saheeh Int.)', 'English Translation'), checked: showEnglish, onChange: setShowEnglish },
              { label: t('উচ্চারণ (Transliteration)', 'Transliteration'), checked: showTransliteration, onChange: setShowTransliteration },
              { label: t('শব্দে শব্দে অর্থ বাটন', 'Word-by-word controls'), checked: showWordByWord, onChange: setShowWordByWord }
            ].map((opt) => (
              <label key={opt.label} className="flex items-center justify-between py-1 cursor-pointer text-[var(--foreground)]">
                <span>{opt.label}</span>
                <input
                  type="checkbox"
                  checked={opt.checked}
                  onChange={(e) => opt.onChange(e.target.checked)}
                  className="w-4 h-4 accent-[var(--primary)] cursor-pointer"
                />
              </label>
            ))}
          </div>

          <div className="pt-2 border-t border-[var(--border)]">
            <Link
              href={`/tafsir?surah=${currentSurahNumber}`}
              className="w-full py-2.5 px-3 rounded-xl bg-[var(--muted)] hover:bg-[var(--primary-light)] text-[var(--foreground)] hover:text-[var(--primary)] font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <BookOpen className="w-4 h-4" />
              <span>{t('পূর্ণ সূরার তাফসীর দেখুন', 'Open full Surah Tafsir')}</span>
            </Link>
          </div>
        </div>
      )}

      {/* TAB 2: ALEM AI ASSISTANT */}
      {rightTab === 'alem' && (
        <div className="flex-1 min-h-0 flex flex-col">
          {/* Messages / Empty Intro */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {!aiLoading && !aiResult && !aiError && (
              <div className="h-full flex flex-col items-center justify-center text-center py-6 space-y-2.5">
                <div className="w-10 h-10 rounded-xl bg-[var(--primary-light)] text-[var(--primary)] flex items-center justify-center">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-[var(--primary)]">Alem Ai</div>
                  <div className="text-xs font-medium text-[var(--muted-foreground)]">
                    {t('তাফসীর ও কুরআন সহকারী', 'Tafsir & Study Assist')}
                  </div>
                </div>
                <p className="text-[11px] text-[var(--muted-foreground)] leading-relaxed max-w-[230px]">
                  {t(
                    'উত্তরসমূহ প্রামাণ্য কুরআন, তাফসীর ও সহীহ হাদিসের আলোকে প্রস্তুত করা হয়।',
                    'Responses are grounded in authentic Quran, tafsir, and hadith sources.'
                  )}
                </p>
              </div>
            )}

            {aiLoading && (
              <div className="py-10 flex flex-col items-center gap-2.5 text-xs text-[var(--muted-foreground)]">
                <Loader2 className="w-5 h-5 text-[var(--primary)] animate-spin" />
                <span>{t('Alem Ai উত্তর প্রস্তুত করছে...', 'Alem Ai is analyzing sources...')}</span>
              </div>
            )}

            {aiError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-200">
                {aiError}
              </div>
            )}

            {!aiLoading && aiResult && (
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--primary)]">Alem Ai</span>
                  <button
                    type="button"
                    onClick={() => {
                      setAiResult(null);
                      setAiQuery('');
                    }}
                    className="text-[11px] text-[var(--muted-foreground)] hover:text-[var(--foreground)] flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{t('নতুন', 'Clear')}</span>
                  </button>
                </div>

                <div className="p-3 rounded-xl bg-[var(--muted)]/70 text-[var(--foreground)] leading-relaxed whitespace-pre-line font-bangla">
                  {aiResult.answer}
                </div>

                {aiResult.references.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
                      {t('যাচাইকৃত আয়াত', 'Verified References')}
                    </div>
                    {aiResult.references.slice(0, 4).map((ref, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          handleNavigateToAyah(ref.surah, ref.ayah);
                          setIsRightDrawerOpen(false);
                        }}
                        className="w-full text-left p-2.5 rounded-xl border border-[var(--border)] hover:border-[var(--primary)] bg-[var(--card)] space-y-1 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--primary)]">
                          <span>{ref.surah}:{ref.ayah}</span>
                          <ArrowRight className="w-3 h-3" />
                        </div>
                        <p className="font-arabic text-sm text-[var(--foreground)] text-right leading-relaxed" dir="rtl">
                          {ref.text_ar}
                        </p>
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--border)]">
                  <span className="text-[10px] font-semibold text-[var(--muted-foreground)]">{t('উৎস:', 'Sources:')}</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--gold-light)] text-[var(--gold-foreground)] font-semibold">Ibn Kathir</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--primary-light)] text-[var(--primary)] font-semibold">Ahsanul Bayaan</span>
                </div>

                <p className="text-[10px] text-[var(--muted-foreground)] leading-relaxed">
                  {aiResult.scholarly_caveat}
                </p>
              </div>
            )}
          </div>

          {/* Suggested Prompts */}
          {!aiResult && !aiLoading && (
            <div className="px-3 pb-2 space-y-1 border-t border-[var(--border)]/60 pt-2">
              {suggestedQuestions.map((sq, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => handleAskAlemAi(sq)}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] text-[var(--muted-foreground)] hover:text-[var(--primary)] hover:bg-[var(--primary-light)]/60 flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3 h-3 shrink-0 text-[var(--primary)]/70" />
                  <span className="truncate">{sq}</span>
                </button>
              ))}
            </div>
          )}

          {/* Selected Ayah Chips + Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAskAlemAi(aiQuery);
            }}
            className="p-3 border-t border-[var(--border)] space-y-2 shrink-0 bg-[var(--card)]"
          >
            {selectedAyahNums.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {selectedAyahNums.map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setSelectedAyahNums((prev) => prev.filter((n) => n !== num))}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--primary-light)] text-[var(--primary)] text-[11px] font-semibold cursor-pointer"
                    title="Remove ayah context"
                  >
                    <span>{currentSurahNumber}:{num}</span>
                    <X className="w-3 h-3" />
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-1.5 p-1.5 pl-3 rounded-xl border border-[var(--border)] focus-within:border-[var(--primary)] bg-[var(--background)]">
              <input
                ref={aiInputRef}
                type="text"
                value={aiQuery}
                onChange={(e) => setAiQuery(e.target.value)}
                placeholder={t('Alem Ai-কে প্রশ্ন করুন...', 'Ask Alem Ai about selected ayah...')}
                className="flex-1 min-w-0 bg-transparent text-xs text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none font-bangla"
              />
              <button
                type="button"
                onClick={handleMicClick}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  isListening ? 'text-rose-600' : 'text-[var(--muted-foreground)] hover:text-[var(--primary)]'
                }`}
                aria-label="Voice input"
              >
                <Mic className="w-3.5 h-3.5" />
              </button>
              <button
                type="submit"
                disabled={aiLoading || !aiQuery.trim()}
                className="w-7 h-7 rounded-lg bg-[var(--primary)] hover:bg-[var(--primary-hover)] disabled:opacity-35 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                aria-label="Send to Alem Ai"
              >
                {aiLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              </button>
            </div>

            <div className="flex justify-end">
              <Link href="/ai-study" className="text-[10px] text-[var(--muted-foreground)] hover:text-[var(--primary)]">
                {t('পূর্ণ স্ক্রিনে Alem Ai খুলুন →', 'Open full Alem Ai →')}
              </Link>
            </div>
          </form>
        </div>
      )}

      {/* TAB 3: RECITE CONTROLS */}
      {rightTab === 'recite' && (
        <div className="p-4 space-y-4 overflow-y-auto flex-1 text-xs">
          <button
            type="button"
            onClick={() => (isThisSurahPlaying ? pause() : playAyah(currentSurahNumber, 1))}
            className="w-full py-2.5 px-4 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {isBuffering && isThisSurahPlaying ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : isThisSurahPlaying ? (
              <Pause className="w-4 h-4" />
            ) : (
              <Play className="w-4 h-4" />
            )}
            <span>
              {isThisSurahPlaying
                ? t('তিলাওয়াত বিরতি দিন', 'Pause Recitation')
                : t(`সূরা ${currentSurah.name_bn} শুনুন`, `Play Surah ${currentSurah.name_en}`)}
            </span>
          </button>

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
              {t('ক্বারী নির্বাচন', 'Reciter')}
            </div>
            <div className="space-y-1">
              {RECITERS_DATA.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setReciter(r.id)}
                  className={`w-full text-left px-3 py-2 rounded-xl border transition-colors flex items-center justify-between cursor-pointer ${
                    r.id === reciterId
                      ? 'border-[var(--primary)] bg-[var(--primary-light)] text-[var(--primary)] font-semibold'
                      : 'border-[var(--border)] hover:bg-[var(--muted)] text-[var(--foreground)]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate">{language === 'bn' ? r.name_bn || r.name : r.name}</div>
                    <div className="text-[10px] opacity-75">{r.bitrate}</div>
                  </div>
                  <Volume2 className="w-3.5 h-3.5 shrink-0 opacity-70" />
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--border)]">
            <button
              type="button"
              onClick={() => setSpeed(playbackRate === 1 ? 1.25 : playbackRate === 1.25 ? 1.5 : playbackRate === 1.5 ? 0.75 : 1)}
              className="py-2 rounded-xl border border-[var(--border)] hover:bg-[var(--muted)] font-mono font-semibold text-[var(--foreground)] cursor-pointer"
            >
              Speed {playbackRate}x
            </button>
            <button
              type="button"
              onClick={() => setRepeat(repeatMode === 'none' ? 'single' : repeatMode === 'single' ? 'surah' : 'none')}
              className={`py-2 rounded-xl border font-semibold cursor-pointer ${
                repeatMode !== 'none'
                  ? 'border-[var(--primary)] bg-[var(--primary-light)] text-[var(--primary)]'
                  : 'border-[var(--border)] hover:bg-[var(--muted)] text-[var(--foreground)]'
              }`}
            >
              Repeat: {repeatMode}
            </button>
          </div>

          <div className="pt-2 border-t border-[var(--border)] flex flex-col gap-1.5">
            <Link
              href="/listen"
              className="py-2 px-3 rounded-xl bg-[var(--muted)] hover:bg-[var(--primary-light)] text-[var(--foreground)] hover:text-[var(--primary)] font-medium flex items-center justify-center gap-1.5 transition-colors"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>{t('অডিও স্টুডিও খুলুন', 'Open Audio Studio')}</span>
            </Link>
            <Link
              href="/#azan"
              className="py-2 px-3 rounded-xl bg-[var(--muted)] hover:bg-[var(--primary-light)] text-[var(--foreground)] hover:text-[var(--primary)] font-medium flex items-center justify-center gap-1.5 transition-colors"
            >
              <Radio className="w-3.5 h-3.5" />
              <span>{t('আযান সমগ্র শুনুন', 'Azan Collection')}</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--background)] pb-28">
      <div className="max-w-[1440px] mx-auto px-2 sm:px-4 pt-3 sm:pt-4">
        <div className="flex items-start gap-3 sm:gap-4">

          {/* LEFT SIDEBAR (Desktop — hidden in Focus Mode) */}
          {!focusMode && (
            <aside className="hidden lg:block w-[265px] shrink-0 sticky top-[72px] h-[calc(100vh-140px)]">
              {leftSidebarContent}
            </aside>
          )}

          {/* CENTER READING CANVAS */}
          <main className={`flex-1 min-w-0 rounded-2xl bg-[var(--card)] border border-[var(--border)] overflow-hidden ${focusMode ? 'max-w-4xl mx-auto' : ''}`}>
            {/* Sticky Reader Toolbar: Surah | A- A+ | Translation ON/OFF | Focus Mode | Dark */}
            <div className="sticky top-14 z-20 flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-2.5 border-b border-[var(--border)] bg-[var(--card)]/96 backdrop-blur-md">
              <div className="flex items-center gap-2 min-w-0">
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
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[var(--foreground)] truncate font-bangla">
                    {currentSurah.number}. {language === 'bn' ? currentSurah.name_bn : currentSurah.name_en}
                  </div>
                  <div className="text-[11px] text-[var(--muted-foreground)] truncate">
                    {currentSurah.revelation_place} · {currentSurah.verses_count} {t('আয়াত', 'ayah')}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {/* Font Size A- A+ */}
                <div className="hidden sm:flex items-center rounded-lg border border-[var(--border)] bg-[var(--background)] px-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setArabicFontSize((s) => Math.max(22, s - 2))}
                    className="px-2 py-1 font-semibold hover:text-[var(--primary)] cursor-pointer"
                    title="Decrease Arabic font"
                  >
                    A-
                  </button>
                  <button
                    type="button"
                    onClick={() => setArabicFontSize((s) => Math.min(52, s + 2))}
                    className="px-2 py-1 font-semibold hover:text-[var(--primary)] cursor-pointer"
                    title="Increase Arabic font"
                  >
                    A+
                  </button>
                </div>

                {/* Translation ON/OFF */}
                {!focusMode && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = !(showBangla || showEnglish);
                      setShowBangla(next);
                      setShowEnglish(next);
                    }}
                    className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                      showBangla || showEnglish
                        ? 'border-[var(--primary)]/40 bg-[var(--primary-light)] text-[var(--primary)]'
                        : 'border-[var(--border)] text-[var(--muted-foreground)]'
                    }`}
                    title="Toggle translation"
                  >
                    {t('অনুবাদ', 'Trans')}
                  </button>
                )}

                {/* Focus Mode (Hifz) */}
                <button
                  type="button"
                  onClick={() => setFocusMode((prev) => !prev)}
                  className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                    focusMode
                      ? 'bg-[#0b3d2e] text-[#c9a86a] border-[#0b3d2e]'
                      : 'border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--muted)]'
                  }`}
                  title={t('হিফজ ফোকাস মোড', 'Hifz Focus Mode')}
                >
                  {focusMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  <span className="hidden md:inline">{focusMode ? t('বের হন', 'Exit') : t('ফোকাস', 'Focus')}</span>
                </button>

                {/* Dark Mode toggle */}
                <button
                  type="button"
                  onClick={toggleDarkMode}
                  className="p-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--muted)] text-[var(--foreground)] cursor-pointer"
                  aria-label="Toggle night reading mode"
                >
                  {isDark ? <Sun className="w-4 h-4 text-[var(--gold)]" /> : <Moon className="w-4 h-4" />}
                </button>

                {!focusMode && (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowWordByWord((prev) => !prev)}
                      className={`hidden sm:flex p-1.5 rounded-lg border transition-colors cursor-pointer ${
                        showWordByWord
                          ? 'border-[var(--gold)]/50 bg-[var(--gold-light)] text-[var(--gold-foreground)]'
                          : 'border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--muted)]'
                      }`}
                      title="Toggle inline word list"
                    >
                      <Layers className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => (isThisSurahPlaying ? pause() : playAyah(currentSurahNumber, 1))}
                      className="p-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--muted)] text-[var(--primary)] cursor-pointer"
                      aria-label={isThisSurahPlaying ? 'Pause Surah' : 'Play Surah'}
                    >
                      {isThisSurahPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setRightTab('view');
                        setIsRightDrawerOpen(true);
                      }}
                      className="xl:hidden p-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--muted)] text-[var(--foreground)] cursor-pointer"
                      aria-label="View settings"
                    >
                      <SlidersHorizontal className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Bismillah */}
            {currentSurah.bismillah_pre && (
              <div className="pt-7 pb-4 text-center border-b border-[var(--border)]/60 select-none">
                <span className="font-arabic text-3xl sm:text-4xl text-[var(--foreground)] font-normal">
                  بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                </span>
              </div>
            )}

            {/* Loading State */}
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

            {/* Honest Error State (no fake Quran text) */}
            {!isLoading && loadError && (
              <div className="py-16 px-6 text-center space-y-3">
                <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
                <h2 className="text-base font-semibold text-[var(--foreground)]">
                  {t('আয়াত লোড করা যায়নি', 'Unable to load Surah')}
                </h2>
                <p className="text-xs text-[var(--muted-foreground)] max-w-md mx-auto">
                  {loadError}
                </p>
                <button
                  type="button"
                  onClick={handleRetryLoad}
                  className="px-4 py-2 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs font-semibold cursor-pointer"
                >
                  {t('আবার চেষ্টা করুন', 'Retry')}
                </button>
              </div>
            )}

            {/* Ayah Stream — clean hairline separation */}
            {!isLoading && !loadError && (
              <div className="divide-y divide-[var(--border)]">
                {ayahs.map((ayah) => (
                  <AyahCard
                    key={`${ayah.surah_number}:${ayah.ayah_number}`}
                    ayah={ayah}
                    isSelected={selectedAyahNums.includes(ayah.ayah_number)}
                    onToggleSelect={handleToggleSelectAyah}
                    focusMode={focusMode}
                    showEnglish={showEnglish}
                    showBangla={showBangla}
                    showTransliteration={showTransliteration}
                    showWordByWord={showWordByWord}
                    isWordByWordActive={activeWordByWordAyah === ayah.ayah_number}
                    onToggleWordByWord={(num) => setActiveWordByWordAyah((prev) => (prev === num ? null : num))}
                    arabicFontSize={arabicFontSize}
                    onSelectWord={(w) => setSelectedWord(w)}
                    onOpenTafsir={(a) => setSelectedTafsirAyah(a)}
                    onOpenRelated={(a) => setSelectedRelatedAyah({ surah: a.surah_number, ayah: a.ayah_number })}
                    onAskAlemAi={handleAskAlemAiFromAyah}
                  />
                ))}
              </div>
            )}
          </main>

          {/* RIGHT ASSISTANT PANEL (Desktop xl+ — hidden in Focus Mode) */}
          {!focusMode && (
            <aside className="hidden xl:block w-[320px] shrink-0 sticky top-[72px] h-[calc(100vh-140px)]">
              {rightPanelContent}
            </aside>
          )}
        </div>
      </div>

      {/* MOBILE LEFT DRAWER (Surah Picker) */}
      {isLeftDrawerOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex"
          onClick={() => setIsLeftDrawerOpen(false)}
        >
          <div
            className="w-[300px] max-w-[85vw] h-full bg-[var(--background)] p-3 flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 px-1">
              <span className="text-xs font-bold text-[var(--foreground)]">{t('১১৪ সূরা', '114 Surahs')}</span>
              <button
                type="button"
                onClick={() => setIsLeftDrawerOpen(false)}
                className="p-1 rounded-lg hover:bg-[var(--muted)] text-[var(--muted-foreground)] cursor-pointer"
                aria-label="Close Surah list"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0">{leftSidebarContent}</div>
          </div>
        </div>
      )}

      {/* MOBILE/TABLET RIGHT DRAWER (View | Alem Ai | Recite) */}
      {isRightDrawerOpen && (
        <div
          className="xl:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-end"
          onClick={() => setIsRightDrawerOpen(false)}
        >
          <div
            className="w-[340px] max-w-[92vw] h-full bg-[var(--background)] p-3 flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 px-1">
              <span className="text-xs font-bold text-[var(--foreground)]">Alem Ai & Controls</span>
              <button
                type="button"
                onClick={() => setIsRightDrawerOpen(false)}
                className="p-1 rounded-lg hover:bg-[var(--muted)] text-[var(--muted-foreground)] cursor-pointer"
                aria-label="Close panel"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0">{rightPanelContent}</div>
          </div>
        </div>
      )}

      {/* Word Detail Sheet */}
      <WordDetailSheet
        word={selectedWord}
        onClose={() => setSelectedWord(null)}
        onSelectOccurAyah={(s, a) => handleNavigateToAyah(s, a)}
      />

      {/* Real Tafsir Drawer */}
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

      {/* Related Ayahs Drawer */}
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
