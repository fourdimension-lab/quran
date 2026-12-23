'use client';

import React, { useState, useEffect } from 'react';
import { Download, X } from 'lucide-react';
import { useLanguage } from '@/lib/language/language-context';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'alquran_pwa_dismissed';

export function PwaInstallPrompt() {
  const { t } = useLanguage();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (localStorage.getItem(DISMISS_KEY) === '1') return;

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setVisible(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  if (!visible || !deferredPrompt) return null;

  const handleInstall = async () => {
    try {
      await deferredPrompt.prompt();
      await deferredPrompt.userChoice;
    } finally {
      setVisible(false);
      setDeferredPrompt(null);
    }
  };

  const handleDismiss = () => {
    setVisible(false);
    localStorage.setItem(DISMISS_KEY, '1');
  };

  return (
    <div className="fixed bottom-32 lg:bottom-20 left-4 z-40 max-w-xs p-3.5 rounded-2xl bg-[var(--card)] border border-[var(--gold)]/50 shadow-xl flex items-center gap-3">
      <div className="w-9 h-9 rounded-xl bg-[#0b3d2e] text-[#c9a86a] flex items-center justify-center shrink-0">
        <Download className="w-4 h-4" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-bold text-[var(--foreground)] font-bangla">
          {t('হোম স্ক্রিনে যুক্ত করুন', 'Add to Home Screen')}
        </div>
        <div className="text-[11px] text-[var(--muted-foreground)] font-bangla">
          {t('অ্যাপের মতো দ্রুত ব্যবহার করুন', 'Use Al-Quran like a native app')}
        </div>
      </div>
      <button
        type="button"
        onClick={handleInstall}
        className="px-3 py-1.5 rounded-lg bg-[#0b3d2e] text-[#fdf8ee] text-[11px] font-semibold cursor-pointer shrink-0"
      >
        {t('ইনস্টল', 'Install')}
      </button>
      <button
        type="button"
        onClick={handleDismiss}
        className="p-1 text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
        aria-label="Dismiss install prompt"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
