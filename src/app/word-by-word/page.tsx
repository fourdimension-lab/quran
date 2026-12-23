'use client';

import React from 'react';
import { QuranReader } from '@/components/reader/QuranReader';
import { Layers } from 'lucide-react';

export default function WordByWordPage() {
  return (
    <div>
      <div className="max-w-[1440px] mx-auto px-3 sm:px-4 pt-3">
        <div className="p-4 sm:p-5 rounded-2xl bg-[var(--card)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[var(--primary-light)] text-[var(--primary)] flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold text-[var(--foreground)] truncate">
                শব্দে শব্দে কুরআন ও ব্যাকরণ · Word-by-Word Quran
              </h1>
              <p className="text-xs text-[var(--muted-foreground)] font-bangla truncate">
                যেকোনো আয়াতের &quot;Word-by-word&quot; বাটনে ক্লিক করে বাংলা ও ইংরেজি শব্দার্থ দেখুন।
              </p>
            </div>
          </div>
          <span className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-[var(--primary-light)] text-[var(--primary)] shrink-0">
            114 Surahs · Bilingual WBW
          </span>
        </div>
      </div>

      <QuranReader initialSurahNumber={1} initialActiveWordByWordAyah={1} />
    </div>
  );
}
