import { AISearchResult } from '../../types/quran';
import { getSurahByNumber, SURAHS_DATA } from '../quran-data/surahs';
import { getSurahAyahs } from '../quran-data/quran-service';
import { getTafsirForAyah, fetchTafsirForAyah } from '../quran-data/tafsir';

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
    finishReason?: string;
  }>;
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

export interface AIConversationTurn {
  role: 'user' | 'model';
  text: string;
}

export interface AIStudyRequest {
  query: string;
  surahContext?: number;
  ayahContext?: number;
  language?: 'en' | 'bn';
  customApiKey?: string;
  modelName?: string;
  history?: AIConversationTurn[];
}

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_FALLBACK_CHAIN = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.6-flash'];
const REQUEST_TIMEOUT_MS = 14000;

/**
 * Converts Bengali digits (০-৯) to Western ASCII digits (0-9).
 */
function bnToAsciiDigits(input: string): string {
  const map: Record<string, string> = {
    '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4',
    '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9'
  };
  return input.replace(/[০-৯]/g, (d) => map[d] || d);
}

/**
 * Normalizes deprecated/legacy Gemini model identifiers to the active verified default.
 */
export function normalizeGeminiModel(requested?: string | null): string {
  const trimmed = requested?.trim();
  if (!trimmed) return DEFAULT_GEMINI_MODEL;
  if (
    trimmed.includes('1.5') ||
    trimmed.includes('2.0') ||
    trimmed.includes('2.5') ||
    trimmed === 'gemini-flash-latest' ||
    trimmed === 'gemini-pro'
  ) {
    return DEFAULT_GEMINI_MODEL;
  }
  return trimmed;
}

/**
 * Validates whether a cited Surah and Ayah exist in the canonical Quran.
 */
export function validateQuranReference(surah: number, ayah: number): boolean {
  const surahMeta = getSurahByNumber(surah);
  if (!surahMeta) return false;
  return ayah >= 1 && ayah <= surahMeta.verses_count;
}

/**
 * Extracts explicit [Surah:Ayah] or named verse/surah references from a query.
 */
function extractQueryReferences(query: string): Array<{ surah: number; ayah: number }> {
  const ascii = bnToAsciiDigits(query);
  const refs: Array<{ surah: number; ayah: number }> = [];
  const push = (s: number, a: number) => {
    if (validateQuranReference(s, a) && !refs.some((r) => r.surah === s && r.ayah === a)) {
      refs.push({ surah: s, ayah: a });
    }
  };

  // Explicit Surah:Ayah patterns
  const pairRegex = /(?:\[|\(|\b)([1-9]\d{0,2})\s*:\s*([1-9]\d{0,2})(?:\]|\)|\b)/g;
  let match: RegExpExecArray | null;
  while ((match = pairRegex.exec(ascii)) !== null && refs.length < 4) {
    push(Number(match[1]), Number(match[2]));
  }

  const lower = query.toLowerCase();
  // Famous named verse shortcuts
  if (lower.includes('ayatul kursi') || lower.includes('ayat al-kursi') || lower.includes('আয়াতুল কুরসি') || lower.includes('আয়াতুল কুরসী')) {
    push(2, 255);
  }
  if ((lower.includes('yasin') || lower.includes('ya-sin') || lower.includes('ইয়াসিন') || lower.includes('ইয়াসীন')) && refs.length === 0) {
    push(36, 1);
  }
  if ((lower.includes('fatihah') || lower.includes('fatiha') || lower.includes('ফাতিহা')) && refs.length === 0) {
    push(1, 1);
  }
  if ((lower.includes('ikhlas') || lower.includes('ইখলাস')) && refs.length === 0) {
    push(112, 1);
  }
  if ((lower.includes('mulk') || lower.includes('মুলক')) && refs.length === 0) {
    push(67, 1);
  }
  if ((lower.includes('kahf') || lower.includes('কাহফ')) && refs.length === 0) {
    push(18, 1);
  }
  if ((lower.includes('rahman') || lower.includes('রহমান')) && refs.length === 0) {
    push(55, 1);
  }

  // Match "সূরা ৩৬" or "surah 36"
  if (refs.length === 0) {
    const surahOnly = /(?:surah|সূরা|সুরা)\s+([1-9]\d{0,2})\b/i.exec(ascii);
    if (surahOnly) {
      const sNum = Number(surahOnly[1]);
      if (sNum >= 1 && sNum <= 114) push(sNum, 1);
    }
  }

  return refs;
}

