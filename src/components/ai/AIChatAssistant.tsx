'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Sparkles,
  Send,
  BookOpen,
  ShieldAlert,
  HelpCircle,
  ArrowRight,
  RefreshCw,
  ExternalLink,
  Check,
  Cpu,
  ChevronDown,
  Mic,
  Paperclip,
  History,
  Settings,
  RotateCcw,
  Languages,
  Trash2
} from 'lucide-react';
import { AISearchResult } from '@/types/quran';
import { useLanguage } from '@/lib/language/language-context';
import { getSurahByNumber } from '@/lib/quran-data/surahs';
import { queryAIStudyAssistant } from '@/lib/ai/ai-service';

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

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

interface WindowWithSpeech extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

const HISTORY_KEY = 'alem_ai_history';
const LEGACY_HISTORY_KEY = 'quran_ai_history';
const DEFAULT_MODEL = 'gemini-3.5-flash';

function normalizeModel(savedModel: string | null): string {
  if (
    savedModel &&
    !savedModel.includes('1.5') &&
    !savedModel.includes('2.0') &&
    !savedModel.includes('2.5') &&
    savedModel !== 'gemini-flash-latest'
  ) {
    return savedModel;
  }
  return DEFAULT_MODEL;
}

function readInitialKey(): string {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem('gemini_free_api_key') || '';
}

function readInitialModel(): string {
  if (typeof window === 'undefined') return DEFAULT_MODEL;
  return normalizeModel(localStorage.getItem('gemini_model'));
}

