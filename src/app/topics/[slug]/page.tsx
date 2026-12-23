import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTopicBySlug, QURAN_TOPICS_DATA } from '@/lib/quran-data/topics';
import { getSurahAyahs } from '@/lib/quran-data/quran-service';
import { getSurahByNumber } from '@/lib/quran-data/surahs';
import { Ayah } from '@/types/quran';
import { ArrowLeft, ArrowRight } from 'lucide-react';

interface TopicDetailPageProps {
  params: Promise<{
    slug: string;
  }>;
}

export function generateStaticParams() {
  return QURAN_TOPICS_DATA.map((topic) => ({
    slug: topic.slug
  }));
}

export async function generateMetadata({ params }: TopicDetailPageProps) {
  const { slug } = await params;
  const topic = getTopicBySlug(slug);
  if (!topic) return { title: 'Topic Not Found | Al-Quran' };

  return {
    title: `${topic.title_en} (${topic.title_bn}) - Quran Topics`,
    description: topic.description_en
  };
}

export default async function TopicDetailPage({ params }: TopicDetailPageProps) {
  const { slug } = await params;
  const topic = getTopicBySlug(slug);

  if (!topic) {
    notFound();
  }

  // Fetch authentic verses for every Surah referenced in this topic (cached in memory & Next ISR)
  const uniqueSurahs = Array.from(new Set(topic.verses.map((v) => v.surah)));
  const surahMap = new Map<number, Ayah[]>();

  await Promise.all(
    uniqueSurahs.map(async (sNum) => {
      try {
        const ayahs = await getSurahAyahs(sNum);
        surahMap.set(sNum, ayahs);
      } catch {
        // Leave missing rather than substituting fabricated text
      }
    })
  );

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">

      {/* Back button */}
      <div>
        <Link
          href="/topics"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--muted-foreground)] hover:text-[var(--primary)] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to All Topics</span>
        </Link>
      </div>

      {/* Hero Header */}
      <div className="p-6 sm:p-8 rounded-2xl bg-[var(--card)] border border-[var(--border)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs uppercase tracking-wider font-semibold px-3 py-1 rounded-full bg-[var(--primary-light)] text-[var(--primary)]">
            {topic.category} • <span className="font-bangla">{topic.category_bn}</span>
          </span>
          <span className="font-arabic text-xl font-semibold text-[var(--primary)]">
            {topic.title_ar}
          </span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold text-[var(--foreground)] tracking-tight">
          {topic.title_en}
        </h1>
        <div className="text-sm font-medium text-[var(--foreground)]/90 font-bangla">
          {topic.title_bn}
        </div>

        <div className="pt-2 text-xs sm:text-sm text-[var(--muted-foreground)] leading-relaxed space-y-2">
          <p>{topic.description_en}</p>
          <p className="font-bangla">{topic.description_bn}</p>
        </div>
      </div>

      {/* Relevant Ayahs Section */}
      <div className="space-y-4">
        <h2 className="text-xs font-bold text-[var(--muted-foreground)] tracking-wider uppercase">
          Referenced Verses ({topic.verses.length})
        </h2>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] divide-y divide-[var(--border)] overflow-hidden">
          {topic.verses.map((v, idx) => {
            const surahMeta = getSurahByNumber(v.surah);
            const ayahData = surahMap.get(v.surah)?.find((a) => a.ayah_number === v.ayah);

            return (
              <div key={idx} className="p-5 sm:p-6 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--primary-light)] text-[var(--primary)] text-xs font-semibold">
                    {surahMeta?.name_en || `Surah ${v.surah}`} • {v.surah}:{v.ayah}
                  </span>
                  <Link
                    href={`/read/${v.surah}#ayah-${v.surah}-${v.ayah}`}
                    className="text-xs font-semibold text-[var(--primary)] hover:underline flex items-center gap-1"
                  >
                    <span>Open in Reader</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                {ayahData ? (
                  <>
                    <p className="font-arabic text-2xl sm:text-3xl text-[var(--foreground)] text-right leading-[2.2]" dir="rtl">
                      {ayahData.text_ar}
                    </p>

                    {ayahData.translation_en && (
                      <p className="text-sm text-[var(--foreground)]/85 leading-relaxed">
                        {ayahData.translation_en}
                      </p>
                    )}

                    {ayahData.translation_bn && (
                      <p className="text-sm text-[var(--muted-foreground)] font-bangla leading-relaxed">
                        {ayahData.translation_bn}
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-xs text-[var(--muted-foreground)]">
                    Open Surah {v.surah}, Ayah {v.ayah} in the Quran Reader to load the verified text and translation.
                  </p>
                )}

                {v.notes_en && (
                  <div className="p-3 rounded-xl bg-[var(--background)] border border-[var(--border)] text-xs text-[var(--muted-foreground)]">
                    <span className="font-semibold text-[var(--foreground)]">Study Note: </span>
                    {v.notes_en}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

    </div>
  );
}