/**
 * Curated canonical topic lookup for honest grounded retrieval when live AI is offline.
 */
interface CuratedTopicMatch {
  keywords: string[];
  surah: number;
  ayah: number;
  summary_bn: string;
  summary_en: string;
  relevance_bn: string;
  relevance_en: string;
}

const CURATED_TOPIC_MATCHES: CuratedTopicMatch[] = [
  {
    keywords: ['patience', 'sabr', 'hardship', 'সবর', 'ধৈর্য', 'কষ্ট', 'বিপদ'],
    surah: 2,
    ayah: 153,
    summary_bn: 'কুরআনে সবর (ধৈর্য) ও সালাতের মাধ্যমে আল্লাহর সাহায্য প্রার্থনা করার নির্দেশ দেওয়া হয়েছে। সূরা আল-বাকারার ১৫৩ নং আয়াতে আল্লাহ ধৈর্যশীলদের সাথে থাকার প্রতিশ্রুতি দিয়েছেন এবং সূরা আশ-শারহ [৯৪:৬]-এ বলা হয়েছে: নিশ্চয়ই কষ্টের সাথে স্বস্তি রয়েছে।',
    summary_en: 'In the Quran, believers are commanded to seek help through patience (Sabr) and prayer. Surah Al-Baqarah [2:153] promises that Allah is with the patient, and Surah Ash-Sharh [94:6] reassures that with hardship comes ease.',
    relevance_bn: 'সবর ও সালাতের মাধ্যমে সাহায্য',
    relevance_en: 'Foundational command on Sabr'
  },
  {
    keywords: ['tawhid', 'oneness', 'monotheism', 'একত্ববাদ', 'তাওহীদ', 'আল্লাহ এক'],
    surah: 112,
    ayah: 1,
    summary_bn: 'তাওহীদ বা আল্লাহর একত্ববাদ ইসলামের মূল ভিত্তি। সূরা আল-ইখলাস [১১২:১-৪] ঘোষণা করে যে আল্লাহ একক, অদ্বিতীয়, অমুখাপেক্ষী, কারো পিতা বা সন্তান নন এবং তাঁর সমতুল্য কেউ নেই।',
    summary_en: 'Tawhid (the Oneness of Allah) is the foundational axis of the Quran. Surah Al-Ikhlas [112:1-4] declares that Allah is One, Eternal Refuge, neither begets nor is born, and has no equal.',
    relevance_bn: 'তাওহীদের মৌলিক ঘোষণা',
    relevance_en: 'Primary declaration of Tawhid'
  },
  {
    keywords: ['parent', 'mother', 'father', 'পিতা', 'মাতা', 'বাবা', 'মা', 'মা-বাবা'],
    surah: 17,
    ayah: 23,
    summary_bn: 'আল্লাহর ইবাদতের পরপরই পিতা-মাতার সাথে সদ্ব্যবহারের নির্দেশ দেওয়া হয়েছে। সূরা আল-ইসরা [১৭:২৩]-এ তাদের প্রতি বিরক্তিসূচক “উফ” শব্দটিও না বলতে এবং সম্মানজনক ভাষায় কথা বলতে নির্দেশ করা হয়েছে।',
    summary_en: 'Kindness and respect toward parents are commanded immediately after the worship of Allah alone. Surah Al-Isra [17:23] instructs believers never to utter even “uff” to them and to speak with noble words.',
    relevance_bn: 'পিতা-মাতার প্রতি সদ্ব্যবহার',
    relevance_en: 'Command of kindness to parents'
  },
  {
    keywords: ['rizq', 'provision', 'sustenance', 'রিযিক', 'রিজিক', 'জীবিকা'],
    surah: 65,
    ayah: 3,
    summary_bn: 'আল্লাহ তাআলা সকল সৃষ্টির রিযিকদাতা (আর-রাযযাক)। সূরা আত-তালাক [৬৫:২-৩]-এ তাকওয়া অবলম্বনকারীদের জন্য উত্তরণের পথ ও অকল্পনীয় উৎস থেকে রিযিকের প্রতিশ্রুতি দেওয়া হয়েছে।',
    summary_en: 'Allah is Ar-Razzaq, the Provider of all creation. Surah At-Talaq [65:2-3] promises that for whoever maintains Taqwa, Allah makes a way out and provides from unexpected sources.',
    relevance_bn: 'তাকওয়া ও রিযিকের প্রতিশ্রুতি',
    relevance_en: 'Promise of provision through Taqwa'
  },
  {
    keywords: ['prayer', 'salah', 'salat', 'namaz', 'সালাত', 'নামাজ', 'নামায'],
    surah: 29,
    ayah: 45,
    summary_bn: 'সালাত ইসলামের অন্যতম স্তম্ভ। সূরা আল-আনকাবুত [২৯:৪৫]-এ বলা হয়েছে, সালাত কায়েম করো; নিশ্চয়ই সালাত অশ্লীল ও মন্দ কাজ থেকে বিরত রাখে এবং আল্লাহর স্মরণই সর্বশ্রেষ্ঠ।',
    summary_en: 'Salah is a pillar of Islam. Surah Al-Ankabut [29:45] teaches that regular prayer restrains from immorality and wrongdoing, and remembrance of Allah is the greatest.',
    relevance_bn: 'সালাতের আত্মিক ভূমিকা',
    relevance_en: 'Moral & spiritual role of Salah'
  },
  {
    keywords: ['universe', 'expand', 'cosmos', 'মহাবিশ্ব', 'সম্প্রসারণ', 'সৃষ্টি'],
    surah: 51,
    ayah: 47,
    summary_bn: 'সূরা আয-যারিয়াত [৫১:৪৭]-এ আল্লাহ বলেন: আমি আমার শক্তি দ্বারা আকাশ নির্মাণ করেছি এবং অবশ্যই আমি এর সম্প্রসারণকারী। এটি সৃষ্টির বিশালতা নিয়ে চিন্তাভাবনার আহ্বান জানায়।',
    summary_en: 'In Surah Adh-Dhariyat [51:47], Allah states: “And the heaven We constructed with strength, and indeed, We are [its] expander.”',
    relevance_bn: 'আকাশ সৃষ্টি ও সম্প্রসারণ',
    relevance_en: 'Expansion of the heavens'
  },
  {
    keywords: ['judgement', 'judgment', 'hereafter', 'qiyamah', 'কিয়ামত', 'পরকাল', 'আখিরাত'],
    surah: 99,
    ayah: 7,
    summary_bn: 'আখিরাতে পূর্ণ বিচার ও জবাবদিহিতা ঈমানের মূল অংশ। সূরা আয-যিলযাল [৯৯:৭-৮] নিশ্চিত করে যে কেউ অণু পরিমাণ ভালো বা মন্দ কাজ করলেও তা দেখতে পাবে।',
    summary_en: 'Accountability in the Hereafter is central to Islamic faith. Surah Az-Zalzalah [99:7-8] affirms that whoever does an atom’s weight of good or evil will see it.',
    relevance_bn: 'আখিরাতে পূর্ণ বিচার',
    relevance_en: 'Justice on the Day of Judgement'
  },
  {
    keywords: ['forgiveness', 'repent', 'tawbah', 'istighfar', 'ক্ষমা', 'তওবা', 'ইস্তিগফার'],
    surah: 39,
    ayah: 53,
    summary_bn: 'আল্লাহর রহমত থেকে নিরাশ না হতে বলা হয়েছে। সূরা আয-যুমার [৩৯:৫৩]-এ আল্লাহ আশ্বাস দেন যে তিনি তাঁর বান্দাদের সকল গুনাহ ক্ষমা করতে পারেন; তিনি পরম ক্ষমাশীল, পরম দয়ালু।',
    summary_en: 'Believers are urged never to despair of Allah’s mercy. Surah Az-Zumar [39:53] declares that Allah forgives all sins for those who turn back to Him sincerely.',
    relevance_bn: 'আল্লাহর রহমত ও ক্ষমা',
    relevance_en: 'Promise of divine mercy and forgiveness'
  },
  {
    keywords: ['dua', 'supplication', 'দোয়া', 'দুআ', 'প্রার্থনা'],
    surah: 2,
    ayah: 186,
    summary_bn: 'সূরা আল-বাকারাহ [২:১৮৬]-এ আল্লাহ সরাসরি বলেন: আমার বান্দারা যখন আমার সম্পর্কে জিজ্ঞাসা করে, আমি তো নিকটেই আছি; আহ্বানকারী যখন আমাকে ডাকে আমি তার ডাকে সাড়া দিই।',
    summary_en: 'In Surah Al-Baqarah [2:186], Allah assures believers: “When My servants ask you concerning Me — indeed I am near. I respond to the invocation of the supplicant when he calls upon Me.”',
    relevance_bn: 'দোয়া কবুলের আশ্বাস',
    relevance_en: 'Allah’s nearness and response to Dua'
  }
];

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function buildCaveat(isBangla: boolean): string {
  return isBangla
    ? 'সতর্কতা: এটি একটি শিক্ষামূলক পর্যালোচনা এবং কোনো ধর্মীয় ফতোয়া নয়। কুরআনের মূল পাঠ ও প্রামাণ্য তাফসীর সর্বদা প্রাথমিক উৎস; জটিল বিধানের জন্য বিজ্ঞ আলেমদের পরামর্শ নিন।'
    : 'Scholarly Notice: This is an educational synthesis grounded in authentic sources and does not constitute a formal legal ruling (Fatwa). Always verify rulings with qualified Islamic scholars.';
}

