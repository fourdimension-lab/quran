'use client';

import React, { useState, useEffect } from 'react';
import {
  Play,
  Pause,
  BookOpen,
  Bookmark,
  Copy,
  Check,
  Sparkles,
  Layers
} from 'lucide-react';
import { Ayah, QuranWord } from '@/types/quran';
import { useAudioPlayer } from '@/lib/audio/audio-player-context';
import { isAyahBookmarked, saveBookmark } from '@/lib/storage/user-storage';
import { useLanguage } from '@/lib/language/language-context';

interface AyahCardProps {
  ayah: Ayah;
  isSelected?: boolean;
  onToggleSelect?: (ayahNumber: number) => void;
  focusMode?: boolean;
  showEnglish: boolean;
  showBangla: boolean;
  showTransliteration: boolean;
  showWordByWord: boolean;
  isWordByWordActive?: boolean;
  onToggleWordByWord?: (ayahNumber: number) => void;
  arabicFontSize: number;
  onSelectWord: (word: QuranWord) => void;
  onOpenTafsir: (ayah: Ayah) => void;
  onOpenRelated: (ayah: Ayah) => void;
  onAskAlemAi?: (ayah: Ayah) => void;
}

export function AyahCard({
  ayah,
  isSelected = false,
  onToggleSelect,
  focusMode = false,
  showEnglish,
  showBangla,
  showTransliteration,
  showWordByWord,
  isWordByWordActive = false,
  onToggleWordByWord,
  arabicFontSize,
  onSelectWord,
  onOpenTafsir,
  onAskAlemAi
}: AyahCardProps) {
  const { t } = useLanguage();
  const { isPlaying, currentSurah, currentAyah, playAyah, pause } = useAudioPlayer();
  const [copied, setCopied] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setBookmarked(isAyahBookmarked(ayah.surah_number, ayah.ayah_number));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [ayah.surah_number, ayah.ayah_number]);

  const isCurrentPlaying = isPlaying && currentSurah === ayah.surah_number && currentAyah === ayah.ayah_number;

  const handleAudioToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isCurrentPlaying) {
      pause();
    } else {
      playAyah(ayah.surah_number, ayah.ayah_number);
    }
  };

  const handleBookmarkToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    saveBookmark({
      surah_number: ayah.surah_number,
      ayah_number: ayah.ayah_number,
      note: `Ayah ${ayah.surah_number}:${ayah.ayah_number}`
    });
    setBookmarked((prev) => !prev);
  };

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    const parts = [ayah.text_ar];
    if (ayah.translation_bn) parts.push(`"${ayah.translation_bn}"`);
    if (ayah.translation_en) parts.push(`"${ayah.translation_en}"`);
    parts.push(`— Quran [${ayah.surah_number}:${ayah.ayah_number}]`);
    navigator.clipboard.writeText(parts.join('\n\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const toArabicDigits = (num: number) =>
    num.toString().replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);

  // Pure Hifz Focus Mode — hides everything except sacred Arabic script
  if (focusMode) {
    return (
      <article
        id={`ayah-${ayah.surah_number}-${ayah.ayah_number}`}
        className={`px-5 sm:px-10 py-6 sm:py-8 text-right transition-colors scroll-mt-24 ${
          isCurrentPlaying ? 'bg-[var(--gold-light)]/75 border-l-4 border-[var(--gold)]' : ''
        }`}
        dir="rtl"
      >
        <p
          className="font-arabic text-[var(--foreground)] leading-[2.4] select-text"
          style={{ fontSize: `${Math.max(arabicFontSize, 32)}px` }}
        >
          {ayah.text_ar}{' '}
          <span className="inline-flex items-center justify-center text-[0.55em] text-[var(--gold-dark)] dark:text-[var(--gold)] font-sans align-middle mr-2 w-8 h-8 rounded-full border border-[var(--gold)]/50 select-none">
            {toArabicDigits(ayah.ayah_number)}
          </span>
        </p>
      </article>
    );
  }

  return (
    <article
      id={`ayah-${ayah.surah_number}-${ayah.ayah_number}`}
      onClick={() => onToggleSelect?.(ayah.ayah_number)}
      className={`group relative px-5 sm:px-8 py-6 sm:py-8 transition-colors cursor-pointer scroll-mt-24 ${
        isCurrentPlaying
          ? 'bg-[var(--gold-light)]/70 dark:bg-[var(--gold-light)] border-l-4 border-[var(--gold)]'
          : isSelected
            ? 'bg-[var(--primary-light)]/55 border-l-4 border-[var(--primary)]'
            : 'hover:bg-[var(--muted)]/45 border-l-4 border-transparent'
      }`}
    >
      {/* Clean top metadata + Ayah actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
              isCurrentPlaying
                ? 'bg-[var(--gold)] text-[#0b3d2e]'
                : isSelected
                  ? 'bg-[var(--primary)] text-white'
                  : 'bg-[var(--primary-light)] text-[var(--primary)]'
            }`}
          >
            {(isSelected || isCurrentPlaying) && <Check className="w-3 h-3 stroke-[2.5]" />}
            <span>{ayah.surah_number}:{ayah.ayah_number}</span>
          </span>
          {ayah.sajdah && (
            <span className="px-2 py-0.5 rounded-full bg-[var(--gold-light)] text-[var(--gold-foreground)] font-semibold text-[10px]">
              সিজদাহ
            </span>
          )}
        </div>

        {/* Clean inline actions: Play | Tafsir | Bookmark | Copy | Alem Ai */}
        <div
          className={`flex items-center gap-1 text-[11px] transition-opacity ${
            isCurrentPlaying || isSelected ? 'opacity-100' : 'opacity-85 sm:opacity-0 sm:group-hover:opacity-100'
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={handleAudioToggle}
            className={`p-1.5 rounded-lg hover:bg-[var(--card)] transition-colors cursor-pointer ${
              isCurrentPlaying ? 'text-[var(--gold-dark)] dark:text-[var(--gold)]' : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
            }`}
            title={isCurrentPlaying ? 'Pause' : 'Play'}
            aria-label="Play Ayah"
          >
            {isCurrentPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => onOpenTafsir(ayah)}
            className="p-1.5 rounded-lg hover:bg-[var(--card)] text-[var(--muted-foreground)] hover:text-[var(--primary)] transition-colors cursor-pointer"
            title={t('তাফসীর', 'Tafsir')}
            aria-label="Open Tafsir"
          >
            <BookOpen className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleBookmarkToggle}
            className={`p-1.5 rounded-lg hover:bg-[var(--card)] transition-colors cursor-pointer ${
              bookmarked ? 'text-[var(--primary)]' : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
            }`}
            title={bookmarked ? 'Bookmarked' : 'Bookmark'}
            aria-label="Bookmark Ayah"
          >
            <Bookmark className="w-3.5 h-3.5" fill={bookmarked ? 'currentColor' : 'none'} />
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="p-1.5 rounded-lg hover:bg-[var(--card)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors cursor-pointer"
            title="Copy"
            aria-label="Copy Ayah"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[var(--primary)]" /> : <Copy className="w-3.5 h-3.5" />}
          </button>

          {onAskAlemAi && (
            <button
              type="button"
              onClick={() => onAskAlemAi(ayah)}
              className="px-2 py-1 rounded-lg bg-[var(--primary-light)] hover:bg-[var(--primary)] hover:text-white text-[var(--primary)] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
              title="Ask Alem Ai about this Ayah"
            >
              <Sparkles className="w-3 h-3" />
              <span className="hidden sm:inline">Alem Ai</span>
            </button>
          )}
        </div>
      </div>

      {/* Huge Sacred Arabic Text — Tap any word for instant meaning, root & grammar sheet */}
      <div className="text-right py-2 select-text" dir="rtl">
        {ayah.words && ayah.words.length > 0 ? (
          <p
            className="font-arabic text-[var(--foreground)] leading-[2.35]"
            style={{ fontSize: `${arabicFontSize}px` }}
          >
            {ayah.words.map((w) => (
              <span
                key={w.id}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectWord(w);
                }}
                title={`${w.translation_bn || w.translation_en} (tap for root & grammar)`}
                className="inline-block rounded-lg px-1 transition-colors hover:bg-[var(--gold-light)] hover:text-[var(--primary)] cursor-pointer"
              >
                {w.arabic}
              </span>
            ))}{' '}
            <span className="inline-flex items-center justify-center text-[0.55em] text-[var(--gold-dark)] dark:text-[var(--gold)] font-sans align-middle mr-1.5 w-7 h-7 rounded-full border border-[var(--gold)]/55 select-none">
              {toArabicDigits(ayah.ayah_number)}
            </span>
          </p>
        ) : (
          <p
            className="font-arabic text-[var(--foreground)] leading-[2.35]"
            style={{ fontSize: `${arabicFontSize}px` }}
          >
            {ayah.text_ar}{' '}
            <span className="inline-flex items-center justify-center text-[0.55em] text-[var(--gold-dark)] dark:text-[var(--gold)] font-sans align-middle mr-1.5 w-7 h-7 rounded-full border border-[var(--gold)]/55 select-none">
              {toArabicDigits(ayah.ayah_number)}
            </span>
          </p>
        )}
      </div>

      {/* Optional inline word-by-word breakdown (only when explicitly expanded on /word-by-word) */}
      {isWordByWordActive && ayah.words && ayah.words.length > 0 && (
        <div
          className="my-4 p-4 rounded-2xl bg-[var(--background)] border border-[var(--border)] flex flex-wrap flex-row-reverse gap-2"
          dir="rtl"
          onClick={(e) => e.stopPropagation()}
        >
          {ayah.words.map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={() => onSelectWord(w)}
              className="flex flex-col items-center p-2.5 rounded-xl bg-[var(--card)] border border-[var(--border)] hover:border-[var(--gold)] min-w-[80px] text-center cursor-pointer transition-colors"
            >
              <span className="font-arabic text-xl text-[var(--foreground)] leading-relaxed">{w.arabic}</span>
              <span className="text-[11px] font-medium text-[var(--foreground)] font-bangla mt-1" dir="ltr">
                {w.translation_bn || w.translation_en}
              </span>
              {w.translation_en && w.translation_bn && w.translation_bn !== w.translation_en && (
                <span className="text-[10px] text-[var(--muted-foreground)]" dir="ltr">{w.translation_en}</span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Transliteration */}
      {showTransliteration && ayah.transliteration && (
        <p className="mt-2 text-xs sm:text-sm text-[var(--gold-dark)] dark:text-[var(--gold)] italic leading-relaxed">
          {ayah.transliteration}
        </p>
      )}

      {/* Respectful Noto Serif Bengali Translation + Small Grey English */}
      {(showBangla || showEnglish) && (
        <div className="mt-3 space-y-2 text-left">
          {showBangla && ayah.translation_bn && (
            <p className="text-[15px] sm:text-[17px] text-[var(--foreground)] font-bangla-serif leading-[1.85]">
              {ayah.translation_bn}
            </p>
          )}
          {showEnglish && ayah.translation_en && (
            <p className="text-xs sm:text-[13px] text-[var(--muted-foreground)] leading-relaxed">
              {ayah.translation_en}
            </p>
          )}
        </div>
      )}

      {/* Subtle Word-by-word expand trigger if toggled on */}
      {showWordByWord && ayah.words && ayah.words.length > 0 && (
        <div className="mt-3" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => onToggleWordByWord?.(ayah.ayah_number)}
            className="text-[11px] font-medium text-[var(--muted-foreground)] hover:text-[var(--primary)] inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            <Layers className="w-3 h-3" />
            <span>{isWordByWordActive ? t('শব্দার্থ বন্ধ করুন', 'Hide word list') : t('শব্দে শব্দে দেখুন', 'Show word list')}</span>
          </button>
        </div>
      )}
    </article>
  );
}
