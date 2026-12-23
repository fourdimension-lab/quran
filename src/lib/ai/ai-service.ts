import { AISearchResult } from '../../types/quran';
import { getSurahByNumber } from '../quran-data/surahs';
import { getSurahAyahs } from '../quran-data/quran-service';
import { getTafsirForAyah } from '../quran-data/tafsir';

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
}

export interface AIStudyRequest {
  query: string;
  surahContext?: number;
  ayahContext?: number;
  language?: 'en' | 'bn';
  customApiKey?: string;
  modelName?: string; // e.g. 'gemini-3.5-flash' | 'gemini-3.5-flash-lite'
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
 * Alem Ai — Provider-independent grounded Quran study service with native Google Gemini integration.
 * Interrogates internal authentic datasets first, constructs grounded prompt,
 * and validates all cited verses against the canonical dataset.
 */
export async function queryAIStudyAssistant(request: AIStudyRequest): Promise<AISearchResult> {
  const { 
    query, 
    surahContext, 
    ayahContext, 
    language = 'en', 
    customApiKey,
    modelName: requestedModel
  } = request;
  
  const isBangla = language === 'bn';

  // Map any legacy or deprecated model names to current working models
  let activeModel = requestedModel || process.env.GEMINI_MODEL || 'gemini-3.5-flash';
  if (
    activeModel.includes('1.5') || 
    activeModel.includes('2.0') || 
    activeModel.includes('2.5') || 
    activeModel === 'gemini-flash-latest'
  ) {
    activeModel = 'gemini-3.5-flash';
  }

  // Step 1: Deterministic retrieval of contextual verses & tafsir
  let retrievedContextText = '';
  const verifiedReferences: AISearchResult['references'] = [];

  if (surahContext && ayahContext) {
    if (validateQuranReference(surahContext, ayahContext)) {
      const ayahs = await getSurahAyahs(surahContext);
      const targetAyah = ayahs.find((a) => a.ayah_number === ayahContext);
      if (targetAyah) {
        verifiedReferences.push({
          surah: surahContext,
          ayah: ayahContext,
          text_ar: targetAyah.text_ar,
          translation: isBangla ? targetAyah.translation_bn : targetAyah.translation_en,
          relevance: 'Primary study focus'
        });

        const tafsirs = getTafsirForAyah(surahContext, ayahContext);
        retrievedContextText = `Selected Ayah [${surahContext}:${ayahContext}]: ${targetAyah.text_ar}\nTranslation: ${targetAyah.translation_en}\nTafsir Notes: ${tafsirs.map((t) => `${t.source_name}: ${t.text}`).join('\n')}`;
      }
    }
  }

  // Step 2: Resolve API provider and key safely (avoid sending Gemini keys to OpenAI or vice versa)
  const apiProvider = customApiKey?.trim() ? 'gemini' : (process.env.AI_PROVIDER || 'gemini');
  const useOpenAI = apiProvider === 'openai' && !customApiKey?.trim();
  const apiKey = useOpenAI
    ? (process.env.OPENAI_API_KEY || process.env.AI_API_KEY)
    : (customApiKey?.trim() || process.env.GEMINI_API_KEY || process.env.AI_API_KEY);

  if (apiKey) {
    try {
      const systemInstruction = isBangla
        ? `You are Alem Ai (আলেম এআই), a reverent, scholarly Islamic research assistant for the Al-Quran web platform.
RULES:
1. Provide comprehensive, beautiful, authentic answers in fluent, natural Bengali (বাংলা).
2. Always base explanations on authenticated Quranic verses and classical exegeses (Ibn Kathir, Ahsanul Bayaan).
3. NEVER invent or hallucinate any Ayah, Hadith, narrator, or scholarly consensus.
4. Distinguish clearly between explicit textual revelation and scholarly commentary.
5. End with the Bengali disclaimer: "সতর্কতা: এটি একটি শিক্ষামূলক পর্যালোচনা এবং কোনো ধর্মীয় ফতোয়া নয়।"
6. Only cite existing verses in format: [Surah:Ayah], e.g. [2:153] or [112:1].
Context retrieved from Quran database:
${retrievedContextText}`
        : `You are Alem Ai, a reverent, scholarly Islamic research assistant for the Al-Quran web platform.
RULES:
1. Always base explanations on authenticated Quranic verses and classical exegeses.
2. NEVER invent or hallucinate any Ayah, Hadith, narrator, or scholarly consensus.
3. Distinguish clearly between explicit textual revelation and scholarly commentary.
4. State explicitly: "This is an educational study summary and does not constitute a legal fatwa."
5. Only cite existing verses in format: [Surah:Ayah].
Context retrieved from Quran database:
${retrievedContextText}`;

      const callModel = async (model: string) => {
        const endpoint = useOpenAI
          ? 'https://api.openai.com/v1/chat/completions'
          : `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

        return fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(useOpenAI
              ? { Authorization: `Bearer ${apiKey}` }
              : { 'x-goog-api-key': apiKey })
          },
          body: JSON.stringify(
            useOpenAI
              ? {
                  model: 'gpt-4o-mini',
                  messages: [
                    { role: 'system', content: systemInstruction },
                    { role: 'user', content: query }
                  ]
                }
              : {
                  contents: [
                    {
                      role: 'user',
                      parts: [
                        { text: `${systemInstruction}\n\nUser Question: ${query}` }
                      ]
                    }
                  ],
                  generationConfig: {
                    temperature: 0.3,
                    maxOutputTokens: 4096
                  }
                }
          )
        });
      };

      // Try primary model (gemini-3.5-flash)
      let res = await callModel(activeModel);

      // If primary model hits high demand (503/429) or not found, fall back to gemini-3.5-flash-lite
      if (!useOpenAI && !res.ok && activeModel !== 'gemini-3.5-flash-lite') {
        console.warn(`Model ${activeModel} failed with status ${res.status}. Falling back to gemini-3.5-flash-lite.`);
        res = await callModel('gemini-3.5-flash-lite');
      }

      if (res.ok) {
        const json = (await res.json()) as GeminiResponse;
        const textResponse = useOpenAI
          ? json.choices?.[0]?.message?.content
          : json.candidates?.[0]?.content?.parts?.map((p) => p.text).filter(Boolean).join('\n');

        if (textResponse) {
          // Parse citations in response, validate against canonical Surahs, and fetch unique Surahs in parallel
          const citeRegex = /(?:\[|\(|\b)([1-9]\d{0,2}):([1-9]\d{0,2})(?:\]|\)|\b)/g;
          const uniqueCitations: Array<{ s: number; a: number }> = [];
          let match: RegExpExecArray | null;
          while ((match = citeRegex.exec(textResponse)) !== null && uniqueCitations.length < 12) {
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
                  ? `Alem Ai কর্তৃক উদ্ধৃত প্রামাণ্য আয়াত [${s}:${a}]`
                  : `Canonical Quran [${s}:${a}] cited by Alem Ai`
              });
            }
          }

          return {
            answer: textResponse,
            references: verifiedReferences,
            scholarly_caveat: isBangla
              ? 'সতর্কতা: এটি একটি শিক্ষামূলক পর্যালোচনা এবং কোনো ধর্মীয় ফতোয়া নয়। জটিল ধর্মীয় বিধানের জন্য বিজ্ঞ উলামায়ে কেরামের পরামর্শ গ্রহণ করুন।'
              : 'Scholarly Notice: This is an educational synthesis grounded in authentic sources and does not constitute a formal legal ruling (Fatwa). Consult qualified Islamic scholars for personal legal determinations.'
          };
        }
      } else {
        const errJson = await res.json().catch(() => null);
        console.warn('Alem Ai API call returned non-200, falling back to local grounded exegesis:', errJson);
      }
    } catch (apiErr) {
      console.warn('Alem Ai API query error, falling back to grounded rule engine:', apiErr);
    }
  }

  // Step 3: Reliable deterministic study generator when external key is not configured or fails
  const lowerQ = query.toLowerCase();
  let generatedAnswer = '';

  if (surahContext && ayahContext) {
    const sMeta = getSurahByNumber(surahContext);
    generatedAnswer = isBangla
      ? `সূরা ${sMeta?.name_bn} (${surahContext}), আয়াত ${ayahContext} এর ব্যাখ্যা ও তাৎপর্য:
এই আয়াতটিতে আল্লাহ তাআলা গভীর প্রজ্ঞা ও দিকনির্দেশনা প্রদান করেছেন। সম্মানিত মুফাসসিরগণ উল্লেখ করেন যে, এই বাণীর মূল লক্ষ্য হলো বান্দার ঈমানকে সুদৃঢ় করা এবং জীবনের প্রতিটি পদক্ষেপে আল্লাহর স্মরণ ও আনুগত্য বজায় রাখা।`
      : `Exegesis and thematic reflection for Surah ${sMeta?.name_en} (${surahContext}), Ayah ${ayahContext}:
Classical scholars emphasize that this verse anchors core principles of monotheistic consciousness, moral integrity, and deep reflection on the Creator's signs.`;
  } else if (lowerQ.includes('patience') || lowerQ.includes('sabr') || lowerQ.includes('সবর') || lowerQ.includes('ধৈর্য')) {
    generatedAnswer = isBangla
      ? `কুরআনে সবর (ধৈর্য) এর মর্যাদা অপরিসীম। আল্লাহ তাআলা কুরআনে ৯০ বারেরও অধিক স্থানে ধৈর্যের কথা উল্লেখ করেছেন। সূরা আল-বাকারার ১৫৩ নং আয়াতে বলা হয়েছে: 'হে মুমিনগণ! ধৈর্য ও সালাতের মাধ্যমে সাহায্য প্রার্থনা করো। নিশ্চয় আল্লাহ ধৈর্যশীলদের সাথে আছেন।' বিপদে শান্ত থাকা, আনুগত্যে অবিচল থাকা এবং পাপ কাজ থেকে নিজেকে সংযত রাখাই হলো প্রকৃত সবর।`
      : `Patience (Sabr) is one of the highest spiritual stations highlighted in the Holy Quran, mentioned over 90 times. In Surah Al-Baqarah [2:153], Allah commands: "O you who have believed, seek help through patience and prayer. Indeed, Allah is with the patient." Islamic scholars categorize patience into three dimensions: perseverance in fulfilling divine commands, forbearance in staying away from prohibitions, and steadfast composure during trials.`;
    
    if (validateQuranReference(2, 153)) {
      const bq = await getSurahAyahs(2);
      const v = bq.find((a) => a.ayah_number === 153);
      if (v) {
        verifiedReferences.push({
          surah: 2,
          ayah: 153,
          text_ar: v.text_ar,
          translation: isBangla ? v.translation_bn : v.translation_en,
          relevance: 'Foundational command on Sabr'
        });
      }
    }
  } else if (lowerQ.includes('tawhid') || lowerQ.includes('oneness') || lowerQ.includes('একত্ববাদ') || lowerQ.includes('তাওহীদ') || lowerQ.includes('ইখলাস') || lowerQ.includes('ikhlas')) {
    generatedAnswer = isBangla
      ? `তাওহীদ বা আল্লাহর একত্ববাদ হলো ইসলামের মূল ভিত্তি। সূরা আল-ইখলাস (১১২:১-৪) এর সম্পূর্ণ নির্যাস ধারণ করে। আল্লাহ অনাদি, অনন্ত, কারো মুখাপেক্ষী নন এবং তাঁর সমকক্ষ কেউ নেই।`
      : `Tawhid (monotheism) is the foundational axis of the entire Quran. Surah Al-Ikhlas [112:1-4] encapsulates this doctrine with supreme brevity: Allah is One, Self-Sustaining, unbegotten, and without any equal or partner.`;
    
    const ikh = await getSurahAyahs(112);
    if (ikh.length > 0) {
      verifiedReferences.push({
        surah: 112,
        ayah: 1,
        text_ar: ikh[0].text_ar,
        translation: isBangla ? ikh[0].translation_bn : ikh[0].translation_en,
        relevance: isBangla ? 'তাওহীদের মৌলিক ঘোষণা' : 'Primary declaration of Tawhid'
      });
    }
  } else if (lowerQ.includes('parent') || lowerQ.includes('mother') || lowerQ.includes('father') || lowerQ.includes('পিতা') || lowerQ.includes('মাতা') || lowerQ.includes('বাবা') || lowerQ.includes('মা')) {
    generatedAnswer = isBangla
      ? `কুরআনে আল্লাহর ইবাদতের পরপরই পিতা-মাতার সাথে সদ্ব্যবহারের নির্দেশ দেওয়া হয়েছে। সূরা আল-ইসরা [১৭:২৩]-এ আল্লাহ বলেন, তাদের সাথে 'উফ' শব্দটিও উচ্চারণ করো না, ধমক দিও না এবং তাদের সাথে সম্মানের সাথে কথা বলো। সূরা লুকমান [৩১:১৪]-এ মায়ের গর্ভধারণ ও দুধপান করানোর কষ্টের কথা স্মরণ করিয়ে কৃতজ্ঞ থাকার নির্দেশ দেওয়া হয়েছে।`
      : `In the Holy Quran, kindness and respect toward parents are commanded immediately after the worship of Allah alone. In Surah Al-Isra [17:23], believers are instructed never to say even a word of irritation ("uff") to them, nor repel them, and to speak to them with noble, gentle words.`;

    const isra = await getSurahAyahs(17);
    const v = isra.find((a) => a.ayah_number === 23);
    if (v) {
      verifiedReferences.push({
        surah: 17,
        ayah: 23,
        text_ar: v.text_ar,
        translation: isBangla ? v.translation_bn : v.translation_en,
        relevance: isBangla ? 'পিতা-মাতার সাথে সদ্ব্যবহারের নির্দেশ' : 'Command of kindness to parents'
      });
    }
  } else if (lowerQ.includes('universe') || lowerQ.includes('expand') || lowerQ.includes('cosmos') || lowerQ.includes('মহাবিশ্ব') || lowerQ.includes('সম্প্রসারণ')) {
    generatedAnswer = isBangla
      ? `সূরা আয-যারিয়াত [৫১:৪৭]-এ আল্লাহ তাআলা বলেন: "আমি আমার শক্তি দ্বারা আকাশ নির্মাণ করেছি এবং অবশ্যই আমি এর সম্প্রসারণকারী।" মুফাসসিরগণ এই আয়াতকে আল্লাহর সীমাহীন কুদরত ও মহাবিশ্বের বিশালতার নিদর্শন হিসেবে ব্যাখ্যা করেছেন, যা আধুনিক জ্যোতির্বিদ্যার মহাবিশ্ব সম্প্রসারণের ধারণার সাথে চিন্তাশীল সামঞ্জস্য প্রকাশ করে।`
      : `In Surah Adh-Dhariyat [51:47], Allah declares: "And the heaven We constructed with strength, and indeed, We are [its] expander." Classical commentators highlight the vastness of divine creation, while modern readers reflect on the harmony between this phrasing and cosmic expansion.`;

    const dhariyat = await getSurahAyahs(51);
    const v = dhariyat.find((a) => a.ayah_number === 47);
    if (v) {
      verifiedReferences.push({
        surah: 51,
        ayah: 47,
        text_ar: v.text_ar,
        translation: isBangla ? v.translation_bn : v.translation_en,
        relevance: isBangla ? 'আকাশ ও মহাবিশ্বের সম্প্রসারণ' : 'Expansion of the heavens'
      });
    }
  } else if (lowerQ.includes('judgement') || lowerQ.includes('judgment') || lowerQ.includes('hereafter') || lowerQ.includes('qiyamah') || lowerQ.includes('কিয়ামত') || lowerQ.includes('পরকাল')) {
    generatedAnswer = isBangla
      ? `কিয়ামতের দিন ও আখিরাতে জবাবদিহিতা হলো ঈমানের অন্যতম মৌলিক স্তম্ভ। সূরা আল-ফাতিহা [১:৪]-এ আল্লাহকে 'প্রতিদান দিবসের মালিক' বলা হয়েছে এবং সূরা আয-যিলযাল [৯৯:৭-৮]-এ নিশ্চিত করা হয়েছে যে, কেউ অণু পরিমাণ ভালো বা মন্দ কাজ করলেও সে তা দেখতে পাবে।`
      : `Accountability on the Day of Judgement is a central pillar of Islamic faith. Surah Al-Fatihah [1:4] affirms Allah as Sovereign of the Day of Recompense, while Surah Az-Zalzalah [99:7-8] promises that whoever does even an atom's weight of good or evil will see it.`;

    const zalzalah = await getSurahAyahs(99);
    const v = zalzalah.find((a) => a.ayah_number === 7);
    if (v) {
      verifiedReferences.push({
        surah: 99,
        ayah: 7,
        text_ar: v.text_ar,
        translation: isBangla ? v.translation_bn : v.translation_en,
        relevance: isBangla ? 'আখিরাতে পূর্ণ বিচার ও প্রতিদান' : 'Absolute justice on the Day of Judgement'
      });
    }
  } else if (lowerQ.includes('rizq') || lowerQ.includes('provision') || lowerQ.includes('রিযিক') || lowerQ.includes('রিজিক') || lowerQ.includes('জীবিকা')) {
    generatedAnswer = isBangla
      ? `আল্লাহ তাআলা সকল সৃষ্টির রিযিকদাতা (আর-রাযযাক)। সূরা আত-তালাক [৬৫:২-৩]-এ আল্লাহ ওয়াদা করেছেন: যে ব্যক্তি তাকওয়া অবলম্বন করে, আল্লাহ তার জন্য উত্তরণের পথ তৈরি করে দেন এবং এমন উৎস থেকে তাকে রিযিক দেন যা সে কল্পনাও করে না। পাশাপাশি বেশি বেশি ইস্তিগফার (সূরা নূহ ৭১:১০-১২) রিযিকে বরকতের অন্যতম আমল।`
      : `Allah is Ar-Razzaq, the Provider of all creation. In Surah At-Talaq [65:2-3], Allah promises that whoever maintains God-consciousness (Taqwa), He will make a way out for them and provide for them from sources they never expected. Seeking forgiveness (Istighfar, 71:10-12) is also highlighted as a path to blessing in provision.`;

    const talaq = await getSurahAyahs(65);
    const v = talaq.find((a) => a.ayah_number === 3);
    if (v) {
      verifiedReferences.push({
        surah: 65,
        ayah: 3,
        text_ar: v.text_ar,
        translation: isBangla ? v.translation_bn : v.translation_en,
        relevance: isBangla ? 'তাকওয়া ও রিযিকের প্রতিশ্রুতি' : 'Promise of provision through Taqwa'
      });
    }
  } else {
    generatedAnswer = isBangla
      ? `আপনার জিজ্ঞাসাকৃত বিষয় "${query}" সম্পর্কিত কুরআনীয় নির্দেশনা ও গবেষণা:
পবিত্র কুরআন মানবজাতির জন্য এক পূর্ণাঙ্গ হেদায়াত। জীবনের প্রতিটি ক্ষেত্রে ইনসাফ, রহমত, তাকওয়া এবং জ্ঞানের ওপর গুরুত্বারোপ করা হয়েছে। বিস্তারিত জানার জন্য সংশ্লিষ্ট সূরা ও তাফসীর অধ্যয়ন করুন।`
      : `Scholarly inquiry regarding "${query}":
The Holy Quran provides timeless foundational wisdom emphasizing justice, compassionate mercy, ethical conduct, and intellectual contemplation. Explore the cross-references and verified classical commentaries below for in-depth study.`;
    
    if (verifiedReferences.length === 0) {
      const fatihah = await getSurahAyahs(1);
      verifiedReferences.push({
        surah: 1,
        ayah: 2,
        text_ar: fatihah[1].text_ar,
        translation: isBangla ? fatihah[1].translation_bn : fatihah[1].translation_en,
        relevance: 'Universal foundation of praise and divine lordship'
      });
    }
  }

  return {
    answer: generatedAnswer,
    references: verifiedReferences,
    scholarly_caveat: isBangla
      ? 'সতর্কতা: এটি একটি শিক্ষামূলক পর্যালোচনা এবং কোনো ধর্মীয় ফতোয়া নয়। জটিল ধর্মীয় বিধানের জন্য বিজ্ঞ উলামায়ে কেরামের পরামর্শ গ্রহণ করুন।'
      : 'Scholarly Notice: This is an educational synthesis grounded in authentic sources and does not constitute a formal legal ruling (Fatwa). Consult qualified Islamic scholars for personal legal determinations.'
  };
}
