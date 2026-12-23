'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Sparkles } from 'lucide-react';
import { useLanguage } from '@/lib/language/language-context';

export function FloatingAlemAiButton() {
  const pathname = usePathname();
  const { t } = useLanguage();

  // Hide on the dedicated Alem Ai full-screen page
  if (pathname.startsWith('/ai-study') || pathname.startsWith('/ai-search')) {
    return null;
  }

  return (
    <Link
      href="/ai-study"
      className="fixed bottom-32 lg:bottom-20 right-4 sm:right-6 z-30 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#0b3d2e] hover:bg-[#082d22] text-[#fdf8ee] border border-[#c9a86a]/60 shadow-lg text-xs font-semibold font-bangla transition-transform hover:scale-[1.03] active:scale-95"
      title={t('Alem Ai কে জিজ্ঞাসা করুন', 'Ask Alem Ai')}
    >
      <Sparkles className="w-4 h-4 text-[#c9a86a]" />
      <span>{t('Alem Ai কে জিজ্ঞাসা করুন', 'Ask Alem Ai')}</span>
    </Link>
  );
}
