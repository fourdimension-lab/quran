'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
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
  Copy,
  Cpu,
  ChevronDown,
  Mic,
  History,
  Settings,
  RotateCcw,
  Languages,
  Trash2,
  AlertCircle,
  KeyRound,
  CheckCircle2,
  X
} from 'lucide-react';
import { AISearchResult } from '@/types/quran';
import { useLanguage } from '@/lib/language/language-context';
import { getSurahByNumber } from '@/lib/quran-data/surahs';
import {
  queryAIStudyAssistant,
  normalizeGeminiModel,
  DEFAULT_GEMINI_MODEL,
  AIConversationTurn
} from '@/lib/ai/ai-service';
import { QuranlyLogo } from '@/components/brand/QuranlyLogo';
import { ProvenanceBadge } from '@/components/ui/ProvenanceBadge';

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

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  result?: AISearchResult;
  timestamp: number;
}

const HISTORY_KEY = 'alem_ai_history';
const LEGACY_HISTORY_KEY = 'quran_ai_history';
const MODEL_KEY = 'gemini_model';
const API_KEY_STORAGE = 'gemini_free_api_key';

const MODEL_OPTIONS = [
  {
    id: 'gemini-3.5-flash-lite',
    labelBn: 'Alem Ai Fast (সুপারিশকৃত)',
    labelEn: 'Alem Ai Fast (Recommended)',
    descBn: 'দ্রুত ও নির্ভরযোগ্য · gemini-3.5-flash-lite',
    descEn: 'Fast & reliable · gemini-3.5-flash-lite'
  },
  {
    id: 'gemini-3.5-flash',
    labelBn: 'Alem Ai Standard',
    labelEn: 'Alem Ai Standard',
    descBn: 'বিস্তারিত ব্যাখ্যা · ব্যস্ত থাকলে স্বয়ংক্রিয় ফলব্যাক',
    descEn: 'Detailed synthesis · auto-fallback when busy'
  },
  {
    id: 'gemini-3.6-flash',
    labelBn: 'Alem Ai Deep',
    labelEn: 'Alem Ai Deep',
    descBn: 'গভীর গবেষণা · gemini-3.6-flash',
    descEn: 'Deeper analysis · gemini-3.6-flash'
  }
];

function readInitialKey(): string {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem(API_KEY_STORAGE) || '';
}