function readInitialHistory(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(HISTORY_KEY) || localStorage.getItem(LEGACY_HISTORY_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function AIChatAssistant() {
  const { language, toggleLanguage, t } = useLanguage();
  const searchParams = useSearchParams();

  const surahParam = Number(searchParams.get('surah'));
  const ayahParam = Number(searchParams.get('ayah'));
  const queryParam = searchParams.get('q') || '';

  const surahContext = surahParam >= 1 && surahParam <= 114 ? surahParam : undefined;
  const ayahContext = surahContext && ayahParam >= 1 ? ayahParam : undefined;

  const [query, setQuery] = useState(queryParam);
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<AISearchResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // API Configuration (hydrated safely from localStorage on client via lazy initializers)
  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [selectedModel, setSelectedModel] = useState(DEFAULT_MODEL);
  const [showConfig, setShowConfig] = useState(false);
  const [showModelDropdown, setShowModelDropdown] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [keySaved, setKeySaved] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [queryHistory, setQueryHistory] = useState<string[]>([]);

  const inputRef = useRef<HTMLInputElement>(null);
  const modelDropdownRef = useRef<HTMLDivElement>(null);
  const answerRef = useRef<HTMLDivElement>(null);

  // Hydrate persisted browser state asynchronously after mount to avoid SSR mismatches & lint warnings
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setGeminiApiKey(readInitialKey());
      setSelectedModel(readInitialModel());
      setQueryHistory(readInitialHistory());
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // Close model dropdown on outside click or Escape
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (modelDropdownRef.current && !modelDropdownRef.current.contains(e.target as Node)) {
        setShowModelDropdown(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowModelDropdown(false);
        setShowHistoryModal(false);
        setShowHelpModal(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleSelectModel = (model: string) => {
    setSelectedModel(model);
    setShowModelDropdown(false);
    if (typeof window !== 'undefined') {
      localStorage.setItem('gemini_model', model);
    }
  };

  const handleSaveConfig = () => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('gemini_free_api_key', geminiApiKey.trim());
      localStorage.setItem('gemini_model', selectedModel);
      setKeySaved(true);
      setTimeout(() => {
        setKeySaved(false);
        setShowConfig(false);
      }, 1200);
    }
  };

  const handleClearHistory = () => {
    setQueryHistory([]);
    if (typeof window !== 'undefined') {
      localStorage.removeItem(HISTORY_KEY);
      localStorage.removeItem(LEGACY_HISTORY_KEY);
    }
  };

  const handleAsk = useCallback(async (questionText: string) => {
    const q = questionText.trim();
    if (!q) return;
    setIsLoading(true);
    setErrorMessage(null);
    setQuery(q);

    // Update query history
    setQueryHistory((prev) => {
      const updated = [q, ...prev.filter((item) => item !== q)].slice(0, 10);
      if (typeof window !== 'undefined') {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
      }
      return updated;
    });

    try {
      let data: AISearchResult | null = null;
      try {
        const res = await fetch('/api/ai/study', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: q,
            surahContext,
            ayahContext,
            language,
            customApiKey: geminiApiKey.trim() || undefined,
            modelName: selectedModel
          })
        });

        if (res.ok) {
          data = (await res.json()) as AISearchResult;
        }
      } catch (networkErr) {
        // Fallback for static environments (e.g. GitHub Pages) where /api routes do not run as a server
        console.info('Falling back to client-side Alem Ai engine:', networkErr);
      }

      if (!data) {
        data = await queryAIStudyAssistant({
          query: q,
          surahContext,
          ayahContext,
          language,
          customApiKey: geminiApiKey.trim() || undefined,
          modelName: selectedModel
        });
      }

      setResult(data);
      setTimeout(() => {
        answerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 100);
    } catch (err) {
      console.warn('Alem Ai error:', err);
      setErrorMessage(
        t(
          'দুঃখিত, এই মুহূর্তে উত্তর তৈরি করা সম্ভব হয়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
          'Sorry, Alem Ai could not generate a response right now. Please try again.'
        )
      );
    } finally {
      setIsLoading(false);
    }
  }, [ayahContext, geminiApiKey, language, selectedModel, surahContext, t]);

  // Voice Search / Mic Trigger
  const handleMicClick = () => {
    const win = typeof window !== 'undefined' ? (window as WindowWithSpeech) : undefined;
    const SpeechRecognition = win?.SpeechRecognition || win?.webkitSpeechRecognition;

    if (SpeechRecognition) {
      try {
        const recognition = new SpeechRecognition();
        recognition.lang = language === 'bn' ? 'bn-BD' : 'en-US';
        recognition.continuous = false;
        recognition.interimResults = false;

        recognition.onstart = () => setIsListening(true);
        recognition.onend = () => setIsListening(false);
        recognition.onerror = () => setIsListening(false);
        recognition.onresult = (event: SpeechRecognitionEventLike) => {
          const transcript = event.results?.[0]?.[0]?.transcript;
          if (transcript) {
            setQuery(transcript);
            handleAsk(transcript);
          }
        };
        recognition.start();
      } catch {
        setIsListening(false);
      }
    } else {
      const sample = language === 'bn'
        ? 'বিপদে ধৈর্য ও সবর ধারণ সম্পর্কে কুরআনে কী বলা হয়েছে?'
        : 'Which Ayahs discuss patience during hardship?';
      setQuery(sample);
      inputRef.current?.focus();
    }
  };

  const contextSurahMeta = surahContext ? getSurahByNumber(surahContext) : undefined;

  const trendingPresets = language === 'bn'
    ? [
        'এই আয়াতের তাফসীর সহজে বুঝিয়ে দাও',
        'এই সূরার মূল শিক্ষা কী?',
        'বিপদে ধৈর্য ও সবর',
        'সূরা ইখলাসে তাওহীদ',
        'কুরআনে পিতা-মাতার অধিকার',
        'রিযিক বৃদ্ধির দোয়া ও আমল'
      ]
    : [
        'Explain this ayah tafsir simply',
        'What is the main lesson of this Surah?',
        'Patience in Hardship',
        'Tawhid in Surah Ikhlas',
        'Parents in Quran',
        'Supplications for Provision'
      ];

  return (
    <div className="min-h-[85vh] py-6 sm:py-10 px-3 sm:px-6 flex items-center justify-center relative overflow-hidden bg-[var(--background)] transition-colors">

      {/* Background Soft Ambient Light Blobs */}
      <div className="absolute top-1/4 left-10 w-96 h-96 bg-fuchsia-400/10 dark:bg-fuchsia-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 right-10 w-96 h-96 bg-purple-400/10 dark:bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-10 right-1/4 w-80 h-80 bg-rose-400/10 dark:bg-rose-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Main Glassmorphic Canvas Container */}
      <div className="relative w-full max-w-5xl rounded-[32px] sm:rounded-[40px] bg-white/80 dark:bg-[#0c1813]/85 backdrop-blur-2xl border border-white/80 dark:border-white/10 shadow-[0_20px_70px_-15px_rgba(0,0,0,0.07)] dark:shadow-[0_20px_70px_-15px_rgba(0,0,0,0.6)] p-6 sm:p-12 transition-all">

        {/* Left Vertical Dock (Mini utilities) */}
        <div className="hidden lg:flex flex-col items-center gap-4 absolute left-4 top-1/2 -translate-y-1/2 p-2 rounded-2xl bg-white/50 dark:bg-white/5 backdrop-blur-md border border-white/80 dark:border-white/10 shadow-xs z-20">
          <button
            onClick={() => setShowHelpModal(true)}
            className="p-2 rounded-xl text-[var(--muted-foreground)] hover:text-fuchsia-600 hover:bg-fuchsia-50 dark:hover:bg-fuchsia-950/40 transition-colors cursor-pointer"
            title={t('Alem Ai সহায়তা ও নির্দেশিকা', 'Alem Ai Help & Guidelines')}
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          <button
            onClick={() => setShowHistoryModal(true)}
            className="p-2 rounded-xl text-[var(--muted-foreground)] hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-950/40 transition-colors cursor-pointer"
            title={t('অনুসন্ধানের ইতিহাস', 'Search History')}
          >
            <History className="w-4 h-4" />
          </button>

          <button
            onClick={() => setShowConfig(!showConfig)}
            className="p-2 rounded-xl text-[var(--muted-foreground)] hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
            title={t('Alem Ai সেটিংস', 'Alem Ai Settings')}
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>

        {/* Top Header inside the Viewport Window */}
        <div className="flex items-center justify-between pb-6 sm:pb-8">

          {/* Top Left: Logo + Model Version Dropdown */}
          <div ref={modelDropdownRef} className="relative">
            <button
              onClick={() => setShowModelDropdown(!showModelDropdown)}
              className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[var(--foreground)] hover:opacity-80 transition-opacity cursor-pointer"
            >
              <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-fuchsia-500 to-rose-500 p-0.5 flex items-center justify-center shadow-xs">
                <div className="w-full h-full rounded-full bg-white dark:bg-slate-950 flex items-center justify-center">
                  <Sparkles className="w-3 h-3 text-fuchsia-600" />
                </div>
              </div>
              <span>
                {selectedModel.includes('flash-lite')
                  ? t('Alem Ai লাইট', 'Alem Ai Lite')
                  : t('Alem Ai', 'Alem Ai')}
              </span>
              <ChevronDown className="w-3.5 h-3.5 opacity-60" />
            </button>

            {/* Model Selector Popover */}
            {showModelDropdown && (
              <div className="absolute top-full left-0 mt-2 w-64 p-2 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-xl z-50 animate-in fade-in zoom-in-95 duration-150">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted-foreground)] px-2 py-1">
                  {t('Alem Ai ইঞ্জিন নির্বাচন করুন', 'Select Alem Ai Engine')}
                </div>
                <button
                  onClick={() => handleSelectModel('gemini-3.5-flash')}
                  className={`w-full text-left p-2.5 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                    selectedModel === 'gemini-3.5-flash'
                      ? 'bg-fuchsia-50 dark:bg-fuchsia-950/40 text-fuchsia-700 dark:text-fuchsia-300'
                      : 'hover:bg-[var(--muted)] text-[var(--foreground)]'
                  }`}
                >
                  <div>
                    <div className="font-bold">Alem Ai Standard</div>
                    <div className="text-[10px] text-[var(--muted-foreground)]">
                      {t('সুপারিশকৃত • প্রামাণ্য RAG', 'Recommended • Grounded RAG')}
                    </div>
                  </div>
                  {selectedModel === 'gemini-3.5-flash' && <Check className="w-4 h-4 text-fuchsia-600" />}
                </button>
                <button
                  onClick={() => handleSelectModel('gemini-3.5-flash-lite')}
                  className={`w-full text-left p-2.5 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                    selectedModel === 'gemini-3.5-flash-lite'
                      ? 'bg-fuchsia-50 dark:bg-fuchsia-950/40 text-fuchsia-700 dark:text-fuchsia-300'
                      : 'hover:bg-[var(--muted)] text-[var(--foreground)]'
                  }`}
                >
                  <div>
                    <div className="font-bold">Alem Ai Lite</div>
                    <div className="text-[10px] text-[var(--muted-foreground)]">
                      {t('সবচেয়ে দ্রুত গতি', 'Fastest response time')}
                    </div>
                  </div>
                  {selectedModel === 'gemini-3.5-flash-lite' && <Check className="w-4 h-4 text-fuchsia-600" />}
                </button>
              </div>
            )}
          </div>

          {/* Top Right: Language Switcher + Settings + Status Badge */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={toggleLanguage}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-300 dark:border-emerald-700 text-xs font-bold text-emerald-800 dark:text-emerald-200 transition-all cursor-pointer font-bangla shadow-2xs"
              title={language === 'bn' ? 'Switch to English' : 'বাংলা ভাষায় পরিবর্তন করুন'}
            >
              <Languages className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{language === 'bn' ? 'বাংলা (BN)' : 'English (EN)'}</span>
            </button>

            <button
              onClick={() => setShowConfig(!showConfig)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-white/10 hover:bg-fuchsia-50 dark:hover:bg-white/20 border border-fuchsia-200/80 dark:border-white/20 text-xs font-bold text-fuchsia-700 dark:text-fuchsia-300 shadow-2xs transition-all cursor-pointer"
              title={t('Alem Ai সেটিংস', 'Alem Ai Settings')}
            >
              <Sparkles className="w-3.5 h-3.5 text-fuchsia-600 dark:text-fuchsia-400" />
              <span className="hidden sm:inline">
                {geminiApiKey ? t('কাস্টম কী সক্রিয়', 'Custom Key Active') : t('Alem Ai ইঞ্জিন', 'Alem Ai Engine')}
              </span>
            </button>

            <div className="flex lg:hidden items-center gap-1">
              <button
                onClick={() => setShowHistoryModal(true)}
                className="p-2 rounded-full bg-white/70 dark:bg-white/10 border border-[var(--border)] text-[var(--muted-foreground)] hover:text-purple-600 cursor-pointer"
                title={t('অনুসন্ধানের ইতিহাস', 'Search History')}
                aria-label={t('অনুসন্ধানের ইতিহাস', 'Search History')}
              >
                <History className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setShowHelpModal(true)}
                className="p-2 rounded-full bg-white/70 dark:bg-white/10 border border-[var(--border)] text-[var(--muted-foreground)] hover:text-fuchsia-600 cursor-pointer"
                title={t('সহায়তা', 'Help')}
                aria-label={t('সহায়তা', 'Help')}
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Optional Ayah Context Banner */}
        {surahContext && ayahContext && contextSurahMeta && (
          <div className="mb-6 p-3.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/35 border border-emerald-300/80 dark:border-emerald-800/60 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-bangla text-emerald-900 dark:text-emerald-200 font-semibold">
              <BookOpen className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                {language === 'bn'
                  ? `নির্বাচিত আয়াত: সূরা ${contextSurahMeta.name_bn} [${surahContext}:${ayahContext}]`
                  : `Study Focus: Surah ${contextSurahMeta.name_en} [${surahContext}:${ayahContext}]`}
              </span>
            </div>
            <Link
              href={`/read/${surahContext}#ayah-${surahContext}-${ayahContext}`}
              className="text-emerald-700 dark:text-emerald-300 font-bold hover:underline flex items-center gap-1"
            >
              <span>{t('আয়াতটি খুলুন', 'Open Ayah')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}

        {/* Collapsible API Settings Tray */}
        {showConfig && (
          <div className="mb-8 p-5 rounded-3xl border border-fuchsia-200/80 dark:border-fuchsia-900/60 bg-white/90 dark:bg-[#102018] shadow-lg space-y-4 animate-in slide-in-from-top duration-200 text-left">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-fuchsia-600" />
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--foreground)]">
                  {t('Alem Ai এপিআই কনফিগারেশন', 'Alem Ai API Configuration')}
                </span>
              </div>
              <a
                href="https://aistudio.google.com/app/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold text-fuchsia-600 hover:underline flex items-center gap-1"
              >
                <span>{t('গুগল এআই স্টুডিও থেকে ফ্রি কী নিন', 'Get Free Key from Google AI Studio')}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1">
                <label className="text-[11px] font-semibold text-[var(--muted-foreground)]">
                  {t('কাস্টম এপিআই কী (ঐচ্ছিক — সার্ভারের নিজস্ব কী স্বয়ংক্রিয়ভাবে সক্রিয়)', 'Custom API Key (Optional — Server system key is automatically active)')}
                </label>
                <input
                  type="password"
                  value={geminiApiKey}
                  onChange={(e) => setGeminiApiKey(e.target.value)}
                  placeholder={t('AIzaSy... (সিস্টেম কী ব্যবহার করতে ফাঁকা রাখুন)', 'AIzaSy... (leave blank to use system key)')}
                  className="w-full text-xs font-mono p-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] focus:outline-hidden focus:border-fuchsia-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-[var(--muted-foreground)]">
                  {t('সক্রিয় মডেল', 'Active Model')}
                </label>
                <select
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] font-semibold"
                >
                  <option value="gemini-3.5-flash">Alem Ai Standard ({t('সুপারিশকৃত', 'Recommended')})</option>
                  <option value="gemini-3.5-flash-lite">Alem Ai Lite ({t('দ্রুততম', 'Fastest')})</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
              <span className="text-[11px] text-[var(--muted-foreground)]">
                {t('আপনার এপিআই কী সম্পূর্ণ নিরাপদে আপনার নিজস্ব ব্রাউজার স্টোরেজে সংরক্ষিত থাকে।', 'Your key is strictly preserved locally in your browser storage.')}
              </span>
              <button
                onClick={handleSaveConfig}
                className="px-4 py-1.5 rounded-full bg-gradient-to-r from-fuchsia-600 to-indigo-600 text-white text-xs font-bold hover:opacity-95 shadow-xs transition-opacity cursor-pointer"
              >
                {keySaved ? t('সংরক্ষিত হয়েছে!', 'Saved Locally!') : t('সেটিংস সংরক্ষণ করুন', 'Save Settings')}
              </button>
            </div>
          </div>
        )}

        {/* Central Greeting & Headline */}
        <div className="text-center space-y-3 py-6 sm:py-10 max-w-2xl mx-auto">
          <div className="inline-block text-3xl sm:text-5xl font-bold tracking-tight text-[var(--primary)]">
            {t('আসসালামু আলাইকুম — Alem Ai', 'Assalamu Alaikum — Alem Ai')}
          </div>
          <h1 className="text-xl sm:text-3xl font-black text-[var(--foreground)] tracking-tight">
            {t('আজ আপনার কুরআন গবেষণায় কীভাবে সহায়তা করতে পারি?', 'How can Alem Ai assist your Quran journey today?')}
          </h1>
          <p className="text-xs sm:text-sm text-[var(--muted-foreground)] leading-relaxed font-bangla">
            {t(
              'Alem Ai-এর মাধ্যমে যেকোনো বিষয় অনুসন্ধান করুন, প্রামাণ্য আয়াত ও তথ্যসূত্র জানুন, মূল শব্দ বিশ্লেষণ করুন বা নির্ভরযোগ্য তাফসীর সম্পর্কিত প্রশ্ন করুন।',
              'Search themes, explore authentic Ayah references, study root words, or ask classical Tafsir questions powered by Alem Ai.'
            )}
          </p>
        </div>

        {/* Error Notice */}
        {errorMessage && (
          <div className="my-4 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-900 dark:text-rose-200 text-center font-bangla">
            {errorMessage}
          </div>
        )}

        {/* Active Query Loading State */}
        {isLoading && (
          <div className="py-12 text-center space-y-4 max-w-lg mx-auto">
            <div className="relative w-12 h-12 mx-auto">
              <div className="w-12 h-12 rounded-full border-3 border-[var(--primary)] border-t-transparent animate-spin" />
              <Sparkles className="w-5 h-5 text-[var(--primary)] absolute inset-0 m-auto" />
            </div>
            <p className="text-sm font-semibold text-[var(--foreground)] font-bangla">
              {t('Alem Ai প্রামাণ্য কুরআন ডেটাবেজ ও তাফসীর গ্রন্থাবলীর সমন্বয়ে উত্তর প্রস্তুত করছে...', 'Alem Ai is consulting canonical Quran grounding & classical Tafsir...')}
            </p>
            <p className="text-xs text-[var(--muted-foreground)] font-bangla">
              {t('যাচাইকৃত আয়াত, মূল শব্দ এবং ইবনে কাসীর ও আহসানুল বায়ান তাফসীর ক্রস-রেফারেন্স করা হচ্ছে।', 'Cross-referencing verified Ayahs, root morphology, and Ibn Kathir & Ahsanul Bayaan commentaries.')}
            </p>
          </div>
        )}

        {/* Answer Display Card (When result is available) */}
        {!isLoading && result && (
          <div
            ref={answerRef}
            className="my-6 p-6 sm:p-8 rounded-3xl bg-white/95 dark:bg-[#102018] border border-fuchsia-200/80 dark:border-fuchsia-900/60 shadow-xl space-y-6 text-left animate-in fade-in duration-200"
          >

            {/* Header Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border)]">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-r from-fuchsia-600 to-indigo-600 text-white flex items-center justify-center font-bold shadow-xs">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[var(--foreground)]">
                    {t('Alem Ai — প্রামাণ্য কুরআনীয় পর্যালোচনা', 'Alem Ai — Grounded Quranic Synthesis')}
                  </h3>
                  <span className="text-xs text-[var(--muted-foreground)]">
                    {t('অনুসন্ধান:', 'Query:')} &ldquo;{query}&rdquo;
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setResult(null);
                    setErrorMessage(null);
                    setQuery('');
                  }}
                  className="px-3 py-1.5 rounded-full bg-[var(--muted)] hover:bg-stone-200 dark:hover:bg-stone-700 text-xs font-semibold text-[var(--foreground)] flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t('নতুন অনুসন্ধান', 'New Query')}</span>
                </button>
              </div>
            </div>

            {/* Explanation Body */}
            <div className="text-sm sm:text-base leading-relaxed text-[var(--foreground)] whitespace-pre-line font-bangla font-normal">
              {result.answer}
            </div>

            {/* Verified Quranic References */}
            {result.references.length > 0 && (
              <div className="space-y-3 pt-4 border-t border-[var(--border)]">
                <div className="text-xs font-bold text-fuchsia-800 dark:text-fuchsia-300 tracking-wider uppercase flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4" />
                  <span>
                    {t('যাচাইকৃত কুরআনীয় তথ্যসূত্র', 'Verified Quranic References')} ({result.references.length})
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {result.references.map((ref, i) => {
                    const sMeta = getSurahByNumber(ref.surah);
                    return (
                      <div
                        key={i}
                        className="p-4 rounded-2xl border border-fuchsia-200/70 dark:border-fuchsia-900/50 bg-[var(--card)] hover:border-fuchsia-500 transition-all space-y-2.5 shadow-2xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                          <span className="font-bold text-sm text-[var(--foreground)]">
                            {language === 'bn'
                              ? `সূরা ${sMeta?.name_bn || ref.surah} [${ref.surah}:${ref.ayah}]`
                              : `Surah ${sMeta?.name_en || ref.surah} [${ref.surah}:${ref.ayah}]`}
                          </span>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-fuchsia-100 dark:bg-fuchsia-950 text-fuchsia-800 dark:text-fuchsia-300 font-bold border border-fuchsia-200 dark:border-fuchsia-800">
                            {ref.relevance}
                          </span>
                        </div>
                        <p className="font-arabic text-lg sm:text-xl text-[var(--foreground)] text-right leading-loose" dir="rtl">
                          {ref.text_ar}
                        </p>
                        <p className="text-xs text-[var(--foreground)]/80 italic font-bangla">
                          &quot;{ref.translation}&quot;
                        </p>
                        <div className="pt-1 flex justify-end">
                          <Link
                            href={`/read/${ref.surah}#ayah-${ref.surah}-${ref.ayah}`}
                            className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 font-bangla"
                          >
                            <span>{t('কুরআন রিডারে আয়াতটি পড়ুন', 'Open in Quran Reader')}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Trusted Source Chips */}
            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[var(--border)] text-xs">
              <span className="font-semibold text-[var(--muted-foreground)]">{t('উৎস:', 'Sources:')}</span>
              <span className="px-2.5 py-1 rounded-full bg-[var(--gold-light)] text-[var(--gold-foreground)] font-semibold">Ibn Kathir</span>
              <span className="px-2.5 py-1 rounded-full bg-[var(--primary-light)] text-[var(--primary)] font-semibold">Ahsanul Bayaan</span>
              <span className="px-2.5 py-1 rounded-full bg-[var(--muted)] text-[var(--foreground)] font-medium">Tanzil Uthmani</span>
            </div>

            {/* Scholarly Guardrails Disclaimer */}
            <div className="p-3.5 rounded-2xl bg-[var(--gold-light)]/60 border border-[var(--gold)]/35 flex items-start gap-2.5 text-xs text-[var(--gold-foreground)] dark:text-[var(--foreground)]">
              <ShieldAlert className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
              <p className="leading-relaxed font-bangla">
                {result.scholarly_caveat}
              </p>
            </div>

          </div>
        )}

        {/* FLOATING PILL SEARCH / INPUT BAR */}
        <div className="pt-4 sm:pt-6 max-w-2xl mx-auto">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAsk(query);
            }}
            className="flex items-center gap-2 sm:gap-3"
          >
            {/* Detached Reset Button */}
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setResult(null);
                setErrorMessage(null);
                inputRef.current?.focus();
              }}
              className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-white dark:bg-white/10 hover:bg-stone-100 dark:hover:bg-white/20 border border-stone-200 dark:border-white/10 text-[var(--muted-foreground)] hover:text-[var(--foreground)] flex items-center justify-center shadow-md transition-all cursor-pointer shrink-0"
              title={t('মুছে ফেলে নতুন অনুসন্ধান', 'Clear & New Search')}
            >
              <Paperclip className="w-4 h-4" />
            </button>

            {/* Main Floating Pill Bar */}
            <div className="relative flex-1 flex items-center px-4 py-2.5 sm:py-3 rounded-full bg-white dark:bg-white/10 border-2 border-stone-200/90 dark:border-white/15 focus-within:border-fuchsia-400 dark:focus-within:border-fuchsia-500 focus-within:ring-4 focus-within:ring-fuchsia-500/15 shadow-lg shadow-black/5 dark:shadow-black/20 transition-all">

              <div className="pr-2 text-[var(--primary)] shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>

              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('Alem Ai-কে কুরআন, আয়াত, শব্দার্থ বা তাফসীর নিয়ে প্রশ্ন করুন...', 'Ask Alem Ai anything about Quran, Ayahs, or Tafsir...')}
                className="w-full bg-transparent text-xs sm:text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none pr-2 font-medium font-bangla"
              />

              <div className="flex items-center gap-1.5 shrink-0 pl-1">
                <button
                  type="button"
                  onClick={handleMicClick}
                  className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                    isListening ? 'text-rose-600 bg-rose-50 dark:bg-rose-950/40' : 'text-[var(--muted-foreground)] hover:text-[var(--primary)]'
                  }`}
                  title={isListening ? t('শুনছি...', 'Listening...') : t('ভয়েস অনুসন্ধান (কথা বলে অনুসন্ধান)', 'Voice Search (Speech to Text)')}
                >
                  <Mic className="w-4 h-4" />
                </button>

                <button
                  type="submit"
                  disabled={isLoading || !query.trim()}
                  className="w-8 h-8 rounded-full bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white flex items-center justify-center disabled:opacity-30 shadow-xs transition-colors cursor-pointer"
                  title={t('Alem Ai-কে জিজ্ঞাসা করুন', 'Ask Alem Ai')}
                >
                  {isLoading ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5 -ml-0.5" />
                  )}
                </button>
              </div>
            </div>
          </form>

          {/* Quick Presets Strip */}
          <div className="flex items-center justify-start sm:justify-center gap-1.5 overflow-x-auto pt-3 text-[11px] text-[var(--muted-foreground)] pb-1">
            <span className="font-semibold shrink-0">{t('জনপ্রিয় অনুসন্ধান:', 'Trending:')}</span>
            {trendingPresets.map((preset, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setQuery(preset);
                  handleAsk(preset);
                }}
                className="px-2.5 py-0.5 rounded-full bg-white/60 dark:bg-white/5 hover:bg-fuchsia-50 dark:hover:bg-fuchsia-950/40 hover:text-fuchsia-600 border border-stone-200/80 dark:border-white/10 transition-colors whitespace-nowrap cursor-pointer font-medium font-bangla"
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

      </div>

      {/* History Modal */}
      {showHistoryModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150"
          onClick={() => setShowHistoryModal(false)}
        >
          <div
            className="w-full max-w-md p-6 rounded-3xl bg-[var(--card)] border border-[var(--border)] shadow-2xl space-y-4 text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-[var(--border)]">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-purple-600" />
                <h3 className="text-sm font-bold text-[var(--foreground)]">
                  {t('সাম্প্রতিক অনুসন্ধানসমূহ', 'Recent Inquiries')}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                {queryHistory.length > 0 && (
                  <button
                    onClick={handleClearHistory}
                    className="text-xs font-semibold text-rose-600 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>{t('মুছুন', 'Clear')}</span>
                  </button>
                )}
                <button
                  onClick={() => setShowHistoryModal(false)}
                  className="text-xs font-semibold text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
                >
                  {t('বন্ধ করুন', 'Close')}
                </button>
              </div>
            </div>
            {queryHistory.length > 0 ? (
              <div className="space-y-1.5 max-h-60 overflow-y-auto">
                {queryHistory.map((h, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      setShowHistoryModal(false);
                      setQuery(h);
                      handleAsk(h);
                    }}
                    className="w-full text-left p-2.5 rounded-xl text-xs hover:bg-[var(--muted)] text-[var(--foreground)] transition-colors flex items-center justify-between group cursor-pointer"
                  >
                    <span className="truncate">{h}</span>
                    <ArrowRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity text-purple-600" />
                  </button>
                ))}
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-[var(--muted-foreground)] font-bangla">
                {t('এখনও কোনো অনুসন্ধানের ইতিহাস নেই।', 'No search history recorded yet.')}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Help Modal */}
      {showHelpModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150"
          onClick={() => setShowHelpModal(false)}
        >
          <div
            className="w-full max-w-md p-6 rounded-3xl bg-[var(--card)] border border-[var(--border)] shadow-2xl space-y-4 text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-[var(--border)]">
              <div className="flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-fuchsia-600" />
                <h3 className="text-sm font-bold text-[var(--foreground)]">
                  {t('Alem Ai কীভাবে ব্যবহার করবেন', 'How to use Alem Ai')}
                </h3>
              </div>
              <button
                onClick={() => setShowHelpModal(false)}
                className="text-xs font-semibold text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
              >
                {t('বন্ধ করুন', 'Close')}
              </button>
            </div>
            <div className="space-y-2.5 text-xs leading-relaxed text-[var(--muted-foreground)] font-bangla">
              <p>
                <strong>{t('১. প্রামাণ্য ভিত্তি:', '1. Canonical Grounding:')}</strong>{' '}
                {t(
                  'Alem Ai-এর সকল উত্তর তানযিল যাচাইকৃত উসমানী লিপি, বিশুদ্ধ অনুবাদ এবং ইবনে কাসীর ও আহসানুল বায়ানের মতো প্রামাণ্য তাফসীরের আলোকে প্রদান করা হয়।',
                  'Questions are grounded in Tanzil verified Uthmani scripture, Sahih translations, and classical commentaries (Ibn Kathir & Ahsanul Bayaan).'
                )}
              </p>
              <p>
                <strong>{t('২. বিষয়ভিত্তিক গবেষণা:', '2. Thematic Inquiries:')}</strong>{' '}
                {t(
                  'নৈতিক মূল্যবোধ, শারয়ী হুকুম, নবীদের কাহিনী বা বৈজ্ঞানিক নিদর্শন বিষয়ে সরাসরি প্রশ্ন করতে পারেন।',
                  'You can ask about ethical principles, rulings, prophetic stories, or scientific reflections.'
                )}
              </p>
              <p>
                <strong>{t('৩. নিজস্ব এপিআই কী:', '3. Optional Custom Key:')}</strong>{' '}
                {t(
                  'সিস্টেমের ডিফল্ট ইঞ্জিন স্বয়ংক্রিয়ভাবে কাজ করে। চাইলে সেটিংস থেকে আপনার নিজস্ব এপিআই কী-ও যুক্ত করতে পারেন।',
                  'The built-in engine works automatically. You may also provide your own personal API key via the settings panel.'
                )}
              </p>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
