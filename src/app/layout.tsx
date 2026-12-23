import type { Metadata, Viewport } from 'next';
import React, { Suspense } from 'react';
import { Inter, Amiri_Quran, Hind_Siliguri, Noto_Serif_Bengali } from 'next/font/google';
import './globals.css';
import { Navbar } from '@/components/layout/Navbar';
import { MobileNav } from '@/components/layout/MobileNav';
import { Footer } from '@/components/layout/Footer';
import { AudioPlayerProvider } from '@/lib/audio/audio-player-context';
import { AzanPlayerProvider } from '@/lib/audio/azan-player-context';
import { LanguageProvider } from '@/lib/language/language-context';
import { PersistentAudioBar } from '@/components/audio/PersistentAudioBar';
import { FloatingAlemAiButton } from '@/components/ai/FloatingAlemAiButton';
import { PwaInstallPrompt } from '@/components/layout/PwaInstallPrompt';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
});

const amiriQuran = Amiri_Quran({
  subsets: ['arabic'],
  weight: ['400'],
  variable: '--font-amiri-quran',
  display: 'swap',
});

const hindSiliguri = Hind_Siliguri({
  subsets: ['bengali', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-hind-siliguri',
  display: 'swap',
});

const notoSerifBengali = Noto_Serif_Bengali({
  subsets: ['bengali', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-noto-serif-bengali',
  display: 'swap',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0b3d2e',
};

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || '';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://quran.sakib.bond'),
  title: 'Quranly — পবিত্র কুরআন পড়ুন, বুঝুন ও শুনুন · Alem Ai',
  description: 'A serene Mushaf-inspired Quran reader with verified Uthmani text, Bangla & English translations, tap-for-word analysis, source-attributed Tafsir, Adhan player, and Alem Ai.',
  keywords: ['Quran', 'Al-Quran', 'Quranly', 'Alem Ai', 'Tafsir', 'Quran Bangla', 'Quran English', 'Word by word Quran', 'Adhan', 'Azan', 'Hifz'],
  authors: [{ name: 'Al-Quran Platform Team' }],
  manifest: `${BASE_PATH}/manifest.json`,
  openGraph: {
    title: 'Quranly — পবিত্র কুরআন পড়ুন, বুঝুন ও শুনুন',
    description: 'Mushaf-inspired Quran reader with Uthmani text, Bangla & English translations, Tafsir, Adhan player, and Alem Ai.',
    type: 'website',
    siteName: 'Quranly',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Quranly — পবিত্র কুরআন পড়ুন, বুঝুন ও শুনুন',
    description: 'Read, understand & listen to the Holy Quran with Tafsir, Adhan collection, and Alem Ai.',
  },
  icons: {
    icon: [
      { url: `${BASE_PATH}/icon.svg`, type: 'image/svg+xml' },
      { url: `${BASE_PATH}/favicon.ico`, sizes: 'any' }
    ],
    shortcut: `${BASE_PATH}/favicon.ico`,
    apple: `${BASE_PATH}/apple-touch-icon.png`
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Quranly'
  },
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
  }
};

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="bn"
      className={`h-full antialiased scroll-smooth ${inter.variable} ${amiriQuran.variable} ${hindSiliguri.variable} ${notoSerifBengali.variable}`}
    >
      <head>
        <script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8575731546488429"
          crossOrigin="anonymous"
        />
      </head>
      <body className="min-h-full flex flex-col bg-[var(--background)] text-[var(--foreground)] transition-colors overflow-x-clip w-full max-w-full relative">
        <LanguageProvider>
          <AudioPlayerProvider>
            <AzanPlayerProvider>
              <Suspense fallback={<div className="h-14 border-b border-[var(--border)] bg-[var(--background)]" />}>
                <Navbar />
              </Suspense>
              <div className="flex-1">
                <Suspense
                  fallback={
                    <div className="min-h-[50vh] flex items-center justify-center p-8">
                      <div className="w-7 h-7 border-2 border-[var(--primary)] border-t-transparent rounded-full animate-spin" />
                    </div>
                  }
                >
                  {children}
                </Suspense>
              </div>
              <PersistentAudioBar />
              <Suspense fallback={null}>
                <MobileNav />
              </Suspense>
              <FloatingAlemAiButton />
              <PwaInstallPrompt />
              <Footer />
            </AzanPlayerProvider>
          </AudioPlayerProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
