import type { Metadata, Viewport } from 'next';
import React, { Suspense } from 'react';
import { Inter, Amiri, Hind_Siliguri } from 'next/font/google';
import './globals.css';
import { Navbar } from '@/components/layout/Navbar';
import { MobileNav } from '@/components/layout/MobileNav';
import { Footer } from '@/components/layout/Footer';
import { AudioPlayerProvider } from '@/lib/audio/audio-player-context';
import { LanguageProvider } from '@/lib/language/language-context';
import { PersistentAudioBar } from '@/components/audio/PersistentAudioBar';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
});

const amiri = Amiri({
  subsets: ['arabic', 'latin'],
  weight: ['400', '700'],
  variable: '--font-amiri',
  display: 'swap',
});

const hindSiliguri = Hind_Siliguri({
  subsets: ['bengali', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-hind-siliguri',
  display: 'swap',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://quran.sakib.bond'),
  title: 'Al-Quran — Calm, Interactive Quran Reader with Alem Ai',
  description: 'Read, explore, study, and listen to the Holy Quran with verified Uthmani text, bilingual word-by-word meanings, authentic Tafsir, Azan collection, and Alem Ai.',
  keywords: ['Quran', 'Al-Quran', 'Alem Ai', 'Tafsir', 'Quran Bangla', 'Quran English', 'Word by word Quran', 'Quran Audio', 'Islamic Study'],
  authors: [{ name: 'Al-Quran Platform Team' }],
  manifest: '/manifest.json',
  openGraph: {
    title: 'Al-Quran — Calm, Interactive Quran Reader with Alem Ai',
    description: 'Read, explore, study, and listen to the Holy Quran with verified Uthmani text, bilingual word-by-word meanings, authentic Tafsir, Azan collection, and Alem Ai.',
    type: 'website',
    siteName: 'Al-Quran Platform',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Al-Quran — Interactive Quran Reader with Alem Ai',
    description: 'Read, explore, study, and listen to the Holy Quran with word-by-word meanings, authentic Tafsir, and Alem Ai.',
  },
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/favicon.ico', sizes: 'any' }
    ],
    apple: '/icon.svg'
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Al-Quran'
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
      className={`h-full antialiased scroll-smooth ${inter.variable} ${amiri.variable} ${hindSiliguri.variable}`}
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
            <Suspense fallback={<div className="h-14 border-b border-[var(--border)] bg-[var(--card)]" />}>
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
            <Footer />
          </AudioPlayerProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