function readInitialModel(): string {
  if (typeof window === 'undefined') return DEFAULT_GEMINI_MODEL;
  return normalizeGeminiModel(localStorage.getItem(MODEL_KEY));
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

  // Safe client URL parameter reading (avoids Suspense blocking static export)
  const [surahContext, setSurahContext] = useState<number | undefined>(undefined);
  const [ayahContext, setAyahContext] = useState<number | undefined>(undefined);

  const [query, setQuery] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Server backend health check (distinguishes Node/Vercel server from static GitHub Pages)
  const [serverConfigured, setServerConfigured] = useState<boolean | null>(null);

  // User API configuration (stored strictly in localStorage)
  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [selectedModel, setSelectedModel] = useState(DEFAULT_GEMINI_MODEL);
  const [showConfig, setShowConfig] = useState(false);
  const [showModelDropdown, setShowModelDropdown] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [keySaved, setKeySaved] = useState(false);
  const [keyTestState, setKeyTestState] = useState<{ status: 'idle' | 'testing' | 'ok' | 'error'; message?: string }>({ status: 'idle' });
  const [isListening, setIsListening] = useState(false);
  const [queryHistory, setQueryHistory] = useState<string[]>([]);

  const inputRef = useRef<HTMLInputElement>(null);
  const modelDropdownRef = useRef<HTMLDivElement>(null);
  const threadEndRef = useRef<HTMLDivElement>(null);
  const autoQueriedRef = useRef(false);

  // Hydrate persisted browser state & URL context safely on client
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setGeminiApiKey(readInitialKey());
      setSelectedModel(readInitialModel());
      setQueryHistory(readInitialHistory());

      const params = new URLSearchParams(window.location.search);
      const s = Number(params.get('surah'));
      const a = Number(params.get('ayah'));
      const q = params.get('q') || '';
      if (s >= 1 && s <= 114) {
        setSurahContext(s);
        if (a >= 1) setAyahContext(a);
      }
      if (q) setQuery(q);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // Probe server-side /api/ai/study availability once on mount (gracefully handles static GitHub Pages 404/405)
  useEffect(() => {
    let active = true;
    const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
    fetch(`${basePath}/api/ai/study`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ healthCheck: true })
    })
      .then(async (res) => {
        if (!active) return;
        if (res.ok) {
          const data = (await res.json()) as { configured?: boolean };
          setServerConfigured(Boolean(data.configured));
        } else {
          setServerConfigured(false);
        }
      })
      .catch(() => {
        if (active) setServerConfigured(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Close popovers on outside click / Escape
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

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isLoading]);

  const handleSelectModel = (model: string) => {
    const clean = normalizeGeminiModel(model);
    setSelectedModel(clean);
    setShowModelDropdown(false);
    if (typeof window !== 'undefined') {
      localStorage.setItem(MODEL_KEY, clean);
    }
  };

  const handleSaveConfig = () => {
    if (typeof window !== 'undefined') {
      const trimmed = geminiApiKey.trim();
      if (trimmed) {
        localStorage.setItem(API_KEY_STORAGE, trimmed);
      } else {
        localStorage.removeItem(API_KEY_STORAGE);
      }
      localStorage.setItem(MODEL_KEY, selectedModel);
      setKeySaved(true);
      setTimeout(() => {
        setKeySaved(false);
        setShowConfig(false);
      }, 1000);
    }
  };

  const handleTestKey = async () => {
    const keyToTest = geminiApiKey.trim();
    if (!keyToTest) {
      setKeyTestState({
        status: 'error',
        message: t('অনুগ্রহ করে আগে একটি Gemini API কী লিখুন।', 'Please enter a Gemini API key first.')
      });
      return;
    }
    setKeyTestState({ status: 'testing' });
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(selectedModel)}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': keyToTest
          },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: 'Reply with OK' }] }],
            generationConfig: { maxOutputTokens: 8 }
          })
        }
      );
      if (res.ok) {
        localStorage.setItem(API_KEY_STORAGE, keyToTest);
        localStorage.setItem(MODEL_KEY, selectedModel);
        setKeyTestState({
          status: 'ok',
          message: t(`সফলভাবে সংযুক্ত হয়েছে (${selectedModel})!`, `Connected successfully (${selectedModel})!`)
        });
      } else {
        const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
        setKeyTestState({
          status: 'error',
          message: body?.error?.message || `HTTP ${res.status}`
        });
      }
    } catch {
      setKeyTestState({
        status: 'error',
        message: t('নেটওয়ার্ক ত্রুটি — আবার চেষ্টা করুন।', 'Network error while validating key.')
      });
    }
  };

  const handleClearHistory = () => {
    setQueryHistory([]);
    if (typeof window !== 'undefined') {
      localStorage.removeItem(HISTORY_KEY);
      localStorage.removeItem(LEGACY_HISTORY_KEY);
    }
  };

  const handleClearChat = () => {
    setMessages([]);
    setQuery('');
    inputRef.current?.focus();
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const handleAsk = useCallback(async (questionText: string) => {
    const q = questionText.trim();
    if (!q || isLoading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: q,
      timestamp: Date.now()
    };

    const conversationHistory: AIConversationTurn[] = messages
      .filter((m) => m.role === 'user' || (m.result?.source_mode === 'live_ai' && m.text.trim()))
      .slice(-6)
      .map((m) => ({
        role: m.role === 'user' ? 'user' : 'model',
        text: m.text
      }));

    setMessages((prev) => [...prev, userMsg]);
    setQuery('');
    setIsLoading(true);

    setQueryHistory((prev) => {
      const updated = [q, ...prev.filter((item) => item !== q)].slice(0, 12);
      if (typeof window !== 'undefined') {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
      }
      return updated;
    });

    try {
      let data: AISearchResult | null = null;
      const customKey = geminiApiKey.trim() || undefined;

      // Call server API route only if it is known to exist/be configured
      if (serverConfigured !== false && !customKey) {
        try {
          const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
          const res = await fetch(`${basePath}/api/ai/study`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              query: q,
              surahContext,
              ayahContext,
              language,
              modelName: selectedModel,
              history: conversationHistory
            })
          });
          if (res.ok) {
            data = (await res.json()) as AISearchResult;
          } else {
            setServerConfigured(false);
          }
        } catch {
          setServerConfigured(false);
        }
      }

      if (!data) {
        data = await queryAIStudyAssistant({
          query: q,
          surahContext,
          ayahContext,
          language,
          customApiKey: customKey,
          modelName: selectedModel,
          history: conversationHistory
        });
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.answer || data.error_message || '',
          result: data,
          timestamp: Date.now()
        }
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: t(
            'দুঃখিত, এই মুহূর্তে উত্তর তৈরি করা সম্ভব হয়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
            'Sorry, Alem Ai could not generate a response right now. Please retry.'
          ),
          result: {
            answer: '',
            references: [],
            scholarly_caveat: t(
              'সতর্কতা: এটি একটি শিক্ষামূলক পর্যালোচনা এবং কোনো ধর্মীয় ফতোয়া নয়।',
              'Educational study notice: not a formal legal fatwa.'
            ),
            source_mode: 'unavailable',
            error_message: t(
              'অপ্রত্যাশিত ত্রুটি হয়েছে। অনুগ্রহ করে পুনরায় চেষ্টা করুন।',
              'An unexpected error occurred. Please retry.'
            )
          },
          timestamp: Date.now()
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  }, [ayahContext, geminiApiKey, isLoading, language, messages, selectedModel, serverConfigured, surahContext, t]);

  // Auto-submit once if user arrives from a link with ?q=...
  useEffect(() => {
    if (autoQueriedRef.current || serverConfigured === null) return;
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const q = params.get('q')?.trim();
    if (q) {
      autoQueriedRef.current = true;
      const timer = window.setTimeout(() => {
        void handleAsk(q);
      }, 50);
      return () => window.clearTimeout(timer);
    }
  }, [serverConfigured, handleAsk]);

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
            void handleAsk(transcript);
          }
        };
        recognition.start();
      } catch {
        setIsListening(false);
      }
    } else {
      inputRef.current?.focus();
    }
  };

  const contextSurahMeta = surahContext ? getSurahByNumber(surahContext) : undefined;
  const isLiveReady = Boolean(geminiApiKey.trim()) || serverConfigured === true;

  const suggestedPrompts = language === 'bn'
    ? [
        'আয়াতুল কুরসির (২:২৫৫) মূল শিক্ষা কী?',
        'বিপদে ধৈর্য ও সবর সম্পর্কে কুরআনে কী বলা হয়েছে?',
        'কুরআনে পিতা-মাতার অধিকার কী?',
        'রিযিক বৃদ্ধির ব্যাপারে কুরআনের নির্দেশনা কী?',
        'সূরা ইখলাসে তাওহীদের ব্যাখ্যা দাও',
        'দোয়া কবুল সম্পর্কে কুরআন কী বলে?'
      ]
    : [
        'What is the core message of Ayatul Kursi (2:255)?',
        'What does the Quran teach about patience in hardship?',
        'Rights and kindness toward parents in the Quran',
        'What does the Quran say about Rizq and Taqwa?',
        'Explain Tawhid in Surah Al-Ikhlas (112:1-4)',
        'Verses about dua and Allah’s nearness'
      ];

  return (
    <div className="min-h-[82vh] py-4 sm:py-8 px-3 sm:px-6 bg-[var(--background)] transition-colors">
      <div className="max-w-4xl mx-auto flex flex-col gap-4">

        {/* Top Header Card */}
        <div className="rounded-2xl sm:rounded-3xl bg-[#0b3d2e] text-[#fdf8ee] border border-[#c9a86a]/35 px-4 sm:px-6 py-4 shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <QuranlyLogo className="w-10 h-10 rounded-xl shrink-0" />
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[#fdf8ee]">Alem Ai</h1>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      isLiveReady
                        ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
                        : 'bg-[#c9a86a]/20 text-[#e7cf9a] border border-[#c9a86a]/40'
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${isLiveReady ? 'bg-emerald-300' : 'bg-[#c9a86a]'}`} />
                    {geminiApiKey.trim()
                      ? t('কাস্টম কী সক্রিয়', 'Custom Key Active')
                      : serverConfigured === true
                        ? t('লাইভ AI সক্রিয়', 'Live AI Active')
                        : serverConfigured === false
                          ? t('রেফারেন্স মোড', 'Grounded Lookup')
                          : t('সংযোগ যাচাই...', 'Checking...')}
                  </span>
                </div>
                <p className="text-xs text-[#fdf8ee]/75 font-bangla truncate">
                  {t(
                    'তানযিল উসমানী লিপি ও প্রামাণ্য তাফসীর ভিত্তিক কুরআন সহায়ক',
                    'Grounded in Tanzil Uthmani text & classical Tafsir sources'
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              {/* Model Dropdown */}
              <div ref={modelDropdownRef} className="relative">
                <button
                  type="button"
                  onClick={() => setShowModelDropdown((prev) => !prev)}
                  className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-[11px] font-semibold text-[#fdf8ee] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Cpu className="w-3.5 h-3.5 text-[#c9a86a]" />
                  <span className="hidden sm:inline">{selectedModel.replace('gemini-', '')}</span>
                  <ChevronDown className="w-3 h-3 opacity-70" />
                </button>

                {showModelDropdown && (
                  <div className="absolute right-0 top-full mt-2 w-72 p-2 rounded-2xl bg-[var(--card)] text-[var(--foreground)] border border-[var(--border)] shadow-xl z-50">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted-foreground)] px-2.5 py-1.5">
                      {t('Gemini মডেল নির্বাচন করুন', 'Select Gemini Model')}
                    </div>
                    {MODEL_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectModel(opt.id)}
                        className={`w-full text-left p-2.5 rounded-xl text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          selectedModel === opt.id
                            ? 'bg-[var(--primary-light)] text-[var(--primary)] font-semibold'
                            : 'hover:bg-[var(--muted)]'
                        }`}
                      >
                        <div>
                          <div className="font-semibold font-bangla">{language === 'bn' ? opt.labelBn : opt.labelEn}</div>
                          <div className="text-[10px] text-[var(--muted-foreground)] font-bangla">{language === 'bn' ? opt.descBn : opt.descEn}</div>
                        </div>
                        {selectedModel === opt.id && <Check className="w-4 h-4 text-[var(--primary)] shrink-0" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={toggleLanguage}
                className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                title={t('ভাষা পরিবর্তন', 'Switch Language')}
              >
                <Languages className="w-3.5 h-3.5 text-[#c9a86a]" />
                <span>{language === 'bn' ? 'বাং' : 'EN'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowHistoryModal(true)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 cursor-pointer"
                title={t('অনুসন্ধানের ইতিহাস', 'Search History')}
                aria-label="Search History"
              >
                <History className="w-3.5 h-3.5 text-[#e7cf9a]" />
              </button>

              <button
                type="button"
                onClick={() => setShowConfig((prev) => !prev)}
                className="px-2.5 py-1.5 rounded-xl bg-[#c9a86a] hover:bg-[#d8bb80] text-[#0b3d2e] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                title={t('API সেটিংস', 'API Settings')}
              >
                <Settings className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t('সেটিংস', 'Settings')}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowHelpModal(true)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 cursor-pointer"
                title={t('সহায়তা', 'Help')}
                aria-label="Help"
              >
                <HelpCircle className="w-3.5 h-3.5 text-[#e7cf9a]" />
              </button>
            </div>
          </div>
        </div>

        {/* Helpful Notice when Static Host has No Server Key */}
        {serverConfigured === false && !geminiApiKey.trim() && !showConfig && (
          <div className="p-3.5 sm:p-4 rounded-2xl bg-[var(--gold-light)]/75 border border-[var(--gold)]/40 flex flex-wrap items-center justify-between gap-3 text-xs font-bangla">
            <div className="flex items-start gap-2.5 text-[var(--foreground)] min-w-0 flex-1">
              <KeyRound className="w-4 h-4 text-[var(--gold-dark)] dark:text-[var(--gold)] shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                {t(
                  'এই স্ট্যাটিক হোস্টিংয়ে সার্ভার AI কী সক্রিয় থাকে না। সম্পূর্ণ লাইভ কথোপকথনমূলক Alem Ai ব্যবহার করতে আপনার ফ্রি Google AI Studio Gemini API কী যুক্ত করুন — অথবা সরাসরি যাচাইকৃত আয়াত ও তাফসীর অনুসন্ধান করুন।',
                  'Server API keys cannot run on static GitHub Pages. Add your free Google AI Studio Gemini API key for full live conversational Alem Ai, or use verified Quran & Tafsir lookup.'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowConfig(true)}
              className="px-3.5 py-1.5 rounded-xl bg-[#0b3d2e] hover:bg-[#082d22] text-[#fdf8ee] font-semibold text-xs shrink-0 cursor-pointer"
            >
              {t('API কী যুক্ত করুন', 'Add API Key')}
            </button>
          </div>
        )}

        {/* Collapsible API Configuration Tray */}
        {showConfig && (
          <div className="p-5 rounded-2xl sm:rounded-3xl bg-[var(--card)] border border-[var(--gold)]/45 shadow-md space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[var(--primary)] dark:text-[var(--gold)]" />
                <h2 className="text-sm font-bold text-[var(--foreground)] font-bangla">
                  {t('Alem Ai — Gemini API সেটিংস', 'Alem Ai — Gemini API Settings')}
                </h2>
              </div>
              <a
                href="https://aistudio.google.com/app/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold text-[var(--primary)] dark:text-[var(--gold)] hover:underline inline-flex items-center gap-1 font-bangla"
              >
                <span>{t('ফ্রি Gemini API কী নিন', 'Get Free Gemini API Key')}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1">
                <label className="text-[11px] font-semibold text-[var(--muted-foreground)] font-bangla">
                  {t('আপনার Gemini API কী (শুধু আপনার ব্রাউজারে সংরক্ষিত থাকবে)', 'Your Gemini API Key (stored locally in your browser only)')}
                </label>
                <input
                  type="password"
                  value={geminiApiKey}
                  onChange={(e) => {
                    setGeminiApiKey(e.target.value);
                    setKeyTestState({ status: 'idle' });
                  }}
                  placeholder="AIzaSy..."
                  className="w-full text-xs font-mono p-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] focus:outline-hidden focus:border-[var(--primary)]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-[var(--muted-foreground)] font-bangla">
                  {t('ডিফল্ট মডেল', 'Default Model')}
                </label>
                <select
                  value={selectedModel}
                  onChange={(e) => handleSelectModel(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] font-medium"
                >
                  {MODEL_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {language === 'bn' ? opt.labelBn : opt.labelEn}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {keyTestState.status !== 'idle' && (
              <div
                className={`p-3 rounded-xl text-xs flex items-center gap-2 font-bangla ${
                  keyTestState.status === 'ok'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800'
                    : keyTestState.status === 'error'
                      ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-800'
                      : 'bg-[var(--muted)] text-[var(--muted-foreground)]'
                }`}
              >
                {keyTestState.status === 'testing' && <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />}
                {keyTestState.status === 'ok' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                {keyTestState.status === 'error' && <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
                <span>
                  {keyTestState.status === 'testing'
                    ? t('API কী যাচাই করা হচ্ছে...', 'Testing API key...')
                    : keyTestState.message}
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={handleTestKey}
                disabled={keyTestState.status === 'testing'}
                className="px-3.5 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--background)] hover:border-[var(--primary)] text-xs font-semibold text-[var(--foreground)] cursor-pointer font-bangla"
              >
                {t('সংযোগ পরীক্ষা করুন', 'Test Connection')}
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowConfig(false)}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
                >
                  {t('বন্ধ করুন', 'Close')}
                </button>
                <button
                  type="button"
                  onClick={handleSaveConfig}
                  className="px-4 py-1.5 rounded-xl bg-[#0b3d2e] hover:bg-[#082d22] text-[#fdf8ee] text-xs font-semibold cursor-pointer font-bangla"
                >
                  {keySaved ? t('সংরক্ষিত হয়েছে!', 'Saved!') : t('সংরক্ষণ করুন', 'Save')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Active Surah/Ayah Context Chip */}
        {surahContext && ayahContext && contextSurahMeta && (
          <div className="px-4 py-2.5 rounded-2xl bg-[var(--primary-light)] border border-[var(--primary)]/25 flex flex-wrap items-center justify-between gap-2 text-xs font-bangla">
            <div className="flex items-center gap-2 text-[var(--primary)] dark:text-[#fdf8ee] font-semibold">
              <BookOpen className="w-4 h-4 shrink-0" />
              <span>
                {language === 'bn'
                  ? `নির্বাচিত আয়াত: সূরা ${contextSurahMeta.name_bn} [${surahContext}:${ayahContext}]`
                  : `Study Focus: Surah ${contextSurahMeta.name_en} [${surahContext}:${ayahContext}]`}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <Link
                href={`/read/${surahContext}#ayah-${surahContext}-${ayahContext}`}
                className="text-[var(--primary)] dark:text-[var(--gold)] font-semibold hover:underline inline-flex items-center gap-1"
              >
                <span>{t('রিডারে খুলুন', 'Open in Reader')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => {
                  setSurahContext(undefined);
                  setAyahContext(undefined);
                }}
                className="text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
                aria-label="Clear ayah context"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Main Conversation Canvas */}
        <div className="rounded-2xl sm:rounded-3xl bg-[var(--card)] border border-[var(--border)] shadow-sm flex flex-col min-h-[460px] overflow-hidden">
          <div className="flex-1 p-4 sm:p-6 space-y-5 overflow-y-auto max-h-[62vh]">
            {messages.length === 0 ? (
              <div className="py-6 sm:py-10 text-center space-y-6 max-w-2xl mx-auto">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--primary-light)] border border-[var(--gold)]/40 flex items-center justify-center">
                  <Sparkles className="w-7 h-7 text-[var(--primary)] dark:text-[var(--gold)]" />
                </div>
                <div className="space-y-2">
                  <h2 className="text-2xl sm:text-3xl font-bold text-[var(--primary)] dark:text-[#fdf8ee] font-bangla-serif">
                    {t('আসসালামু আলাইকুম — কী জানতে চান?', 'Assalamu Alaikum — How can Alem Ai help?')}
                  </h2>
                  <p className="text-xs sm:text-sm text-[var(--muted-foreground)] font-bangla leading-relaxed">
                    {t(
                      'যেকোনো আয়াত (যেমন ২:২৫৫), সূরা, বিষয়ভিত্তিক শিক্ষা অথবা তাফসীর নিয়ে প্রশ্ন করুন। প্রতিটি উত্তর কুরআনের মূল পাঠ ও প্রামাণ্য তাফসীরের সাথে আলাদাভাবে চিহ্নিত করা হয়।',
                      'Ask about any ayah (e.g. 2:255), Surah, thematic guidance, or Tafsir. Responses distinguish Quranic text, sourced Tafsir, and educational explanation.'
                    )}
                  </p>
                </div>

                {/* Suggested Questions Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
                  {suggestedPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void handleAsk(prompt)}
                      className="p-3 rounded-2xl bg-[var(--background)] hover:bg-[var(--primary-light)]/70 border border-[var(--border)] hover:border-[var(--gold)] text-xs sm:text-[13px] font-medium text-[var(--foreground)] font-bangla flex items-center justify-between gap-2 transition-colors cursor-pointer"
                    >
                      <span>{prompt}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[var(--gold-dark)] dark:text-[var(--gold)] shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                if (msg.role === 'user') {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[85%] sm:max-w-[75%] px-4 py-2.5 rounded-2xl rounded-tr-sm bg-[#0b3d2e] text-[#fdf8ee] text-sm font-bangla leading-relaxed shadow-xs">
                        {msg.text}
                      </div>
                    </div>
                  );
                }

                const res = msg.result;
                const isUnavailable = res?.source_mode === 'unavailable';
                const isLookup = res?.source_mode === 'grounded_lookup';
                const isLive = res?.source_mode === 'live_ai';

                return (
                  <div key={msg.id} className="flex items-start gap-3">
                    <QuranlyLogo className="w-8 h-8 rounded-lg shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0 space-y-3">
                      {/* Source Mode Badge + Actions */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
                          {isLive && (
                            <ProvenanceBadge
                              kind="ai"
                              compact
                              label={
                                res?.model_used
                                  ? `${t('AI ব্যাখ্যা', 'AI Explanation')} · ${res.model_used}`
                                  : t('AI ব্যাখ্যা (তাফসীর নয়)', 'AI Explanation (Not Tafsir)')
                              }
                            />
                          )}
                          {isLookup && (
                            <ProvenanceBadge
                              kind="tafsir"
                              compact
                              label={t('প্রামাণ্য উদ্ধৃতি (লাইভ AI অফলাইন)', 'Sourced Lookup (AI Offline)')}
                            />
                          )}
                          {isUnavailable && (
                            <span className="px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/25 font-bangla">
                              {t('লাইভ AI সংযুক্ত নয়', 'AI Backend Unavailable')}
                            </span>
                          )}
                        </div>

                        {res?.answer && (
                          <button
                            type="button"
                            onClick={() => handleCopy(msg.id, res.answer)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--muted-foreground)] hover:text-[var(--primary)] cursor-pointer font-bangla"
                          >
                            {copiedId === msg.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedId === msg.id ? t('কপি হয়েছে', 'Copied') : t('কপি', 'Copy')}</span>
                          </button>
                        )}
                      </div>

                      {/* Error/Notice Banner when unavailable or lookup fallback */}
                      {res?.error_message && (
                        <div className="p-3 rounded-2xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-300/70 dark:border-amber-800/60 text-xs text-amber-950 dark:text-amber-100 flex flex-wrap items-center justify-between gap-2 font-bangla">
                          <div className="flex items-start gap-2 flex-1 min-w-0">
                            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                            <span className="leading-relaxed">{res.error_message}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowConfig(true)}
                            className="px-2.5 py-1 rounded-lg bg-[#0b3d2e] text-[#fdf8ee] text-[11px] font-semibold shrink-0 cursor-pointer"
                          >
                            {t('API সেটিংস', 'API Settings')}
                          </button>
                        </div>
                      )}

                      {/* Answer Text */}
                      {res?.answer && (
                        <div className="p-4 rounded-2xl rounded-tl-sm bg-[var(--background)] border border-[var(--border)] text-sm leading-[1.85] text-[var(--foreground)] whitespace-pre-line font-bangla">
                          {res.answer}
                        </div>
                      )}

                      {/* Verified Quranic References */}
                      {res && res.references.length > 0 && (
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="text-[11px] font-bold text-[var(--primary)] dark:text-[var(--gold)] uppercase tracking-wider flex items-center gap-1.5 font-bangla">
                              <BookOpen className="w-3.5 h-3.5" />
                              <span>
                                {t('যাচাইকৃত কুরআনের আয়াত', 'Verified Quranic Verses')} ({res.references.length})
                              </span>
                            </div>
                            <ProvenanceBadge kind="quran" compact />
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                            {res.references.map((ref, idx) => {
                              const sMeta = getSurahByNumber(ref.surah);
                              return (
                                <div
                                  key={`${ref.surah}:${ref.ayah}-${idx}`}
                                  className="p-3.5 rounded-2xl border border-[var(--border)] bg-[var(--background)] hover:border-[var(--gold)] transition-colors space-y-2"
                                >
                                  <div className="flex items-center justify-between gap-2 text-xs">
                                    <span className="font-bold text-[var(--foreground)] font-bangla">
                                      {language === 'bn'
                                        ? `সূরা ${sMeta?.name_bn || ref.surah} [${ref.surah}:${ref.ayah}]`
                                        : `Surah ${sMeta?.name_en || ref.surah} [${ref.surah}:${ref.ayah}]`}
                                    </span>
                                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--primary-light)] text-[var(--primary)] font-semibold font-bangla">
                                      {ref.relevance}
                                    </span>
                                  </div>
                                  <p className="font-arabic text-xl text-right leading-[2] text-[var(--foreground)]" dir="rtl">
                                    {ref.text_ar}
                                  </p>
                                  <p className="text-xs text-[var(--foreground)]/80 font-bangla-serif leading-relaxed">
                                    “{ref.translation}”
                                  </p>
                                  <div className="flex items-center justify-between pt-1 text-[11px] font-semibold font-bangla">
                                    <Link
                                      href={`/tafsir?surah=${ref.surah}&ayah=${ref.ayah}`}
                                      className="text-[var(--gold-dark)] dark:text-[var(--gold)] hover:underline"
                                    >
                                      {t('তাফসীর পড়ুন', 'Read Tafsir')}
                                    </Link>
                                    <Link
                                      href={`/read/${ref.surah}#ayah-${ref.surah}-${ref.ayah}`}
                                      className="text-[var(--primary)] dark:text-emerald-300 hover:underline inline-flex items-center gap-1"
                                    >
                                      <span>{t('রিডারে খুলুন', 'Open Reader')}</span>
                                      <ArrowRight className="w-3 h-3" />
                                    </Link>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Trusted Sources Row */}
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bangla">
                        <span className="font-semibold text-[var(--muted-foreground)]">{t('উৎস:', 'Sources:')}</span>
                        {(res?.sources_used && res.sources_used.length > 0
                          ? res.sources_used
                          : ['Tanzil Uthmani', 'Ibn Kathir', 'Ahsanul Bayaan']
                        ).map((src) => (
                          <span
                            key={src}
                            className="px-2 py-0.5 rounded-full bg-[var(--muted)] border border-[var(--border)] text-[var(--foreground)] font-medium"
                          >
                            {src}
                          </span>
                        ))}
                      </div>

                      {/* Scholarly Caveat */}
                      {res?.scholarly_caveat && (
                        <div className="p-2.5 rounded-xl bg-[var(--gold-light)]/50 border border-[var(--gold)]/30 flex items-start gap-2 text-[11px] text-[var(--gold-foreground)] dark:text-[var(--foreground)] font-bangla">
                          <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-[var(--gold-dark)] dark:text-[var(--gold)] mt-0.5" />
                          <span>{res.scholarly_caveat}</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}

            {isLoading && (
              <div className="flex items-start gap-3">
                <QuranlyLogo className="w-8 h-8 rounded-lg shrink-0" />
                <div className="p-3.5 rounded-2xl bg-[var(--background)] border border-[var(--border)] flex items-center gap-2.5 text-xs font-bangla text-[var(--muted-foreground)]">
                  <RefreshCw className="w-4 h-4 animate-spin text-[var(--primary)]" />
                  <span>
                    {t(
                      'প্রামাণ্য আয়াত ও তাফসীর যাচাই করে উত্তর প্রস্তুত করা হচ্ছে...',
                      'Retrieving verified verses & Tafsir before responding...'
                    )}
                  </span>
                </div>
              </div>
            )}

            <div ref={threadEndRef} />
          </div>

          {/* Input Composer */}
          <div className="p-3 sm:p-4 border-t border-[var(--border)] bg-[var(--background)]/70">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleAsk(query);
              }}
              className="flex items-center gap-2"
            >
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearChat}
                  className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer shrink-0"
                  title={t('নতুন চ্যাট', 'Clear chat')}
                  aria-label="Clear chat"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}

              <div className="flex-1 flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-[var(--card)] border border-[var(--border)] focus-within:border-[var(--primary)] focus-within:ring-2 focus-within:ring-[var(--primary)]/15 transition-all">
                <Sparkles className="w-4 h-4 text-[var(--gold-dark)] dark:text-[var(--gold)] shrink-0" />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t(
                    'Alem Ai-কে প্রশ্ন করুন (যেমন: ২:২৫৫, সবর, তাওহীদ)...',
                    'Ask Alem Ai (e.g. 2:255, patience, Tawhid)...'
                  )}
                  className="w-full bg-transparent text-xs sm:text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none font-bangla"
                />
                <button
                  type="button"
                  onClick={handleMicClick}
                  className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                    isListening ? 'text-rose-600 bg-rose-50 dark:bg-rose-950/40' : 'text-[var(--muted-foreground)] hover:text-[var(--primary)]'
                  }`}
                  title={t('ভয়েস প্রশ্ন', 'Voice Input')}
                  aria-label="Voice Input"
                >
                  <Mic className="w-4 h-4" />
                </button>
              </div>

              <button
                type="submit"
                disabled={isLoading || !query.trim()}
                className="px-4 py-2.5 rounded-2xl bg-[#0b3d2e] hover:bg-[#082d22] disabled:opacity-40 text-[#fdf8ee] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors font-bangla"
              >
                {isLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4 text-[#c9a86a]" />}
                <span className="hidden sm:inline">{t('পাঠান', 'Send')}</span>
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* History Modal */}
      {showHistoryModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => setShowHistoryModal(false)}
        >
          <div
            className="w-full max-w-md p-6 rounded-3xl bg-[var(--card)] border border-[var(--border)] shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-[var(--border)]">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-[var(--primary)]" />
                <h3 className="text-sm font-bold text-[var(--foreground)] font-bangla">
                  {t('সাম্প্রতিক প্রশ্নসমূহ', 'Recent Questions')}
                </h3>
              </div>
              <div className="flex items-center gap-3">
                {queryHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearHistory}
                    className="text-xs font-semibold text-rose-600 hover:underline inline-flex items-center gap-1 cursor-pointer font-bangla"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>{t('মুছুন', 'Clear')}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowHistoryModal(false)}
                  className="text-xs font-semibold text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
                >
                  {t('বন্ধ করুন', 'Close')}
                </button>
              </div>
            </div>
            {queryHistory.length > 0 ? (
              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {queryHistory.map((h, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      setShowHistoryModal(false);
                      void handleAsk(h);
                    }}
                    className="w-full text-left p-2.5 rounded-xl text-xs hover:bg-[var(--muted)] text-[var(--foreground)] transition-colors flex items-center justify-between gap-2 cursor-pointer font-bangla"
                  >
                    <span className="truncate">{h}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[var(--gold-dark)] shrink-0" />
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => setShowHelpModal(false)}
        >
          <div
            className="w-full max-w-md p-6 rounded-3xl bg-[var(--card)] border border-[var(--border)] shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-[var(--border)]">
              <div className="flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-[var(--primary)]" />
                <h3 className="text-sm font-bold text-[var(--foreground)] font-bangla">
                  {t('Alem Ai সম্পর্কে ও নির্ভরযোগ্যতা', 'About Alem Ai & Accuracy')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="text-xs font-semibold text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
              >
                {t('বন্ধ করুন', 'Close')}
              </button>
            </div>
            <div className="space-y-2.5 text-xs leading-relaxed text-[var(--muted-foreground)] font-bangla">
              <p>
                <strong className="text-[var(--foreground)]">{t('১. প্রামাণ্য উৎস:', '1. Verified Grounding:')}</strong>{' '}
                {t(
                  'প্রতিটি উদ্ধৃত সূরা:আয়াত তানযিল উসমানী ডেটাসেটের বিপরীতে যাচাই করা হয় এবং সরাসরি তাফসীর ইবনে কাসীর ও আহসানুল বায়ান থেকে প্রাসঙ্গিক নোট সংগ্রহ করা হয়।',
                  'Every cited Surah:Ayah is verified against canonical verse counts, with authentic Ibn Kathir and Ahsanul Bayaan excerpts fetched when available.'
                )}
              </p>
              <p>
                <strong className="text-[var(--foreground)]">{t('২. স্পষ্ট পার্থক্য:', '2. Clear Provenance:')}</strong>{' '}
                {t(
                  'কুরআনের আয়াত, প্রামাণ্য তাফসীর এবং AI-এর শিক্ষামূলক ব্যাখ্যা সবসময় আলাদাভাবে লেবেল করা থাকে।',
                  'Quranic verses, sourced classical Tafsir, and AI educational summaries are always labeled distinctly.'
                )}
              </p>
              <p>
                <strong className="text-[var(--foreground)]">{t('৩. নিজস্ব API কী:', '3. Free Personal API Key:')}</strong>{' '}
                {t(
                  'GitHub Pages স্ট্যাটিক হোস্টিংয়ে সার্ভার কী ব্যবহার করা যায় না। সেটিংসে আপনার ফ্রি Google AI Studio কী দিলে তা শুধু আপনার ব্রাউজারেই সংরক্ষিত থাকবে।',
                  'GitHub Pages is static hosting. Adding your own free Google AI Studio key in Settings stores it strictly in your browser localStorage.'
                )}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
