'use client';

import React from 'react';
import { BookOpen, ScrollText, Languages, Sparkles, Info } from 'lucide-react';
import { useLanguage } from '@/lib/language/language-context';

export type ProvenanceKind = 'quran' | 'tafsir' | 'translation' | 'ai' | 'editorial';

interface ProvenanceBadgeProps {
  kind: ProvenanceKind;
  label?: string;
  detail?: string;
  compact?: boolean;
  className?: string;
}

const STYLE_MAP: Record<
  ProvenanceKind,
  {
    wrapper: string;
    icon: React.ComponentType<{ className?: string }>;
    defaultBn: string;
    defaultEn: string;
  }
> = {
  quran: {
    wrapper:
      'bg-[#0b3d2e] text-[#fdf8ee] border-[#0b3d2e] dark:bg-[#14533f] dark:border-[#c9a86a]/40',
    icon: BookOpen,
    defaultBn: 'মূল কুরআন (উসমানী)',
    defaultEn: 'Canonical Quran'
  },
  tafsir: {
    wrapper:
      'bg-teal-50 text-teal-900 border-teal-300 dark:bg-teal-950/50 dark:text-teal-200 dark:border-teal-700/70',
    icon: ScrollText,
    defaultBn: 'প্রামাণ্য তাফসীর',
    defaultEn: 'Authentic Tafsir'
  },
  translation: {
    wrapper:
      'bg-stone-100 text-stone-800 border-stone-300 dark:bg-stone-800/70 dark:text-stone-200 dark:border-stone-600/70',
    icon: Languages,
    defaultBn: 'অনুবাদ',
    defaultEn: 'Translation'
  },
  editorial: {
    wrapper:
      'bg-sky-50 text-sky-900 border-sky-200 dark:bg-sky-950/40 dark:text-sky-200 dark:border-sky-800/70',
    icon: Info,
    defaultBn: 'সম্পাদকীয় নোট',
    defaultEn: 'Editorial Note'
  },
  ai: {
    wrapper:
      'bg-amber-50 text-amber-950 border-amber-400 border-dashed dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-500/70',
    icon: Sparkles,
    defaultBn: 'AI ব্যাখ্যা (ফতোয়া নয়)',
    defaultEn: 'AI-Generated (Not Tafsir)'
  }
};

export function ProvenanceBadge({
  kind,
  label,
  detail,
  compact = false,
  className = ''
}: ProvenanceBadgeProps) {
  const { language } = useLanguage();
  const cfg = STYLE_MAP[kind];
  const Icon = cfg.icon;
  const text = label || (language === 'bn' ? cfg.defaultBn : cfg.defaultEn);

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border font-semibold font-bangla tracking-wide whitespace-nowrap ${
        compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]'
      } ${cfg.wrapper} ${className}`}
      title={detail || text}
    >
      <Icon className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />
      <span>{text}</span>
    </span>
  );
}

/**
 * Compact 3-pillar provenance legend explaining Quranly's visual distinction system.
 */
export function ProvenanceLegend({ className = '' }: { className?: string }) {
  const { t } = useLanguage();

  return (
    <div
      className={`rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 ${className}`}
    >
      <div className="space-y-1 max-w-md">
        <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--gold-dark)] dark:text-[var(--gold)] font-bangla">
          {t('উৎস ও নির্ভরযোগ্যতা নির্দেশিকা', 'Source Distinction Guide')}
        </div>
        <p className="text-xs text-[var(--muted-foreground)] font-bangla leading-relaxed">
          {t(
            'কুরআনের মূল পাঠ, উৎস-ভিত্তিক তাফসীর এবং Alem Ai উত্তর সর্বদা আলাদা রঙ ও ব্যাজে চিহ্নিত করা হয়।',
            'Canonical scripture, authentic sourced Tafsir, translations, and AI explanations are always visually separated.'
          )}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <ProvenanceBadge kind="quran" />
        <ProvenanceBadge kind="tafsir" />
        <ProvenanceBadge kind="translation" />
        <ProvenanceBadge kind="ai" />
      </div>
    </div>
  );
}
