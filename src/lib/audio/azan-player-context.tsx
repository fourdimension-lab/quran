'use client';

import React, { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react';
import { STOP_AZAN_EVENT, STOP_AYAH_EVENT } from './audio-player-context';

export interface AzanTrack {
  id: string;
  title_bn: string;
  title_en: string;
  artist_bn: string;
  artist_en: string;
  location_bn: string;
  location_en: string;
  audioUrl: string;
  duration: string;
  isFeatured?: boolean;
  description_bn: string;
  description_en: string;
  tag_bn: string;
  tag_en: string;
}

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || '';

export const AZAN_COLLECTION: AzanTrack[] = [
  {
    id: 'qari-obaidullah',
    title_bn: 'বাংলাদেশ টেলিভিশন ও বেতারের ঐতিহ্যবাহী আযান',
    title_en: 'Iconic BTV & Bangladesh Betar Adhan',
    artist_bn: 'ক্বারী মুহাম্মদ ওবায়দুল্লাহ (রহ.)',
    artist_en: 'Qari Muhammad Obaidullah (Rah.)',
    location_bn: 'বাংলাদেশ টেলিভিশন ও বাংলাদেশ বেতার',
    location_en: 'BTV & Bangladesh Betar',
    audioUrl: `${BASE_PATH}/audio/azan-obaidullah.mp3`,
    duration: '03:12',
    isFeatured: true,
    description_bn: 'বাংলাদেশ টেলিভিশন ও বাংলাদেশ বেতারে সুদীর্ঘ চার দশক ধরে সম্প্রচারিত কালজয়ী সুমধুর আযান।',
    description_en: 'The beloved Adhan broadcast for over four decades on Bangladesh Television and Betar.',
    tag_bn: 'জাতীয় ঐতিহ্য',
    tag_en: 'Featured'
  },
  {
    id: 'makkah',
    title_bn: 'মসজিদুল হারাম, মক্কা মুকাররমা',
    title_en: 'Masjid al-Haram, Makkah',
    artist_bn: 'শায়খ আলী আহমদ মোল্লা',
    artist_en: 'Sheikh Ali Ahmed Mulla',
    location_bn: 'পবিত্র কাবা প্রাঙ্গণ, মক্কা',
    location_en: 'Holy Kaaba, Makkah',
    audioUrl: `${BASE_PATH}/audio/azan-makkah.mp3`,
    duration: '02:47',
    description_bn: 'মক্কার কাবা চত্বরে প্রতিধ্বনিত বিশ্ববিখ্যাত ভরাট কণ্ঠের ঐতিহাসিক আযান।',
    description_en: 'The world-renowned call echoing across the Holy Kaaba for over 40 years.',
    tag_bn: 'মক্কা শরীফ',
    tag_en: 'Makkah'
  },
  {
    id: 'madinah',
    title_bn: 'মসজিদে নববী, মদীনা মুনাওয়ারা',
    title_en: 'Al-Masjid an-Nabawi, Madinah',
    artist_bn: 'শায়খ এসাম বুখারী',
    artist_en: 'Sheikh Essam Bukhari',
    location_bn: 'রওজা শরীফ প্রাঙ্গণ, মদীনা',
    location_en: "Prophet's Mosque, Madinah",
    audioUrl: `${BASE_PATH}/audio/azan-madinah.mp3`,
    duration: '02:19',
    description_bn: 'নবী করীম (সা.)-এর পবিত্র রওজা মোবারকের সান্নিধ্যে বিনম্র ও শান্ত সুরের আযান।',
    description_en: "The serene and deeply reverent call of the Prophet's Mosque.",
    tag_bn: 'মদীনা শরীফ',
    tag_en: 'Madinah'
  },
  {
    id: 'alaqsa',
    title_bn: 'পবিত্র মসজিদুল আকসা',
    title_en: 'Al-Aqsa Mosque, Jerusalem',
    artist_bn: 'শায়খ নাজী কাযযায',
    artist_en: 'Sheikh Naji Qazzaz',
    location_bn: 'বাইতুল মুকাদ্দাস, জেরুজালেম',
    location_en: 'Al-Quds, Jerusalem',
    audioUrl: `${BASE_PATH}/audio/azan-alaqsa.mp3`,
    duration: '04:05',
    description_bn: 'মুসলমানদের প্রথম কিবলা পবিত্র মসজিদুল আকসার হৃদয়স্পর্শী ঐতিহাসিক আযান।',
    description_en: 'The historic and emotive call over the first Qibla of Islam.',
    tag_bn: 'প্রথম কিবলা',
    tag_en: 'Al-Aqsa'
  },
  {
    id: 'fajr',
    title_bn: 'ফজরের সুমধুর আযান',
    title_en: 'Fajr Adhan (Dawn Prayer)',
    artist_bn: 'ক্বারী আব্দুল বাসিত সুরধারা',
    artist_en: 'Qari Abdul Basit Style',
    location_bn: 'الصلاة خير من النوم সংযোজনসহ',
    location_en: 'With As-Salatu Khayrum Minan-Nawm',
    audioUrl: `${BASE_PATH}/audio/azan-fajr.mp3`,
    duration: '02:28',
    description_bn: 'ভোরের নির্মল পরিবেশে "ঘুম থেকে সালাত উত্তম" ঘোষণার মর্মস্পর্শী আবহ।',
    description_en: 'The serene dawn call reminding believers: "Prayer is better than sleep."',
    tag_bn: 'ফজর স্পেশাল',
    tag_en: 'Fajr'
  },
  {
    id: 'egypt',
    title_bn: 'ঐতিহ্যবাহী কায়রো আযান',
    title_en: 'Historic Cairo Adhan',
    artist_bn: 'মিশরীয় ক্লাসিক্যাল সুর',
    artist_en: 'Classical Egyptian Maqam',
    location_bn: 'আল-আজহার ও কায়রো, মিশর',
    location_en: 'Al-Azhar, Cairo',
    audioUrl: `${BASE_PATH}/audio/azan-egypt.mp3`,
    duration: '02:35',
    description_bn: 'ঐতিহাসিক আল-আজহার ও প্রাচীন মিশরের শতবর্ষী মাক্বামভিত্তিক সুরেলা আযান।',
    description_en: 'The classical melodic tradition of historic Cairo and Al-Azhar.',
    tag_bn: 'কায়রো',
    tag_en: 'Cairo'
  },
  {
    id: 'turkey',
    title_bn: 'ইস্তাম্বুল অটোমান আযান',
    title_en: 'Ottoman Istanbul Adhan',
    artist_bn: 'সুলতান আহমেদ মসজিদ',
    artist_en: 'Blue Mosque, Istanbul',
    location_bn: 'ইস্তাম্বুল, তুরস্ক',
    location_en: 'Istanbul, Turkey',
    audioUrl: `${BASE_PATH}/audio/azan-turkey.mp3`,
    duration: '02:41',
    description_bn: 'অটোমান ঐতিহ্যবাহী সেগাহ ও হিজায সুরধারায় অপরূপ মেলোডিয়াস আযান।',
    description_en: 'Distinctive Ottoman acoustic melody in Segah & Hijaz maqamat.',
    tag_bn: 'ইস্তাম্বুল',
    tag_en: 'Istanbul'
  }
];

interface AzanPlayerContextType {
  activeTrack: AzanTrack;
  hasActiveSession: boolean;
  isPlaying: boolean;
  isBuffering: boolean;
  audioError: string | null;
  currentTime: number;
  duration: number;
  isMuted: boolean;
  volume: number;
  selectTrack: (track: AzanTrack, autoPlay?: boolean) => void;
  togglePlay: () => void;
  seek: (seconds: number) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  restart: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  dismissMiniPlayer: () => void;
}

const AzanPlayerContext = createContext<AzanPlayerContextType | null>(null);

export function AzanPlayerProvider({ children }: { children: React.ReactNode }) {
  const [activeTrack, setActiveTrack] = useState<AzanTrack>(AZAN_COLLECTION[0]);
  const [hasActiveSession, setHasActiveSession] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolumeState] = useState(0.9);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeTrackRef = useRef<AzanTrack>(AZAN_COLLECTION[0]);
  const isPlayingRef = useRef(false);

  useEffect(() => {
    activeTrackRef.current = activeTrack;
    isPlayingRef.current = isPlaying;
  }, [activeTrack, isPlaying]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.volume = 0.9;
    audio.src = activeTrackRef.current.audioUrl;
    audioRef.current = audio;

    audio.onplay = () => {
      setIsPlaying(true);
      setAudioError(null);
    };
    audio.onplaying = () => {
      setIsBuffering(false);
      setAudioError(null);
    };
    audio.onwaiting = () => setIsBuffering(true);
    audio.oncanplay = () => setIsBuffering(false);
    audio.onpause = () => {
      setIsPlaying(false);
      setIsBuffering(false);
    };
    audio.ontimeupdate = () => setCurrentTime(audio.currentTime);
    audio.onloadedmetadata = () => setDuration(audio.duration);
    audio.onerror = () => {
      setIsPlaying(false);
      setIsBuffering(false);
      setAudioError('Could not load this Adhan audio recording. Please try another track or retry.');
    };
    audio.onended = () => {
      setIsPlaying(false);
      setIsBuffering(false);
      setCurrentTime(0);
    };

    const handleStopAzan = () => {
      audio.pause();
      setIsPlaying(false);
      setIsBuffering(false);
    };
    window.addEventListener(STOP_AZAN_EVENT, handleStopAzan);

    return () => {
      window.removeEventListener(STOP_AZAN_EVENT, handleStopAzan);
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    };
  }, []);

  const selectTrack = useCallback((track: AzanTrack, autoPlay = true) => {
    const audio = audioRef.current;
    if (!audio) return;

    setAudioError(null);
    if (activeTrackRef.current.id === track.id) {
      if (isPlayingRef.current) {
        audio.pause();
      } else {
        window.dispatchEvent(new Event(STOP_AYAH_EVENT));
        setHasActiveSession(true);
        setIsBuffering(true);
        audio.play().catch(() => {
          setIsBuffering(false);
          setAudioError('Playback was blocked or failed. Click play to retry.');
        });
      }
      return;
    }

    setActiveTrack(track);
    activeTrackRef.current = track;
    audio.src = track.audioUrl;
    audio.currentTime = 0;
    setCurrentTime(0);
    setHasActiveSession(true);

    if (autoPlay) {
      window.dispatchEvent(new Event(STOP_AYAH_EVENT));
      setIsBuffering(true);
      audio.play().then(() => {
        setIsPlaying(true);
        setIsBuffering(false);
      }).catch(() => {
        setIsBuffering(false);
        setAudioError('Playback could not start. Please try again.');
      });
    }
  }, []);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    setAudioError(null);
    if (isPlayingRef.current) {
      audio.pause();
    } else {
      window.dispatchEvent(new Event(STOP_AYAH_EVENT));
      setHasActiveSession(true);
      setIsBuffering(true);
      audio.play().then(() => {
        setIsPlaying(true);
        setIsBuffering(false);
      }).catch(() => {
        setIsBuffering(false);
        setAudioError('Playback could not start. Please try again.');
      });
    }
  }, []);

  const seek = useCallback((seconds: number) => {
    setCurrentTime(seconds);
    if (audioRef.current) {
      audioRef.current.currentTime = seconds;
    }
  }, []);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.min(1, Math.max(0, vol));
    setVolumeState(clamped);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
      if (clamped > 0 && audioRef.current.muted) {
        audioRef.current.muted = false;
        setIsMuted(false);
      }
    }
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (audioRef.current) audioRef.current.muted = next;
      return next;
    });
  }, []);

  const restart = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    setAudioError(null);
    audio.currentTime = 0;
    setCurrentTime(0);
    window.dispatchEvent(new Event(STOP_AYAH_EVENT));
    setHasActiveSession(true);
    audio.play().then(() => setIsPlaying(true)).catch(() => {
      setAudioError('Playback could not restart. Please try again.');
    });
  }, []);

  const nextTrack = useCallback(() => {
    const idx = AZAN_COLLECTION.findIndex((t) => t.id === activeTrackRef.current.id);
    const next = AZAN_COLLECTION[(idx + 1) % AZAN_COLLECTION.length];
    selectTrack(next, true);
  }, [selectTrack]);

  const prevTrack = useCallback(() => {
    const idx = AZAN_COLLECTION.findIndex((t) => t.id === activeTrackRef.current.id);
    const prev = AZAN_COLLECTION[(idx - 1 + AZAN_COLLECTION.length) % AZAN_COLLECTION.length];
    selectTrack(prev, true);
  }, [selectTrack]);

  const dismissMiniPlayer = useCallback(() => {
    if (audioRef.current) audioRef.current.pause();
    setIsPlaying(false);
    setIsBuffering(false);
    setHasActiveSession(false);
  }, []);

  return (
    <AzanPlayerContext.Provider
      value={{
        activeTrack,
        hasActiveSession,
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
        prevTrack,
        dismissMiniPlayer
      }}
    >
      {children}
    </AzanPlayerContext.Provider>
  );
}

export function useAzanPlayer() {
  const ctx = useContext(AzanPlayerContext);
  if (!ctx) {
    throw new Error('useAzanPlayer must be used within an AzanPlayerProvider');
  }
  return ctx;
}
