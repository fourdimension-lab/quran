'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Copy, Check, Share2, Play, ArrowRight, Moon } from 'lucide-react';
import { useAudioPlayer } from '@/lib/audio/audio-player-context';
import { useLanguage } from '@/lib/language/language-context';

export interface DailyAyahItem {
  surah: number;
  ayah: number;
  surah_name_bn: string;
  surah_name_en: string;
  text_ar: string;
  text_bn: string;
  text_en: string;
}

function wrapCanvasText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function DailyAyahShareCard({ ayah }: { ayah: DailyAyahItem }) {
  const { language, t } = useLanguage();
  const { playAyah } = useAudioPlayer();
  const [copied, setCopied] = useState(false);
  const [sharing, setSharing] = useState(false);

  const handleCopy = () => {
    const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
    const siteUrl = typeof window !== 'undefined' ? `${window.location.origin}${basePath}/read/${ayah.surah}#ayah-${ayah.surah}-${ayah.ayah}` : 'https://fourdimension-lab.github.io/quranly/';
    const text = `${ayah.text_ar}\n\n"${ayah.text_bn}"\n"${ayah.text_en}"\n\n— সূরা ${ayah.surah_name_bn} [${ayah.surah}:${ayah.ayah}]\n${siteUrl}`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleShareImage = async () => {
    setSharing(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1080;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Deep Emerald Mushaf night card background
      ctx.fillStyle = '#0b3d2e';
      ctx.fillRect(0, 0, 1080, 1080);

      // Muted Gold double border
      ctx.strokeStyle = '#c9a86a';
      ctx.lineWidth = 6;
      ctx.strokeRect(42, 42, 996, 996);

      ctx.strokeStyle = 'rgba(201,168,106,0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(62, 62, 956, 956);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#e7cf9a';
      ctx.font = '600 28px Georgia, serif';
      ctx.fillText('আজকের আয়াত · DAILY AYAH', 540, 150);

      ctx.strokeStyle = '#c9a86a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(410, 195);
      ctx.lineTo(670, 195);
      ctx.stroke();

      // Main Arabic Verse
      ctx.direction = 'rtl';
      ctx.fillStyle = '#fdf8ee';
      ctx.font = '400 60px serif';
      const arLines = wrapCanvasText(ctx, ayah.text_ar, 840);
      let y = 370;
      for (const line of arLines) {
        ctx.fillText(line, 540, y);
        y += 98;
      }

      // Bangla Translation
      ctx.direction = 'ltr';
      ctx.fillStyle = '#e7cf9a';
      ctx.font = '500 34px Georgia, serif';
      const bnLines = wrapCanvasText(ctx, `"${ayah.text_bn}"`, 820);
      y += 45;
      for (const line of bnLines) {
        ctx.fillText(line, 540, y);
        y += 54;
      }

      // English Translation
      ctx.fillStyle = 'rgba(253,248,238,0.72)';
      ctx.font = 'italic 24px system-ui, sans-serif';
      const enLines = wrapCanvasText(ctx, ayah.text_en, 800);
      y += 28;
      for (const line of enLines) {
        ctx.fillText(line, 540, y);
        y += 38;
      }

      // Reference & Brand Footer
      ctx.fillStyle = '#fdf8ee';
      ctx.font = '700 26px system-ui, sans-serif';
      ctx.fillText(`সূরা ${ayah.surah_name_bn} (${ayah.surah}:${ayah.ayah})`, 540, 910);

      ctx.fillStyle = '#c9a86a';
      ctx.font = '500 22px system-ui, sans-serif';
      const displayHost = typeof window !== 'undefined' ? `${window.location.host}${process.env.NEXT_PUBLIC_BASE_PATH || ''}` : 'fourdimension-lab.github.io/quranly';
      ctx.fillText(`Quranly · ${displayHost}`, 540, 960);

      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob) return;

      const fileName = `quranly-${ayah.surah}-${ayah.ayah}.png`;
      const file = new File([blob], fileName, { type: 'image/png' });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `Quran ${ayah.surah}:${ayah.ayah}`,
          text: ayah.text_bn
        });
      } else {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        link.click();
        URL.revokeObjectURL(url);
      }
    } finally {
      setSharing(false);
    }
  };

  return (
    <div className="rounded-3xl bg-[#0b3d2e] text-[#fdf8ee] border border-[#c9a86a]/45 p-6 sm:p-7 h-full flex flex-col justify-between space-y-5 relative overflow-hidden shadow-md">
      <div className="absolute inset-0 bg-islamic-pattern opacity-30 pointer-events-none" />
      <div className="absolute -right-10 -top-10 w-44 h-44 rounded-full bg-[#c9a86a]/10 blur-2xl pointer-events-none" />

      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#e7cf9a] font-bangla">
          <Moon className="w-4 h-4 text-[#c9a86a]" />
          <span>{t('আজকের আয়াত', 'Daily Ayah')}</span>
        </div>
        <span className="text-[11px] text-[#fdf8ee]/70 font-bangla">
          {language === 'bn' ? ayah.surah_name_bn : ayah.surah_name_en} · {ayah.surah}:{ayah.ayah}
        </span>
      </div>

      <div className="relative z-10 space-y-3 py-2 text-center">
        <p
          className="font-arabic text-3xl sm:text-[2.15rem] text-[#fdf8ee] leading-[2.15] select-text"
          dir="rtl"
        >
          {ayah.text_ar}
        </p>
        <p className="text-sm sm:text-base text-[#f0dfb8] font-bangla-serif leading-relaxed max-w-lg mx-auto">
          “{ayah.text_bn}”
        </p>
        <p className="text-[11px] sm:text-xs text-[#fdf8ee]/70 leading-relaxed max-w-md mx-auto">
          — {language === 'bn' ? `সূরা ${ayah.surah_name_bn}, আয়াত ${ayah.ayah}` : `Surah ${ayah.surah_name_en}, Ayah ${ayah.ayah}`}
        </p>
      </div>

      <div className="relative z-10 pt-3 border-t border-white/15 flex flex-wrap items-center justify-between gap-2">
        <Link
          href={`/tafsir?surah=${ayah.surah}&ayah=${ayah.ayah}`}
          className="px-4 py-1.5 rounded-full border border-[#c9a86a]/60 bg-[#c9a86a]/15 hover:bg-[#c9a86a] hover:text-[#0b3d2e] text-[#f0dfb8] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors font-bangla"
        >
          <span>{t('আয়াতের ব্যাখ্যা', 'Read Tafsir')}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => playAyah(ayah.surah, ayah.ayah)}
            className="w-8 h-8 rounded-full border border-white/20 hover:border-[#c9a86a] text-[#fdf8ee]/85 hover:text-[#c9a86a] flex items-center justify-center transition-colors cursor-pointer"
            title={t('তিলাওয়াত শুনুন', 'Listen')}
            aria-label="Listen to Daily Ayah"
          >
            <Play className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleShareImage}
            disabled={sharing}
            className="w-8 h-8 rounded-full border border-white/20 hover:border-[#c9a86a] text-[#fdf8ee]/85 hover:text-[#c9a86a] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
            title={t('ছবি শেয়ার করুন', 'Share as Image')}
            aria-label="Share Daily Ayah as Image"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="w-8 h-8 rounded-full border border-white/20 hover:border-[#c9a86a] text-[#fdf8ee]/85 hover:text-[#c9a86a] flex items-center justify-center transition-colors cursor-pointer"
            title={copied ? t('কপি হয়েছে', 'Copied') : t('কপি করুন', 'Copy')}
            aria-label="Copy Daily Ayah"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#c9a86a]" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
}
