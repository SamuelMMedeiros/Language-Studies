import { AIConfig, LanguageCode, StudyCard } from './types';
import { LANGUAGES } from './seedData';

const TOPIC_POOL: Record<LanguageCode, string[]> = {
  en: ['Phrasal Verbs', 'Tech & Engineering English', 'Idioms & Slang', 'Business & Negotiation', 'False Friends'],
  ja: ['Partículas Essenciais', 'Verbos Cotidianos (JLPT N5-N4)', 'Onomatopeias Japonesas', 'Expressões de Anime & Dia a Dia', 'Keigo Básico'],
  es: ['Falsos Cognatos', 'Modismos Hispânicos', 'Conectivos Avançados', 'Subjuntivo na Prática', 'Espanhol de Viagem'],
  it: ['Espressioni Idiomatiche', 'Falsi Amici (Falsos Cognatos)', 'Verbi Pronominali', 'Italiano Coloquial & Gírias', 'Cultura, Café & Gastronomia'],
};

function getRandomTopic(lang: LanguageCode): string {
  const topics = TOPIC_POOL[lang];
  return topics[Math.floor(Math.random() * topics.length)];
}

export async function generateCardsWithAI(
  config: AIConfig,
  language: LanguageCode,
  count = 4,
  customTopic?: string,
  existingFronts: string[] = []
): Promise<StudyCard[]> {
  const langInfo = LANGUAGES[language];
  const topic = customTopic?.trim() || getRandomTopic(language);

  // Fallback offline inteligente caso o usuário ainda não tenha inserido a chave de API
  if (!config.apiKey.trim()) {
    return generateLocalFallbackCards(language, topic, count, existingFronts);
  }

  const prompt = `Você é um motor gerador de conteúdo para um aplicativo de imersão em idiomas.
Gere exatamente ${count} novos flashcards de estudo para o idioma: ${langInfo.name} (${langInfo.nativeName}).
Tópico focado: "${topic}".
Evite repetir estes termos já existentes no baralho: ${JSON.stringify(existingFronts.slice(-25))}.

Regras obrigatórias:
1. Retorne APENAS um array JSON válido, sem markdown (\`\`\`json), sem texto antes ou depois.
2. Cada objeto do array deve seguir exatamente este schema:
{
  "front": "palavra, expressão ou estrutura gramatical no idioma alvo (${langInfo.nativeName})",
  "reading": "pronúncia fonética (IPA) ou hiragana/romaji (obrigatório para japonês)",
  "back": "tradução direta e explicação clara em português",
  "exampleOriginal": "frase natural de exemplo no idioma alvo",
  "exampleTranslation": "tradução natural da frase para o português",
  "mnemonicOrTip": "macete de memorização, curiosidade cultural ou alerta de falso cognato em português",
  "level": "Iniciante" | "Intermediário" | "Avançado"
}`;

  try {
    let rawText = '';

    if (config.provider === 'gemini') {
      const model = config.model || 'gemini-2.5-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(config.apiKey.trim())}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.85,
            responseMimeType: 'application/json',
          },
        }),
      });

      if (!response.ok) {
        const err = await response.text();
        throw new Error(`Erro Gemini API (${response.status}): ${err}`);
      }

      const data = await response.json();
      rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '[]';
    } else {
      const baseUrl = (config.baseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
      const model = config.model || 'gpt-4o-mini';
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.apiKey.trim()}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: 'Responda apenas com JSON válido.' },
            { role: 'user', content: prompt },
          ],
          temperature: 0.85,
        }),
      });

      if (!response.ok) {
        const err = await response.text();
        throw new Error(`Erro API (${response.status}): ${err}`);
      }

      const data = await response.json();
      rawText = data?.choices?.[0]?.message?.content || '[]';
    }

    const cleaned = rawText.replace(/```json/gi, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(cleaned);

    if (!Array.isArray(parsed)) {
      throw new Error('A resposta da IA não retornou uma lista JSON válida.');
    }

    return parsed.map((item, idx) => ({
      id: `ai-${language}-${Date.now()}-${idx}`,
      language,
      topic,
      level: ['Iniciante', 'Intermediário', 'Avançado'].includes(item.level) ? item.level : 'Intermediário',
      front: String(item.front || ''),
      reading: item.reading ? String(item.reading) : undefined,
      back: String(item.back || ''),
      exampleOriginal: String(item.exampleOriginal || ''),
      exampleTranslation: String(item.exampleTranslation || ''),
      mnemonicOrTip: String(item.mnemonicOrTip || ''),
      createdAt: Date.now() + idx,
      mastered: false,
    }));
  } catch (error) {
    console.error('Falha no auto-abastecimento via IA:', error);
    throw error;
  }
}

function generateLocalFallbackCards(
  language: LanguageCode,
  topic: string,
  count: number,
  existingFronts: string[]
): StudyCard[] {
  const bank: Record<LanguageCode, Omit<StudyCard, 'id' | 'createdAt' | 'mastered'>[]> = {
    en: [
      {
        language: 'en',
        topic,
        level: 'Intermediário',
        front: 'Rule of thumb',
        reading: '/ˌruːl əv ˈθʌm/',
        back: 'Regra prática / Estimativa baseada na experiência.',
        exampleOriginal: 'As a rule of thumb, keep traces short on high-speed signals.',
        exampleTranslation: 'Como regra prática, mantenha as trilhas curtas em sinais de alta velocidade.',
        mnemonicOrTip: 'Antigamente usava-se a largura do polegar (thumb) como medida rápida aproximada.',
      },
      {
        language: 'en',
        topic,
        level: 'Intermediário',
        front: 'Bottleneck',
        reading: '/ˈbɒt.əl.nek/',
        back: 'Gargalo (ponto de estrangulamento de desempenho).',
        exampleOriginal: 'Memory bandwidth is the main bottleneck here.',
        exampleTranslation: 'A largura de banda da memória é o principal gargalo aqui.',
        mnemonicOrTip: 'Literalmente "pescoço da garrafa": por mais larga que seja a garrafa, o líquido só sai na velocidade do gargalo.',
      },
      {
        language: 'en',
        topic,
        level: 'Iniciante',
        front: 'Figure out',
        reading: '/ˈfɪɡ.ər aʊt/',
        back: 'Descobrir, entender ou resolver algo após pensar.',
        exampleOriginal: 'I finally figured out why the sensor was oscillating.',
        exampleTranslation: 'Finalmente descobri por que o sensor estava oscilando.',
        mnemonicOrTip: 'Pense em "desenhar a figura" mental até a solução aparecer.',
      },
    ],
    ja: [
      {
        language: 'ja',
        topic,
        level: 'Iniciante',
        front: 'なるほど',
        reading: 'Naruhodo',
        back: 'Entendi / Faz sentido / Realmente.',
        exampleOriginal: 'なるほど、そういうことだったのか。',
        exampleTranslation: 'Entendi, então era isso que estava acontecendo.',
        mnemonicOrTip: 'Use quando alguém te explica algo lógico e você concorda que faz sentido.',
      },
      {
        language: 'ja',
        topic,
        level: 'Iniciante',
        front: 'とりあえず',
        reading: 'Toriaezu',
        back: 'Por enquanto / Para começar / Antes de mais nada.',
        exampleOriginal: 'とりあえず、コーヒーを一杯ください。',
        exampleTranslation: 'Para começar, um café, por favor.',
        mnemonicOrTip: 'Uma das palavras mais ouvidas em restaurantes e reuniões informais no Japão.',
      },
      {
        language: 'ja',
        topic,
        level: 'Intermediário',
        front: 'せっかく',
        reading: 'Sekkaku',
        back: 'Com tanto esforço / Já que teve o trabalho de... / Especialmente.',
        exampleOriginal: 'せっかく日本に来たんだから、富士山を見たい。',
        exampleTranslation: 'Já que vim até o Japão, quero ver o Monte Fuji.',
        mnemonicOrTip: 'Carrega a ideia de valorizar uma oportunidade rara ou esforço feito.',
      },
    ],
    es: [
      {
        language: 'es',
        topic,
        level: 'Iniciante',
        front: 'Echar de menos',
        reading: '/eˈtʃaɾ ðe ˈmenos/',
        back: 'Sentir falta / Ter saudade.',
        exampleOriginal: 'Te echo mucho de menos.',
        exampleTranslation: 'Sinto muito a sua falta.',
        mnemonicOrTip: 'Literalmente "notar que falta algo". Não se usa "tener nostalgia" no dia a dia.',
      },
      {
        language: 'es',
        topic,
        level: 'Intermediário',
        front: 'A menudo',
        reading: '/a meˈnuðo/',
        back: 'Frequentemente / Muitas vezes.',
        exampleOriginal: 'Voy al gimnasio a menudo.',
        exampleTranslation: 'Vou à academia frequentemente.',
        mnemonicOrTip: 'Sinônimo elegante e muito comum para "frecuentemente".',
      },
      {
        language: 'es',
        topic,
        level: 'Iniciante',
        front: 'Todavía',
        reading: '/toðaˈβia/',
        back: 'Ainda (NÃO significa "todavia/porém", que é "sin embargo").',
        exampleOriginal: 'Todavía no he terminado el proyecto.',
        exampleTranslation: 'Ainda não terminei o projeto.',
        mnemonicOrTip: 'Falso cognato clássico! Sempre associe "todavía" = "ainda".',
      },
    ],
    it: [
      {
        language: 'it',
        topic,
        level: 'Iniciante',
        front: 'Boh!',
        reading: '/bɔ/',
        back: 'Sei lá! / Não faço ideia!',
        exampleOriginal: '— A che ora inizia il film? — Boh, non lo so.',
        exampleTranslation: '— A que horas começa o filme? — Sei lá, não sei.',
        mnemonicOrTip: 'Interjeição onipresente na Itália, geralmente acompanhada de um dar de ombros.',
      },
      {
        language: 'it',
        topic,
        level: 'Intermediário',
        front: 'Prendere in giro',
        reading: '/ˈprɛndere in ˈdʒiːro/',
        back: 'Tirar sarro / Zombar / Enganar de brincadeira.',
        exampleOriginal: 'Smettila di prendermi in giro!',
        exampleTranslation: 'Pare de tirar sarro de mim!',
        mnemonicOrTip: 'Literalmente "levar para dar uma volta" — fazer alguém andar em círculos.',
      },
      {
        language: 'it',
        topic,
        level: 'Iniciante',
        front: 'Allora',
        reading: '/alˈloːra/',
        back: 'Então / Bem / Naquele momento.',
        exampleOriginal: 'Allora, da dove cominciamo oggi?',
        exampleTranslation: 'Então, por onde começamos hoje?',
        mnemonicOrTip: 'É a palavra-muleta favorita dos italianos para iniciar frases ou ganhar tempo para pensar.',
      },
    ],
  };

  const candidates = bank[language].filter((c) => !existingFronts.includes(c.front));
  const selected = (candidates.length > 0 ? candidates : bank[language]).slice(0, count);

  return selected.map((item, idx) => ({
    ...item,
    id: `local-${language}-${Date.now()}-${idx}`,
    createdAt: Date.now() + idx,
    mastered: false,
  }));
}
