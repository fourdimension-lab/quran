'use client';

import React, { useState, useEffect } from 'react';
import {
  Play,
  Pause,
  BookOpen,
  Bookmark,
  Copy,
  Check,
  Layers,
  ChevronUp,
  MoreHorizontal,
  Sparkles,
  Link2
} from 'lucide-react';
import { Ayah, QuranWord } from '@/types/quran';
import { useAudioPlayer } from '@/lib/audio/audio-player-context';
import { isAyahBookmarked, saveBookmark } from '@/lib/storage/user-storage';

interface AyahCardProps {
  ayah: Ayah;
  isSelected?: boolean;
  onToggleSelect?: (ayahNumber: number) => void;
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
  showEnglish,
  showBangla,
  showTransliteration,
  showWordByWord,
  isWordByWordActive = false,
  onToggleWordByWord,
  arabicFontSize,
  onSelectWord,
  onOpenTafsir,
  onOpenRelated,
  onAskAlemAi
}: AyahCardProps) {
  const { isPlaying, currentSurah, currentAyah, playAyah, pause } = useAudioPlayer();
  const [copied, setCopied] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [showMore, setShowMore] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setBookmarked(isAyahBookmarked(ayah.surah_number, ayah.ayah_number));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [ayah.surah_number, ayah.ayah_number]);

  const isCurrentPlaying = isPlaying && currentSurah === ayah.surah_number && currentAyah === ayah.ayah_number;
  const highlighted = isSelected || isCurrentPlaying;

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
    if (ayah.translation_en) parts.push(`"${ayah.translation_en}"`);
    if (ayah.translation_bn) parts.push(`"${ayah.translation_bn}"`);
    parts.push(`— Quran [${ayah.surah_number}:${ayah.ayah_number}]`);
    navigator.clipboard.writeText(parts.join('\n\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleToggleWordByWordClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onToggleWordByWord?.(ayah.ayah_number);
  };

  const toArabicDigits = (num: number) =>
    num.toString().replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);

  return (
    <article
      id={`ayah-${ayah.surah_number}-${ayah.ayah_number}`}
      onClick={() => onToggleSelect?.(ayah.ayah_number)}
      className={`group relative px-4 sm:px-7 py-5 sm:py-6 transition-colors cursor-pointer scroll-mt-20 ${
        highlighted
          ? 'bg-[var(--primary-light)]/45 dark:bg-[var(--primary-light)]/55'
          : 'hover:bg-[var(--muted)]/55'
      }`}
    >
      {/* Top Action Strip — clean checkmark badge & minimal inline actions */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold transition-colors ${
              highlighted
                ? 'bg-[var(--primary)] text-white'
                : 'bg-[var(--primary-light)] text-[var(--primary)]'
            }`}
          >
            {highlighted && <Check className="w-3 h-3 stroke-[2.5]" />}
            <span>{ayah.surah_number}:{ayah.ayah_number}</span>
          </span>

          {/* Action icons appear cleanly when hovered, selected, or playing */}
          <div
            className={`flex items-center gap-0.5 transition-opacity ${
              highlighted || showMore ? 'opacity-100' : 'opacity-70 sm:opacity-0 sm:group-hover:opacity-100'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={handleCopy}
              className="p-1.5 rounded-lg hover:bg-[var(--card)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors cursor-pointer"
              title="Copy verse"
              aria-label="Copy verse"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[var(--primary)]" /> : <Copy className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={handleAudioToggle}
              className={`p-1.5 rounded-lg hover:bg-[var(--card)] transition-colors cursor-pointer ${
                isCurrentPlaying ? 'text-[var(--primary)]' : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              }`}
              title={isCurrentPlaying ? 'Pause' : 'Play recitation'}
              aria-label={isCurrentPlaying ? 'Pause' : 'Play recitation'}
            >
              {isCurrentPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={handleBookmarkToggle}
              className={`p-1.5 rounded-lg hover:bg-[var(--card)] transition-colors cursor-pointer ${
                bookmarked ? 'text-[var(--primary)]' : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              }`}
              title={bookmarked ? 'Bookmarked' : 'Bookmark verse'}
              aria-label="Bookmark verse"
            >
              <Bookmark className="w-3.5 h-3.5" fill={bookmarked ? 'currentColor' : 'none'} />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowMore((prev) => !prev)}
                className="p-1.5 rounded-lg hover:bg-[var(--card)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors cursor-pointer"
                title="More actions"
                aria-label="More actions"
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>

              {showMore && (
                <div className="absolute left-0 top-full mt-1 w-44 p-1 rounded-xl bg-[var(--card)] border border-[var(--border)] shadow-lg z-20 text-xs">
                  {showWordByWord && ayah.words && ayah.words.length > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        handleToggleWordByWordClick(e);
                        setShowMore(false);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[var(--muted)] text-[var(--foreground)] text-left cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5 text-[var(--primary)]" />
                      <span>{isWordByWordActive ? 'Hide words' : 'Word-by-word'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onOpenTafsir(ayah);
                      setShowMore(false);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[var(--muted)] text-[var(--foreground)] text-left cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[var(--primary)]" />
                    <span>Read Tafsir</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onOpenRelated(ayah);
                      setShowMore(false);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[var(--muted)] text-[var(--foreground)] text-left cursor-pointer"
                  >
                    <Link2 className="w-3.5 h-3.5 text-[var(--primary)]" />
                    <span>Related Ayahs</span>
                  </button>
                  {onAskAlemAi && (
                    <button
                      type="button"
                      onClick={() => {
                        onAskAlemAi(ayah);
                        setShowMore(false);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[var(--muted)] text-[var(--foreground)] text-left cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[var(--primary)]" />
                      <span>Ask Alem Ai</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-[var(--muted-foreground)]">
          {ayah.sajdah && (
            <span className="px-2 py-0.5 rounded-full bg-[var(--gold-light)] text-[var(--gold-foreground)] font-semibold text-[10px]">
              Sajdah
            </span>
          )}
          <span className="hidden sm:inline">Juz {ayah.juz} · Page {ayah.page}</span>
        </div>
      </div>

      {/* Sacred Arabic Scripture */}
      <div className="text-right py-1 select-text" dir="rtl">
        <p
          className="font-arabic text-[var(--foreground)] tracking-normal leading-[2.35]"
          style={{ fontSize: `${arabicFontSize}px` }}
        >
          {ayah.text_ar}{' '}
          <span className="inline-flex items-center justify-center text-[0.6em] text-[var(--muted-foreground)] font-sans align-middle mr-1.5 w-7 h-7 rounded-full border border-[var(--border)] select-none">
            {toArabicDigits(ayah.ayah_number)}
          </span>
        </p>
      </div>

      {/* Inline Word-by-Word Breakdown (expanded for active Ayah only) */}
      {isWordByWordActive && ayah.words && ayah.words.length > 0 && (
        <div
          className="my-4 p-4 rounded-2xl bg-[var(--background)] border border-[var(--border)] space-y-3"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[var(--foreground)] flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[var(--primary)]" />
              <span>Word-by-Word · {ayah.words.length} words</span>
            </span>
            <button
              type="button"
              onClick={handleToggleWordByWordClick}
              className="text-[var(--muted-foreground)] hover:text-[var(--foreground)] flex items-center gap-1 cursor-pointer"
            >
              <span>Collapse</span>
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex flex-wrap flex-row-reverse gap-2" dir="rtl">
            {ayah.words.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => onSelectWord(w)}
                className="flex flex-col items-center justify-between p-2.5 rounded-xl bg-[var(--card)] border border-[var(--border)] hover:border-[var(--primary)] transition-colors min-w-[78px] max-w-[140px] text-center cursor-pointer"
              >
                <span className="font-arabic text-xl text-[var(--foreground)] leading-relaxed">
                  {w.arabic}
                </span>
                {w.transliteration && (
                  <span className="text-[10px] text-[var(--muted-foreground)] italic truncate w-full" dir="ltr">
                    {w.transliteration}
                  </span>
                )}
                <span className="text-[11px] font-medium text-[var(--foreground)] mt-1 font-bangla" dir="ltr">
                  {w.translation_bn || w.translation_en}
                </span>
                {w.translation_en && w.translation_bn && w.translation_bn !== w.translation_en && (
                  <span className="text-[10px] text-[var(--muted-foreground)] line-clamp-1" dir="ltr">
                    {w.translation_en}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Transliteration */}
      {showTransliteration && ayah.transliteration && (
        <p className="mt-2 text-xs sm:text-sm text-[var(--primary)]/85 italic leading-relaxed">
          {ayah.transliteration}
        </p>
      )}

      {/* Clean Translations */}
      <div className="mt-2.5 space-y-1.5 text-left">
        {showEnglish && ayah.translation_en && (
          <p className="text-sm sm:text-[15px] text-[var(--foreground)]/80 leading-relaxed">
            {ayah.translation_en}
          </p>
        )}
        {showBangla && ayah.translation_bn && (
          <p className="text-sm sm:text-[15px] text-[var(--foreground)]/85 font-bangla leading-relaxed">
            {ayah.translation_bn}
          </p>
        )}
      </div>

      {/* Subtle footer shortcuts */}
      <div
        className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-[var(--muted-foreground)]"
        onClick={(e) => e.stopPropagation()}
      >
        {showWordByWord && ayah.words && ayah.words.length > 0 && (
          <button
            type="button"
            onClick={handleToggleWordByWordClick}
            className="hover:text-[var(--primary)] font-medium transition-colors cursor-pointer"
          >
            {isWordByWordActive ? 'Hide word-by-word' : 'Word-by-word'}
          </button>
        )}
        <button
          type="button"
          onClick={() => onOpenTafsir(ayah)}
          className="hover:text-[var(--primary)] font-medium transition-colors cursor-pointer"
        >
          Tafsir
        </button>
        {onAskAlemAi && (
          <button
            type="button"
            onClick={() => onAskAlemAi(ayah)}
            className="hover:text-[var(--primary)] font-medium transition-colors cursor-pointer"
          >
            Ask Alem Ai
          </button>
        )}
      </div>
    </article>
  );
}
