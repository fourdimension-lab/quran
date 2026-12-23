'use client';

import React, { useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Repeat,
  Volume2,
  ChevronUp,
  X,
  Gauge,
  BookOpen,
  Loader2,
  AlertCircle,
  Radio
} from 'lucide-react';
import { useAudioPlayer } from '@/lib/audio/audio-player-context';
import { useAzanPlayer } from '@/lib/audio/azan-player-context';
import { RECITERS_DATA } from '@/lib/quran-data/reciters';
import { getSurahByNumber } from '@/lib/quran-data/surahs';
import { useLanguage } from '@/lib/language/language-context';

export function PersistentAudioBar() {
  const { language } = useLanguage();
  const {
    isPlaying,
    isBuffering,
    audioError,
    currentSurah,
    currentAyah,
    reciterId,
    playbackRate,
    currentTime,
    duration,
    repeatMode,
    playAyah,
    togglePlay,
    nextAyah,
    previousAyah,
    seek,
    setReciter,
    setSpeed,
    setRepeat
  } = useAudioPlayer();

  const azan = useAzanPlayer();

  const [showReciterList, setShowReciterList] = useState(false);
  const [showAyahJumper, setShowAyahJumper] = useState(false);
  const [jumpInput, setJumpInput] = useState('');

  const surahMeta = getSurahByNumber(currentSurah);
  const activeReciter = RECITERS_DATA.find((r) => r.id === reciterId) || RECITERS_DATA[0];

  const formatTime = (sec: number) => {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const mins = Math.floor(sec / 60);
    const secs = Math.floor(sec % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  // Sticky Mini Adhan Player whenever user has an active Adhan session (and Quran recitation isn't playing)
  if (azan.hasActiveSession && !isPlaying) {
    return (
      <div className="fixed bottom-14 lg:bottom-0 left-0 right-0 z-35 bg-[#0b3d2e] text-[#fdf8ee] border-t border-[#c9a86a]/40 shadow-lg">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 py-2 flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-[#c9a86a]/20 border border-[#c9a86a]/50 text-[#c9a86a] flex items-center justify-center shrink-0">
            <Radio className="w-4 h-4" />
          </div>

          <div className="min-w-0 sm:w-52">
            <div className="text-xs font-semibold truncate font-bangla">
              {language === 'bn' ? azan.activeTrack.title_bn : azan.activeTrack.title_en}
            </div>
            <div className="text-[10px] text-[#e7cf9a] truncate">
              {language === 'bn' ? azan.activeTrack.artist_bn : azan.activeTrack.artist_en}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={azan.prevTrack}
              className="p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Previous Adhan"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={azan.togglePlay}
              className="w-8 h-8 rounded-full bg-[#c9a86a] hover:bg-[#d8bc82] text-[#0b3d2e] flex items-center justify-center transition-colors cursor-pointer"
              aria-label={azan.isPlaying ? 'Pause Adhan' : 'Play Adhan'}
            >
              {azan.isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current translate-x-[1px]" />}
            </button>
            <button
              type="button"
              onClick={azan.nextTrack}
              className="p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Next Adhan"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 hidden sm:flex items-center gap-2 text-[10px] font-mono text-[#fdf8ee]/75 min-w-0">
            <span>{formatTime(azan.currentTime)}</span>
            <input
              type="range"
              min={0}
              max={azan.duration || 100}
              value={azan.currentTime}
              onChange={(e) => azan.seek(Number(e.target.value))}
              aria-label="Seek Adhan"
              className="w-full h-1 bg-white/20 rounded-lg appearance-none cursor-pointer accent-[#c9a86a]"
            />
            <span>{azan.duration > 0 ? formatTime(azan.duration) : azan.activeTrack.duration}</span>
          </div>

          <button
            type="button"
            onClick={azan.dismissMiniPlayer}
            className="p-1.5 rounded-lg hover:bg-white/10 text-[#fdf8ee]/75 hover:text-white cursor-pointer shrink-0 ml-auto"
            aria-label="Close Adhan player"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  const handleRepeatCycle = () => {
    if (repeatMode === 'none') setRepeat('single');
    else if (repeatMode === 'single') setRepeat('surah');
    else setRepeat('none');
  };

  const handleSpeedCycle = () => {
    if (playbackRate === 1) setSpeed(1.25);
    else if (playbackRate === 1.25) setSpeed(1.5);
    else if (playbackRate === 1.5) setSpeed(0.75);
    else setSpeed(1);
  };

  return (
    <div className="fixed bottom-14 lg:bottom-0 left-0 right-0 z-35 nav-glass border-t border-[var(--border)] transition-colors">
      {/* Compact Ayah Jumper Popover */}
      {showAyahJumper && (
        <div className="absolute left-3 sm:left-6 bottom-full mb-2 w-72 sm:w-80 p-4 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-xl space-y-3 z-50">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--foreground)]">
              Jump to Ayah ({surahMeta?.name_en})
            </span>
            <button
              onClick={() => setShowAyahJumper(false)}
              className="p-1 rounded-lg hover:bg-[var(--muted)] text-[var(--muted-foreground)] cursor-pointer"
              aria-label="Close jumper"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-2.5 rounded-xl bg-[var(--gold-light)] text-[var(--gold-foreground)] flex items-center gap-2.5 text-xs font-semibold">
            <BookOpen className="w-4 h-4 shrink-0" />
            <span className="truncate">
              {currentSurah}:{currentAyah} — {surahMeta?.name_en} ({surahMeta?.name_ar})
            </span>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const num = parseInt(jumpInput, 10);
              if (!isNaN(num) && surahMeta) {
                const clamped = Math.max(1, Math.min(num, surahMeta.verses_count));
                playAyah(currentSurah, clamped);
                setShowAyahJumper(false);
                setJumpInput('');
              }
            }}
            className="flex gap-2"
          >
            <input
              type="number"
              min={1}
              max={surahMeta?.verses_count || 1}
              value={jumpInput}
              onChange={(e) => setJumpInput(e.target.value)}
              placeholder={`1 – ${surahMeta?.verses_count || 7}`}
              className="flex-1 px-3 py-1.5 text-xs rounded-xl border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] outline-none focus:border-[var(--primary)]"
            />
            <button
              type="submit"
              className="px-3.5 py-1.5 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white font-semibold text-xs cursor-pointer"
            >
              Go
            </button>
          </form>

          <div className="max-h-36 overflow-y-auto grid grid-cols-6 gap-1.5">
            {Array.from({ length: surahMeta?.verses_count || 7 }, (_, i) => i + 1).map((vNum) => (
              <button
                key={vNum}
                onClick={() => {
                  playAyah(currentSurah, vNum);
                  setShowAyahJumper(false);
                }}
                className={`h-7 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  currentAyah === vNum
                    ? 'bg-[var(--primary)] text-white'
                    : 'bg-[var(--muted)] hover:bg-[var(--gold-light)] text-[var(--foreground)]'
                }`}
              >
                {vNum}
              </button>
            ))}
          </div>
        </div>
      )}

      {audioError && (
        <div className="px-4 py-1 bg-rose-50 dark:bg-rose-950/60 border-b border-rose-200 dark:border-rose-900 text-[11px] text-rose-700 dark:text-rose-200 flex items-center justify-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{audioError}</span>
        </div>
      )}

      <div className="max-w-[1440px] mx-auto px-3 sm:px-5 py-1.5 flex items-center gap-3">
        <button
          onClick={() => setShowAyahJumper((prev) => !prev)}
          className="px-2.5 h-8 rounded-xl bg-[var(--gold-light)] text-[var(--gold-foreground)] hover:bg-[var(--primary)] hover:text-white flex items-center justify-center font-semibold text-xs shrink-0 transition-colors cursor-pointer"
          title="Jump to any Ayah in this Surah"
        >
          {currentSurah}:{currentAyah}
        </button>

        <div className="min-w-0 hidden sm:block sm:w-44">
          <div className="text-xs font-semibold text-[var(--foreground)] truncate">
            {surahMeta?.name_en}
          </div>
          <div className="text-[11px] text-[var(--muted-foreground)] truncate">
            {activeReciter.name}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={previousAyah}
            className="p-1.5 rounded-lg hover:bg-[var(--muted)] text-[var(--foreground)] transition-colors cursor-pointer"
            aria-label="Previous Ayah"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={togglePlay}
            className="w-8 h-8 rounded-full bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white flex items-center justify-center transition-colors cursor-pointer"
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isBuffering ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-3.5 h-3.5" />
            ) : (
              <Play className="w-3.5 h-3.5 translate-x-[1px]" />
            )}
          </button>

          <button
            onClick={nextAyah}
            className="p-1.5 rounded-lg hover:bg-[var(--muted)] text-[var(--foreground)] transition-colors cursor-pointer"
            aria-label="Next Ayah"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 flex items-center gap-2 text-[10px] font-mono text-[var(--muted-foreground)] min-w-0">
          <span className="hidden xs:inline">{formatTime(currentTime)}</span>
          <input
            type="range"
            min={0}
            max={duration || 100}
            value={currentTime}
            onChange={(e) => seek(Number(e.target.value))}
            aria-label="Seek audio"
            className="w-full h-1 bg-[var(--border)] rounded-lg appearance-none cursor-pointer accent-[var(--gold)]"
          />
          <span className="hidden xs:inline">{formatTime(duration)}</span>
        </div>

        <div className="flex items-center gap-1 text-xs shrink-0">
          <button
            onClick={handleSpeedCycle}
            className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--border)] hover:bg-[var(--muted)] font-mono text-[11px] text-[var(--foreground)] cursor-pointer"
            title="Playback speed"
          >
            <Gauge className="w-3 h-3 text-[var(--primary)]" />
            <span>{playbackRate}x</span>
          </button>

          <button
            onClick={handleRepeatCycle}
            className={`px-2 py-1 rounded-lg border transition-colors flex items-center gap-1 cursor-pointer ${
              repeatMode !== 'none'
                ? 'bg-[var(--gold-light)] text-[var(--gold-foreground)] border-[var(--gold)]/40'
                : 'border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--muted)]'
            }`}
            title={`Repeat: ${repeatMode}`}
          >
            <Repeat className="w-3.5 h-3.5" />
            {repeatMode === 'single' && <span className="text-[9px] font-bold">1</span>}
            {repeatMode === 'surah' && <span className="text-[9px] font-bold">All</span>}
          </button>

          <div className="relative">
            <button
              onClick={() => setShowReciterList((prev) => !prev)}
              className="hidden md:flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border)] hover:bg-[var(--muted)] text-[11px] text-[var(--foreground)] cursor-pointer"
            >
              <Volume2 className="w-3 h-3 text-[var(--primary)]" />
              <span className="truncate max-w-[90px]">{activeReciter.name.split(' ')[0]}</span>
              <ChevronUp className="w-3 h-3 opacity-60" />
            </button>

            {showReciterList && (
              <div className="absolute right-0 bottom-full mb-2 w-64 p-1.5 bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-xl space-y-0.5 z-50">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)] px-2.5 py-1">
                  Select Reciter
                </div>
                {RECITERS_DATA.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => {
                      setReciter(r.id);
                      setShowReciterList(false);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between cursor-pointer ${
                      r.id === reciterId
                        ? 'bg-[var(--primary-light)] text-[var(--primary)] font-semibold'
                        : 'hover:bg-[var(--muted)] text-[var(--foreground)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate">{r.name}</div>
                      <div className="text-[10px] text-[var(--muted-foreground)]">{r.bitrate}</div>
                    </div>
                    <span className="font-arabic text-sm shrink-0">{r.name_ar}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
