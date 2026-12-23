import { Ayah, QuranWord } from '../../types/quran';
import { PRELOADED_AYAHS } from './ayahs-data';
import { SURAHS_DATA, getSurahByNumber } from './surahs';

// In-memory cache for fetched surahs so repeat requests are instant
const ayahsCache = new Map<number, Ayah[]>();

// Initialize cache with preloaded verified canonical data (Surahs 1, 112, 113, 114)
for (const [sNum, ayahs] of Object.entries(PRELOADED_AYAHS)) {
  ayahsCache.set(Number(sNum), ayahs);
}

interface QuranComWord {
  position?: number;
  text_uthmani?: string;
  text?: string;
  transliteration?: { text?: string };
  translation?: { text?: string };
  lemma?: string;
  root?: string;
  char_type_name?: string;
}

interface QuranComTranslation {
  resource_id?: number;
  text?: string;
}

interface QuranComVerse {
  verse_number?: number;
  text_uthmani?: string;
  juz_number?: number;
  hizb_number?: number;
  page_number?: number;
  words?: QuranComWord[];
  translations?: QuranComTranslation[];
}

function cleanHtml(txt: string): string {
  return txt
    .replace(/<sup[^>]*>.*?<\/sup>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .trim();
}

function getFetchOptions(): RequestInit & { next?: { revalidate: number } } {
  return typeof window === 'undefined' ? { next: { revalidate: 86400 } } : {};
}

/**
 * Fetch authentic Ayahs for any Surah (1 to 114) with verified Uthmani script,
 * Saheeh International English translation, Taisirul Quran Bangla translation,
 * and genuine bilingual (English + Bangla) word-by-word meanings.
 */
export async function getSurahAyahs(surahNumber: number): Promise<Ayah[]> {
  if (ayahsCache.has(surahNumber)) {
    return ayahsCache.get(surahNumber)!;
  }

  const surahMeta = getSurahByNumber(surahNumber);
  if (!surahMeta) {
    throw new Error(`Invalid Surah number: ${surahNumber}`);
  }

  const fetchOpts = getFetchOptions();

  // Fetch English data + translations AND Bengali word-by-word meanings in parallel
  const [enRes, bnWordsRes] = await Promise.all([
    fetch(
      `https://api.quran.com/api/v4/verses/by_chapter/${surahNumber}?language=en&words=true&translations=20,161&fields=text_uthmani&word_fields=text_uthmani,translation,transliteration&per_page=300`,
      fetchOpts
    ),
    fetch(
      `https://api.quran.com/api/v4/verses/by_chapter/${surahNumber}?language=bn&words=true&word_fields=translation&per_page=300`,
      fetchOpts
    ).catch(() => null)
  ]);

  if (!enRes.ok) {
    throw new Error(`Could not load Surah ${surahNumber} from Quran.com API (status ${enRes.status}).`);
  }

  const enData = (await enRes.json()) as { verses?: QuranComVerse[] };
  const bnData =
    bnWordsRes && bnWordsRes.ok
      ? ((await bnWordsRes.json()) as { verses?: QuranComVerse[] })
      : null;

  const bnWordsByVerse = new Map<number, Map<number, string>>();
  if (bnData?.verses) {
    for (let i = 0; i < bnData.verses.length; i++) {
      const bv = bnData.verses[i];
      const vNum = bv.verse_number || i + 1;
      const wordMap = new Map<number, string>();
      for (let wIdx = 0; wIdx < (bv.words?.length || 0); wIdx++) {
        const bw = bv.words![wIdx];
        if (bw.char_type_name === 'word' && bw.translation?.text) {
          wordMap.set(bw.position || wIdx + 1, bw.translation.text);
        }
      }
      bnWordsByVerse.set(vNum, wordMap);
    }
  }

  const parsedAyahs: Ayah[] = (enData.verses || []).map((v, idx) => {
    const ayahNum = v.verse_number || idx + 1;
    const rawWords = (v.words || []).filter((w) => w.char_type_name === 'word');
    const textAr =
      v.text_uthmani?.trim() ||
      rawWords.map((w) => w.text_uthmani || w.text || '').filter(Boolean).join(' ');

    const enObj =
      v.translations?.find((t) => t.resource_id === 20) ||
      v.translations?.find((t) => t.resource_id === 131) ||
      v.translations?.find((t) => t.resource_id === 85) ||
      v.translations?.find((t) => /[a-zA-Z]{3,}/.test(t.text || ''));

    const bnObj =
      v.translations?.find((t) => t.resource_id === 161) ||
      v.translations?.find((t) => t.resource_id === 213) ||
      v.translations?.find((t) => /[\u0980-\u09FF]/.test(t.text || ''));

    const transEn = enObj?.text ? cleanHtml(enObj.text) : '';
    const transBn = bnObj?.text ? cleanHtml(bnObj.text) : '';

    const bnWordMap = bnWordsByVerse.get(ayahNum);
    const words: QuranWord[] = rawWords.map((w, wIdx) => {
      const pos = w.position || wIdx + 1;
      const enWord = w.translation?.text || '';
      const bnWord = bnWordMap?.get(pos) || '';
      return {
        id: `${surahNumber}:${ayahNum}:${pos}`,
        surah: surahNumber,
        ayah: ayahNum,
        position: pos,
        arabic: w.text_uthmani || w.text || '',
        transliteration: w.transliteration?.text || '',
        translation_en: enWord,
        translation_bn: bnWord || enWord,
        lemma: w.lemma,
        root: w.root,
        part_of_speech: 'Word'
      };
    });

    return {
      surah_number: surahNumber,
      ayah_number: ayahNum,
      text_ar: textAr,
      translation_en: transEn,
      translation_bn: transBn,
      juz: v.juz_number || surahMeta.juz_start,
      hizb: v.hizb_number || 1,
      page: v.page_number || surahMeta.page_start,
      words: words.filter((w) => w.arabic)
    };
  });

  if (parsedAyahs.length === 0) {
    throw new Error(`No verified verses returned for Surah ${surahNumber}.`);
  }

  ayahsCache.set(surahNumber, parsedAyahs);
  return parsedAyahs;
}

/**
 * Find a single authentic Ayah by Surah and Ayah number without inventing placeholder data.
 */
export async function getAyahByKey(surahNumber: number, ayahNumber: number): Promise<Ayah | null> {
  try {
    const ayahs = await getSurahAyahs(surahNumber);
    return ayahs.find((a) => a.ayah_number === ayahNumber) || null;
  } catch {
    return null;
  }
}

/**
 * Find word occurrences across all cached/preloaded ayahs by root or arabic text
 */
export async function getWordOccurrences(
  wordArabic: string,
  root?: string
): Promise<{ surah: number; ayah: number; text_ar: string; translation_en: string }[]> {
  const results: { surah: number; ayah: number; text_ar: string; translation_en: string }[] = [];
  const cleanTarget = wordArabic.replace(/[\u064B-\u065F\u0670]/g, '').trim();

  for (const [, ayahs] of ayahsCache.entries()) {
    for (const a of ayahs) {
      const match = a.words?.some((w) => {
        if (root && w.root && w.root === root) return true;
        const cleanWord = w.arabic.replace(/[\u064B-\u065F\u0670]/g, '').trim();
        return cleanWord === cleanTarget;
      });
      if (match) {
        results.push({
          surah: a.surah_number,
          ayah: a.ayah_number,
          text_ar: a.text_ar,
          translation_en: a.translation_en
        });
      }
    }
  }

  return results;
}

function normalizeSearch(str: string): string {
  return str
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/ী/g, 'ি')
    .replace(/ূ/g, 'ু')
    .replace(/য়/g, 'য')
    .replace(/[-_]/g, '')
    .trim();
}

