export type LanguageCode = 'en' | 'ja' | 'es' | 'it';

export interface LanguageConfig {
  code: LanguageCode;
  name: string;
  nativeName: string;
  flag: string;
  speechLang: string;
  accentColor: string;
  badgeBg: string;
}

export interface StudyCard {
  id: string;
  language: LanguageCode;
  topic: string;
  level: 'Iniciante' | 'Intermediário' | 'Avançado';
  front: string;
  reading?: string; // Furigana / Romaji para japonês ou pronúncia IPA
  back: string;
  exampleOriginal: string;
  exampleTranslation: string;
  mnemonicOrTip: string;
  createdAt: number;
  mastered: boolean;
}

export interface AIConfig {
  provider: 'gemini' | 'openai-compatible';
  apiKey: string;
  model: string;
  baseUrl?: string;
  autoRefillThreshold: number;
  autoRefillEnabled: boolean;
}
