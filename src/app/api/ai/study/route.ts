import { NextRequest, NextResponse } from 'next/server';
import { queryAIStudyAssistant, DEFAULT_GEMINI_MODEL, AIConversationTurn } from '@/lib/ai/ai-service';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // Health check probe via POST (keeps route compatible with static output: 'export' and cacheComponents: true)
    if (body?.healthCheck === true) {
      const provider = process.env.AI_PROVIDER || 'gemini';
      const configured =
        provider === 'openai'
          ? Boolean(process.env.OPENAI_API_KEY || process.env.AI_API_KEY)
          : Boolean(process.env.GEMINI_API_KEY || process.env.AI_API_KEY);
      return NextResponse.json({
        configured,
        provider,
        defaultModel: DEFAULT_GEMINI_MODEL
      });
    }

    const { query, surahContext, ayahContext, language, customApiKey, modelName, history } = body;

    if (!query || typeof query !== 'string' || !query.trim()) {
      return NextResponse.json({ error: 'Query string is required' }, { status: 400 });
    }

    const validHistory: AIConversationTurn[] = Array.isArray(history)
      ? history
          .filter(
            (item): item is AIConversationTurn =>
              Boolean(item) &&
              (item.role === 'user' || item.role === 'model') &&
              typeof item.text === 'string' &&
              item.text.trim().length > 0
          )
          .slice(-8)
      : [];

    const result = await queryAIStudyAssistant({
      query: query.trim(),
      surahContext: surahContext ? Number(surahContext) : undefined,
      ayahContext: ayahContext ? Number(ayahContext) : undefined,
      language: language === 'en' ? 'en' : 'bn',
      customApiKey: typeof customApiKey === 'string' ? customApiKey.trim() : undefined,
      modelName: typeof modelName === 'string' ? modelName.trim() : undefined,
      history: validHistory
    });

    return NextResponse.json(result);
  } catch (err: unknown) {
    console.error('Alem Ai API Error:', err);
    const message = err instanceof Error ? err.message : 'Internal Alem Ai service error';
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}