function describeHttpError(status: number, rawMessage: string | undefined, isBangla: boolean): { code: string; message: string } {
  if (status === 400 && /api[_ ]?key/i.test(rawMessage || '')) {
    return {
      code: 'INVALID_API_KEY',
      message: isBangla
        ? 'প্রদত্ত API কী-টি সঠিক নয়। অনুগ্রহ করে Google AI Studio থেকে বৈধ Gemini API কী যাচাই করে পুনরায় সেটিংসে দিন।'
        : 'The API key provided appears invalid. Please verify your Gemini API key from Google AI Studio and try again.'
    };
  }
  if (status === 401 || status === 403) {
    return {
      code: 'UNAUTHORIZED',
      message: isBangla
        ? 'API কী অনুমোদিত নয় বা অ্যাক্সেস সীমাবদ্ধ। অনুগ্রহ করে আপনার API কী ও বিলিং/অনুমতি যাচাই করুন।'
        : 'API key was rejected or lacks permission. Please check your key permissions.'
    };
  }
  if (status === 429) {
    return {
      code: 'RATE_LIMITED',
      message: isBangla
        ? 'সাময়িকভাবে অনুরোধের সীমা অতিক্রম করেছে। কিছুক্ষণ পর আবার চেষ্টা করুন।'
        : 'Rate limit or quota reached. Please wait a moment and try again.'
    };
  }
  if (status === 503 || status === 504 || status === 408) {
    return {
      code: 'SERVICE_BUSY',
      message: isBangla
        ? 'AI সার্ভার এখন অত্যন্ত ব্যস্ত। অনুগ্রহ করে কয়েক সেকেন্ড পর আবার চেষ্টা করুন।'
        : 'The AI model is currently experiencing high demand. Please retry in a few seconds.'
    };
  }
  return {
    code: `HTTP_${status}`,
    message: isBangla
      ? `AI সার্ভিস থেকে ত্রুটি পাওয়া গেছে (${status})। অনুগ্রহ করে আবার চেষ্টা করুন।`
      : `AI service returned an error (HTTP ${status}). Please try again.`
  };
}

