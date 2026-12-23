'use client';

import React, { useState } from 'react';
import {
  Play,
  Pause,
  Volume2,
  Volume1,
  VolumeX,
  RotateCcw,
  SkipBack,
  SkipForward,
  BookOpen,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Loader2,
  AlertCircle,
  Radio,
  MapPin
} from 'lucide-react';
import { useLanguage } from '@/lib/language/language-context';
import { useAzanPlayer, AZAN_COLLECTION } from '@/lib/audio/azan-player-context';

export type { AzanTrack } from '@/lib/audio/azan-player-context';
export { AZAN_COLLECTION } from '@/lib/audio/azan-player-context';

const WAVE_HEIGHTS = [30, 58, 92, 46, 100, 74, 38, 86, 62, 95, 44, 78, 52, 88, 36, 68, 94, 50, 72, 40];

export function AzanPlayerSection() {
  const { language, t } = useLanguage();
  const isBn = language === 'bn';
  const {
    activeTrack,
    isPlaying,
    isBuffering,
    audioError,
    currentTime,
    duration,
    isMuted,
    volume,
    selectTrack,
    togglePlay,
    seek,
    setVolume,
    toggleMute,
    restart,
    nextTrack,
    prevTrack
  } = useAzanPlayer();

  const [showAzanDua, setShowAzanDua] = useState(false);
  const [showWords, setShowWords] = useState(false);

  const formatTime = (secs: number) => {
    if (!Number.isFinite(secs) || secs < 0) return '00:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const progressPct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  return (
    <section id="azan" className="scroll-mt-20 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">

      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--gold-dark)] dark:text-[var(--gold)] font-bangla">
            <Radio className="w-3.5 h-3.5" />
            <span>{t('ঐতিহ্যবাহী আযান সংগ্রহ', 'Adhan Collection')}</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-[var(--foreground)] tracking-tight font-bangla">
            {t('বিশ্ববিখ্যাত ৭টি সুমধুর আযান', '7 Sacred Calls to Prayer')}
          </h2>
          <p className="text-xs sm:text-sm text-[var(--muted-foreground)] font-bangla">
            {t(
              'বাংলাদেশ টেলিভিশন, মক্কা, মদীনা, আল-আকসা, ফজর, কায়রো ও ইস্তাম্বুলের ঐতিহ্যবাহী রেকর্ডিং।',
              'BTV Bangladesh, Makkah, Madinah, Al-Aqsa, Fajr Special, Cairo & Istanbul.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowWords((prev) => !prev)}
            className="px-3.5 py-2 rounded-full border border-[var(--border)] bg-[var(--card)] hover:border-[var(--gold)] text-xs font-medium text-[var(--foreground)] flex items-center gap-1.5 cursor-pointer transition-colors font-bangla"
          >
            <BookOpen className="w-3.5 h-3.5 text-[var(--gold-dark)] dark:text-[var(--gold)]" />
            <span>{t('আযানের শব্দার্থ', 'Words')}</span>
            {showWords ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setShowAzanDua((prev) => !prev)}
            className="px-3.5 py-2 rounded-full border border-[var(--border)] bg-[var(--card)] hover:border-[var(--gold)] text-xs font-medium text-[var(--foreground)] flex items-center gap-1.5 cursor-pointer transition-colors font-bangla"
          >
            <Sparkles className="w-3.5 h-3.5 text-[var(--gold-dark)] dark:text-[var(--gold)]" />
            <span>{t('আযানের পরের দোয়া', "Du'a")}</span>
            {showAzanDua ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Expandable Words */}
      {showWords && (
        <div className="p-5 rounded-2xl bg-[var(--card)] border border-[var(--border)] grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
          {[
            ['১. আল্লাহ সর্বশ্রেষ্ঠ (৪ বার)', 'اللَّهُ أَكْبَرُ اللَّهُ أَكْبَرُ'],
            ['২. সাক্ষ্য দিচ্ছি আল্লাহ ছাড়া কোনো সত্য উপাস্য নেই (২ বার)', 'أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا اللَّهُ'],
            ['৩. সাক্ষ্য দিচ্ছি মুহাম্মদ (সা.) আল্লাহর রাসূল (২ বার)', 'أَشْهَدُ أَنَّ مُحَمَّدًا رَسُولُ اللَّهِ'],
            ['৪. সালাতের দিকে এসো (২ বার)', 'حَيَّ عَلَى الصَّلَاةِ'],
            ['৫. কল্যাণের দিকে এসো (২ বার)', 'حَيَّ عَلَى الْفَلَاحِ'],
            ['ফজরে: ঘুমের চেয়ে সালাত উত্তম (২ বার)', 'الصَّلَاةُ خَيْرٌ مِنَ النَّوْمِ']
          ].map(([bn, ar]) => (
            <div key={bn} className="p-3 rounded-xl bg-[var(--background)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
              <span className="font-bangla text-[var(--foreground)]">{bn}</span>
              <span className="font-arabic text-base text-[var(--primary)] dark:text-[var(--gold)]" dir="rtl">{ar}</span>
            </div>
          ))}
        </div>
      )}

      {/* Expandable Du'a */}
      {showAzanDua && (
        <div className="p-5 rounded-2xl bg-[var(--card)] border border-[var(--gold)]/40 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bangla">
            <span className="font-semibold text-[var(--foreground)]">{t('আযান সমাপ্তির পরের দোয়া', "Du'a After Adhan")}</span>
            <span className="px-2 py-0.5 rounded-full bg-[var(--gold-light)] text-[var(--gold-foreground)] font-medium text-[10px]">সহীহ বুখারী ৪৭১২</span>
          </div>
          <p className="font-arabic text-xl sm:text-2xl text-[var(--foreground)] text-right leading-[2.2]" dir="rtl">
            اللَّهُمَّ رَبَّ هَذِهِ الدَّعْوَةِ التَّامَّةِ، وَالصَّلَاةِ الْقَائِمَةِ، آتِ مُحَمَّدًا الْوَسِيلَةَ وَالْفَضِيلَةَ، وَابْعَثْهُ مَقَامًا مَحْمُودًا الَّذِي وَعَدْتَهُ
          </p>
          <p className="text-xs sm:text-sm text-[var(--foreground)]/85 font-bangla-serif leading-relaxed">
            হে আল্লাহ! এই পরিপূর্ণ আহ্বান ও প্রতিষ্ঠিত সালাতের মালিক! নবী মুহাম্মদ (সা.)-কে ওয়াসীলা ও ফযীলত দান করুন এবং তাঁকে সেই প্রশংসিত স্থানে পৌঁছিয়ে দিন, যার অঙ্গীকার আপনি করেছেন।
          </p>
        </div>
      )}

      {/* PREMIUM 2-COLUMN AUDIO PLAYER */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">

        {/* LEFT: Emerald Arch Featured Stage */}
        <div className="lg:col-span-5 rounded-3xl bg-gradient-to-b from-[#0f4c39] via-[#0b3d2e] to-[#06241b] text-[#fdf8ee] p-6 sm:p-7 flex flex-col justify-between relative overflow-hidden min-h-[440px] shadow-xl border border-[#c9a86a]/30">
          <div className="absolute inset-0 bg-islamic-pattern opacity-30 pointer-events-none" />
          <div className="absolute -top-16 left-1/2 -translate-x-1/2 w-64 h-64 rounded-full bg-[#c9a86a]/15 blur-3xl pointer-events-none" />

          {/* Status & Tag */}
          <div className="relative z-10 flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#c9a86a]/20 border border-[#c9a86a]/45 text-[#e7cf9a] font-semibold font-bangla">
              {isPlaying && <span className="w-1.5 h-1.5 rounded-full bg-[#c9a86a] animate-pulse" />}
              <span>{isBn ? activeTrack.tag_bn : activeTrack.tag_en}</span>
            </span>
            <span className="font-mono text-[11px] text-[#fdf8ee]/75">
              {isPlaying ? t('চলছে', 'NOW PLAYING') : activeTrack.duration}
            </span>
          </div>

          {/* Mosque Arch Artwork + Responsive Waveform */}
          <div className="relative z-10 flex flex-col items-center justify-center py-5 space-y-5">
            <div className="w-48 h-28 rounded-t-full border border-[#c9a86a]/30 bg-white/5 flex items-end justify-center pb-2 px-4 shadow-inner">
              <svg viewBox="0 0 280 120" className="w-full h-24 text-[#c9a86a]" fill="currentColor" aria-hidden="true">
                <path d="M140 8a8 8 0 1 0 6 13 6 6 0 1 1-6-13z" opacity="0.98" />
                <path d="M140 24c-24 0-38 22-38 44h76c0-22-14-44-38-44z" opacity="0.28" />
                <path d="M140 24c-18 0-30 17-33 44h66c-3-27-15-44-33-44z" opacity="0.22" />
                <path d="M84 44c-12 0-20 12-20 24h40c0-12-8-24-20-24z" opacity="0.22" />
                <path d="M196 44c-12 0-20 12-20 24h40c0-12-8-24-20-24z" opacity="0.22" />
                <rect x="42" y="26" width="8" height="84" rx="2" opacity="0.34" />
                <path d="M46 14l-5 12h10z" opacity="0.45" />
                <rect x="230" y="26" width="8" height="84" rx="2" opacity="0.34" />
                <path d="M234 14l-5 12h10z" opacity="0.45" />
                <rect x="34" y="68" width="212" height="42" rx="3" opacity="0.26" />
                <path d="M126 110V88a14 14 0 0 1 28 0v22z" fill="#0b3d2e" opacity="0.92" />
                <path d="M82 110V92a8 8 0 0 1 16 0v18z" fill="#0b3d2e" opacity="0.72" />
                <path d="M182 110V92a8 8 0 0 1 16 0v18z" fill="#0b3d2e" opacity="0.72" />
              </svg>
            </div>

            {/* Waveform Visualizer */}
            <div className="flex items-end justify-center gap-1 h-8" aria-hidden="true">
              {WAVE_HEIGHTS.map((h, i) => (
                <span
                  key={i}
                  className={`w-1 rounded-full transition-all duration-300 ${
                    isPlaying ? 'bg-[#c9a86a] waveform-bar opacity-95' : 'bg-[#fdf8ee]/25 opacity-60'
                  }`}
                  style={{
                    height: isPlaying ? `${h}%` : `${Math.max(18, Math.round(h * 0.4))}%`,
                    animationDelay: `${(i % 6) * 0.14}s`,
                    animationDuration: `${0.85 + (i % 4) * 0.2}s`
                  }}
                />
              ))}
            </div>
          </div>

          {/* Track Details, Error State, Progress & Volume */}
          <div className="relative z-10 space-y-4">
            <div className="text-center space-y-1">
              <h3 className="text-lg sm:text-xl font-bold tracking-tight font-bangla leading-snug">
                {isBn ? activeTrack.title_bn : activeTrack.title_en}
              </h3>
              <p className="text-xs text-[#e7cf9a] font-medium font-bangla">
                {isBn ? activeTrack.artist_bn : activeTrack.artist_en}
              </p>
              <p className="text-[11px] text-[#fdf8ee]/70 inline-flex items-center justify-center gap-1 font-bangla">
                <MapPin className="w-3 h-3 text-[#c9a86a]/80" />
                <span>{isBn ? activeTrack.location_bn : activeTrack.location_en}</span>
              </p>
              <p className="text-[11px] text-[#fdf8ee]/60 font-bangla line-clamp-2 pt-0.5">
                {isBn ? activeTrack.description_bn : activeTrack.description_en}
              </p>
            </div>

            {audioError && (
              <div className="p-2.5 rounded-xl bg-rose-500/20 border border-rose-300/30 text-[11px] text-rose-100 flex items-center gap-2 font-bangla">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span className="flex-1">{audioError}</span>
              </div>
            )}

            {/* Gold-filled Progress Slider */}
            <div className="space-y-1.5">
              <input
                type="range"
                min={0}
                max={duration || 100}
                value={currentTime}
                onChange={(e) => seek(Number(e.target.value))}
                aria-label={t('আযান প্রগ্রেস', 'Adhan progress')}
                className="w-full h-1.5 rounded-full appearance-none cursor-pointer accent-[#c9a86a]"
                style={{
                  background: `linear-gradient(to right, #c9a86a ${progressPct}%, rgba(255,255,255,0.2) ${progressPct}%)`
                }}
              />
              <div className="flex justify-between text-[10px] font-mono text-[#fdf8ee]/70">
                <span>{formatTime(currentTime)}</span>
                <span>{duration > 0 ? formatTime(duration) : activeTrack.duration}</span>
              </div>
            </div>

            {/* Main Controls */}
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={restart}
                className="p-2 rounded-full text-[#fdf8ee]/75 hover:text-[#c9a86a] transition-colors cursor-pointer"
                title={t('পুনরায় শুরু করুন', 'Restart')}
                aria-label="Restart Adhan"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={prevTrack}
                className="p-2 rounded-full text-[#fdf8ee]/85 hover:text-white transition-colors cursor-pointer"
                title={t('পূর্ববর্তী আযান', 'Previous')}
                aria-label="Previous Adhan"
              >
                <SkipBack className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={togglePlay}
                className="w-14 h-14 rounded-full bg-[#c9a86a] hover:bg-[#d8bc82] text-[#0b3d2e] flex items-center justify-center shadow-lg transition-transform active:scale-95 cursor-pointer"
                aria-label={isPlaying ? 'Pause Adhan' : 'Play Adhan'}
              >
                {isBuffering ? (
                  <Loader2 className="w-6 h-6 animate-spin" />
                ) : isPlaying ? (
                  <Pause className="w-6 h-6 fill-current" />
                ) : (
                  <Play className="w-6 h-6 fill-current ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={nextTrack}
                className="p-2 rounded-full text-[#fdf8ee]/85 hover:text-white transition-colors cursor-pointer"
                title={t('পরবর্তী আযান', 'Next')}
                aria-label="Next Adhan"
              >
                <SkipForward className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={toggleMute}
                className="p-2 rounded-full text-[#fdf8ee]/75 hover:text-[#c9a86a] transition-colors cursor-pointer"
                title={isMuted ? 'Unmute' : 'Mute'}
                aria-label="Toggle mute"
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="w-4 h-4" />
                ) : volume < 0.5 ? (
                  <Volume1 className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
            </div>

            {/* Volume Slider */}
            <div className="flex items-center justify-center gap-2 pt-0.5">
              <span className="text-[10px] text-[#fdf8ee]/55 font-bangla">{t('ভলিউম', 'Volume')}</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={isMuted ? 0 : volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                aria-label="Adhan volume"
                className="w-28 h-1 rounded-full appearance-none cursor-pointer accent-[#c9a86a]"
                style={{
                  background: `linear-gradient(to right, #c9a86a ${(isMuted ? 0 : volume) * 100}%, rgba(255,255,255,0.2) ${(isMuted ? 0 : volume) * 100}%)`
                }}
              />
            </div>
          </div>
        </div>

        {/* RIGHT: Refined Tracklist Queue */}
        <div className="lg:col-span-7 rounded-3xl bg-[var(--card)] border border-[var(--border)] overflow-hidden flex flex-col shadow-xs">
          <div className="px-5 py-3.5 border-b border-[var(--border)] flex items-center justify-between text-xs font-bangla">
            <span className="font-semibold text-[var(--muted-foreground)] uppercase tracking-wider">
              {t('প্লেলিস্ট · ৭টি আযান', 'Playlist · 7 Adhans')}
            </span>
            <span className="text-[var(--muted-foreground)]">
              {t('স্ক্রল বা পড়ার সময়ও চালু থাকবে', 'Plays across pages')}
            </span>
          </div>

          <div className="divide-y divide-[var(--border)]/70 flex-1">
            {AZAN_COLLECTION.map((track, idx) => {
              const isCurrent = activeTrack.id === track.id;
              const isThisPlaying = isCurrent && isPlaying;

              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => selectTrack(track, true)}
                  className={`w-full px-4 sm:px-5 py-3.5 flex items-center gap-3.5 text-left transition-all cursor-pointer ${
                    isCurrent
                      ? 'bg-[#0b3d2e] text-[#fdf8ee] border-l-4 border-[#c9a86a]'
                      : 'hover:bg-[var(--muted)]/70 text-[var(--foreground)]'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                      isCurrent ? 'bg-[#c9a86a]/20' : 'bg-[var(--primary-light)]/60'
                    }`}
                  >
                    {isThisPlaying ? (
                      <div className="flex items-end gap-0.5 h-3.5">
                        {[55, 100, 70].map((h, i) => (
                          <span
                            key={i}
                            className="w-1 bg-[#c9a86a] rounded-full waveform-bar"
                            style={{ height: `${h}%`, animationDelay: `${i * 0.16}s` }}
                          />
                        ))}
                      </div>
                    ) : isCurrent ? (
                      <Play className="w-4 h-4 text-[#c9a86a] fill-[#c9a86a]" />
                    ) : (
                      <span className="text-xs font-mono font-semibold text-[var(--primary)]">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`text-sm font-semibold truncate font-bangla ${isCurrent ? 'text-[#fdf8ee]' : 'text-[var(--foreground)]'}`}>
                        {isBn ? track.title_bn : track.title_en}
                      </span>
                      {track.isFeatured && (
                        <span className={`text-[10px] px-2 py-0.5 rounded-full shrink-0 font-semibold font-bangla ${
                          isCurrent
                            ? 'bg-[#c9a86a]/25 text-[#e7cf9a]'
                            : 'bg-[var(--gold-light)] text-[var(--gold-foreground)]'
                        }`}>
                          {t('বিশেষ', 'Featured')}
                        </span>
                      )}
                    </div>
                    <div className={`text-xs truncate font-bangla ${isCurrent ? 'text-[#e7cf9a]/90' : 'text-[var(--muted-foreground)]'}`}>
                      {isBn ? track.artist_bn : track.artist_en} · {isBn ? track.location_bn : track.location_en}
                    </div>
                  </div>

                  <span className={`text-xs font-mono shrink-0 ${isCurrent ? 'text-[#fdf8ee]/80' : 'text-[var(--muted-foreground)]'}`}>
                    {track.duration}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="px-5 py-2.5 border-t border-[var(--border)] bg-[var(--background)]/60 text-[11px] text-[var(--muted-foreground)] font-bangla">
            {t(
              'রেকর্ডিং সূত্র: ঐতিহ্যবাহী সম্প্রচার ও পাবলিক আর্কাইভ অডিও।',
              'Recordings preserved from traditional broadcasts and public archival collections.'
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
