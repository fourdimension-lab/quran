'use client';

import React, { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react';
import { getAyahAudioUrl, getAyahAudioFallbacks } from '../quran-data/reciters';
import { getSurahByNumber } from '../quran-data/surahs';

interface AudioPlayerContextType {
  isPlaying: boolean;
  isBuffering: boolean;
  audioError: string | null;
  currentSurah: number;
  currentAyah: number;
  reciterId: string;
  playbackRate: number;
  currentTime: number;
  duration: number;
  repeatMode: 'none' | 'single' | 'surah';
  autoScroll: boolean;
  playAyah: (surah: number, ayah: number) => void;
  playSurah: (surah: number, startAyah?: number) => void;
  setSurah: (surah: number) => void;
  pause: () => void;
  resume: () => void;
  togglePlay: () => void;
  nextAyah: () => void;
  previousAyah: () => void;
  seek: (seconds: number) => void;
  setReciter: (id: string) => void;
  setSpeed: (rate: number) => void;
  setRepeat: (mode: 'none' | 'single' | 'surah') => void;
  setAutoScroll: (enabled: boolean) => void;
}

const AudioPlayerContext = createContext<AudioPlayerContextType | null>(null);

export const STOP_AZAN_EVENT = 'alquran:stop-azan';
export const STOP_AYAH_EVENT = 'alquran:stop-ayah';

export function AudioPlayerProvider({ children }: { children: React.ReactNode }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [currentSurah, setCurrentSurah] = useState(1);
  const [currentAyah, setCurrentAyah] = useState(1);
  const [reciterId, setReciterId] = useState('mishary-alafasy');
  const [playbackRate, setPlaybackRate] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [repeatMode, setRepeatMode] = useState<'none' | 'single' | 'surah'>('none');
  const [autoScroll, setAutoScroll] = useState(true);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const preloadAudioRef = useRef<HTMLAudioElement | null>(null);
  const fallbackUrlsRef = useRef<string[]>([]);
  const fallbackIndexRef = useRef(0);

  const stateRef = useRef({
    isPlaying: false,
    currentSurah: 1,
    currentAyah: 1,
    reciterId: 'mishary-alafasy',
    playbackRate: 1,
    repeatMode: 'none' as 'none' | 'single' | 'surah',
    autoScroll: true
  });

  useEffect(() => {
    stateRef.current = {
      isPlaying,
      currentSurah,
      currentAyah,
      reciterId,
      playbackRate,
      repeatMode,
      autoScroll
    };
  }, [isPlaying, currentSurah, currentAyah, reciterId, playbackRate, repeatMode, autoScroll]);

  const tryNextFallback = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const attempt = (index: number) => {
      if (index >= fallbackUrlsRef.current.length) {
        setIsPlaying(false);
        setIsBuffering(false);
        setAudioError('Unable to load audio stream. Please check your connection and try again.');
        stateRef.current.isPlaying = false;
        return;
      }
      fallbackIndexRef.current = index;
      audio.src = fallbackUrlsRef.current[index];
      setIsBuffering(true);
      audio
        .play()
        .then(() => {
          setIsPlaying(true);
          setIsBuffering(false);
          setAudioError(null);
          stateRef.current.isPlaying = true;
        })
        .catch(() => attempt(index + 1));
    };

    attempt(fallbackIndexRef.current + 1);
  }, []);

  const playAyah = useCallback((surah: number, ayah: number) => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event(STOP_AZAN_EVENT));
    }

    stateRef.current.currentSurah = surah;
    stateRef.current.currentAyah = ayah;

    setCurrentSurah(surah);
    setCurrentAyah(ayah);
    setAudioError(null);
    setIsBuffering(true);

    const activeReciter = stateRef.current.reciterId;
    const activeRate = stateRef.current.playbackRate;

    const urls = getAyahAudioFallbacks(activeReciter, surah, ayah);
    fallbackUrlsRef.current = urls;
    fallbackIndexRef.current = 0;

    if (audioRef.current) {
      audioRef.current.src = urls[0];
      audioRef.current.playbackRate = activeRate;
      audioRef.current
        .play()
        .then(() => {
          setIsPlaying(true);
          setIsBuffering(false);
          setAudioError(null);
          stateRef.current.isPlaying = true;

          // Preload next Ayah for gapless transition
          const surahMeta = getSurahByNumber(surah);
          const maxVerses = surahMeta?.verses_count || 7;
          if (ayah < maxVerses && typeof window !== 'undefined') {
            if (!preloadAudioRef.current) {
              preloadAudioRef.current = new Audio();
              preloadAudioRef.current.preload = 'auto';
            }
            preloadAudioRef.current.src = getAyahAudioUrl(activeReciter, surah, ayah + 1);
          }
        })
        .catch(() => {
          tryNextFallback();
        });
    }

    if (stateRef.current.autoScroll && typeof document !== 'undefined') {
      const el = document.getElementById(`ayah-${surah}-${ayah}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [tryNextFallback]);

  const handleTrackEndedRef = useRef<() => void>(() => {});
  const tryNextFallbackRef = useRef<() => void>(tryNextFallback);

  useEffect(() => {
    tryNextFallbackRef.current = tryNextFallback;
    handleTrackEndedRef.current = () => {
      const { currentSurah: activeSurah, currentAyah: activeAyah, repeatMode: activeRepeat } = stateRef.current;

      if (activeRepeat === 'single') {
        if (audioRef.current) {
          audioRef.current.currentTime = 0;
          audioRef.current.play().catch(() => tryNextFallback());
        }
        return;
      }

      const surahMeta = getSurahByNumber(activeSurah);
      const maxVerses = surahMeta?.verses_count || 7;

      if (activeAyah < maxVerses) {
        playAyah(activeSurah, activeAyah + 1);
      } else if (activeRepeat === 'surah') {
        playAyah(activeSurah, 1);
      } else if (activeSurah < 114) {
        playAyah(activeSurah + 1, 1);
      } else {
        setIsPlaying(false);
        stateRef.current.isPlaying = false;
      }
    };
  }, [playAyah, tryNextFallback]);

  const pause = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
      setIsBuffering(false);
      stateRef.current.isPlaying = false;
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const audio = new Audio();
    audioRef.current = audio;

    audio.onplay = () => {
      setIsPlaying(true);
      setIsBuffering(false);
      stateRef.current.isPlaying = true;
    };
    audio.onwaiting = () => setIsBuffering(true);
    audio.oncanplay = () => setIsBuffering(false);
    audio.onpause = () => {
      setIsPlaying(false);
      setIsBuffering(false);
      stateRef.current.isPlaying = false;
    };
    audio.ontimeupdate = () => setCurrentTime(audio.currentTime);
    audio.onloadedmetadata = () => setDuration(audio.duration);
    audio.onended = () => {
      handleTrackEndedRef.current();
    };
    audio.onerror = () => {
      if (audio.src) {
        tryNextFallbackRef.current();
      }
    };

    const handleStopAyah = () => {
      audio.pause();
      setIsPlaying(false);
      setIsBuffering(false);
      stateRef.current.isPlaying = false;
    };
    window.addEventListener(STOP_AYAH_EVENT, handleStopAyah);

    return () => {
      window.removeEventListener(STOP_AYAH_EVENT, handleStopAyah);
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    };
  }, []);

  const setSurah = useCallback((surah: number) => {
    if (stateRef.current.isPlaying && stateRef.current.currentSurah !== surah) return;
    stateRef.current.currentSurah = surah;
    stateRef.current.currentAyah = 1;
    setCurrentSurah(surah);
    setCurrentAyah(1);
    setAudioError(null);
    if (audioRef.current && !stateRef.current.isPlaying) {
      audioRef.current.src = getAyahAudioUrl(stateRef.current.reciterId, surah, 1);
    }
  }, []);

  const playSurah = useCallback((surah: number, startAyah = 1) => {
    playAyah(surah, startAyah);
  }, [playAyah]);

  const resume = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event(STOP_AZAN_EVENT));
    }
    const { currentSurah: s, currentAyah: a } = stateRef.current;
    const expectedFilename = `${s.toString().padStart(3, '0')}${a.toString().padStart(3, '0')}.mp3`;
    if (audioRef.current && audioRef.current.src && audioRef.current.src.includes(expectedFilename)) {
      setAudioError(null);
      audioRef.current
        .play()
        .then(() => {
          setIsPlaying(true);
          stateRef.current.isPlaying = true;
        })
        .catch(() => playAyah(s, a));
    } else {
      playAyah(s, a);
    }
  }, [playAyah]);

  const togglePlay = useCallback(() => {
    if (stateRef.current.isPlaying) {
      pause();
    } else {
      resume();
    }
  }, [pause, resume]);

  const nextAyah = useCallback(() => {
    const { currentSurah: s, currentAyah: a } = stateRef.current;
    const surahMeta = getSurahByNumber(s);
    const maxVerses = surahMeta?.verses_count || 7;
    if (a < maxVerses) {
      playAyah(s, a + 1);
    } else if (s < 114) {
      playAyah(s + 1, 1);
    }
  }, [playAyah]);

  const previousAyah = useCallback(() => {
    const { currentSurah: s, currentAyah: a } = stateRef.current;
    if (a > 1) {
      playAyah(s, a - 1);
    } else if (s > 1) {
      const prevSurahMeta = getSurahByNumber(s - 1);
      playAyah(s - 1, prevSurahMeta?.verses_count || 1);
    }
  }, [playAyah]);

  const seek = useCallback((seconds: number) => {
    if (audioRef.current) {
      audioRef.current.currentTime = seconds;
      setCurrentTime(seconds);
    }
  }, []);

  const setReciter = useCallback((id: string) => {
    setReciterId(id);
    stateRef.current.reciterId = id;
    if (stateRef.current.isPlaying) {
      playAyah(stateRef.current.currentSurah, stateRef.current.currentAyah);
    }
  }, [playAyah]);

  const setSpeed = useCallback((rate: number) => {
    setPlaybackRate(rate);
    stateRef.current.playbackRate = rate;
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  }, []);

  const setRepeat = useCallback((mode: 'none' | 'single' | 'surah') => {
    setRepeatMode(mode);
    stateRef.current.repeatMode = mode;
  }, []);

  const setAutoScrollHandler = useCallback((enabled: boolean) => {
    setAutoScroll(enabled);
    stateRef.current.autoScroll = enabled;
  }, []);

  return (
    <AudioPlayerContext.Provider
      value={{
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
        autoScroll,
        playAyah,
        playSurah,
        setSurah,
        pause,
        resume,
        togglePlay,
        nextAyah,
        previousAyah,
        seek,
        setReciter,
        setSpeed,
        setRepeat,
        setAutoScroll: setAutoScrollHandler
      }}
    >
      {children}
    </AudioPlayerContext.Provider>
  );
}

export function useAudioPlayer() {
  const ctx = useContext(AudioPlayerContext);
  if (!ctx) {
    throw new Error('useAudioPlayer must be used within an AudioPlayerProvider');
  }
  return ctx;
}
