import React from 'react';
import { AIChatAssistant } from '@/components/ai/AIChatAssistant';

export const metadata = {
  title: 'Alem Ai — Grounded Quran Study Assistant | Authentic Exegesis',
  description: 'Ask Alem Ai questions grounded in authentic Quranic verses, classical exegeses, and verified scholarly citations.'
};

export default function AIStudyPage() {
  return <AIChatAssistant />;
}