/**
 * Alem Ai — Grounded Quran study service with multi-model Gemini fallback,
 * real Tafsir context retrieval, canonical citation verification, and honest
 * offline/error states (never fabricates scholarly commentary).
 */
export async function queryAIStudyAssistant(request: AIStudyRequest): Promise<AISearchResult> {
  const {
    query,
    surahContext,
    ayahContext,
    language = 'bn',
    customApiKey,
    modelName: requestedModel,
    history = []
  } = request;

  const isBangla = language === 'bn';
  const cleanedQuery = query.trim();
  const sourcesUsed = new Set<string>(['Tanzil Uthmani']);

  // Step 1: Retrieve real canonical Ayah(s) + real Tafsir context
  let retrievedContextText = '';
  const verifiedReferences: AISearchResult['references'] = [];
  const contextTargets: Array<{ surah: number; ayah: number; primary: boolean }> = [];

  if (surahContext && ayahContext && validateQuranReference(surahContext, ayahContext)) {
    contextTargets.push({ surah: surahContext, ayah: ayahContext, primary: true });
  }
  for (const extracted of extractQueryReferences(cleanedQuery)) {
    if (!contextTargets.some((c) => c.surah === extracted.surah && c.ayah === extracted.ayah)) {
      contextTargets.push({ ...extracted, primary: false });
    }
  }

  let primaryTafsirNote: string | undefined;

  if (contextTargets.length > 0) {
    const uniqueContextSurahs = Array.from(new Set(contextTargets.map((t) => t.surah)));
    const surahEntries = await Promise.all(
      uniqueContextSurahs.map(async (s) => [s, await getSurahAyahs(s)] as const)
    );
    const surahMap = new Map(surahEntries);

    const contextBlocks: string[] = [];
    for (const target of contextTargets.slice(0, 3)) {
      const targetAyah = surahMap.get(target.surah)?.find((a) => a.ayah_number === target.ayah);
      if (!targetAyah) continue;
      const meta = getSurahByNumber(target.surah);

      verifiedReferences.push({
        surah: target.surah,
        ayah: target.ayah,
        text_ar: targetAyah.text_ar,
        translation: isBangla ? targetAyah.translation_bn : targetAyah.translation_en,
        relevance: target.primary
          ? (isBangla ? 'নির্বাচিত আয়াত' : 'Primary study focus')
          : (isBangla ? 'প্রশ্নে উল্লিখিত আয়াত' : 'Referenced in query')
      });

      // Pull real cached/curated Tafsir first, then live Quran.com v4 Tafsir
      let tafsirs = getTafsirForAyah(target.surah, target.ayah);
      if (tafsirs.length === 0) {
        try {
          tafsirs = await fetchTafsirForAyah(target.surah, target.ayah);
        } catch {
          tafsirs = [];
        }
      }

      if (tafsirs.length > 0) {
        for (const t of tafsirs) {
          sourcesUsed.add(t.source_name);
        }
        const preferred = tafsirs.find((t) => t.language === (isBangla ? 'bn' : 'en')) || tafsirs[0];
        if (!primaryTafsirNote && preferred) {
          primaryTafsirNote = `${preferred.source_name} (${preferred.author}): ${preferred.text.slice(0, 600)}${preferred.text.length > 600 ? '…' : ''}`;
        }
      }

      const tafsirSnippet = tafsirs
        .slice(0, 2)
        .map((t) => `[${t.source_name} — ${t.author}]: ${t.text.slice(0, 700)}`)
        .join('\n');

      contextBlocks.push(
        `Surah ${meta?.name_en || target.surah} (${meta?.name_bn || ''}) [${target.surah}:${target.ayah}]\nArabic: ${targetAyah.text_ar}\nBangla: ${targetAyah.translation_bn}\nEnglish: ${targetAyah.translation_en}${tafsirSnippet ? `\nAuthentic Tafsir:\n${tafsirSnippet}` : ''}`
      );
    }

    retrievedContextText = contextBlocks.join('\n\n---\n\n');
  }

  // Step 2: Resolve provider & API key safely
  const hasCustomKey = Boolean(customApiKey?.trim());
  const apiProvider = hasCustomKey ? 'gemini' : (process.env.AI_PROVIDER || 'gemini');
  const useOpenAI = apiProvider === 'openai' && !hasCustomKey;
  const apiKey = useOpenAI
    ? (process.env.OPENAI_API_KEY || process.env.AI_API_KEY)
    : (customApiKey?.trim() || process.env.GEMINI_API_KEY || process.env.AI_API_KEY);

  let apiFailure: { code: string; message: string } | null = null;

  if (apiKey) {
    const primaryModel = normalizeGeminiModel(requestedModel || process.env.GEMINI_MODEL);
    const modelsToTry = useOpenAI
      ? ['gpt-4o-mini']
      : Array.from(new Set([primaryModel, ...GEMINI_FALLBACK_CHAIN]));

    const systemInstruction = isBangla
      ? `You are Alem Ai (আলেম এআই), a reverent, accurate Islamic Quran study assistant for Quranly (Bangla-first platform).
STRICT RULES:
1. Answer naturally, clearly, and respectfully in fluent Bengali (বাংলা).
2. Explicitly distinguish between:
   - কুরআনের আয়াত (exact scripture)
   - প্রামাণ্য তাফসীর (classical commentary such as Ibn Kathir / Ahsanul Bayaan)
   - সাধারণ শিক্ষামূলক ব্যাখ্যা (educational summary)
3. Cite ONLY real, verified Quran verses in [Surah:Ayah] format using ASCII digits, e.g. [2:153], [94:6].
4. NEVER fabricate any Ayah, Hadith, narrator, or scholarly opinion. If uncertain, state clearly that you are uncertain.
5. Never issue a legal fatwa. Keep explanations concise, structured, and easy to read.
${retrievedContextText ? `\nVERIFIED CANONICAL CONTEXT FROM DATABASE:\n${retrievedContextText}` : ''}`
      : `You are Alem Ai, a reverent, accurate Quran study assistant for Quranly.
STRICT RULES:
1. Clearly distinguish between Quranic text, sourced classical Tafsir (Ibn Kathir, Ahsanul Bayaan), Hadith (only if genuinely well-established), and general educational explanation.
2. Cite real Quran verses ONLY in [Surah:Ayah] format, e.g. [2:153], [94:6].
3. NEVER fabricate any Ayah, Hadith, narrator, or scholarly consensus. Express uncertainty honestly when unsure.
4. Do not issue legal fatwas. Keep responses clear, well-structured, and reverent.
${retrievedContextText ? `\nVERIFIED CANONICAL CONTEXT FROM DATABASE:\n${retrievedContextText}` : ''}`;

    const recentTurns = history.slice(-6).filter((turn) => turn.text.trim().length > 0);

    for (const model of modelsToTry) {
      try {
        const endpoint = useOpenAI
          ? 'https://api.openai.com/v1/chat/completions'
          : `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

        const body = useOpenAI
          ? {
              model,
              messages: [
                { role: 'system', content: systemInstruction },
                ...recentTurns.map((turn) => ({
                  role: turn.role === 'model' ? 'assistant' : 'user',
                  content: turn.text
                })),
                { role: 'user', content: cleanedQuery }
              ],
              temperature: 0.3
            }
          : {
              systemInstruction: {
                parts: [{ text: systemInstruction }]
              },
              contents: [
                ...recentTurns.map((turn) => ({
                  role: turn.role === 'model' ? 'model' : 'user',
                  parts: [{ text: turn.text }]
                })),
                {
                  role: 'user',
                  parts: [{ text: cleanedQuery }]
                }
              ],
              generationConfig: {
                temperature: 0.3,
                maxOutputTokens: 2048
              }
            };

        const res = await fetchWithTimeout(
          endpoint,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(useOpenAI
                ? { Authorization: `Bearer ${apiKey}` }
                : { 'x-goog-api-key': apiKey })
            },
            body: JSON.stringify(body)
          },
          REQUEST_TIMEOUT_MS
        );

        if (res.ok) {
          const json = (await res.json()) as GeminiResponse;
          const textResponse = useOpenAI
            ? json.choices?.[0]?.message?.content?.trim()
            : json.candidates?.[0]?.content?.parts?.map((p) => p.text).filter(Boolean).join('\n').trim();

          if (textResponse) {
            // Parse & canonically verify all [Surah:Ayah] citations (including Bengali digits)
            const asciiText = bnToAsciiDigits(textResponse);
            const citeRegex = /(?:\[|\(|\b)([1-9]\d{0,2})\s*:\s*([1-9]\d{0,2})(?:\]|\)|\b)/g;
            const uniqueCitations: Array<{ s: number; a: number }> = [];
            let match: RegExpExecArray | null;
            while ((match = citeRegex.exec(asciiText)) !== null && uniqueCitations.length < 10) {
              const s = Number(match[1]);
              const a = Number(match[2]);
              if (
                s >= 1 &&
                s <= 114 &&
                validateQuranReference(s, a) &&
                !verifiedReferences.some((r) => r.surah === s && r.ayah === a) &&
                !uniqueCitations.some((c) => c.s === s && c.a === a)
              ) {
                uniqueCitations.push({ s, a });
              }
            }

            if (uniqueCitations.length > 0) {
              const uniqueSurahs = Array.from(new Set(uniqueCitations.map((c) => c.s)));
              const surahEntries = await Promise.all(
                uniqueSurahs.map(async (s) => [s, await getSurahAyahs(s)] as const)
              );
              const surahMap = new Map(surahEntries);

              for (const { s, a } of uniqueCitations) {
                const ayahObj = surahMap.get(s)?.find((v) => v.ayah_number === a);
                if (ayahObj) {
                  verifiedReferences.push({
                    surah: s,
                    ayah: a,
                    text_ar: ayahObj.text_ar,
                    translation: isBangla ? ayahObj.translation_bn : ayahObj.translation_en,
                    relevance: isBangla
                      ? `যাচাইকৃত উদ্ধৃতি [${s}:${a}]`
                      : `Verified citation [${s}:${a}]`
                  });
                }
              }
            }

            sourcesUsed.add(useOpenAI ? 'OpenAI' : `Gemini (${model})`);
            return {
              answer: textResponse,
              references: verifiedReferences,
              tafsir_notes: primaryTafsirNote,
              scholarly_caveat: buildCaveat(isBangla),
              source_mode: 'live_ai',
              model_used: model,
              sources_used: Array.from(sourcesUsed)
            };
          }

          apiFailure = {
            code: 'EMPTY_RESPONSE',
            message: isBangla
              ? 'AI মডেল থেকে কোনো উত্তর পাওয়া যায়নি। অনুগ্রহ করে প্রশ্নটি ভিন্নভাবে লিখে আবার চেষ্টা করুন।'
              : 'The AI model returned an empty response. Please rephrase your question and try again.'
          };
          continue;
        }

        const errJson = (await res.json().catch(() => null)) as GeminiResponse | null;
        apiFailure = describeHttpError(res.status, errJson?.error?.message, isBangla);

        // Retry next model only for transient capacity/availability issues
        const shouldFallback = !useOpenAI && (res.status === 404 || res.status === 429 || res.status === 500 || res.status === 503 || res.status === 504);
        if (!shouldFallback) {
          break;
        }
      } catch (err) {
        const isAbort = err instanceof Error && err.name === 'AbortError';
        apiFailure = {
          code: isAbort ? 'TIMEOUT' : 'NETWORK_ERROR',
          message: isBangla
            ? isAbort
              ? 'AI সার্ভিসের উত্তর আসতে বেশি সময় লেগেছে। পুনরায় চেষ্টা করুন।'
              : 'নেটওয়ার্ক সমস্যার কারণে AI সার্ভিসে সংযোগ করা যায়নি।'
            : isAbort
              ? 'The AI request timed out. Please retry.'
              : 'Network error while connecting to the AI service.'
        };
      }
    }
  }

  // Step 3: If caller explicitly had a key/backend failure, report honestly instead of fabricating an answer
  if (apiFailure && hasCustomKey) {
    return {
      answer: '',
      references: verifiedReferences,
      tafsir_notes: primaryTafsirNote,
      scholarly_caveat: buildCaveat(isBangla),
      source_mode: 'unavailable',
      sources_used: Array.from(sourcesUsed),
      error_code: apiFailure.code,
      error_message: apiFailure.message
    };
  }

  // Step 4: Honest canonical lookup fallback (verified Quran text + real Tafsir ONLY — no fake AI prose)
  const lowerQ = cleanedQuery.toLowerCase();
  const topicMatch = CURATED_TOPIC_MATCHES.find((item) =>
    item.keywords.some((kw) => lowerQ.includes(kw.toLowerCase()))
  );

  if (topicMatch) {
    const exists = verifiedReferences.some((r) => r.surah === topicMatch.surah && r.ayah === topicMatch.ayah);
    if (!exists) {
      const ayahs = await getSurahAyahs(topicMatch.surah);
      const v = ayahs.find((a) => a.ayah_number === topicMatch.ayah);
      if (v) {
        verifiedReferences.push({
          surah: topicMatch.surah,
          ayah: topicMatch.ayah,
          text_ar: v.text_ar,
          translation: isBangla ? v.translation_bn : v.translation_en,
          relevance: isBangla ? topicMatch.relevance_bn : topicMatch.relevance_en
        });
      }
    }

    return {
      answer: isBangla ? topicMatch.summary_bn : topicMatch.summary_en,
      references: verifiedReferences,
      tafsir_notes: primaryTafsirNote,
      scholarly_caveat: buildCaveat(isBangla),
      source_mode: 'grounded_lookup',
      sources_used: Array.from(sourcesUsed),
      error_code: apiFailure?.code || 'NO_LIVE_AI_KEY',
      error_message: apiFailure?.message || (isBangla
        ? 'লাইভ AI ব্যাকএন্ড সংযুক্ত না থাকায় যাচাইকৃত কুরআনীয় বিষয়ভিত্তিক উদ্ধৃতি দেখানো হচ্ছে। সম্পূর্ণ কথোপকথনমূলক Alem Ai-এর জন্য সেটিংস থেকে আপনার ফ্রি Gemini API কী যুক্ত করুন।'
        : 'Live AI backend is currently unavailable, so verified Quranic topic references are shown instead. Add your free Gemini API key in Settings for full conversational Alem Ai.')
    };
  }

  if (verifiedReferences.length > 0 && primaryTafsirNote) {
    const primary = verifiedReferences[0];
    const meta = getSurahByNumber(primary.surah) || SURAHS_DATA[0];
    return {
      answer: isBangla
        ? `সূরা ${meta.name_bn} [${primary.surah}:${primary.ayah}] এর প্রামাণ্য তাফসীর উদ্ধৃতি:\n\n${primaryTafsirNote}`
        : `Authentic Tafsir excerpt for Surah ${meta.name_en} [${primary.surah}:${primary.ayah}]:\n\n${primaryTafsirNote}`,
      references: verifiedReferences,
      tafsir_notes: primaryTafsirNote,
      scholarly_caveat: buildCaveat(isBangla),
      source_mode: 'grounded_lookup',
      sources_used: Array.from(sourcesUsed),
      error_code: apiFailure?.code || 'NO_LIVE_AI_KEY',
      error_message: apiFailure?.message || (isBangla
        ? 'লাইভ AI সংযুক্ত নয় — সরাসরি প্রামাণ্য কুরআন ও তাফসীর উৎস থেকে উদ্ধৃতি দেখানো হচ্ছে।'
        : 'Live AI is not connected — showing direct authentic Quran & Tafsir source excerpts.')
    };
  }

  // No live AI and no verified curated match: explicitly return unavailable state instead of fake text
  return {
    answer: '',
    references: verifiedReferences,
    tafsir_notes: primaryTafsirNote,
    scholarly_caveat: buildCaveat(isBangla),
    source_mode: 'unavailable',
    sources_used: Array.from(sourcesUsed),
    error_code: apiFailure?.code || 'NO_LIVE_AI_KEY',
    error_message: apiFailure?.message || (isBangla
      ? 'এই মুহূর্তে লাইভ AI সার্ভার সংযুক্ত নেই (GitHub Pages স্ট্যাটিক হোস্টিংয়ে সার্ভার কী চলে না)। সেটিংস থেকে আপনার ফ্রি Google AI Studio Gemini API কী যুক্ত করুন, অথবা সরাসরি তাফসীর এক্সপ্লোরার ও কুরআন সার্চ ব্যবহার করুন।'
      : 'Live AI backend is unavailable on this static deployment (server API keys cannot run on GitHub Pages). Add your free Google AI Studio Gemini API key in Settings, or use the verified Tafsir Explorer and Quran Search.')
  };
}