/**
 * Global search across cached authentic text, translations, transliteration, and all 114 Surah names
 */
export async function searchQuran(query: string, options?: { surah?: number; juz?: number; limit?: number }) {
  if (!query || query.trim().length === 0) return { surahs: [], ayahs: [] };
  const q = query.toLowerCase().trim();
  const qNorm = normalizeSearch(query);
  const limit = options?.limit || 20;

  const matchingSurahs = SURAHS_DATA.filter((s) =>
    s.number.toString() === q ||
    normalizeSearch(s.name_en).includes(qNorm) ||
    normalizeSearch(s.name_transliteration).includes(qNorm) ||
    normalizeSearch(s.name_bn).includes(qNorm) ||
    normalizeSearch(s.translation_en).includes(qNorm) ||
    normalizeSearch(s.translation_bn).includes(qNorm) ||
    normalizeSearch(s.name_ar).includes(qNorm)
  ).slice(0, 5);

  const matchingAyahs: Ayah[] = [];
  for (const [sNum, ayahs] of ayahsCache.entries()) {
    if (options?.surah && sNum !== options.surah) continue;
    for (const a of ayahs) {
      if (options?.juz && a.juz !== options.juz) continue;

      const inAr = a.text_ar.includes(q);
      const inEn = a.translation_en.toLowerCase().includes(q);
      const inBn = a.translation_bn.includes(q);
      const inTrans = a.transliteration?.toLowerCase().includes(q);

      if (inAr || inEn || inBn || inTrans) {
        matchingAyahs.push(a);
        if (matchingAyahs.length >= limit) break;
      }
    }
    if (matchingAyahs.length >= limit) break;
  }

  return {
    surahs: matchingSurahs,
    ayahs: matchingAyahs
  };
}
