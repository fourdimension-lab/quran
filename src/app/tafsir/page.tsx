'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Link2,
  Play,
  Pause,
  Bookmark,
  Copy,
  Check,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  ExternalLink,
  FileText,
  Sparkles,
  AlertCircle,
  Loader2,
  RefreshCw
} from 'lucide-react';
import { SURAHS_DATA, getSurahByNumber } from '@/lib/quran-data/surahs';
import { PRELOADED_AYAHS } from '@/lib/quran-data/ayahs-data';
import { getSurahAyahs } from '@/lib/quran-data/quran-service';
import { getTafsirForAyah, fetchTafsirForAyah, TAFSIR_SOURCES } from '@/lib/quran-data/tafsir';
import { getRelatedAyahs } from '@/lib/quran-data/related-ayahs';
import { Ayah, TafsirEntry } from '@/types/quran';
import { useAudioPlayer } from '@/lib/audio/audio-player-context';
import { useLanguage } from '@/lib/language/language-context';
import { isAyahBookmarked, saveBookmark, saveNote, getStoredNotes } from '@/lib/storage/user-storage';
import { ProvenanceBadge } from '@/components/ui/ProvenanceBadge';

export default function TafsirPage() {
  const { language, t } = useLanguage();
  const { isPlaying, currentSurah, currentAyah: playingAyahNum, playAyah, pause } = useAudioPlayer();

  // Initialize synchronously from preloaded canonical Surah 1 so SSR & static HTML show real Tafsir immediately
  const [surahNumber, setSurahNumber] = useState(1);
  const [selectedAyahNumber, setSelectedAyahNumber] = useState(1);
  const [ayahs, setAyahs] = useState<Ayah[]>(PRELOADED_AYAHS[1] || []);
  const [isLoadingSurah, setIsLoadingSurah] = useState(false);
  const [surahError, setSurahError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const [selectedSourceId, setSelectedSourceId] = useState('ahsanul-bayaan');
  const [tafsirState, setTafsirState] = useState<{ key: string; items: TafsirEntry[]; error: string | null }>({
    key: '1:1',
    items: getTafsirForAyah(1, 1),
    error: null
  });
  const [isLoadingTafsir, setIsLoadingTafsir] = useState(false);

  const [bookmarked, setBookmarked] = useState(false);
  const [copied, setCopied] = useState(false);

  // Study note editor
  const [showNoteEditor, setShowNoteEditor] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteSaved, setNoteSaved] = useState(false);

  const surahMeta = getSurahByNumber(surahNumber) || SURAHS_DATA[0];
  const currentAyahObj = useMemo(
    () => ayahs.find((a) => a.ayah_number === selectedAyahNumber) || ayahs[0] || null,
    [ayahs, selectedAyahNumber]
  );

  const tafsirKey = `${surahNumber}:${selectedAyahNumber}`;
  const availableTafsirs = useMemo(() => {
    if (tafsirState.key === tafsirKey) return tafsirState.items;
    return getTafsirForAyah(surahNumber, selectedAyahNumber);
  }, [tafsirState, tafsirKey, surahNumber, selectedAyahNumber]);

  const activeTafsir = useMemo(
    () => availableTafsirs.find((entry) => entry.source_id === selectedSourceId) || availableTafsirs[0] || null,
    [availableTafsirs, selectedSourceId]
  );

  const relatedAyahs = useMemo(
    () => getRelatedAyahs(surahNumber, selectedAyahNumber),
    [surahNumber, selectedAyahNumber]
  );

  // Sync URL query params (?surah=&ayah=) cleanly after hydration without Suspense-blocking SSR
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const s = Number(params.get('surah'));
    const a = Number(params.get('ayah'));
    if (s >= 1 && s <= 114) {
      const clampedAyah = a >= 1 ? Math.min(a, getSurahByNumber(s)?.verses_count || 1) : 1;
      const timer = window.setTimeout(() => {
        if (s !== 1 && !PRELOADED_AYAHS[s]) {
          setIsLoadingSurah(true);
        }
        setSurahNumber(s);
        setSelectedAyahNumber(clampedAyah);
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, []);

  // Load Surah ayahs (with instant preloaded hit when available)
  useEffect(() => {
    let cancelled = false;
    const preloaded = PRELOADED_AYAHS[surahNumber];
    if (preloaded) {
      const timer = window.setTimeout(() => {
        if (!cancelled) {
          setAyahs(preloaded);
          setSurahError(null);
          setIsLoadingSurah(false);
        }
      }, 0);
      return () => {
        cancelled = true;
        window.clearTimeout(timer);
      };
    }

    getSurahAyahs(surahNumber)
      .then((data) => {
        if (cancelled) return;
        setAyahs(data);
        setSurahError(null);
        setIsLoadingSurah(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setAyahs([]);
        setSurahError(err instanceof Error ? err.message : 'Unable to load Surah verses.');
        setIsLoadingSurah(false);
      });

    return () => {
      cancelled = true;
    };
  }, [surahNumber, reloadToken]);

  // Fetch real source-attributed Tafsir commentary for selected Surah:Ayah
  useEffect(() => {
    let cancelled = false;
    const key = `${surahNumber}:${selectedAyahNumber}`;
    const timer = window.setTimeout(() => {
      setIsLoadingTafsir(true);
    }, 0);

    fetchTafsirForAyah(surahNumber, selectedAyahNumber)
      .then((items) => {
        if (cancelled) return;
        setTafsirState({
          key,
          items,
          error: items.length === 0 ? 'No tafsir entry is currently available for this ayah.' : null
        });
      })
      .catch(() => {
        if (cancelled) return;
        const localFallback = getTafsirForAyah(surahNumber, selectedAyahNumber);
        setTafsirState({
          key,
          items: localFallback,
          error: localFallback.length === 0 ? 'Failed to fetch tafsir. Check your connection and retry.' : null
        });
      })
      .finally(() => {
        if (!cancelled) setIsLoadingTafsir(false);
      });

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [surahNumber, selectedAyahNumber, reloadToken]);

  // Hydrate bookmark & note state for selected Ayah
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setBookmarked(isAyahBookmarked(surahNumber, selectedAyahNumber));
      const allNotes = getStoredNotes();
      const existing = allNotes.find((n) => n.surah_number === surahNumber && n.ayah_number === selectedAyahNumber);
      if (existing) {
        setNoteTitle(existing.title);
        setNoteContent(existing.content);
      } else {
        setNoteTitle(`Tafsir note · ${surahNumber}:${selectedAyahNumber}`);
        setNoteContent('');
      }
      setShowNoteEditor(false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [surahNumber, selectedAyahNumber]);

  const updateUrl = useCallback((s: number, a: number) => {
    if (typeof window !== 'undefined') {
      const nextUrl = `/tafsir?surah=${s}&ayah=${a}`;
      window.history.replaceState(null, '', nextUrl);
    }
  }, []);

  const handleSelectSurah = (newSurah: number) => {
    if (newSurah < 1 || newSurah > 114) return;
    if (!PRELOADED_AYAHS[newSurah]) {
      setIsLoadingSurah(true);
    }
    setSurahError(null);
    setSurahNumber(newSurah);
    setSelectedAyahNumber(1);
    updateUrl(newSurah, 1);
  };

  const handleSelectAyah = (newAyah: number) => {
    const max = surahMeta.verses_count;
    const clamped = Math.max(1, Math.min(newAyah, max));
    setSelectedAyahNumber(clamped);
    updateUrl(surahNumber, clamped);
  };

  const handlePrevAyah = () => {
    if (selectedAyahNumber > 1) {
      handleSelectAyah(selectedAyahNumber - 1);
    } else if (surahNumber > 1) {
      const prevSurah = getSurahByNumber(surahNumber - 1);
      const targetAyah = prevSurah?.verses_count || 1;
      if (!PRELOADED_AYAHS[surahNumber - 1]) setIsLoadingSurah(true);
      setSurahNumber(surahNumber - 1);
      setSelectedAyahNumber(targetAyah);
      updateUrl(surahNumber - 1, targetAyah);
    }
  };

  const handleNextAyah = () => {
    if (selectedAyahNumber < surahMeta.verses_count) {
      handleSelectAyah(selectedAyahNumber + 1);
    } else if (surahNumber < 114) {
      handleSelectSurah(surahNumber + 1);
    }
  };

  const handleRetry = () => {
    setSurahError(null);
    if (!PRELOADED_AYAHS[surahNumber]) setIsLoadingSurah(true);
    setReloadToken((n) => n + 1);
  };

  const handleAudioToggle = () => {
    const playingThis = isPlaying && currentSurah === surahNumber && playingAyahNum === selectedAyahNumber;
    if (playingThis) {
      pause();
    } else {
      playAyah(surahNumber, selectedAyahNumber);
    }
  };

  const handleBookmarkToggle = () => {
    saveBookmark({
      surah_number: surahNumber,
      ayah_number: selectedAyahNumber,
      note: `${surahMeta.name_en} ${surahNumber}:${selectedAyahNumber}`
    });
    setBookmarked((prev) => !prev);
  };

  const handleCopy = () => {
    if (!currentAyahObj) return;
    const text = [
      currentAyahObj.text_ar,
      currentAyahObj.translation_bn ? `বাংলা: ${currentAyahObj.translation_bn}` : '',
      currentAyahObj.translation_en ? `English: ${currentAyahObj.translation_en}` : '',
      activeTafsir ? `\n${activeTafsir.source_name} (${activeTafsir.author}):\n${activeTafsir.text}` : '',
      `— Quran [${surahNumber}:${selectedAyahNumber}]`
    ]
      .filter(Boolean)
      .join('\n\n');
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSaveNote = () => {
    if (!noteContent.trim()) return;
    saveNote({
      surah_number: surahNumber,
      ayah_number: selectedAyahNumber,
      title: noteTitle || `Note · ${surahNumber}:${selectedAyahNumber}`,
      content: noteContent.trim()
    });
    setNoteSaved(true);
    setTimeout(() => {
      setNoteSaved(false);
      setShowNoteEditor(false);
    }, 1200);
  };

  const isThisPlaying = isPlaying && currentSurah === surahNumber && playingAyahNum === selectedAyahNumber;

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-6 sm:py-8 pb-28 space-y-5">

      {/* Page Header */}
      <div className="rounded-2xl bg-[var(--card)] border border-[var(--border)] p-5 sm:p-6 space-y-2">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--primary-light)] text-[var(--primary)] text-xs font-semibold">
          <BookOpen className="w-3.5 h-3.5" />
          <span>{t('উৎস-ভিত্তিক তাফসীর', 'Source-Attributed Tafsir')}</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--foreground)]">
          {t('তাফসীরুল কুরআন — সূরা ও আয়াতভিত্তিক ব্যাখ্যা', 'Quran Tafsir Explorer')}
        </h1>
        <p className="text-xs sm:text-sm text-[var(--muted-foreground)] max-w-2xl leading-relaxed font-bangla">
          {t(
            'তাফসীর আহসানুল বায়ান (বাংলা), তাফসীর ইবনে কাসীর (ইংরেজি ও বাংলা) সরাসরি প্রামাণ্য উৎস থেকে প্রদর্শিত হয়। কোনো কাল্পনিক বা স্বয়ংক্রিয় ব্যাখ্যাকে মূল তাফসীর হিসেবে দেখানো হয় না।',
            'Read Tafsir Ahsanul Bayaan (Bangla) and Tafsir Ibn Kathir (English & Bangla) directly from attributed scholarly sources. Generated summaries are never presented as classical tafsir.'
          )}
        </p>
      </div>

      {/* Surah & Ayah Selector Bar */}
      <div className="rounded-2xl bg-[var(--card)] border border-[var(--border)] p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
        <div className="sm:col-span-5 space-y-1">
          <label htmlFor="tafsir-surah" className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)] block">
            {t('সূরা নির্বাচন', 'Surah')}
          </label>
          <select
            id="tafsir-surah"
            value={surahNumber}
            onChange={(e) => handleSelectSurah(Number(e.target.value))}
            className="w-full text-xs sm:text-sm font-medium p-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] outline-none focus:border-[var(--primary)]"
          >
            {SURAHS_DATA.map((s) => (
              <option key={s.number} value={s.number}>
                {s.number}. {language === 'bn' ? `${s.name_bn} (${s.name_en})` : `${s.name_en} (${s.name_bn})`} — {s.verses_count} ayah
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-3 space-y-1">
          <label htmlFor="tafsir-ayah" className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)] block">
            {t('আয়াত নির্বাচন', 'Ayah')}
          </label>
          <select
            id="tafsir-ayah"
            value={selectedAyahNumber}
            onChange={(e) => handleSelectAyah(Number(e.target.value))}
            className="w-full text-xs sm:text-sm font-medium p-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] outline-none focus:border-[var(--primary)]"
          >
            {Array.from({ length: surahMeta.verses_count }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {t(`আয়াত ${n}`, `Ayah ${n}`)} ({surahNumber}:{n})
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-4 flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrevAyah}
            disabled={surahNumber === 1 && selectedAyahNumber === 1}
            className="flex-1 py-2.5 px-3 rounded-xl border border-[var(--border)] bg-[var(--background)] hover:bg-[var(--muted)] disabled:opacity-40 text-xs font-semibold text-[var(--foreground)] flex items-center justify-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>{t('পূর্ববর্তী', 'Prev')}</span>
          </button>

          <button
            type="button"
            onClick={handleNextAyah}
            disabled={surahNumber === 114 && selectedAyahNumber === surahMeta.verses_count}
            className="flex-1 py-2.5 px-3 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] disabled:opacity-40 text-white text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
          >
            <span>{t('পরবর্তী', 'Next')}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Selected Ayah Display Card */}
      <section className="rounded-2xl bg-[var(--card)] border border-[var(--border)] overflow-hidden">
        <div className="px-5 py-3 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-[var(--primary-light)] text-[var(--primary)] text-xs font-semibold">
              {surahNumber}:{selectedAyahNumber}
            </span>
            <span className="text-xs font-semibold text-[var(--foreground)]">
              {language === 'bn' ? surahMeta.name_bn : surahMeta.name_en}
            </span>
            <span className="font-arabic text-sm text-[var(--muted-foreground)]">{surahMeta.name_ar}</span>
            <ProvenanceBadge kind="quran" compact className="hidden sm:inline-flex" />
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleAudioToggle}
              className="p-2 rounded-lg hover:bg-[var(--muted)] text-[var(--primary)] cursor-pointer"
              title={isThisPlaying ? 'Pause' : 'Play recitation'}
            >
              {isThisPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={handleBookmarkToggle}
              className={`p-2 rounded-lg hover:bg-[var(--muted)] cursor-pointer ${bookmarked ? 'text-[var(--primary)]' : 'text-[var(--muted-foreground)]'}`}
              title="Bookmark"
            >
              <Bookmark className="w-4 h-4" fill={bookmarked ? 'currentColor' : 'none'} />
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="p-2 rounded-lg hover:bg-[var(--muted)] text-[var(--muted-foreground)] cursor-pointer"
              title="Copy ayah & tafsir"
            >
              {copied ? <Check className="w-4 h-4 text-[var(--primary)]" /> : <Copy className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setShowNoteEditor((prev) => !prev)}
              className="p-2 rounded-lg hover:bg-[var(--muted)] text-[var(--muted-foreground)] cursor-pointer"
              title="Add personal note"
            >
              <FileText className="w-4 h-4" />
            </button>
            <Link
              href={`/read/${surahNumber}#ayah-${surahNumber}-${selectedAyahNumber}`}
              className="ml-1 px-2.5 py-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--muted)] text-[11px] font-medium text-[var(--foreground)] flex items-center gap-1"
            >
              <span className="hidden sm:inline">{t('রিডারে খুলুন', 'Reader')}</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
        </div>

        <div className="p-5 sm:p-7 space-y-4">
          {isLoadingSurah ? (
            <div className="py-10 flex flex-col items-center gap-2 text-xs text-[var(--muted-foreground)]">
              <Loader2 className="w-5 h-5 text-[var(--primary)] animate-spin" />
              <span>{t('আয়াত লোড হচ্ছে...', 'Loading ayah...')}</span>
            </div>
          ) : surahError ? (
            <div className="py-8 text-center space-y-2.5">
              <AlertCircle className="w-6 h-6 text-rose-500 mx-auto" />
              <p className="text-xs text-[var(--muted-foreground)]">{surahError}</p>
              <button
                type="button"
                onClick={handleRetry}
                className="px-4 py-1.5 rounded-xl bg-[var(--primary)] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{t('আবার চেষ্টা করুন', 'Retry')}</span>
              </button>
            </div>
          ) : currentAyahObj ? (
            <>
              <p className="font-arabic text-2xl sm:text-4xl text-[var(--foreground)] text-right leading-[2.3] select-text" dir="rtl">
                {currentAyahObj.text_ar}
              </p>

              <div className="space-y-2 pt-2 border-t border-[var(--border)]/60">
                <div className="pb-1">
                  <ProvenanceBadge kind="translation" compact />
                </div>
                {currentAyahObj.translation_bn && (
                  <p className="text-sm sm:text-base text-[var(--foreground)] font-bangla leading-relaxed">
                    {currentAyahObj.translation_bn}
                  </p>
                )}
                {currentAyahObj.translation_en && (
                  <p className="text-sm sm:text-base text-[var(--muted-foreground)] leading-relaxed">
                    {currentAyahObj.translation_en}
                  </p>
                )}
              </div>
            </>
          ) : (
            <p className="text-xs text-[var(--muted-foreground)] text-center py-6">
              {t('নির্বাচিত আয়াতটি পাওয়া যায়নি।', 'Selected ayah could not be found.')}
            </p>
          )}
        </div>

        {/* Inline Personal Note Editor */}
        {showNoteEditor && (
          <div className="px-5 sm:px-7 py-4 border-t border-[var(--border)] bg-[var(--muted)]/50 space-y-2.5">
            <input
              type="text"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder={t('নোটের শিরোনাম', 'Note title')}
              className="w-full text-xs font-medium p-2.5 rounded-xl border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] outline-none focus:border-[var(--primary)]"
            />
            <textarea
              rows={3}
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder={t('এই আয়াত সম্পর্কে আপনার ব্যক্তিগত উপলব্ধি লিখুন...', 'Write your reflection on this ayah...')}
              className="w-full text-xs p-2.5 rounded-xl border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] outline-none focus:border-[var(--primary)] font-bangla"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleSaveNote}
                className="px-4 py-1.5 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs font-semibold cursor-pointer"
              >
                {noteSaved ? t('সংরক্ষিত হয়েছে', 'Saved') : t('নোট সংরক্ষণ করুন', 'Save Note')}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Tafsir Source Selector & Commentary Card */}
      <section className="rounded-2xl bg-[var(--card)] border border-[var(--border)] overflow-hidden">
        {/* Source Tabs with real language badges */}
        <div className="p-4 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {TAFSIR_SOURCES.map((src) => {
              const isSelected = selectedSourceId === src.id;
              const isAvailable = availableTafsirs.some((e) => e.source_id === src.id);
              return (
                <button
                  key={src.id}
                  type="button"
                  onClick={() => setSelectedSourceId(src.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors flex items-center gap-1.5 cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                      : 'bg-[var(--background)] border-[var(--border)] text-[var(--foreground)] hover:border-[var(--primary)]/50'
                  }`}
                >
                  <span>{src.name}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                      isSelected ? 'bg-white/20 text-white' : 'bg-[var(--muted)] text-[var(--muted-foreground)]'
                    }`}
                  >
                    {src.language === 'bn' ? 'বাংলা' : 'EN'}
                  </span>
                  {!isAvailable && !isLoadingTafsir && (
                    <span className="text-[10px] opacity-60">•</span>
                  )}
                </button>
              );
            })}
          </div>

          <Link
            href={`/ai-study?surah=${surahNumber}&ayah=${selectedAyahNumber}`}
            className="px-2.5 py-1 rounded-full border border-dashed border-amber-400 bg-amber-50 text-amber-950 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-500/70 text-[11px] font-semibold hover:opacity-90 flex items-center gap-1 font-bangla"
          >
            <Sparkles className="w-3 h-3" />
            <span>{t('Alem Ai-কে প্রশ্ন (তাফসীর নয়)', 'Ask Alem Ai (AI)')}</span>
          </Link>
        </div>

        <div className="p-5 sm:p-7 space-y-5">
          {isLoadingTafsir && !activeTafsir ? (
            <div className="py-12 flex flex-col items-center gap-2 text-xs text-[var(--muted-foreground)]">
              <Loader2 className="w-5 h-5 text-[var(--primary)] animate-spin" />
              <span>{t('প্রামাণ্য তাফসীর লোড হচ্ছে...', 'Loading attributed tafsir...')}</span>
            </div>
          ) : activeTafsir ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border)]/70">
                <div>
                  <h2 className="text-base font-bold text-[var(--foreground)]">{activeTafsir.source_name}</h2>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    {t('লেখক / সংকলক:', 'Author / Attribution:')} {activeTafsir.author}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <ProvenanceBadge kind="tafsir" compact />
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[var(--primary-light)] text-[var(--primary)] font-semibold">
                    {activeTafsir.language === 'bn' ? 'বাংলা তাফসীর' : 'English Tafsir'}
                  </span>
                </div>
              </div>

              <div className="text-sm sm:text-base text-[var(--foreground)]/90 leading-relaxed whitespace-pre-line font-bangla">
                {activeTafsir.text}
              </div>

              {activeTafsir.asbab_al_nuzul && (
                <div className="p-4 rounded-xl bg-[var(--muted)] border border-[var(--border)] space-y-1">
                  <div className="text-xs font-semibold text-[var(--foreground)]">
                    {t('শানে নুযূল (নাযিলের প্রেক্ষাপট)', 'Context of Revelation (Asbab al-Nuzul)')}
                  </div>
                  <p className="text-xs sm:text-sm text-[var(--muted-foreground)] leading-relaxed font-bangla">
                    {activeTafsir.asbab_al_nuzul}
                  </p>
                </div>
              )}

              {activeTafsir.linguistic_notes && (
                <div className="p-4 rounded-xl bg-[var(--muted)] border border-[var(--border)] space-y-1">
                  <div className="text-xs font-semibold text-[var(--foreground)]">
                    {t('ভাষাগত ও ব্যাকরণিক নোট', 'Linguistic & Grammatical Notes')}
                  </div>
                  <p className="text-xs sm:text-sm text-[var(--muted-foreground)] leading-relaxed font-bangla">
                    {activeTafsir.linguistic_notes}
                  </p>
                </div>
              )}

              {activeTafsir.authentic_hadith_refs && activeTafsir.authentic_hadith_refs.length > 0 && (
                <div className="p-4 rounded-xl bg-[var(--primary-light)]/50 border border-[var(--primary)]/20 space-y-1.5">
                  <div className="text-xs font-semibold text-[var(--primary)]">
                    {t('সহীহ হাদিসের উদ্ধৃতি', 'Referenced Authentic Hadith')}
                  </div>
                  <ul className="space-y-1 text-xs sm:text-sm text-[var(--foreground)]/90">
                    {activeTafsir.authentic_hadith_refs.map((h, i) => (
                      <li key={i}>• {h}</li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          ) : (
            <div className="py-10 text-center space-y-3">
              <AlertCircle className="w-6 h-6 text-[var(--muted-foreground)] mx-auto" />
              <p className="text-sm font-medium text-[var(--foreground)]">
                {t('এই আয়াতের তাফসীর এখন পাওয়া যাচ্ছে না', 'Tafsir unavailable right now')}
              </p>
              <p className="text-xs text-[var(--muted-foreground)] max-w-md mx-auto">
                {tafsirState.error ||
                  t(
                    'অনুগ্রহ করে ইন্টারনেট সংযোগ পরীক্ষা করুন অথবা অন্য একটি তাফসীর উৎস নির্বাচন করুন।',
                    'Please check your internet connection or try selecting a different tafsir source.'
                  )}
              </p>
              <button
                type="button"
                onClick={handleRetry}
                className="px-4 py-2 rounded-xl bg-[var(--primary)] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{t('আবার চেষ্টা করুন', 'Retry')}</span>
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Curated Related Ayahs (only shown when real curated links exist) */}
      {relatedAyahs.length > 0 && (
        <section className="rounded-2xl bg-[var(--card)] border border-[var(--border)] p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--foreground)]">
            <Link2 className="w-4 h-4 text-[var(--primary)]" />
            <span>{t('প্রাসঙ্গিক আয়াতসমূহ', 'Curated Related Ayahs')} ({relatedAyahs.length})</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {relatedAyahs.map((rel, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl border border-[var(--border)] bg-[var(--background)] space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--primary)]">
                    {rel.surah_number}:{rel.ayah_number}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (!PRELOADED_AYAHS[rel.surah_number] && rel.surah_number !== surahNumber) {
                        setIsLoadingSurah(true);
                      }
                      setSurahNumber(rel.surah_number);
                      setSelectedAyahNumber(rel.ayah_number);
                      updateUrl(rel.surah_number, rel.ayah_number);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="text-[var(--primary)] hover:underline font-medium flex items-center gap-1 cursor-pointer"
                  >
                    <span>{t('তাফসীর দেখুন', 'Open Tafsir')}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
                <p className="font-arabic text-lg text-[var(--foreground)] text-right leading-relaxed" dir="rtl">
                  {rel.text_ar}
                </p>
                <p className="text-xs text-[var(--foreground)]/85 font-bangla">
                  {language === 'bn' ? rel.translation_bn : rel.translation_en}
                </p>
                <p className="text-[11px] text-[var(--muted-foreground)]">{rel.explanation}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
